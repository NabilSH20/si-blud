<?php

namespace App\Http\Controllers\Divisi;

use App\Http\Controllers\Controller;
use App\Http\Middleware\CheckFiscalYearLock;
use App\Models\FiscalYear;
use App\Models\Item;
use App\Models\RbaAccount;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RequisitionController extends Controller
{
    /**
     * Helper to get RBA accounts scoped to given year with fallback.
     */
    private function getScopedRbaAccounts(int $year)
    {
        $accounts = RbaAccount::where('period_year', $year)
            ->where('sumber_dana', 'BLUD')
            ->orderBy('account_code')
            ->get([
                'id', 'account_code', 'account_name', 'kategori_belanja', 'parent_code', 'sumber_dana', 'total_budget', 'remaining_budget', 'period_year',
            ]);

        if ($accounts->isEmpty()) {
            $accounts = RbaAccount::where('sumber_dana', 'BLUD')
                ->orderBy('account_code')
                ->get([
                    'id', 'account_code', 'account_name', 'kategori_belanja', 'parent_code', 'sumber_dana', 'total_budget', 'remaining_budget', 'period_year',
                ])
                ->unique('account_code')
                ->values();
        }

        return RbaAccount::sortByCode($accounts);
    }

    /**
     * Display a listing of requisitions for the division.
     */
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $user->load(['division', 'unit']);

        $query = Requisition::with(['division', 'unit', 'user', 'requisitionDetails.item.rbaAccount', 'rbaAccount', 'verifiedByPerencanaan'])
            ->orderByDesc('id');

        // Isolasi data pengajuan per unit kerja staf yang login
        if ($user->unit_id) {
            $query->where('unit_id', $user->unit_id);
        } elseif ($user->division_id) {
            $query->where('division_id', $user->division_id);
        } else {
            $query->where('user_id', $user->id);
        }

        $activeYear = (int) session('active_year', function () {
            return class_exists(FiscalYear::class)
                ? FiscalYear::getDefaultYear()
                : (int) date('Y');
        });
        $selectedYear = $request->filled('budget_year')
            ? $request->budget_year
            : ($request->filled('fiscal_year') ? $request->fiscal_year : $activeYear);

        $query->where(function ($q) use ($selectedYear, $request) {
            if ($request->filled('budget_year')) {
                $q->where('budget_year', (int) $request->budget_year)
                    ->orWhere(function ($sq) use ($request) {
                        $sq->whereNull('budget_year')->where('fiscal_year', (int) $request->budget_year);
                    });
            } elseif ($request->filled('fiscal_year')) {
                $q->where('budget_year', (int) $request->fiscal_year)
                    ->orWhere(function ($sq) use ($request) {
                        $sq->whereNull('budget_year')->where('fiscal_year', (int) $request->fiscal_year);
                    });
            } else {
                $q->where('budget_year', $selectedYear)
                    ->orWhere(function ($sq) use ($selectedYear) {
                        $sq->whereNull('budget_year')->where('fiscal_year', $selectedYear);
                    });
            }
        });

        $requisitions = $query->get();

        // Data master belanja BLUD untuk Form Pop-Up Usulan (Create & Edit)
        $rbaAccounts = $this->getScopedRbaAccounts((int) $selectedYear);

        $items = Item::where('source', '!=', 'DITOLAK')
            ->orderBy('name')
            ->get([
                'id', 'rba_account_id', 'item_code', 'name', 'specification', 'unit_type', 'standard_price', 'source', 'origin_unit_id',
            ]);

        $subKegiatanOptions = [
            'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'Penyelenggaraan Tata Kelola dan Administrasi BLUD',
            'Pemeliharaan Sarana, Prasarana, dan Alat Kesehatan Rumah Sakit',
            'Peningkatan Kompetensi SDM, Pendidikan, Pelatihan & Akreditasi Rumah Sakit',
            'Pengadaan Sarana dan Prasarana Medis/Non-Medis (Belanja Modal)',
        ];

        return Inertia::render('Divisi/Requisitions/Index', [
            'requisitions' => $requisitions,
            'rbaAccounts' => $rbaAccounts,
            'items' => $items,
            'subKegiatanOptions' => $subKegiatanOptions,
            'defaultFiscalYear' => $activeYear,
            'userDivision' => $user->division,
            'userUnit' => $user->unit,
            'selectedJenis' => $request->boolean('create') ? 'ALL' : $request->query('jenis', 'ALL'),
            'selectedYear' => $selectedYear,
            'active_year' => $activeYear,
            'success' => session('success'),
            'error' => session('error'),
        ]);
    }

    /**
     * Store a newly created requisition in storage.
     */
    public function store(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        if (! $user->division_id || ! $user->unit_id) {
            return back()->withErrors([
                'division' => 'Akun Anda belum lengkap dikaitkan dengan Bidang dan Unit Kerja. Hubungi Administrator untuk mengatur Bidang & Unit Anda.',
            ]);
        }

        $validated = $this->validateRequisitionPayload($request);
        $targetBudgetYear = (int) ($validated['budget_year'] ?? $validated['fiscal_year'] ?? session('active_year', FiscalYear::getDefaultYear()));

        if ($lockedResponse = CheckFiscalYearLock::guardYear($request, $targetBudgetYear)) {
            return $lockedResponse;
        }

        $requisition = DB::transaction(function () use ($user, $validated, $targetBudgetYear) {
            // Generate unique requisition number: REQ-YYYYMMDD-XXXX
            $datePrefix = 'REQ-'.now()->format('Ymd').'-';
            $lastNumber = Requisition::where('requisition_number', 'like', $datePrefix.'%')
                ->lockForUpdate()
                ->orderByDesc('requisition_number')
                ->value('requisition_number');
            $nextSeq = $lastNumber ? ((int) substr($lastNumber, strlen($datePrefix))) + 1 : 1;
            $requisitionNumber = $datePrefix.str_pad($nextSeq, 4, '0', STR_PAD_LEFT);

            while (Requisition::where('requisition_number', $requisitionNumber)->exists()) {
                $nextSeq++;
                $requisitionNumber = $datePrefix.str_pad($nextSeq, 4, '0', STR_PAD_LEFT);
            }

            $inputFiscalYear = (int) ($validated['fiscal_year'] ?? $targetBudgetYear);
            $firstAccountId = ! empty($validated['rba_account_id'])
                ? RbaAccount::resolveForYear($validated['rba_account_id'], $targetBudgetYear)?->id
                : null;

            $summary = $this->processRequisitionItems(
                $validated['items'],
                $validated,
                $targetBudgetYear,
                (int) $user->unit_id,
                $firstAccountId
            );

            $requisition = Requisition::create([
                'requisition_number' => $requisitionNumber,
                'nomor_surat_unit' => $validated['nomor_surat_unit'] ?? null,
                'division_id' => $user->division_id,
                'unit_id' => $user->unit_id,
                'user_id' => $user->id,
                'rba_account_id' => $summary['firstAccountId'],
                'jenis_belanja' => $summary['overallJenis'],
                'sumber_dana' => 'BLUD',
                'program' => $validated['program'] ?? 'Program Peningkatan Pelayanan Kesehatan Pada BLUD',
                'kegiatan' => $validated['kegiatan'] ?? '1. Pelayanan Kesehatan',
                'sub_kegiatan' => $validated['sub_kegiatan'],
                'tolok_ukur_output' => $validated['tolok_ukur_output'] ?? null,
                'target_output' => $validated['target_output'] ?? '100%',
                'tolok_ukur_outcome' => $validated['tolok_ukur_outcome'] ?? null,
                'target_outcome' => $validated['target_outcome'] ?? '100%',
                'fiscal_year' => $inputFiscalYear,
                'budget_year' => $targetBudgetYear,
                'urgency_reason' => $validated['urgency_reason'] ?? null,
                'status' => 'Pending_Perencanaan',
                'submission_date' => today(),
                'total_operasional' => $summary['totalOperasional'],
                'total_modal' => $summary['totalModal'],
                'total_estimated' => $summary['totalEstimated'],
                'total_approved' => 0,
            ]);

            $this->persistRequisitionDetails($requisition, $summary['processedItems']);

            return $requisition;
        });

        AuditLogService::log(
            'REQUISITIONS',
            'CREATE_REQUISITION',
            "Unit mengajukan usulan belanja baru {$requisition->requisition_number} ({$requisition->sub_kegiatan})",
            null,
            [
                'requisition_id' => $requisition->id,
                'requisition_number' => $requisition->requisition_number,
                'budget_year' => $requisition->budget_year,
                'total_estimated' => (float) $requisition->total_estimated,
                'status' => $requisition->status,
            ]
        );

        return redirect()->route('requisitions.index')
            ->with('success', 'Pengajuan belanja SI-BLUD berhasil diajukan untuk perencanaan 1 tahun ke depan dan diteruskan ke Tim Perencanaan.');
    }

    /**
     * Update the specified requisition in storage.
     */
    public function update(Request $request, Requisition $requisition): RedirectResponse
    {
        $this->authorizeAccess($requisition);

        // Only allow update if status is Pending_Perencanaan or Ditolak (Revisi & Ajukan Ulang)
        if (! in_array($requisition->status, ['Pending_Perencanaan', 'Ditolak'])) {
            return back()->with('error', 'Usulan belanja tidak dapat diubah karena telah disetujui atau disahkan oleh Tim Perencanaan.');
        }

        $wasRejected = ($requisition->status === 'Ditolak');
        $beforeSnapshot = [
            'status' => $requisition->status,
            'budget_year' => $requisition->budget_year,
            'sub_kegiatan' => $requisition->sub_kegiatan,
            'total_estimated' => (float) $requisition->total_estimated,
        ];
        $validated = $this->validateRequisitionPayload($request);

        $existingYear = (int) ($requisition->budget_year ?? $requisition->fiscal_year ?? session('active_year', FiscalYear::getDefaultYear()));
        $targetBudgetYear = (int) ($validated['budget_year'] ?? $requisition->budget_year ?? $validated['fiscal_year'] ?? session('active_year', FiscalYear::getDefaultYear()));

        if ($lockedResponse = CheckFiscalYearLock::guardYear($request, $existingYear)) {
            return $lockedResponse;
        }
        if ($targetBudgetYear !== $existingYear) {
            if ($lockedResponse = CheckFiscalYearLock::guardYear($request, $targetBudgetYear)) {
                return $lockedResponse;
            }
        }

        $statusError = false;

        DB::transaction(function () use ($requisition, $validated, $request, $targetBudgetYear, &$statusError) {
            $lockedRequisition = Requisition::whereKey($requisition->id)->lockForUpdate()->firstOrFail();

            if (! in_array($lockedRequisition->status, ['Pending_Perencanaan', 'Ditolak'])) {
                $statusError = true;

                return;
            }

            $previousPendingPriceItemIds = $lockedRequisition->requisitionDetails()
                ->where('price_validation_status', 'PENDING')
                ->pluck('item_id')
                ->filter()
                ->map(fn ($id) => (int) $id)
                ->unique()
                ->values()
                ->all();

            $inputFiscalYear = (int) ($validated['fiscal_year'] ?? $lockedRequisition->fiscal_year ?? $targetBudgetYear);
            $firstAccountId = ! empty($validated['rba_account_id'])
                ? RbaAccount::resolveForYear($validated['rba_account_id'], $targetBudgetYear)?->id
                : RbaAccount::resolveForYear($lockedRequisition->rba_account_id, $targetBudgetYear)?->id;

            $unitId = (int) ($lockedRequisition->unit_id ?: $request->user()?->unit_id);

            $summary = $this->processRequisitionItems(
                $validated['items'],
                $validated,
                $targetBudgetYear,
                $unitId,
                $firstAccountId,
                $lockedRequisition->rba_account_id,
                $lockedRequisition->jenis_belanja,
                $lockedRequisition->id
            );

            $lockedRequisition->update([
                'nomor_surat_unit' => $validated['nomor_surat_unit'] ?? null,
                'rba_account_id' => $summary['firstAccountId'],
                'jenis_belanja' => $summary['overallJenis'],
                'sumber_dana' => 'BLUD',
                'program' => $validated['program'] ?? $lockedRequisition->program ?? 'Program Peningkatan Pelayanan Kesehatan Pada BLUD',
                'kegiatan' => $validated['kegiatan'] ?? $lockedRequisition->kegiatan ?? '1. Pelayanan Kesehatan',
                'sub_kegiatan' => $validated['sub_kegiatan'],
                'tolok_ukur_output' => $validated['tolok_ukur_output'] ?? $lockedRequisition->tolok_ukur_output,
                'target_output' => $validated['target_output'] ?? $lockedRequisition->target_output ?? '100%',
                'tolok_ukur_outcome' => $validated['tolok_ukur_outcome'] ?? $lockedRequisition->tolok_ukur_outcome,
                'target_outcome' => $validated['target_outcome'] ?? $lockedRequisition->target_outcome ?? '100%',
                'fiscal_year' => $inputFiscalYear,
                'budget_year' => $targetBudgetYear,
                'urgency_reason' => $validated['urgency_reason'] ?? null,
                'status' => 'Pending_Perencanaan',
                'total_approved' => 0,
                'total_operasional' => $summary['totalOperasional'],
                'total_modal' => $summary['totalModal'],
                'total_estimated' => $summary['totalEstimated'],
            ]);

            $lockedRequisition->requisitionDetails()->delete();
            $this->persistRequisitionDetails($lockedRequisition, $summary['processedItems']);

            $currentPendingPriceItemIds = collect($summary['processedItems'])
                ->filter(fn ($pItem) => ($pItem['price_validation_status'] ?? 'NONE') === 'PENDING')
                ->map(fn ($pItem) => (int) $pItem['item']->id)
                ->unique()
                ->values()
                ->all();

            $removedPendingPriceItemIds = array_values(array_diff($previousPendingPriceItemIds, $currentPendingPriceItemIds));
            $this->reconcilePendingItemPrices($removedPendingPriceItemIds);
        });

        if ($statusError) {
            return back()->with('error', 'Usulan belanja tidak dapat diubah karena telah disetujui atau disahkan oleh Tim Perencanaan.');
        }

        $requisition->refresh();

        AuditLogService::log(
            'REQUISITIONS',
            'UPDATE_REQUISITION',
            "Unit memperbarui usulan belanja {$requisition->requisition_number}".($wasRejected ? ' (revisi dari status Ditolak)' : ''),
            $beforeSnapshot,
            [
                'status' => $requisition->status,
                'budget_year' => $requisition->budget_year,
                'sub_kegiatan' => $requisition->sub_kegiatan,
                'total_estimated' => (float) $requisition->total_estimated,
            ]
        );

        $message = $wasRejected
            ? "Pengajuan {$requisition->requisition_number} berhasil direvisi dan diajukan ulang ke Tim Perencanaan."
            : "Usulan belanja {$requisition->requisition_number} berhasil diperbarui.";

        return redirect()->route('requisitions.index')
            ->with('success', $message);
    }

    /**
     * Validate request payload for storing or updating a unit requisition.
     */
    private function validateRequisitionPayload(Request $request): array
    {
        $validated = $request->validate([
            'rba_account_id' => ['nullable', Rule::exists('rba_accounts', 'id')->where('sumber_dana', 'BLUD')],
            'jenis_belanja' => ['nullable', 'string', 'in:Operasi,Modal,Campuran,Gabungan,Operasional'],
            'program' => ['nullable', 'string', 'max:255'],
            'kegiatan' => ['nullable', 'string', 'max:255'],
            'sub_kegiatan' => ['required', 'string', 'max:255'],
            'tolok_ukur_output' => ['nullable', 'string'],
            'target_output' => ['nullable', 'string', 'max:50'],
            'tolok_ukur_outcome' => ['nullable', 'string'],
            'target_outcome' => ['nullable', 'string', 'max:50'],
            'budget_year' => ['nullable', 'integer', 'min:2020', 'max:2050'],
            'fiscal_year' => ['nullable', 'integer', 'min:2020', 'max:2050'],
            'nomor_surat_unit' => ['nullable', 'string', 'max:255'],
            'urgency_reason' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.is_new' => ['nullable', 'boolean'],
            'items.*.item_id' => ['nullable'],
            'items.*.name' => ['nullable', 'string', 'max:255'],
            'items.*.unit_type' => ['nullable', 'string', 'max:255'],
            'items.*.specification' => ['nullable', 'string'],
            'items.*.unit_price' => ['nullable', 'numeric', 'min:0'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.jenis_belanja' => ['nullable', 'string', 'in:Operasi,Modal'],
            'items.*.rba_account_id' => ['nullable', Rule::exists('rba_accounts', 'id')->where('sumber_dana', 'BLUD')],
        ], [
            'sub_kegiatan.required' => 'Sub Kegiatan rumah sakit wajib diisi.',
            'items.required' => 'Daftar barang yang diajukan tidak boleh kosong.',
            'items.min' => 'Minimal ajukan satu barang dalam usulan belanja.',
            'items.*.quantity.required' => 'Jumlah barang wajib diisi.',
            'items.*.quantity.min' => 'Jumlah barang minimal 1 unit.',
        ]);

        foreach ($validated['items'] as $idx => $itemData) {
            $isNew = ! empty($itemData['is_new']) || empty($itemData['item_id']);
            if ($isNew) {
                if (empty(trim($itemData['name'] ?? ''))) {
                    throw ValidationException::withMessages([
                        "items.{$idx}.name" => 'Nama barang baru wajib diisi.',
                    ]);
                }
                if (empty(trim($itemData['unit_type'] ?? ''))) {
                    throw ValidationException::withMessages([
                        "items.{$idx}.unit_type" => 'Satuan barang baru wajib diisi.',
                    ]);
                }
            } elseif (! Item::where('id', $itemData['item_id'])->where('source', '!=', 'DITOLAK')->exists()) {
                throw ValidationException::withMessages([
                    "items.{$idx}.item_id" => 'Barang yang dipilih tidak valid atau telah ditolak dari katalog.',
                ]);
            }
        }

        return $validated;
    }

    /**
     * Resolve catalog/new items, track pending price updates without overwriting official catalog standard_price,
     * and calculate requisition subtotals.
     */
    private function processRequisitionItems(
        array $itemsData,
        array $validated,
        int $targetBudgetYear,
        int $unitId,
        ?int $firstAccountId,
        ?int $fallbackRequisitionAccountId = null,
        ?string $fallbackRequisitionJenis = null,
        ?int $excludeRequisitionId = null
    ): array {
        $processedItems = [];
        $totalOperasional = 0;
        $totalModal = 0;

        foreach ($itemsData as $itemData) {
            $isNewInput = ! empty($itemData['is_new']) || empty($itemData['item_id']);
            $qty = (int) $itemData['quantity'];
            $fallbackJenis = ($validated['jenis_belanja'] ?? $fallbackRequisitionJenis ?? 'Operasi') === 'Modal' ? 'Modal' : 'Operasi';

            if ($isNewInput) {
                $rawAccountId = $itemData['rba_account_id'] ?? $validated['rba_account_id'] ?? $fallbackRequisitionAccountId;
                $resolvedAcc = $rawAccountId ? RbaAccount::resolveForYear($rawAccountId, $targetBudgetYear) : null;
                $itemAccountId = $resolvedAcc?->id;

                if (! empty($itemData['jenis_belanja'])) {
                    $itemJenis = $itemData['jenis_belanja'] === 'Modal' ? 'Modal' : 'Operasi';
                } elseif ($resolvedAcc) {
                    $itemJenis = ($resolvedAcc->kategori_belanja === 'Modal' || str_starts_with((string) $resolvedAcc->account_code, '1.2'))
                        ? 'Modal'
                        : 'Operasi';
                } else {
                    $itemJenis = $fallbackJenis;
                }

                if (! $firstAccountId && $itemAccountId) {
                    $firstAccountId = $itemAccountId;
                }

                $itemName = trim($itemData['name'] ?? '');
                $unitType = trim($itemData['unit_type'] ?? 'Pcs') ?: 'Pcs';
                $spec = trim($itemData['specification'] ?? '') ?: null;
                $unitPrice = isset($itemData['unit_price']) && $itemData['unit_price'] !== '' ? (float) $itemData['unit_price'] : 0;

                $existingItem = ! empty($itemData['item_id']) ? Item::find($itemData['item_id']) : null;
                $canMutateExistingUnitItem = $existingItem
                    && $existingItem->source === 'USULAN_UNIT'
                    && (int) $existingItem->origin_unit_id === $unitId
                    && ! RequisitionDetail::where('item_id', $existingItem->id)
                        ->when($excludeRequisitionId, fn ($q) => $q->where('requisition_id', '!=', $excludeRequisitionId))
                        ->whereHas('requisition', fn ($q) => $q->where('unit_id', '!=', $unitId))
                        ->exists();

                if ($canMutateExistingUnitItem) {
                    $existingItem->update([
                        'rba_account_id' => $itemAccountId ?: $existingItem->rba_account_id,
                        'name' => $itemName ?: $existingItem->name,
                        'specification' => $spec ?? $existingItem->specification,
                        'unit_type' => $unitType,
                        'standard_price' => $unitPrice,
                    ]);
                    $item = $existingItem;
                } else {
                    $queryItem = Item::where('source', '!=', 'DITOLAK')->where('name', $itemName);
                    if ($itemAccountId) {
                        $queryItem->where('rba_account_id', $itemAccountId);
                    }
                    $item = $queryItem->first();

                    if ($item) {
                        if ($item->source === 'USULAN_UNIT' && (int) $item->origin_unit_id === $unitId && $unitPrice > 0 && (float) $item->standard_price !== $unitPrice) {
                            $item->update(['standard_price' => $unitPrice]);
                        }
                    } else {
                        $item = Item::create([
                            'rba_account_id' => $itemAccountId,
                            'item_code' => Item::generateNextItemCode(),
                            'name' => $itemName,
                            'specification' => $spec,
                            'unit_type' => $unitType,
                            'standard_price' => $unitPrice,
                            'source' => 'USULAN_UNIT',
                            'origin_unit_id' => $unitId ?: null,
                        ]);
                    }
                }

                $isNewDetail = ($item->source !== 'STANDAR');
                $itemValidationStatus = $isNewDetail ? 'PENDING' : 'SAH';
                $originalUnitPrice = $isNewDetail ? null : (float) $item->standard_price;
                $isPriceUpdated = ! $isNewDetail && abs($unitPrice - (float) $item->standard_price) > 0.001;
                $priceValidationStatus = $isPriceUpdated ? 'PENDING' : 'NONE';

                if ($isPriceUpdated && $item->source === 'STANDAR') {
                    $item->update([
                        'pending_price' => $unitPrice,
                        'price_status' => 'PENDING',
                        'price_origin_unit_id' => $unitId ?: null,
                    ]);
                }
            } else {
                $item = Item::with('rbaAccount')->findOrFail($itemData['item_id']);
                $rawAccountId = $itemData['rba_account_id'] ?? $item->rba_account_id ?? $validated['rba_account_id'] ?? $fallbackRequisitionAccountId;
                $resolvedAcc = $rawAccountId ? RbaAccount::resolveForYear($rawAccountId, $targetBudgetYear) : null;
                $itemAccountId = $resolvedAcc?->id;

                if (! empty($itemData['jenis_belanja'])) {
                    $itemJenis = $itemData['jenis_belanja'] === 'Modal' ? 'Modal' : 'Operasi';
                } elseif ($resolvedAcc) {
                    $itemJenis = ($resolvedAcc->kategori_belanja === 'Modal' || str_starts_with((string) $resolvedAcc->account_code, '1.2'))
                        ? 'Modal'
                        : 'Operasi';
                } elseif ($item->rbaAccount) {
                    $itemJenis = ($item->rbaAccount->kategori_belanja === 'Modal' || str_starts_with((string) $item->rbaAccount->account_code, '1.2'))
                        ? 'Modal'
                        : 'Operasi';
                } else {
                    $itemJenis = $fallbackJenis;
                }

                if (! $firstAccountId && $itemAccountId) {
                    $firstAccountId = $itemAccountId;
                }

                $baseStandardPrice = (float) $item->standard_price;
                $unitPrice = isset($itemData['unit_price']) && $itemData['unit_price'] !== '' ? (float) $itemData['unit_price'] : $baseStandardPrice;
                $unitType = trim($itemData['unit_type'] ?? '') ?: $item->unit_type;
                $spec = trim($itemData['specification'] ?? '') ?: $item->specification;

                $isNewDetail = ($item->source === 'USULAN_UNIT');
                $itemValidationStatus = $isNewDetail ? 'PENDING' : null;
                $originalUnitPrice = $baseStandardPrice;
                $isPriceUpdated = ! $isNewDetail && abs($unitPrice - $baseStandardPrice) > 0.001;
                $priceValidationStatus = $isPriceUpdated ? 'PENDING' : 'NONE';

                // Catat usulan perubahan harga sebagai pending untuk divalidasi Perencanaan
                // tanpa langsung menimpa standard_price katalog resmi.
                if ($isPriceUpdated) {
                    $item->update([
                        'pending_price' => $unitPrice,
                        'price_status' => 'PENDING',
                        'price_origin_unit_id' => $unitId ?: null,
                    ]);
                } elseif ($item->price_status === 'PENDING' && abs($unitPrice - $baseStandardPrice) <= 0.001) {
                    $hasOtherPendingPrice = RequisitionDetail::where('item_id', $item->id)
                        ->when($excludeRequisitionId, fn ($q) => $q->where('requisition_id', '!=', $excludeRequisitionId))
                        ->where('price_validation_status', 'PENDING')
                        ->whereHas('requisition', fn ($q) => $q->where('status', 'Pending_Perencanaan'))
                        ->exists();

                    if (! $hasOtherPendingPrice) {
                        $item->update([
                            'pending_price' => null,
                            'price_status' => 'NONE',
                            'price_origin_unit_id' => null,
                        ]);
                    }
                }
            }

            $subtotal = $qty * $unitPrice;
            if ($itemJenis === 'Modal') {
                $totalModal += $subtotal;
            } else {
                $totalOperasional += $subtotal;
            }

            $processedItems[] = [
                'item' => $item,
                'unit_type' => $unitType,
                'specification' => $spec,
                'quantity' => $qty,
                'unit_price' => $unitPrice,
                'original_unit_price' => $originalUnitPrice,
                'is_new_item' => $isNewDetail,
                'item_validation_status' => $itemValidationStatus,
                'is_price_updated' => $isPriceUpdated,
                'price_validation_status' => $priceValidationStatus,
                'subtotal' => $subtotal,
            ];
        }

        $totalEstimated = $totalOperasional + $totalModal;
        if ($totalOperasional > 0 && $totalModal > 0) {
            $overallJenis = 'Campuran';
        } elseif ($totalModal > 0) {
            $overallJenis = 'Modal';
        } else {
            $overallJenis = 'Operasi';
        }

        return [
            'firstAccountId' => $firstAccountId,
            'overallJenis' => $overallJenis,
            'totalOperasional' => $totalOperasional,
            'totalModal' => $totalModal,
            'totalEstimated' => $totalEstimated,
            'processedItems' => $processedItems,
        ];
    }

    /**
     * Persist processed requisition detail rows.
     */
    private function persistRequisitionDetails(Requisition $requisition, array $processedItems): void
    {
        foreach ($processedItems as $pItem) {
            /** @var Item $item */
            $item = $pItem['item'];
            RequisitionDetail::create([
                'requisition_id' => $requisition->id,
                'item_id' => $item->id,
                'item_name' => $item->name,
                'unit_type' => $pItem['unit_type'] ?? $item->unit_type,
                'specification' => $pItem['specification'] ?? $item->specification,
                'is_new_item' => $pItem['is_new_item'],
                'item_validation_status' => $pItem['item_validation_status'],
                'quantity_requested' => $pItem['quantity'],
                'quantity_approved' => null,
                'unit_price' => $pItem['unit_price'],
                'original_unit_price' => $pItem['original_unit_price'],
                'is_price_updated' => $pItem['is_price_updated'],
                'price_validation_status' => $pItem['price_validation_status'],
                'subtotal' => $pItem['subtotal'],
            ]);
        }
    }

    /**
     * Reconcile or clear orphan pending price state on master items after requisition edit/delete.
     */
    private function reconcilePendingItemPrices(array $itemIds): void
    {
        $uniqueIds = array_values(array_unique(array_filter(array_map('intval', $itemIds))));

        foreach ($uniqueIds as $itemId) {
            $item = Item::whereKey($itemId)->lockForUpdate()->first();
            if (! $item || $item->price_status !== 'PENDING') {
                continue;
            }

            $latestPendingDetail = RequisitionDetail::with('requisition:id,unit_id,status')
                ->where('item_id', $itemId)
                ->where('price_validation_status', 'PENDING')
                ->whereHas('requisition', fn ($q) => $q->where('status', 'Pending_Perencanaan'))
                ->latest('id')
                ->first();

            if ($latestPendingDetail) {
                $item->update([
                    'pending_price' => (float) $latestPendingDetail->unit_price,
                    'price_status' => 'PENDING',
                    'price_origin_unit_id' => $latestPendingDetail->requisition?->unit_id,
                ]);
            } else {
                $item->update([
                    'pending_price' => null,
                    'price_status' => 'NONE',
                    'price_origin_unit_id' => null,
                ]);
            }
        }
    }

    /**
     * Display the specified requisition.
     */
    public function show(Requisition $requisition): Response
    {
        $this->authorizeAccess($requisition);
        $requisition->load(['division', 'unit', 'user', 'requisitionDetails.item.rbaAccount', 'rbaAccount', 'verifiedByPerencanaan']);

        return Inertia::render('Divisi/Requisitions/Show', [
            'requisition' => $requisition,
        ]);
    }

    /**
     * Print the specified requisition.
     */
    public function print(int|string $id): Response
    {
        $requisition = Requisition::with(['division', 'unit', 'user', 'requisitionDetails.item.rbaAccount', 'rbaAccount', 'verifiedByPerencanaan'])->findOrFail($id);
        $this->authorizeAccess($requisition);

        return Inertia::render('Shared/PrintRequisition', [
            'requisition' => $requisition,
        ]);
    }

    /**
     * Remove the specified requisition from storage.
     */
    public function destroy(Request $request, Requisition $requisition): RedirectResponse
    {
        $this->authorizeAccess($requisition);

        $reqYear = (int) ($requisition->budget_year ?? $requisition->fiscal_year ?? session('active_year', FiscalYear::getDefaultYear()));
        if ($lockedResponse = CheckFiscalYearLock::guardYear($request, $reqYear)) {
            return $lockedResponse;
        }

        // Hanya usulan dengan status Pending_Perencanaan atau Ditolak yang boleh dihapus oleh unit
        if (! in_array($requisition->status, ['Pending_Perencanaan', 'Ditolak'])) {
            return back()->with('error', 'Usulan belanja yang sedang diproses atau sudah disetujui tidak dapat dihapus.');
        }

        $beforeSnapshot = [
            'requisition_id' => $requisition->id,
            'requisition_number' => $requisition->requisition_number,
            'status' => $requisition->status,
            'budget_year' => $requisition->budget_year,
            'total_estimated' => (float) $requisition->total_estimated,
        ];

        $statusError = false;

        DB::transaction(function () use ($requisition, &$statusError) {
            $lockedRequisition = Requisition::whereKey($requisition->id)->lockForUpdate()->firstOrFail();

            if (! in_array($lockedRequisition->status, ['Pending_Perencanaan', 'Ditolak'])) {
                $statusError = true;

                return;
            }

            $pendingPriceItemIds = $lockedRequisition->requisitionDetails()
                ->where('price_validation_status', 'PENDING')
                ->pluck('item_id')
                ->filter()
                ->map(fn ($id) => (int) $id)
                ->unique()
                ->values()
                ->all();

            $lockedRequisition->requisitionDetails()->delete();
            $lockedRequisition->delete();

            $this->reconcilePendingItemPrices($pendingPriceItemIds);
        });

        if ($statusError) {
            return back()->with('error', 'Usulan belanja yang sedang diproses atau sudah disetujui tidak dapat dihapus.');
        }

        AuditLogService::log(
            'REQUISITIONS',
            'DELETE_REQUISITION',
            "Unit menghapus usulan belanja {$beforeSnapshot['requisition_number']}",
            $beforeSnapshot
        );

        return redirect()->route('requisitions.index')
            ->with('success', 'Usulan belanja berhasil dihapus.');
    }

    /**
     * Authorize access to the specified requisition.
     */
    private function authorizeAccess(Requisition $requisition): void
    {
        /** @var User $user */
        $user = Auth::user();

        // 1. Role pengawas dan verifikator memiliki izin sah meninjau dan mencetak seluruh berkas usulan belanja
        if (in_array($user->role, ['super_admin', 'admin', 'perencanaan', 'keuangan'])) {
            return;
        }

        // 2. Isolasi akses untuk pengguna unit/divisi operasional
        if ($user->unit_id && (int) $requisition->unit_id !== (int) $user->unit_id) {
            abort(403, 'Anda tidak memiliki akses ke usulan belanja ini.');
        } elseif (! $user->unit_id && $user->division_id && (int) $requisition->division_id !== (int) $user->division_id) {
            abort(403, 'Anda tidak memiliki akses ke usulan belanja ini.');
        } elseif (! $user->unit_id && ! $user->division_id && (int) $requisition->user_id !== (int) $user->id) {
            abort(403, 'Anda tidak memiliki akses ke usulan belanja ini.');
        }
    }
}
