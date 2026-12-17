<?php

namespace App\Http\Controllers\Perencanaan;

use App\Http\Controllers\Controller;
use App\Http\Middleware\CheckFiscalYearLock;
use App\Models\FiscalYear;
use App\Models\Item;
use App\Models\RbaAccount;
use App\Models\RbaExpenseItem;
use App\Models\RbaRevenueItem;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Revenue;
use App\Services\AuditLogService;
use App\Services\BludFinancialService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RbaController extends Controller
{
    /**
     * Display the RBA Belanja and Pendapatan view with budget shifts.
     */
    public function index(Request $request): Response
    {
        // 1. Ambil tahun aktif dari master FiscalYear buatan Admin atau data existing
        $fiscalYearRows = FiscalYear::where('is_active', true)->orderBy('year')->pluck('year')->toArray();
        $shiftYears = RbaShift::distinct()->pluck('year')->filter()->toArray();
        $reqYears = Requisition::distinct()->pluck('budget_year')->filter()->toArray();

        $activeFiscalYears = ! empty($fiscalYearRows)
            ? $fiscalYearRows
            : array_values(array_unique(array_merge($shiftYears, $reqYears)));

        $defaultYear = class_exists(FiscalYear::class) ? FiscalYear::getDefaultYear() : (int) date('Y');
        $activeSessionYear = (int) session('active_year', $defaultYear);

        $knownYears = array_values(array_unique(array_merge(
            $fiscalYearRows,
            $shiftYears,
            $reqYears,
            [$defaultYear]
        )));

        $hasFiscalYearMaster = FiscalYear::exists();
        $requestedYear = $request->query('year');
        $selectedYear = $activeSessionYear;

        if ($requestedYear !== null && is_numeric($requestedYear)) {
            $parsedYear = (int) $requestedYear;
            $inReasonableRange = ($parsedYear >= 2020 && $parsedYear <= 2099);

            if ($inReasonableRange && (! $hasFiscalYearMaster || in_array($parsedYear, $knownYears, true))) {
                $selectedYear = $parsedYear;
            }
        }

        if ($hasFiscalYearMaster && ! in_array($selectedYear, $knownYears, true)) {
            $selectedYear = $defaultYear;
        }

        if (! in_array($selectedYear, $activeFiscalYears)) {
            $activeFiscalYears[] = $selectedYear;
        }
        $availableYears = array_values(array_unique($activeFiscalYears));
        sort($availableYears);

        session(['active_year' => $selectedYear]);

        // Retrieve shifts for the selected year (ordered chronologically)
        $shifts = RbaShift::where('year', $selectedYear)->orderBy('id', 'asc')->get();

        // If no shift exists, initialize default Murni shift
        if ($shifts->isEmpty()) {
            $templateShift = RbaShift::where('status', 'Aktif')->latest('id')->first()
                ?? RbaShift::latest('id')->first();

            $newShift = DB::transaction(function () use ($selectedYear, $templateShift) {
                $shift = RbaShift::create([
                    'year' => $selectedYear,
                    'shift_name' => 'Murni',
                    'doc_title' => "RENCANA BISNIS DAN ANGGARAN MURNI T.A. {$selectedYear}",
                    'period_month' => "Januari {$selectedYear}",
                    'status' => 'Aktif',
                    'notes' => "RBA Definitif Murni Tahun Anggaran {$selectedYear} RS Jiwa Tampan.",
                    'penerimaan_silpa' => 0,
                    'penerimaan_divestasi' => 0,
                    'penerimaan_pinjaman' => 0,
                    'pengeluaran_investasi' => 0,
                    'pengeluaran_pokok_utang' => 0,
                ]);

                if ($templateShift) {
                    foreach ($templateShift->expenseItems as $item) {
                        $matchingAccId = RbaAccount::where('account_code', $item->account_code)
                            ->where('period_year', $selectedYear)
                            ->value('id');

                        RbaExpenseItem::create([
                            'rba_shift_id' => $shift->id,
                            'rba_account_id' => $matchingAccId ?? $item->rba_account_id,
                            'account_code' => $item->account_code,
                            'account_name' => $item->account_name,
                            'parent_code' => $item->parent_code,
                            'level' => $item->level,
                            'is_header' => $item->is_header,
                            'before_jasa_layanan' => 0,
                            'before_hasil_kerjasama' => 0,
                            'before_lain_lain_sah' => 0,
                            'before_silpa' => 0,
                            'before_apbd' => 0,
                            'before_total' => 0,
                            'after_jasa_layanan' => 0,
                            'after_hasil_kerjasama' => 0,
                            'after_lain_lain_sah' => 0,
                            'after_silpa' => 0,
                            'after_apbd' => 0,
                            'after_total' => 0,
                            'difference' => 0,
                            'keterangan' => null,
                            'order_index' => $item->order_index,
                        ]);
                    }
                }

                return $shift;
            });

            // Initialize revenue items cleanly from Keuangan RevenueTarget for the new year (or Rp 0), never copying stale amounts from prior year
            app(BludFinancialService::class)->syncRevenueTargetsToRbaShifts((int) $selectedYear);

            if ($newShift->status === 'Aktif' && $newShift->expenseItems()->exists()) {
                $newShift->activate();
            }

            $shifts = collect([$newShift->fresh()]);
        }

        $selectedShiftId = $request->query('shift_id');
        $currentShift = $selectedShiftId
            ? $shifts->firstWhere('id', $selectedShiftId)
            : ($shifts->firstWhere('status', 'Aktif') ?? $shifts->first());

        $financialService = app(BludFinancialService::class);

        if ($currentShift) {
            $this->ensureShiftItemsPopulated($currentShift);
        }

        // Attach computed totals to each shift for high-level version comparison
        $shifts->transform(function ($s) use ($financialService) {
            $this->ensureShiftItemsPopulated($s);
            $rootExp = $s->expenseItems()->where('account_code', '1')->first();
            $revTotals = $financialService->getTargetRevenueCategoryTotals((int) $s->year, $s);
            $ceiling = $financialService->getFundingCeilingSummary($s);
            $s->total_expense = $rootExp ? (float) $rootExp->after_total : (float) $s->expenseItems()->where('is_header', false)->sum('after_total');
            $s->total_revenue = $revTotals['total'];
            $s->total_penerimaan = $ceiling['total_penerimaan'];
            $s->is_balanced = $ceiling['is_balanced'];
            $s->selisih_keseimbangan = $ceiling['total_remaining'];

            return $s;
        });

        $isMurni = (! $currentShift || $currentShift->shift_name === 'Murni');

        // 1. Expense Items & Summary
        $expenseItems = $currentShift
            ? $currentShift->expenseItems()->get()
            : collect();

        $expenseItems->transform(function ($item) use ($expenseItems) {
            $item->is_effective_header = RbaShift::isEffectiveHeaderItem($item, $expenseItems);

            return $item;
        });

        $rootExpense = $expenseItems->firstWhere('account_code', '1');
        $effectiveLeafExpenses = $expenseItems->reject(fn ($item) => (bool) $item->is_effective_header);

        $summary = [
            'total_before' => $rootExpense ? (float) $rootExpense->before_total : (float) $effectiveLeafExpenses->sum('before_total'),
            'total_after' => $rootExpense ? (float) $rootExpense->after_total : (float) $effectiveLeafExpenses->sum('after_total'),
            'total_difference' => $rootExpense ? (float) $rootExpense->difference : (float) ($effectiveLeafExpenses->sum('after_total') - $effectiveLeafExpenses->sum('before_total')),
            'blud_before' => (float) $effectiveLeafExpenses->sum(fn ($i) => $i->before_jasa_layanan + $i->before_hasil_kerjasama + $i->before_lain_lain_sah + $i->before_silpa),
            'blud_after' => (float) $effectiveLeafExpenses->sum(fn ($i) => $i->after_jasa_layanan + $i->after_hasil_kerjasama + $i->after_lain_lain_sah + $i->after_silpa),
            'apbd_before' => (float) $effectiveLeafExpenses->sum('before_apbd'),
            'apbd_after' => (float) $effectiveLeafExpenses->sum('after_apbd'),
        ];

        // 2. Revenue Items & Summary (Read-Only mirror from Keuangan RevenueTarget + realized cash)
        $revYear = $currentShift ? (int) $currentShift->year : (int) $selectedYear;
        $revenueItems = $financialService->getDisplayRevenueItems($revYear, $currentShift);
        $targetCatTotals = $financialService->getTargetRevenueCategoryTotals($revYear, $currentShift);

        $rootRevenue = $revenueItems->firstWhere('item_code', '0');
        $realizedJasaLayanan = $revenueItems->firstWhere('item_code', '1')?->realized_amount ?? 0;
        $realizedKerjasama = $revenueItems->firstWhere('item_code', '3')?->realized_amount ?? 0;
        $realizedApbd = $revenueItems->firstWhere('item_code', '4')?->realized_amount ?? 0;
        $realizedLainSah = $revenueItems->firstWhere('item_code', '5')?->realized_amount ?? 0;
        $realizedTotal = $rootRevenue?->realized_amount ?? (float) Revenue::whereYear('date', $revYear)->sum('amount');

        $targetTotalBefore = $rootRevenue ? (float) $rootRevenue->before_amount : $targetCatTotals['total'];
        $targetTotalAfter = $targetCatTotals['total'];

        $revenueSummary = [
            'total_target_before' => $targetTotalBefore,
            'total_target_after' => $targetTotalAfter,
            'total_target_diff' => $targetTotalAfter - $targetTotalBefore,
            'jasa_layanan' => $targetCatTotals['jasa_layanan'],
            'hasil_kerjasama' => $targetCatTotals['hasil_kerjasama'],
            'apbd' => $targetCatTotals['apbd'],
            'lain_lain_sah' => $targetCatTotals['lain_lain_sah'],
            'realized_total' => (float) $realizedTotal,
            'realized_jasa_layanan' => (float) $realizedJasaLayanan,
            'realized_hasil_kerjasama' => (float) $realizedKerjasama,
            'realized_apbd' => (float) $realizedApbd,
            'realized_lain_lain_sah' => (float) $realizedLainSah,
            'achievement_rate' => $targetTotalAfter > 0
                ? round(((float) $realizedTotal / $targetTotalAfter) * 100, 2)
                : 0,
            'current_input_year' => (int) date('Y'),
            'ongoing_year_realized' => (float) Revenue::whereYear('date', date('Y'))->sum('amount'),
            'is_future_planning' => $selectedYear > (int) date('Y'),
            'source' => $targetCatTotals['source'],
        ];

        // 3. Approved Requisitions by Unit & Ringkasan RBA
        $approvedReqs = Requisition::with(['requisitionDetails.item.rbaAccount', 'rbaAccount'])
            ->where(function ($q) use ($selectedYear) {
                $q->where('budget_year', $selectedYear)
                    ->orWhere(function ($sq) use ($selectedYear) {
                        $sq->whereNull('budget_year')->where('fiscal_year', $selectedYear);
                    });
            })
            ->where('status', Requisition::STATUS_DISETUJUI)
            ->get();

        $approvedReqTotal = (float) $approvedReqs->sum(fn ($r) => $r->total_approved > 0 ? $r->total_approved : $r->total_estimated);
        $approvedReqCount = $approvedReqs->count();

        $ringkasanRba = $this->buildRingkasanData($currentShift, $selectedYear, $approvedReqs);

        // 4. Master RBA Accounts & Requisition Items Proposed by Units for the Selected Year (Approved / Non-Rejected)
        $catalogItems = Item::with('rbaAccount')
            ->orderBy('rba_account_id')
            ->orderBy('name')
            ->get();

        $accountsWithProposed = $this->getAccountsWithProposed($selectedYear);
        $fundingCeilings = $currentShift ? $financialService->getFundingCeilingSummary($currentShift) : null;

        return Inertia::render('Perencanaan/RBA/Index', [
            'shifts' => $shifts,
            'current_shift' => $currentShift,
            'expense_items' => $expenseItems,
            'revenue_items' => $revenueItems,
            'catalog_items' => $catalogItems,
            'accounts_with_proposed' => $accountsWithProposed,
            'summary' => $summary,
            'revenue_summary' => $revenueSummary,
            'ringkasan_rba' => $ringkasanRba,
            'funding_ceilings' => $fundingCeilings,
            'selected_year' => $selectedYear,
            'available_years' => $availableYears,
            'current_year' => (int) Carbon::now()->format('Y'),
            'active_tab' => $request->query('tab', 'RINGKASAN'),
            'is_murni' => $isMurni,
            'approved_requisitions_total' => $approvedReqTotal,
            'approved_requisitions_count' => $approvedReqCount,
        ]);
    }

    /**
     * Update Pembiayaan / SiLPA projection for an RBA Shift.
     */
    public function updatePembiayaan(Request $request, int $id): RedirectResponse
    {
        $shift = RbaShift::findOrFail($id);

        if ($lockedResponse = CheckFiscalYearLock::guardYear($request, (int) $shift->year)) {
            return $lockedResponse;
        }

        $validated = $request->validate([
            'penerimaan_silpa' => ['required', 'numeric', 'min:0'],
            'penerimaan_divestasi' => ['required', 'numeric', 'min:0'],
            'penerimaan_pinjaman' => ['required', 'numeric', 'min:0'],
            'pengeluaran_investasi' => ['required', 'numeric', 'min:0'],
            'pengeluaran_pokok_utang' => ['required', 'numeric', 'min:0'],
        ]);

        if ($shift->status === 'Aktif') {
            $ceiling = app(BludFinancialService::class)->getFundingCeilingSummary($shift);
            $newSilpa = (float) $validated['penerimaan_silpa'];
            $allocatedSilpa = $ceiling['sources']['silpa']['allocated'];

            if ($newSilpa < (float) $shift->penerimaan_silpa && ($newSilpa + 0.01) < $allocatedSilpa) {
                $allocatedFmt = 'Rp '.number_format($allocatedSilpa, 0, ',', '.');
                throw ValidationException::withMessages([
                    'penerimaan_silpa' => "Penerimaan SiLPA pada shift aktif tidak boleh lebih kecil dari alokasi penggunaan SiLPA saat ini ({$allocatedFmt}).",
                ]);
            }

            $oldNetPembiayaan = $ceiling['total_penerimaan'] - $ceiling['total_pengeluaran'];
            $newPenerimaan = $newSilpa + (float) $validated['penerimaan_divestasi'] + (float) $validated['penerimaan_pinjaman'];
            $newPengeluaran = (float) $validated['pengeluaran_investasi'] + (float) $validated['pengeluaran_pokok_utang'];
            $newNetPembiayaan = $newPenerimaan - $newPengeluaran;
            $newNetTotal = $ceiling['total_revenue'] + $newNetPembiayaan;

            if ($newNetPembiayaan < $oldNetPembiayaan && ($newNetTotal + 0.01) < $ceiling['total_allocated']) {
                $allocatedFmt = 'Rp '.number_format($ceiling['total_allocated'], 0, ',', '.');
                throw ValidationException::withMessages([
                    'pengeluaran_investasi' => "Pembiayaan netto pada shift aktif tidak boleh menyebabkan defisit di bawah total pagu belanja ({$allocatedFmt}).",
                ]);
            }
        }

        $before = $shift->only([
            'penerimaan_silpa',
            'penerimaan_divestasi',
            'penerimaan_pinjaman',
            'pengeluaran_investasi',
            'pengeluaran_pokok_utang',
        ]);

        $shift->update($validated);

        AuditLogService::log(
            'RBA',
            'UPDATE_RBA_PEMBIAYAAN',
            "Memperbarui proyeksi Pembiayaan & SiLPA pada {$shift->shift_name} T.A. {$shift->year}",
            $before,
            $validated
        );

        return redirect()->back()
            ->with('success', 'Rincian Pembiayaan dan SiLPA Tahun Berkenaan berhasil diperbarui.');
    }

    /**
     * Batch update revenue targets for a shift (Read-Only guard: Target Pendapatan owned by Keuangan).
     */
    public function batchUpdateRevenue(Request $request, int $shiftId): RedirectResponse
    {
        abort(403, 'Target pendapatan ditetapkan oleh Bagian Keuangan (/keuangan/revenues) dan hanya dapat dilihat pada modul Perencanaan.');
    }

    /**
     * Resolve target RBA shift for print endpoints, respecting active session year when shift_id is omitted.
     */
    protected function resolvePrintShift(Request $request): RbaShift
    {
        $shiftId = $request->query('shift_id');
        if ($shiftId === 'undefined' || $shiftId === 'null' || empty($shiftId)) {
            $shiftId = null;
        }

        if ($shiftId) {
            $found = RbaShift::find($shiftId);
            if ($found) {
                return $found;
            }
        }

        $defaultYear = class_exists(FiscalYear::class) ? FiscalYear::getDefaultYear() : (int) date('Y');
        $activeYear = (int) ($request->query('year') ?: session('active_year', $defaultYear));

        return RbaShift::where('year', $activeYear)->where('status', 'Aktif')->first()
            ?? RbaShift::where('year', $activeYear)->latest('id')->first()
            ?? RbaShift::where('status', 'Aktif')->first()
            ?? RbaShift::latest('id')->firstOrFail();
    }

    /**
     * Print View for Ringkasan RBA (matching Document 3).
     */
    public function printRingkasan(Request $request): Response
    {
        $shift = $this->resolvePrintShift($request);

        if ($shift) {
            $this->ensureShiftItemsPopulated($shift);
        }

        $ringkasan = $this->buildRingkasanData($shift, (int) $shift->year);

        return Inertia::render('Perencanaan/RBA/PrintRingkasan', [
            'shift' => $shift,
            'ringkasan' => $ringkasan,
        ]);
    }

    /**
     * Activate a budget shift version and synchronize to active budgets.
     */
    public function activate(Request $request, int $id): RedirectResponse
    {
        $shift = RbaShift::findOrFail($id);

        if ($lockedResponse = CheckFiscalYearLock::guardYear($request, (int) $shift->year)) {
            return $lockedResponse;
        }

        $previousStatus = $shift->status;

        try {
            $shift->activate();
        } catch (ValidationException $e) {
            $first = collect($e->errors())->flatten()->first() ?? 'Gagal mengaktifkan dokumen RBA.';

            return redirect()->back()
                ->withErrors($e->errors())
                ->with('error', $first);
        }

        AuditLogService::log(
            'RBA',
            'ACTIVATE_RBA_SHIFT',
            "Mengaktifkan dokumen RBA {$shift->shift_name} T.A. {$shift->year}",
            ['status' => $previousStatus, 'shift_id' => $shift->id],
            ['status' => 'Aktif', 'shift_id' => $shift->id, 'year' => $shift->year]
        );

        return redirect()->route('perencanaan.rba.index', ['shift_id' => $shift->id])
            ->with('success', "{$shift->shift_name} Tahun Anggaran {$shift->year} berhasil diaktifkan sebagai acuan resmi belanja BLUD.");
    }

    /**
     * Create a new budget shift cloning the active baseline (both expenses & revenues).
     */
    public function storeShift(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'year' => ['required', 'integer', 'min:2020', 'max:2099'],
            'shift_name' => ['required', 'string', 'max:100'],
            'doc_title' => ['required', 'string', 'max:255'],
            'period_month' => ['required', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        if ($lockedResponse = CheckFiscalYearLock::guardYear($request, (int) $validated['year'])) {
            return $lockedResponse;
        }

        $newShift = DB::transaction(function () use ($validated) {
            $sourceShift = RbaShift::where('year', $validated['year'])
                ->where('status', 'Aktif')
                ->first() ?? RbaShift::where('year', $validated['year'])->latest('id')->first();

            $shift = RbaShift::create([
                'year' => $validated['year'],
                'shift_name' => $validated['shift_name'],
                'doc_title' => strtoupper($validated['doc_title']),
                'period_month' => $validated['period_month'],
                'status' => 'Draft',
                'notes' => $validated['notes'] ?? null,
                'penerimaan_silpa' => $sourceShift ? (float) $sourceShift->penerimaan_silpa : 0,
                'penerimaan_divestasi' => $sourceShift ? (float) $sourceShift->penerimaan_divestasi : 0,
                'penerimaan_pinjaman' => $sourceShift ? (float) $sourceShift->penerimaan_pinjaman : 0,
                'pengeluaran_investasi' => $sourceShift ? (float) $sourceShift->pengeluaran_investasi : 0,
                'pengeluaran_pokok_utang' => $sourceShift ? (float) $sourceShift->pengeluaran_pokok_utang : 0,
            ]);

            if ($sourceShift) {
                // Clone expenses
                foreach ($sourceShift->expenseItems as $item) {
                    RbaExpenseItem::create([
                        'rba_shift_id' => $shift->id,
                        'rba_account_id' => $item->rba_account_id,
                        'account_code' => $item->account_code,
                        'account_name' => $item->account_name,
                        'parent_code' => $item->parent_code,
                        'level' => $item->level,
                        'is_header' => $item->is_header,
                        'before_jasa_layanan' => $item->after_jasa_layanan,
                        'before_hasil_kerjasama' => $item->after_hasil_kerjasama,
                        'before_lain_lain_sah' => $item->after_lain_lain_sah,
                        'before_silpa' => $item->after_silpa,
                        'before_apbd' => $item->after_apbd,
                        'before_total' => $item->after_total,
                        'after_jasa_layanan' => $item->after_jasa_layanan,
                        'after_hasil_kerjasama' => $item->after_hasil_kerjasama,
                        'after_lain_lain_sah' => $item->after_lain_lain_sah,
                        'after_silpa' => $item->after_silpa,
                        'after_apbd' => $item->after_apbd,
                        'after_total' => $item->after_total,
                        'difference' => 0,
                        'keterangan' => null,
                        'order_index' => $item->order_index,
                    ]);
                }

                // Clone revenues
                foreach ($sourceShift->revenueItems as $rev) {
                    RbaRevenueItem::create([
                        'rba_shift_id' => $shift->id,
                        'item_code' => $rev->item_code,
                        'item_name' => $rev->item_name,
                        'parent_code' => $rev->parent_code,
                        'level' => $rev->level,
                        'is_header' => $rev->is_header,
                        'before_amount' => $rev->after_amount,
                        'after_amount' => $rev->after_amount,
                        'difference' => 0,
                        'order_index' => $rev->order_index,
                    ]);
                }
            }

            return $shift;
        });

        AuditLogService::log(
            'RBA',
            'CREATE_RBA_SHIFT',
            "Membuat versi RBA baru {$newShift->shift_name} ({$newShift->doc_title}) T.A. {$newShift->year}",
            null,
            $newShift->only(['id', 'year', 'shift_name', 'doc_title', 'period_month', 'status'])
        );

        return redirect()->route('perencanaan.rba.index', ['shift_id' => $newShift->id])
            ->with('success', "Dokumen {$newShift->shift_name} berhasil dibuat sebagai draft pergeseran.");
    }

    /**
     * Delete an RBA shift/version.
     */
    public function destroyShift(Request $request, int $id): RedirectResponse
    {
        $shift = RbaShift::findOrFail($id);
        $year = $shift->year;

        if ($lockedResponse = CheckFiscalYearLock::guardYear($request, (int) $year)) {
            return $lockedResponse;
        }

        // Count shifts in this year
        $shiftsInYear = RbaShift::where('year', $year)->count();
        if ($shiftsInYear <= 1) {
            return redirect()->back()
                ->with('error', "Dokumen {$shift->shift_name} adalah satu-satunya dokumen RBA untuk T.A. {$year} dan tidak dapat dihapus.");
        }

        $wasActive = ($shift->status === 'Aktif');
        $before = $shift->only(['id', 'year', 'shift_name', 'doc_title', 'status']);

        DB::transaction(function () use ($shift, $year, $wasActive) {
            $shift->expenseItems()->delete();
            $shift->revenueItems()->delete();
            $shift->delete();

            // If the deleted shift was active, activate the latest remaining shift
            if ($wasActive) {
                $replacement = RbaShift::where('year', $year)->latest('id')->first();
                if ($replacement) {
                    $replacement->activate();
                }
            }
        });

        AuditLogService::log(
            'RBA',
            'DELETE_RBA_SHIFT',
            "Menghapus dokumen versi RBA {$before['shift_name']} T.A. {$year}",
            $before
        );

        return redirect()->route('perencanaan.rba.index', ['year' => $year, 'tab' => 'SHIFTS'])
            ->with('success', "Dokumen versi {$shift->shift_name} T.A. {$year} berhasil dihapus.");
    }

    /**
     * Update an expense item in a budget shift.
     */
    public function updateItem(Request $request, int $id): RedirectResponse
    {
        $item = RbaExpenseItem::findOrFail($id);
        $shift = $item->shift;

        if ($shift && ($lockedResponse = CheckFiscalYearLock::guardYear($request, (int) $shift->year))) {
            return $lockedResponse;
        }

        $validated = $request->validate([
            'after_jasa_layanan' => ['required', 'numeric', 'min:0'],
            'after_hasil_kerjasama' => ['required', 'numeric', 'min:0'],
            'after_lain_lain_sah' => ['required', 'numeric', 'min:0'],
            'after_silpa' => ['required', 'numeric', 'min:0'],
            'after_apbd' => ['required', 'numeric', 'min:0'],
            'keterangan' => ['nullable', 'string', 'max:1000'],
        ]);

        $afterTotal = (float) $validated['after_jasa_layanan']
            + (float) $validated['after_hasil_kerjasama']
            + (float) $validated['after_lain_lain_sah']
            + (float) $validated['after_silpa']
            + (float) $validated['after_apbd'];

        $shiftItems = $shift ? $shift->expenseItems()->get() : collect();
        $isEffectiveHeader = $shift
            ? RbaShift::isEffectiveHeaderItem($item, $shiftItems)
            : (bool) $item->is_header;

        if ($isEffectiveHeader) {
            return redirect()->back()
                ->with('error', "Rekening grup {$item->account_code} ({$item->account_name}) dihitung otomatis dari rincian di bawahnya.");
        }

        // Proteksi Defisit Pagu: pastikan pagu setelah pergeseran tidak di bawah realisasi belanja (spent_budget)
        if (! $isEffectiveHeader) {
            $account = RbaAccount::where('account_code', $item->account_code)
                ->where('period_year', $shift->year)
                ->first();

            if ($account) {
                $minRequiredBudget = (float) $account->spent_budget;

                if ($afterTotal < $minRequiredBudget) {
                    $formattedSpent = 'Rp '.number_format($account->spent_budget, 0, ',', '.');

                    throw ValidationException::withMessages([
                        'after_total' => "Pagu setelah pergeseran pada rekening [{$item->account_code} - {$item->account_name}] tidak boleh lebih kecil dari realisasi belanja yang telah disetujui ({$formattedSpent}).",
                    ]);
                }
            }
        }

        // Proteksi Plafon Pendapatan & SiLPA (Pagu <= Pendapatan per sumber dana & total netto)
        if ($shift) {
            $ceilingSummary = app(BludFinancialService::class)->getFundingCeilingSummary($shift, $item->id);
            $sourceChecks = [
                ['field' => 'after_jasa_layanan', 'key' => 'jasa_layanan', 'label' => 'Jasa Layanan'],
                ['field' => 'after_hasil_kerjasama', 'key' => 'hasil_kerjasama', 'label' => 'Hasil Kerja Sama'],
                ['field' => 'after_lain_lain_sah', 'key' => 'lain_lain_sah', 'label' => 'Lain-lain BLUD Sah'],
                ['field' => 'after_silpa', 'key' => 'silpa', 'label' => 'Penggunaan SiLPA'],
                ['field' => 'after_apbd', 'key' => 'apbd', 'label' => 'Alokasi APBD'],
            ];

            $ceilingErrors = [];
            foreach ($sourceChecks as $check) {
                $field = $check['field'];
                $key = $check['key'];
                $label = $check['label'];
                $oldVal = (float) ($item->{$field} ?? 0);
                $newVal = (float) $validated[$field];
                $src = $ceilingSummary['sources'][$key];

                if ($newVal > ($oldVal + 0.01) && ($src['allocated'] + $newVal) > ($src['ceiling'] + 0.01)) {
                    $availableFmt = 'Rp '.number_format(max(0.0, $src['ceiling'] - $src['allocated']), 0, ',', '.');
                    $ceilingFmt = 'Rp '.number_format($src['ceiling'], 0, ',', '.');
                    $ceilingErrors[$field] = ($key === 'apbd' && $src['ceiling'] <= 0.01)
                        ? 'Alokasi APBD tidak tersedia (Target APBD Rp 0 — mode Murni BLUD).'
                        : "Alokasi {$label} melebihi sisa plafon ({$availableFmt}) dari total plafon {$ceilingFmt}.";
                }
            }

            $oldTotal = (float) ($item->after_total ?? 0);
            if ($afterTotal > ($oldTotal + 0.01) && ($ceilingSummary['total_allocated'] + $afterTotal) > ($ceilingSummary['total_net_sources'] + 0.01)) {
                $availableTotalFmt = 'Rp '.number_format(max(0.0, $ceilingSummary['total_net_sources'] - $ceilingSummary['total_allocated']), 0, ',', '.');
                $netFmt = 'Rp '.number_format($ceilingSummary['total_net_sources'], 0, ',', '.');
                $ceilingErrors['after_total'] = "Total alokasi melebihi sisa plafon anggaran netto ({$availableTotalFmt}) dari total sumber dana ({$netFmt}).";
            }

            if (! empty($ceilingErrors)) {
                throw ValidationException::withMessages($ceilingErrors);
            }
        }

        $beforeItem = [
            'account_code' => $item->account_code,
            'account_name' => $item->account_name,
            'before_total' => (float) $item->before_total,
            'after_total' => (float) $item->after_total,
        ];

        DB::transaction(function () use ($item, $shift, $validated, $afterTotal, $isEffectiveHeader) {
            $isMurni = (! $shift || $shift->shift_name === 'Murni');

            if ($isMurni) {
                $item->update([
                    'before_jasa_layanan' => $validated['after_jasa_layanan'],
                    'before_hasil_kerjasama' => $validated['after_hasil_kerjasama'],
                    'before_lain_lain_sah' => $validated['after_lain_lain_sah'],
                    'before_silpa' => $validated['after_silpa'],
                    'before_apbd' => $validated['after_apbd'],
                    'before_total' => $afterTotal,
                    'after_jasa_layanan' => $validated['after_jasa_layanan'],
                    'after_hasil_kerjasama' => $validated['after_hasil_kerjasama'],
                    'after_lain_lain_sah' => $validated['after_lain_lain_sah'],
                    'after_silpa' => $validated['after_silpa'],
                    'after_apbd' => $validated['after_apbd'],
                    'after_total' => $afterTotal,
                    'difference' => 0,
                    'keterangan' => $validated['keterangan'] ?? null,
                ]);
            } else {
                $difference = $afterTotal - (float) $item->before_total;
                $item->update([
                    'after_jasa_layanan' => $validated['after_jasa_layanan'],
                    'after_hasil_kerjasama' => $validated['after_hasil_kerjasama'],
                    'after_lain_lain_sah' => $validated['after_lain_lain_sah'],
                    'after_silpa' => $validated['after_silpa'],
                    'after_apbd' => $validated['after_apbd'],
                    'after_total' => $afterTotal,
                    'difference' => $difference,
                    'keterangan' => $validated['keterangan'] ?? null,
                ]);
            }

            $this->recalculateHeaders($shift->id);

            if ($shift->status === 'Aktif' && ! $isEffectiveHeader) {
                $account = RbaAccount::where('account_code', $item->account_code)
                    ->where('period_year', $shift->year)
                    ->first();
                if ($account) {
                    $account->update([
                        'total_budget' => $afterTotal,
                        'budget_after_revision' => $afterTotal,
                        'remaining_budget' => max(0, $afterTotal - (float) $account->spent_budget),
                    ]);
                }

                // Sinkronkan juga header rekening RBA di rba_accounts agar selaras dengan RbaExpenseItem
                $headerItems = RbaExpenseItem::where('rba_shift_id', $shift->id)
                    ->where('is_header', true)
                    ->get();
                foreach ($headerItems as $headerItem) {
                    $headerAccount = RbaAccount::where('account_code', $headerItem->account_code)
                        ->where('period_year', $shift->year)
                        ->first();
                    if ($headerAccount) {
                        $headerAccount->update([
                            'total_budget' => $headerItem->after_total,
                            'budget_after_revision' => $headerItem->after_total,
                            'remaining_budget' => max(0, (float) $headerItem->after_total - (float) $headerAccount->spent_budget),
                        ]);
                    }
                }

                RbaAccount::syncHeaderRollupsForYear((int) $shift->year);
            }
        });

        AuditLogService::log(
            'RBA',
            'UPDATE_RBA_ITEM',
            "Memperbarui pagu rekening RBA {$item->account_code} ({$item->account_name}) pada {$shift?->shift_name} T.A. {$shift?->year}",
            $beforeItem,
            [
                'account_code' => $item->account_code,
                'after_total' => $afterTotal,
                'keterangan' => $validated['keterangan'] ?? null,
            ]
        );

        return redirect()->back()
            ->with('success', "Rekening belanja {$item->account_code} ({$item->account_name}) berhasil diperbarui.");
    }

    /**
     * Update a revenue item in a budget shift (Read-Only guard: Target Pendapatan owned by Keuangan).
     */
    public function updateRevenueItem(Request $request, int $id): RedirectResponse
    {
        abort(403, 'Target pendapatan ditetapkan oleh Bagian Keuangan (/keuangan/revenues) dan hanya dapat dilihat pada modul Perencanaan.');
    }

    /**
     * Print View for RBA Belanja (Landscape format matching Document 1).
     */
    public function printBelanja(Request $request): Response
    {
        $shift = $this->resolvePrintShift($request);

        $items = $shift->expenseItems()->orderBy('order_index')->get();

        return Inertia::render('Perencanaan/RBA/PrintBelanja', [
            'shift' => $shift,
            'items' => $items,
        ]);
    }

    /**
     * Print View for RBA Pendapatan (Format matching Document 2).
     */
    public function printPendapatan(Request $request): Response
    {
        $shift = $this->resolvePrintShift($request);

        $items = app(BludFinancialService::class)->getDisplayRevenueItems((int) $shift->year, $shift);

        return Inertia::render('Perencanaan/RBA/PrintPendapatan', [
            'shift' => $shift,
            'items' => $items,
        ]);
    }

    /**
     * Print View for RBA Rincian Belanja Berjenjang (Memuat Usulan Barang Unit Kerja).
     */
    public function printRincianBelanja(Request $request): Response
    {
        $defaultYear = class_exists(FiscalYear::class) ? FiscalYear::getDefaultYear() : (int) date('Y');
        $selectedYear = (int) $request->query('year', session('active_year', $defaultYear));
        $shiftId = $request->query('shift_id');
        if ($shiftId === 'undefined' || $shiftId === 'null' || empty($shiftId)) {
            $shiftId = null;
        }

        $shifts = RbaShift::where('year', $selectedYear)->orderBy('id', 'desc')->get();
        $currentShift = $shiftId
            ? ($shifts->firstWhere('id', (int) $shiftId) ?? $shifts->firstWhere('status', 'Aktif') ?? $shifts->first())
            : ($shifts->firstWhere('status', 'Aktif') ?? $shifts->first());

        $expenseItems = $currentShift ? $currentShift->expenseItems()->orderBy('order_index')->get() : collect();

        $accountsWithProposed = $this->getAccountsWithProposed($selectedYear);

        return Inertia::render('Perencanaan/RBA/PrintRincianBelanja', [
            'shift' => $currentShift,
            'expense_items' => $expenseItems,
            'accounts_with_proposed' => $accountsWithProposed,
            'selected_year' => $selectedYear,
        ]);
    }

    /**
     * Recalculate parent header totals for expenses bottom-up across all levels.
     */
    protected function recalculateHeaders(int $shiftId): void
    {
        $items = RbaExpenseItem::where('rba_shift_id', $shiftId)->get();
        if ($items->isEmpty()) {
            return;
        }

        $maxLevel = (int) $items->max('level');
        for ($lvl = $maxLevel; $lvl >= 1; $lvl--) {
            $headers = $items->where('level', $lvl)->where('is_header', true);
            foreach ($headers as $header) {
                if (! RbaShift::isEffectiveHeaderItem($header, $items)) {
                    continue;
                }
                $children = $items->where('parent_code', $header->account_code);
                if ($children->isNotEmpty()) {
                    $this->updateHeaderRow($items, $header->account_code, $children);
                }
            }
        }
    }

    protected function updateHeaderRow($collection, string $code, $children): void
    {
        $header = $collection->firstWhere('account_code', $code);
        if (! $header || $children->isEmpty()) {
            return;
        }

        $bJl = $children->sum('before_jasa_layanan');
        $bKs = $children->sum('before_hasil_kerjasama');
        $bLl = $children->sum('before_lain_lain_sah');
        $bSilpa = $children->sum('before_silpa');
        $bApbd = $children->sum('before_apbd');
        $bTot = $bJl + $bKs + $bLl + $bSilpa + $bApbd;

        $aJl = $children->sum('after_jasa_layanan');
        $aKs = $children->sum('after_hasil_kerjasama');
        $aLl = $children->sum('after_lain_lain_sah');
        $aSilpa = $children->sum('after_silpa');
        $aApbd = $children->sum('after_apbd');
        $aTot = $aJl + $aKs + $aLl + $aSilpa + $aApbd;

        $diff = $aTot - $bTot;

        $header->update([
            'before_jasa_layanan' => $bJl,
            'before_hasil_kerjasama' => $bKs,
            'before_lain_lain_sah' => $bLl,
            'before_silpa' => $bSilpa,
            'before_apbd' => $bApbd,
            'before_total' => $bTot,
            'after_jasa_layanan' => $aJl,
            'after_hasil_kerjasama' => $aKs,
            'after_lain_lain_sah' => $aLl,
            'after_silpa' => $aSilpa,
            'after_apbd' => $aApbd,
            'after_total' => $aTot,
            'difference' => $diff,
        ]);
    }

    /**
     * Recalculate revenue headers (categories 1, 3, 4, 5 and root '0').
     */
    protected function recalculateRevenueHeaders(int $shiftId): void
    {
        $items = RbaRevenueItem::where('rba_shift_id', $shiftId)->get();

        foreach (['1', '3', '4', '5'] as $parentCode) {
            $children = $items->where('parent_code', $parentCode);
            $header = $items->firstWhere('item_code', $parentCode);

            if ($header && $children->isNotEmpty()) {
                $b = $children->sum('before_amount');
                $a = $children->sum('after_amount');
                $header->update([
                    'before_amount' => $b,
                    'after_amount' => $a,
                    'difference' => $a - $b,
                ]);
            }
        }

        // Root '0' PENDAPATAN
        $mainCats = $items->where('level', 1)->where('item_code', '!=', '0');
        $root = $items->firstWhere('item_code', '0');
        if ($root) {
            $b = $mainCats->sum('before_amount');
            $a = $mainCats->sum('after_amount');
            $root->update([
                'before_amount' => $b,
                'after_amount' => $a,
                'difference' => $a - $b,
            ]);
        }
    }

    /**
     * Ensure a budget shift has its expense and revenue item hierarchy populated.
     */
    protected function ensureShiftItemsPopulated(RbaShift $shift): void
    {
        $template = RbaShift::where('year', $shift->year)
            ->where('id', '!=', $shift->id)
            ->whereHas('expenseItems')
            ->orderByDesc('id')
            ->first();

        if (! $template) {
            $template = RbaShift::where('year', '<', $shift->year)
                ->whereHas('expenseItems')
                ->orderByDesc('year')
                ->orderByDesc('id')
                ->first();
        }

        if (! $template) {
            // Inisialisasi struktur baku awal (0 rupiah) langsung dari master RbaAccount dan rincian Pendapatan BLUD
            DB::transaction(function () use ($shift) {
                if ($shift->expenseItems()->count() === 0) {
                    $accounts = RbaAccount::where('period_year', $shift->year)->orderBy('account_code')->get();
                    if ($accounts->isEmpty()) {
                        $latestYear = RbaAccount::max('period_year');
                        $accounts = RbaAccount::where('period_year', $latestYear)->orderBy('account_code')->get();
                        if ($accounts->isEmpty()) {
                            $accounts = RbaAccount::orderBy('account_code')->get()->unique('account_code');
                        }
                    }
                    $parentCodes = $accounts->pluck('parent_code')->filter()->unique()->toArray();
                    $order = 1;
                    foreach ($accounts as $acc) {
                        $isHeader = in_array($acc->account_code, $parentCodes);
                        $level = substr_count($acc->account_code, '.') + 1;
                        RbaExpenseItem::create([
                            'rba_shift_id' => $shift->id,
                            'rba_account_id' => $acc->id,
                            'account_code' => $acc->account_code,
                            'account_name' => $acc->account_name,
                            'parent_code' => $acc->parent_code,
                            'level' => $level,
                            'is_header' => $isHeader,
                            'before_jasa_layanan' => 0,
                            'before_hasil_kerjasama' => 0,
                            'before_lain_lain_sah' => 0,
                            'before_silpa' => 0,
                            'before_apbd' => 0,
                            'before_total' => 0,
                            'after_jasa_layanan' => 0,
                            'after_hasil_kerjasama' => 0,
                            'after_lain_lain_sah' => 0,
                            'after_silpa' => 0,
                            'after_apbd' => 0,
                            'after_total' => 0,
                            'difference' => 0,
                            'keterangan' => null,
                            'order_index' => $order++,
                        ]);
                    }
                }

                if ($shift->revenueItems()->count() === 0) {
                    $rawRevenues = BludFinancialService::canonicalRevenueHierarchy();

                    $revOrder = 1;
                    foreach ($rawRevenues as $rev) {
                        RbaRevenueItem::create([
                            'rba_shift_id' => $shift->id,
                            'item_code' => $rev['code'],
                            'item_name' => $rev['name'],
                            'parent_code' => $rev['parent'],
                            'level' => $rev['level'],
                            'is_header' => $rev['is_header'],
                            'before_amount' => 0,
                            'after_amount' => 0,
                            'difference' => 0,
                            'order_index' => $revOrder++,
                        ]);
                    }
                }
            });

            return;
        }

        DB::transaction(function () use ($shift, $template) {
            if ($shift->expenseItems()->count() === 0) {
                foreach ($template->expenseItems as $item) {
                    $matchingAccount = RbaAccount::where('account_code', $item->account_code)
                        ->where('period_year', $shift->year)
                        ->first();

                    RbaExpenseItem::create([
                        'rba_shift_id' => $shift->id,
                        'rba_account_id' => $matchingAccount?->id ?? $item->rba_account_id,
                        'account_code' => $item->account_code,
                        'account_name' => $item->account_name,
                        'parent_code' => $item->parent_code,
                        'level' => $item->level,
                        'is_header' => $item->is_header,
                        'before_jasa_layanan' => 0,
                        'before_hasil_kerjasama' => 0,
                        'before_lain_lain_sah' => 0,
                        'before_silpa' => 0,
                        'before_apbd' => 0,
                        'before_total' => 0,
                        'after_jasa_layanan' => 0,
                        'after_hasil_kerjasama' => 0,
                        'after_lain_lain_sah' => 0,
                        'after_silpa' => 0,
                        'after_apbd' => 0,
                        'after_total' => 0,
                        'difference' => 0,
                        'keterangan' => null,
                        'order_index' => $item->order_index,
                    ]);
                }
            }

            if ($shift->revenueItems()->count() === 0) {
                foreach ($template->revenueItems as $rev) {
                    RbaRevenueItem::create([
                        'rba_shift_id' => $shift->id,
                        'item_code' => $rev->item_code,
                        'item_name' => $rev->item_name,
                        'parent_code' => $rev->parent_code,
                        'level' => $rev->level,
                        'is_header' => $rev->is_header,
                        'before_amount' => 0,
                        'after_amount' => 0,
                        'difference' => 0,
                        'order_index' => $rev->order_index,
                    ]);
                }
            }

        });
    }

    /**
     * Get RBA accounts with unit proposed items approved by Perencanaan.
     */
    public function getAccountsWithProposed(int $selectedYear)
    {
        $rbaAccounts = RbaAccount::where('period_year', $selectedYear)
            ->orderBy('account_code')
            ->get();

        if ($rbaAccounts->isEmpty()) {
            $rbaAccounts = RbaAccount::orderBy('account_code')
                ->get()
                ->unique('account_code')
                ->values();
        }

        $proposedDetails = RequisitionDetail::whereHas('requisition', function ($q) use ($selectedYear) {
            $q->where(function ($yq) use ($selectedYear) {
                $yq->where('budget_year', $selectedYear)
                    ->orWhere(function ($sq) use ($selectedYear) {
                        $sq->whereNull('budget_year')->where('fiscal_year', $selectedYear);
                    });
            })->where('status', '!=', Requisition::STATUS_DITOLAK);
        })
            ->with([
                'requisition:id,requisition_number,rba_account_id,unit_id,fiscal_year,budget_year,status,user_id,nomor_surat_unit',
                'requisition.unit:id,name,unit_code',
                'requisition.user:id,name,nip',
                'item:id,item_code,name,specification,unit_type,standard_price,rba_account_id',
            ])
            ->get();

        $groupedDetails = $proposedDetails->groupBy(function ($d) {
            return $d->rba_account_id
                ?? $d->item?->rba_account_id
                ?? $d->requisition?->rba_account_id;
        });

        $accountsList = $rbaAccounts->map(function ($acc) use ($groupedDetails) {
            $items = $groupedDetails->get($acc->id, collect());

            $mappedItems = $items->map(function ($it) {
                $qty = (int) ($it->quantity_approved > 0 ? $it->quantity_approved : ($it->quantity_requested ?: 1));
                $price = (float) $it->unit_price;
                $subtotal = (float) ($it->quantity_approved > 0 ? ($qty * $price) : ($it->subtotal > 0 ? $it->subtotal : $qty * $price));

                $it->resolved_quantity = $qty;
                $it->resolved_subtotal = $subtotal;
                $it->status = $it->requisition?->status;

                return $it;
            });

            return [
                'id' => $acc->id,
                'account_code' => $acc->account_code,
                'account_name' => $acc->account_name,
                'parent_code' => $acc->parent_code,
                'kategori_belanja' => $acc->kategori_belanja,
                'sumber_dana' => $acc->sumber_dana,
                'remaining_budget' => (float) $acc->remaining_budget,
                'total_budget' => (float) $acc->total_budget,
                'level' => substr_count($acc->account_code, '.') + 1,
                'proposed_items' => $mappedItems->values(),
                'proposed_total' => (float) $mappedItems->sum('resolved_subtotal'),
                'proposed_count' => $mappedItems->count(),
                'approved_total' => (float) $mappedItems->filter(fn ($item) => ($item->status ?? ($item['status'] ?? null)) === Requisition::STATUS_DISETUJUI)->sum('resolved_subtotal'),
                'approved_count' => $mappedItems->filter(fn ($item) => ($item->status ?? ($item['status'] ?? null)) === Requisition::STATUS_DISETUJUI)->count(),
            ];
        })->keyBy('account_code');

        // Calculate recursive rollups across the account hierarchy
        $byCode = $accountsList->all();
        $getDescendantCodes = function ($code) use (&$byCode, &$getDescendantCodes) {
            $desc = [];
            foreach ($byCode as $c => $acc) {
                if ($acc['parent_code'] === $code) {
                    $desc[] = $c;
                    $desc = array_merge($desc, $getDescendantCodes($c));
                }
            }

            return $desc;
        };

        $result = $accountsList->map(function ($acc) use ($byCode, $getDescendantCodes) {
            $descCodes = $getDescendantCodes($acc['account_code']);
            $totNominal = $acc['proposed_total'];
            $totCount = $acc['proposed_count'];
            $apprNominal = $acc['approved_total'];
            $apprCount = $acc['approved_count'];

            foreach ($descCodes as $dc) {
                if (isset($byCode[$dc])) {
                    $totNominal += $byCode[$dc]['proposed_total'];
                    $totCount += $byCode[$dc]['proposed_count'];
                    $apprNominal += $byCode[$dc]['approved_total'];
                    $apprCount += $byCode[$dc]['approved_count'];
                }
            }

            $acc['rollup_total'] = (float) $totNominal;
            $acc['rollup_count'] = (int) $totCount;
            $acc['rollup_approved_total'] = (float) $apprNominal;
            $acc['rollup_approved_count'] = (int) $apprCount;

            return $acc;
        });

        return $result->values()->sortBy('account_code', SORT_NATURAL)->values();
    }

    /**
     * Build the Ringkasan & SiLPA official breakdown data structure.
     */
    public function buildRingkasanData(?RbaShift $shift, int $year, $approvedReqs = null): array
    {
        $isMurni = (! $shift || $shift->shift_name === 'Murni');

        if ($approvedReqs === null) {
            $approvedReqs = Requisition::with(['requisitionDetails.item.rbaAccount', 'rbaAccount'])
                ->where(function ($q) use ($year) {
                    $q->where('budget_year', $year)
                        ->orWhere(function ($sq) use ($year) {
                            $sq->whereNull('budget_year')->where('fiscal_year', $year);
                        });
                })
                ->where('status', Requisition::STATUS_DISETUJUI)
                ->get();
        }

        $approvedReqTotal = (float) $approvedReqs->sum(fn ($r) => $r->total_approved > 0 ? $r->total_approved : $r->total_estimated);

        $reqBelanja = [
            'apbd' => 0,
            'operasi_blud' => 0,
            'pegawai' => 0,
            'barang_jasa' => 0,
            'bunga' => 0,
            'lain_lain' => 0,
            'modal_blud' => 0,
            'tanah' => 0,
            'peralatan_mesin' => 0,
            'gedung_bangunan' => 0,
            'jalan_irigasi' => 0,
            'aset_tetap_lainnya' => 0,
            'aset_lainnya' => 0,
        ];

        foreach ($approvedReqs as $req) {
            $amount = (float) ($req->total_approved > 0 ? $req->total_approved : $req->total_estimated);
            $sumberDana = strtoupper($req->sumber_dana ?? 'BLUD');
            $jenisBelanja = ucfirst(strtolower($req->jenis_belanja ?? 'Operasi'));

            if ($sumberDana === 'APBD') {
                $reqBelanja['apbd'] += $amount;

                continue;
            }

            if ($jenisBelanja === 'Operasi') {
                $reqBelanja['operasi_blud'] += $amount;
                $accCode = $req->rbaAccount?->account_code ?? '';
                $accName = strtolower($req->rbaAccount?->account_name ?? '');

                if (str_starts_with($accCode, '1.1.1') || str_contains($accName, 'pegawai')) {
                    $reqBelanja['pegawai'] += $amount;
                } elseif (str_contains($accName, 'bunga')) {
                    $reqBelanja['bunga'] += $amount;
                } elseif (str_contains($accName, 'lain')) {
                    $reqBelanja['lain_lain'] += $amount;
                } else {
                    $reqBelanja['barang_jasa'] += $amount;
                }
            } elseif ($jenisBelanja === 'Modal') {
                $reqBelanja['modal_blud'] += $amount;
                $accCode = $req->rbaAccount?->account_code ?? '';
                $accName = strtolower($req->rbaAccount?->account_name ?? '');

                if (str_starts_with($accCode, '1.2.1.1') || str_contains($accName, 'tanah')) {
                    $reqBelanja['tanah'] += $amount;
                } elseif (str_starts_with($accCode, '1.2.1.2') || str_contains($accName, 'alat') || str_contains($accName, 'mesin') || str_contains($accName, 'komputer')) {
                    $reqBelanja['peralatan_mesin'] += $amount;
                } elseif (str_starts_with($accCode, '1.2.1.3') || str_contains($accName, 'gedung') || str_contains($accName, 'bangunan')) {
                    $reqBelanja['gedung_bangunan'] += $amount;
                } elseif (str_starts_with($accCode, '1.2.1.4') || str_contains($accName, 'jalan') || str_contains($accName, 'irigasi') || str_contains($accName, 'jaringan')) {
                    $reqBelanja['jalan_irigasi'] += $amount;
                } elseif (str_starts_with($accCode, '1.2.1.5')) {
                    $reqBelanja['aset_tetap_lainnya'] += $amount;
                } else {
                    $reqBelanja['peralatan_mesin'] += $amount;
                }
            }
        }

        $expenseItems = $shift ? $shift->expenseItems()->get() : collect();
        $revenueItems = $shift ? $shift->revenueItems()->get() : collect();

        $rootRevenue = $revenueItems->firstWhere('item_code', '0');
        $catJasaLayanan = $revenueItems->firstWhere('item_code', '1');
        $catHibah = $revenueItems->firstWhere('item_code', '2');
        $catKerjasama = $revenueItems->firstWhere('item_code', '3');
        $catApbd = $revenueItems->firstWhere('item_code', '4');
        $catLainSah = $revenueItems->firstWhere('item_code', '5');

        $financialService = app(BludFinancialService::class);
        $targetCatTotals = $financialService->getTargetRevenueCategoryTotals($year, $shift);
        $realization = $financialService->getRealizationSummary($year);

        $rootExpense = $expenseItems->firstWhere('account_code', '1');

        $jasaAfter = $targetCatTotals['jasa_layanan'];
        $hibahAfter = $targetCatTotals['hibah'];
        $kerjasamaAfter = $targetCatTotals['hasil_kerjasama'];
        $apbdRevAfter = $targetCatTotals['apbd'];
        $lainSahAfter = $targetCatTotals['lain_lain_sah'];
        $totRevAfter = $targetCatTotals['total'];

        $totRevBefore = $isMurni
            ? $totRevAfter
            : ($rootRevenue && (float) $rootRevenue->before_amount > 0 ? (float) $rootRevenue->before_amount : $totRevAfter);
        $totRevDiff = $totRevAfter - $totRevBefore;

        $missing_accounts = [];
        $data_incomplete = false;

        if ($expenseItems->isNotEmpty()) {
            $expApbdRow = $expenseItems->firstWhere('account_code', '1.1.2') ?? $expenseItems->firstWhere('account_code', '1.1');
            $expOperasiRow = $expenseItems->firstWhere('account_code', '1.1');
            $expBarangJasaRow = $expenseItems->firstWhere('account_code', '1.1.2.1');
            $expPegawaiRow = $expenseItems->firstWhere('account_code', '1.1.1');
            $expModalRow = $expenseItems->firstWhere('account_code', '1.2');
            $expPeralatanRow = $expenseItems->firstWhere('account_code', '1.2.1.2');
            $expGedungRow = $expenseItems->firstWhere('account_code', '1.2.1.3');
            $expTanahRow = $expenseItems->firstWhere('account_code', '1.2.1.1');
            $expJalanRow = $expenseItems->firstWhere('account_code', '1.2.1.4');
            $expAsetTetapLainRow = $expenseItems->firstWhere('account_code', '1.2.1.5');
            $expAsetLainRow = $expenseItems->firstWhere('account_code', '1.2.1.6') ?? $expenseItems->firstWhere('account_code', '1.2.2');
            $expBungaRow = $expenseItems->firstWhere('account_code', '1.1.3');
            $expLainRow = $expenseItems->firstWhere('account_code', '1.1.4');

            if (! $isMurni) {
                if (! $expOperasiRow) {
                    $missing_accounts[] = '1.1';
                    $data_incomplete = true;
                }
                if (! $expBarangJasaRow) {
                    $missing_accounts[] = '1.1.2.1';
                    $data_incomplete = true;
                }
                if (! $expPegawaiRow) {
                    $missing_accounts[] = '1.1.1';
                    $data_incomplete = true;
                }
                if (! $expModalRow) {
                    $missing_accounts[] = '1.2';
                    $data_incomplete = true;
                }
                if (! $expPeralatanRow) {
                    $missing_accounts[] = '1.2.1.2';
                    $data_incomplete = true;
                }
                if (! $expGedungRow) {
                    $missing_accounts[] = '1.2.1.3';
                    $data_incomplete = true;
                }
                if (! $expTanahRow) {
                    $missing_accounts[] = '1.2.1.1';
                    $data_incomplete = true;
                }
                if (! $rootExpense) {
                    $missing_accounts[] = '1';
                    $data_incomplete = true;
                }
            }

            $leafExpItems = $expenseItems->reject(fn ($item) => RbaShift::isEffectiveHeaderItem($item, $expenseItems));
            $bApbdBefore = $isMurni
                ? (float) $leafExpItems->sum('after_apbd')
                : (float) $leafExpItems->sum('before_apbd');
            $bApbdAfter = (float) $leafExpItems->sum('after_apbd');

            $sumBlud = static function ($row, bool $useBefore): float {
                if (! $row) {
                    return 0.0;
                }

                return $useBefore
                    ? (float) ($row->before_jasa_layanan + $row->before_hasil_kerjasama + $row->before_lain_lain_sah + $row->before_silpa)
                    : (float) ($row->after_jasa_layanan + $row->after_hasil_kerjasama + $row->after_lain_lain_sah + $row->after_silpa);
            };

            $bOperasiBefore = $sumBlud($expOperasiRow, ! $isMurni);
            $bOperasiAfter = $sumBlud($expOperasiRow, false);

            $bBarangJasaBefore = $sumBlud($expBarangJasaRow, ! $isMurni);
            $bBarangJasaAfter = $sumBlud($expBarangJasaRow, false);

            $bPegawaiBefore = $sumBlud($expPegawaiRow, ! $isMurni);
            $bPegawaiAfter = $sumBlud($expPegawaiRow, false);

            $bModalBefore = $sumBlud($expModalRow, ! $isMurni);
            $bModalAfter = $sumBlud($expModalRow, false);

            $bTanahBefore = $sumBlud($expTanahRow, ! $isMurni);
            $bTanahAfter = $sumBlud($expTanahRow, false);

            $bPeralatanBefore = $sumBlud($expPeralatanRow, ! $isMurni);
            $bPeralatanAfter = $sumBlud($expPeralatanRow, false);

            $bGedungBefore = $sumBlud($expGedungRow, ! $isMurni);
            $bGedungAfter = $sumBlud($expGedungRow, false);

            $bJalanBefore = $sumBlud($expJalanRow, ! $isMurni);
            $bJalanAfter = $sumBlud($expJalanRow, false);

            $bAsetTetapLainBefore = $sumBlud($expAsetTetapLainRow, ! $isMurni);
            $bAsetTetapLainAfter = $sumBlud($expAsetTetapLainRow, false);

            $bAsetLainBefore = $sumBlud($expAsetLainRow, ! $isMurni);
            $bAsetLainAfter = $sumBlud($expAsetLainRow, false);

            $bBungaBefore = $sumBlud($expBungaRow, ! $isMurni);
            $bBungaAfter = $sumBlud($expBungaRow, false);

            $bLainBefore = $sumBlud($expLainRow, ! $isMurni);
            $bLainAfter = $sumBlud($expLainRow, false);

            $totExpBefore = $rootExpense ? (float) ($isMurni ? $rootExpense->after_total : $rootExpense->before_total) : (float) $leafExpItems->sum($isMurni ? 'after_total' : 'before_total');
            $totExpAfter = $rootExpense ? (float) $rootExpense->after_total : (float) $leafExpItems->sum('after_total');
        } else {
            // Fallback only when no RbaExpenseItem rows exist yet
            $bApbdAfter = $reqBelanja['apbd'];
            $bApbdBefore = $bApbdAfter;

            $bOperasiAfter = $reqBelanja['operasi_blud'];
            $bOperasiBefore = $bOperasiAfter;

            $bPegawaiAfter = $reqBelanja['pegawai'];
            $bPegawaiBefore = $bPegawaiAfter;

            $bBarangJasaAfter = $reqBelanja['barang_jasa'];
            $bBarangJasaBefore = $bBarangJasaAfter;

            $bBungaAfter = $reqBelanja['bunga'];
            $bBungaBefore = $bBungaAfter;

            $bLainAfter = $reqBelanja['lain_lain'];
            $bLainBefore = $bLainAfter;

            $bModalAfter = $reqBelanja['modal_blud'];
            $bModalBefore = $bModalAfter;

            $bTanahAfter = $reqBelanja['tanah'];
            $bTanahBefore = $bTanahAfter;

            $bPeralatanAfter = $reqBelanja['peralatan_mesin'];
            $bPeralatanBefore = $bPeralatanAfter;

            $bGedungAfter = $reqBelanja['gedung_bangunan'];
            $bGedungBefore = $bGedungAfter;

            $bJalanAfter = $reqBelanja['jalan_irigasi'];
            $bJalanBefore = $bJalanAfter;

            $bAsetTetapLainAfter = $reqBelanja['aset_tetap_lainnya'];
            $bAsetTetapLainBefore = $bAsetTetapLainAfter;

            $bAsetLainAfter = $reqBelanja['aset_lainnya'];
            $bAsetLainBefore = $bAsetLainAfter;

            $totExpAfter = $approvedReqTotal;
            $totExpBefore = $totExpAfter;
        }

        $totExpDiff = $totExpAfter - $totExpBefore;
        $surplusBefore = $totRevBefore - $totExpBefore;
        $surplusAfter = $totRevAfter - $totExpAfter;
        $surplusDiff = $surplusAfter - $surplusBefore;

        $penSilpa = (float) ($shift->penerimaan_silpa ?? 0);
        $penDivestasi = (float) ($shift->penerimaan_divestasi ?? 0);
        $penPinjaman = (float) ($shift->penerimaan_pinjaman ?? 0);
        $totPenerimaan = $penSilpa + $penDivestasi + $penPinjaman;

        $pengInvestasi = (float) ($shift->pengeluaran_investasi ?? 0);
        $pengPokokUtang = (float) ($shift->pengeluaran_pokok_utang ?? 0);
        $totPengeluaran = $pengInvestasi + $pengPokokUtang;

        $pembiayaanNetto = $totPenerimaan - $totPengeluaran;
        $silpaTahunBerkenaan = $surplusAfter + $pembiayaanNetto;

        // Perhitungan Selisih Keseimbangan Anggaran (Pendapatan + Penerimaan vs Belanja + Pengeluaran)
        $totalPendapatanDanPenerimaan = $totRevAfter + $totPenerimaan;
        $totalBelanjaDanPengeluaran = $totExpAfter + $totPengeluaran;
        $selisihKeseimbangan = $totalPendapatanDanPenerimaan - $totalBelanjaDanPengeluaran;
        $isBalanced = $selisihKeseimbangan >= 0;

        return [
            'data_incomplete' => $data_incomplete ?? false,
            'missing_accounts' => $missing_accounts ?? [],
            'keseimbangan' => [
                'total_pendapatan_dan_penerimaan' => $totalPendapatanDanPenerimaan,
                'total_belanja_dan_pengeluaran' => $totalBelanjaDanPengeluaran,
                'selisih' => $selisihKeseimbangan,
                'is_balanced' => $isBalanced,
                'status' => $isBalanced ? 'Berimbang' : 'Defisit Tanpa Pembiayaan',
                'silpa_tahun_berkenaan' => $silpaTahunBerkenaan,
            ],
            'pendapatan' => [
                'jasa_layanan' => [
                    'before' => $isMurni ? $jasaAfter : ($catJasaLayanan ? (float) $catJasaLayanan->before_amount : $jasaAfter),
                    'after' => $jasaAfter,
                    'diff' => $isMurni ? 0 : ($jasaAfter - ($catJasaLayanan ? (float) $catJasaLayanan->before_amount : $jasaAfter)),
                ],
                'hibah' => [
                    'before' => $isMurni ? $hibahAfter : ($catHibah ? (float) $catHibah->before_amount : 0),
                    'after' => $hibahAfter,
                    'diff' => $isMurni ? 0 : ($hibahAfter - ($catHibah ? (float) $catHibah->before_amount : 0)),
                ],
                'hasil_kerjasama' => [
                    'before' => $isMurni ? $kerjasamaAfter : ($catKerjasama ? (float) $catKerjasama->before_amount : $kerjasamaAfter),
                    'after' => $kerjasamaAfter,
                    'diff' => $isMurni ? 0 : ($kerjasamaAfter - ($catKerjasama ? (float) $catKerjasama->before_amount : $kerjasamaAfter)),
                ],
                'apbd' => [
                    'before' => $isMurni ? $apbdRevAfter : ($catApbd ? (float) $catApbd->before_amount : $apbdRevAfter),
                    'after' => $apbdRevAfter,
                    'diff' => $isMurni ? 0 : ($apbdRevAfter - ($catApbd ? (float) $catApbd->before_amount : $apbdRevAfter)),
                ],
                'lain_lain_sah' => [
                    'before' => $isMurni ? $lainSahAfter : ($catLainSah ? (float) $catLainSah->before_amount : $lainSahAfter),
                    'after' => $lainSahAfter,
                    'diff' => $isMurni ? 0 : ($lainSahAfter - ($catLainSah ? (float) $catLainSah->before_amount : $lainSahAfter)),
                ],
                'total' => [
                    'before' => $totRevBefore,
                    'after' => $totRevAfter,
                    'diff' => $totRevDiff,
                ],
            ],
            'belanja' => [
                'apbd' => [
                    'before' => $bApbdBefore,
                    'after' => $bApbdAfter,
                    'diff' => $bApbdAfter - $bApbdBefore,
                ],
                'operasi_blud' => [
                    'before' => $bOperasiBefore,
                    'after' => $bOperasiAfter,
                    'diff' => $bOperasiAfter - $bOperasiBefore,
                ],
                'pegawai' => [
                    'before' => $bPegawaiBefore,
                    'after' => $bPegawaiAfter,
                    'diff' => $bPegawaiAfter - $bPegawaiBefore,
                ],
                'barang_jasa_blud' => [
                    'before' => $bBarangJasaBefore,
                    'after' => $bBarangJasaAfter,
                    'diff' => $bBarangJasaAfter - $bBarangJasaBefore,
                ],
                'bunga' => [
                    'before' => $bBungaBefore,
                    'after' => $bBungaAfter,
                    'diff' => $bBungaAfter - $bBungaBefore,
                ],
                'lain_lain' => [
                    'before' => $bLainBefore,
                    'after' => $bLainAfter,
                    'diff' => $bLainAfter - $bLainBefore,
                ],
                'modal_blud' => [
                    'before' => $bModalBefore,
                    'after' => $bModalAfter,
                    'diff' => $bModalAfter - $bModalBefore,
                ],
                'tanah' => [
                    'before' => $bTanahBefore,
                    'after' => $bTanahAfter,
                    'diff' => $bTanahAfter - $bTanahBefore,
                ],
                'peralatan_mesin' => [
                    'before' => $bPeralatanBefore,
                    'after' => $bPeralatanAfter,
                    'diff' => $bPeralatanAfter - $bPeralatanBefore,
                ],
                'gedung_bangunan' => [
                    'before' => $bGedungBefore,
                    'after' => $bGedungAfter,
                    'diff' => $bGedungAfter - $bGedungBefore,
                ],
                'jalan_irigasi' => [
                    'before' => $bJalanBefore,
                    'after' => $bJalanAfter,
                    'diff' => $bJalanAfter - $bJalanBefore,
                ],
                'aset_tetap_lainnya' => [
                    'before' => $bAsetTetapLainBefore,
                    'after' => $bAsetTetapLainAfter,
                    'diff' => $bAsetTetapLainAfter - $bAsetTetapLainBefore,
                ],
                'aset_lainnya' => [
                    'before' => $bAsetLainBefore,
                    'after' => $bAsetLainAfter,
                    'diff' => $bAsetLainAfter - $bAsetLainBefore,
                ],
                'total' => [
                    'before' => $totExpBefore,
                    'after' => $totExpAfter,
                    'diff' => $totExpDiff,
                ],
            ],
            'surplus_defisit' => [
                'before' => $surplusBefore,
                'after' => $surplusAfter,
                'diff' => $surplusDiff,
            ],
            'pembiayaan' => [
                'silpa_sebelumnya' => $penSilpa,
                'divestasi' => $penDivestasi,
                'pinjaman' => $penPinjaman,
                'total_penerimaan' => $totPenerimaan,
                'investasi' => $pengInvestasi,
                'pokok_utang' => $pengPokokUtang,
                'total_pengeluaran' => $totPengeluaran,
                'netto' => $pembiayaanNetto,
                'silpa_tahun_berkenaan' => $silpaTahunBerkenaan,
            ],
            'realisasi_keuangan' => [
                'target_pendapatan' => $totRevAfter,
                'realisasi_pendapatan' => $realization['total_revenue'],
                'pagu_belanja' => $totExpAfter,
                'realisasi_belanja' => $realization['total_expense'],
                'surplus_defisit_realisasi' => $realization['surplus_deficit'],
                'is_surplus_realisasi' => $realization['is_surplus'],
                'target_source' => $targetCatTotals['source'],
            ],
        ];
    }
}
