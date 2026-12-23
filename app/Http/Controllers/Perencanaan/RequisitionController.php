<?php

namespace App\Http\Controllers\Perencanaan;

use App\Http\Controllers\Controller;
use App\Http\Middleware\CheckFiscalYearLock;
use App\Models\FiscalYear;
use App\Models\RbaAccount;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Unit;
use App\Services\AuditLogService;
use App\Services\BludFinancialService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RequisitionController extends Controller
{
    /**
     * Display a listing of requisitions for verification.
     * Orders by newest submitted requisition on top.
     */
    public function index(Request $request): Response
    {
        $activeYear = (int) session('active_year', function () {
            return class_exists(FiscalYear::class)
                ? FiscalYear::getDefaultYear()
                : (int) date('Y');
        });

        $selectedYear = $request->filled('budget_year')
            ? $request->budget_year
            : ($request->filled('fiscal_year') ? $request->fiscal_year : $activeYear);

        $query = Requisition::with(['division', 'unit', 'user', 'requisitionDetails.item', 'rbaAccount', 'verifiedByPerencanaan'])
            ->where(function ($q) use ($selectedYear, $request) {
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

        $requisitions = $query
            ->orderByDesc('id')
            ->get();

        $units = Unit::with('division:id,name')
            ->orderBy('name')
            ->get(['id', 'name', 'unit_code', 'division_id']);

        $bludCashSummary = app(BludFinancialService::class)->getAvailableBludCashSummary((int) $selectedYear);

        return Inertia::render('Perencanaan/Requisitions/Index', [
            'requisitions' => $requisitions,
            'units' => $units,
            'bludCashSummary' => $bludCashSummary,
            'selectedYear' => $selectedYear,
            'active_year' => $activeYear,
            'success' => session('success'),
            'error' => session('error'),
        ]);
    }

    /**
     * Display the specified requisition for verification.
     */
    public function show(string $id): Response
    {
        $requisition = Requisition::with(['division', 'unit', 'user', 'requisitionDetails.item', 'rbaAccount', 'verifiedByPerencanaan'])
            ->findOrFail($id);

        $year = (int) ($requisition->budget_year ?? $requisition->fiscal_year ?? session('active_year', date('Y')));

        $rawAccountId = $requisition->rba_account_id ?: $requisition->requisitionDetails->first(fn ($d) => ! empty($d->item?->rba_account_id))?->item?->rba_account_id;
        if ($rawAccountId) {
            $resolvedAcc = RbaAccount::resolveForYear($rawAccountId, $year);
            if ($resolvedAcc) {
                $requisition->setRelation('rbaAccount', $resolvedAcc);
                $requisition->rba_account_id = $resolvedAcc->id;
            }
        }

        $rbaList = RbaAccount::where('period_year', $year)
            ->orderBy('account_code')
            ->get();

        if ($rbaList->isEmpty()) {
            $rbaList = RbaAccount::orderBy('account_code')
                ->get()
                ->unique('account_code')
                ->values();
        }

        $rbaList = RbaAccount::sortByCode($rbaList);

        $rbaList->transform(function ($acc) {
            $acc->available_budget = (float) $acc->remaining_budget;

            return $acc;
        });

        $bludCashSummary = app(BludFinancialService::class)->getAvailableBludCashSummary($year);

        return Inertia::render('Perencanaan/Requisitions/Show', [
            'requisition' => $requisition,
            'rbaList' => $rbaList,
            'bludCashSummary' => $bludCashSummary,
        ]);
    }

    /**
     * Update the verification status and approved quantities.
     */
    public function update(Request $request, string $id): RedirectResponse
    {
        abort_unless(in_array(Auth::user()?->role, ['perencanaan', 'super_admin']), 403, 'Akses ditolak.');

        $requisition = Requisition::with(['requisitionDetails.item'])->findOrFail($id);
        $reqYear = (int) ($requisition->budget_year ?? $requisition->fiscal_year ?? FiscalYear::getDefaultYear());

        if ($lockedResponse = CheckFiscalYearLock::guardYear($request, $reqYear)) {
            return $lockedResponse;
        }

        if ($requisition->status !== Requisition::STATUS_PENDING_PERENCANAAN) {
            return back()->with('error', 'Usulan belanja ini sudah diverifikasi sebelumnya dan tidak dapat diproses ulang.');
        }

        $validated = $request->validate([
            'status' => ['required', 'string', 'in:Disetujui,Ditolak'],
            'rba_account_id' => ['nullable', 'exists:rba_accounts,id'],
            'notes_perencanaan' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.id' => ['required', 'exists:requisition_details,id'],
            'items.*.item_validation_status' => ['nullable', 'string', 'in:SAH,TIDAK_SAH'],
            'items.*.price_validation_status' => ['nullable', 'string', 'in:SAH,TIDAK_SAH'],
            'items.*.quantity_approved' => ['required', 'integer', 'min:0', function ($attribute, $value, $fail) use ($requisition) {
                $index = explode('.', $attribute)[1];
                $detailId = request()->input("items.{$index}.id");

                $detail = $requisition->requisitionDetails->firstWhere('id', $detailId);
                if ($detail && $value > $detail->quantity_requested) {
                    $fail("Jumlah disetujui tidak boleh melebihi jumlah diminta ({$detail->quantity_requested}).");
                }
            }],
        ], [
            'status.required' => 'Status verifikasi wajib dipilih.',
            'status.in' => 'Status verifikasi harus berupa Disetujui atau Ditolak.',
            'items.required' => 'Rincian barang wajib disertakan.',
            'items.*.quantity_approved.required' => 'Jumlah yang disetujui wajib diisi.',
            'items.*.quantity_approved.min' => 'Jumlah yang disetujui minimal 0.',
        ]);

        $chosenAccountId = ! empty($validated['rba_account_id'])
            ? $validated['rba_account_id']
            : ($requisition->rba_account_id ?: $requisition->requisitionDetails->first(fn ($d) => ! empty($d->item?->rba_account_id))?->item?->rba_account_id);
        $resolvedAccount = RbaAccount::resolveForYear($chosenAccountId, $reqYear);
        $targetAccountId = $resolvedAccount?->id;

        $resolvedItems = $this->resolveDetailVerificationOutcomes($requisition, $validated['items'], $validated['status']);
        $calculatedTotalApproved = 0;
        $cashSummary = app(BludFinancialService::class)->getAvailableBludCashSummary($reqYear);
        $cashExceeded = false;

        if ($validated['status'] === 'Disetujui') {
            $exceedsSSH = false;

            foreach ($resolvedItems as $resolved) {
                if ($resolved['exceeds_ssh'] && $resolved['quantity_approved'] > 0) {
                    $exceedsSSH = true;
                }
                $calculatedTotalApproved += $resolved['subtotal'];
            }

            if ($exceedsSSH && empty(trim((string) ($validated['notes_perencanaan'] ?? '')))) {
                throw ValidationException::withMessages([
                    'notes_perencanaan' => 'Terdapat item dengan harga pengajuan melebihi Standar Satuan Harga (SSH). Wajib mengisi catatan alasan persetujuan.',
                ]);
            }

            $cashExceeded = $calculatedTotalApproved > 0
                && (float) $calculatedTotalApproved > (float) $cashSummary['available_blud_cash'];

            if ($cashExceeded
                && ($cashSummary['total_cash_inflow'] > 0 || $request->boolean('enforce_cash_note'))
                && empty(trim((string) ($validated['notes_perencanaan'] ?? '')))
            ) {
                $formattedTotal = 'Rp '.number_format($calculatedTotalApproved, 0, ',', '.');
                $formattedCash = 'Rp '.number_format((float) $cashSummary['available_blud_cash'], 0, ',', '.');

                throw ValidationException::withMessages([
                    'notes_perencanaan' => "Nilai pengesahan ({$formattedTotal}) melampaui sisa Dana Kas BLUD yang sudah masuk saat ini ({$formattedCash}). Wajib mengisi catatan alasan persetujuan.",
                ]);
            }
        }

        $beforeSnapshot = [
            'status' => $requisition->status,
            'rba_account_id' => $requisition->rba_account_id,
            'total_estimated' => (float) $requisition->total_estimated,
            'total_approved' => (float) $requisition->total_approved,
        ];

        DB::transaction(function () use ($requisition, $validated, $resolvedItems, $targetAccountId, $calculatedTotalApproved) {
            $lockedRequisition = Requisition::whereKey($requisition->id)->lockForUpdate()->firstOrFail();
            if ($lockedRequisition->status !== Requisition::STATUS_PENDING_PERENCANAAN) {
                throw ValidationException::withMessages([
                    'status' => 'Usulan belanja ini sudah diverifikasi sebelumnya dan tidak dapat diproses ulang.',
                ]);
            }

            $lockedAccount = $targetAccountId
                ? RbaAccount::whereKey($targetAccountId)->lockForUpdate()->first()
                : null;

            if ($validated['status'] === 'Disetujui' && $lockedAccount) {
                $availableBudget = (float) $lockedAccount->remaining_budget;

                if ((float) $calculatedTotalApproved > $availableBudget) {
                    $formattedAvailable = 'Rp '.number_format(max(0, $availableBudget), 0, ',', '.');
                    $formattedTotal = 'Rp '.number_format($calculatedTotalApproved, 0, ',', '.');
                    throw ValidationException::withMessages([
                        'rba_account_id' => "Sisa pagu anggaran pada rekening [{$lockedAccount->account_code} - {$lockedAccount->account_name}] ({$formattedAvailable}) tidak mencukupi untuk menyetujui pengajuan sebesar {$formattedTotal}. Silakan lakukan penyesuaian melalui RBA Pergeseran.",
                    ]);
                }
            }

            $totalApproved = 0;

            foreach ($resolvedItems as $resolved) {
                /** @var RequisitionDetail $detail */
                $detail = $resolved['detail'];

                $detailUpdate = [
                    'quantity_approved' => $resolved['quantity_approved'],
                    'unit_price' => $resolved['effective_unit_price'],
                    'subtotal' => $resolved['subtotal'],
                    'exceeds_ssh' => $resolved['exceeds_ssh'],
                ];

                if ($resolved['new_item_validation_status'] !== null) {
                    $detailUpdate['item_validation_status'] = $resolved['new_item_validation_status'];
                }
                if ($resolved['new_price_validation_status'] !== null) {
                    $detailUpdate['price_validation_status'] = $resolved['new_price_validation_status'];
                }

                $detail->update($detailUpdate);

                // Sinkronkan validasi item baru & pembaruan harga ke master katalog items bila disahkan
                if ($validated['status'] === 'Disetujui' && $detail->item) {
                    $item = $detail->item;
                    $masterUpdates = [];

                    if ($resolved['is_new_item'] && $item->source === 'USULAN_UNIT') {
                        if ($resolved['new_item_validation_status'] === 'TIDAK_SAH') {
                            $masterUpdates['source'] = 'DITOLAK';
                        } elseif ($resolved['new_item_validation_status'] === 'SAH' || $resolved['quantity_approved'] > 0) {
                            $masterUpdates['source'] = 'STANDAR';
                        }
                    }

                    if ($resolved['is_price_updated']) {
                        if ($resolved['new_price_validation_status'] === 'SAH') {
                            $masterUpdates['standard_price'] = $resolved['effective_unit_price'];
                            $masterUpdates['pending_price'] = null;
                            $masterUpdates['price_status'] = 'NONE';
                            $masterUpdates['price_origin_unit_id'] = null;
                        } elseif ($resolved['new_price_validation_status'] === 'TIDAK_SAH') {
                            $hasOtherPendingPrice = RequisitionDetail::where('item_id', $item->id)
                                ->where('requisition_id', '!=', $lockedRequisition->id)
                                ->where('price_validation_status', 'PENDING')
                                ->whereHas('requisition', fn ($q) => $q->where('status', Requisition::STATUS_PENDING_PERENCANAAN))
                                ->exists();

                            if (! $hasOtherPendingPrice) {
                                $masterUpdates['pending_price'] = null;
                                $masterUpdates['price_status'] = 'NONE';
                                $masterUpdates['price_origin_unit_id'] = null;
                            }
                        }
                    }

                    if (! empty($masterUpdates)) {
                        $item->update($masterUpdates);
                    }
                }

                $totalApproved += $resolved['subtotal'];
            }

            // Update status usulan menjadi Disetujui (ACC Final) atau Ditolak
            $updateData = [
                'status' => $validated['status'],
                'total_approved' => $validated['status'] === 'Disetujui' ? $totalApproved : 0,
                'notes_perencanaan' => $validated['notes_perencanaan'] ?? null,
                'verified_by_perencanaan_id' => Auth::id(),
                'verified_perencanaan_at' => now(),
            ];

            if ($targetAccountId) {
                $updateData['rba_account_id'] = $targetAccountId;
                if ($lockedAccount) {
                    $updateData['jenis_belanja'] = in_array($lockedAccount->kategori_belanja, ['Modal']) ? 'Modal' : 'Operasi';
                }
            }

            $lockedRequisition->update($updateData);

            // Jika Disetujui, langsung mutasikan sisa pagu rekening belanja RBA
            if ($validated['status'] === 'Disetujui' && $lockedAccount && $totalApproved > 0) {
                $lockedAccount->remaining_budget = max(0, (float) $lockedAccount->remaining_budget - (float) $totalApproved);
                $lockedAccount->spent_budget = (float) $lockedAccount->spent_budget + (float) $totalApproved;
                $lockedAccount->save();

                RbaAccount::syncHeaderRollupsForYear((int) ($lockedAccount->period_year ?: $reqYear));
            }
        });

        $requisition->refresh();
        $isApproved = $validated['status'] === 'Disetujui';

        AuditLogService::log(
            'REQUISITIONS',
            $isApproved ? 'APPROVE_REQUISITION' : 'REJECT_REQUISITION',
            $isApproved
                ? "Tim Perencanaan menyetujui (ACC Final) usulan {$requisition->requisition_number} sebesar Rp ".number_format((float) $requisition->total_approved, 0, ',', '.')
                : "Tim Perencanaan menolak usulan {$requisition->requisition_number}",
            $beforeSnapshot,
            [
                'status' => $requisition->status,
                'rba_account_id' => $requisition->rba_account_id,
                'total_approved' => (float) $requisition->total_approved,
                'notes_perencanaan' => $requisition->notes_perencanaan,
                'available_blud_cash_before' => $cashSummary['available_blud_cash'],
                'cash_deficit_override' => $cashExceeded,
            ]
        );

        $message = $isApproved
            ? "Pengajuan {$requisition->requisition_number} berhasil disetujui (ACC Final) dan memotong pagu RBA belanja."
            : "Pengajuan {$requisition->requisition_number} telah ditolak.";

        if ($isApproved && $cashExceeded) {
            $formattedCash = 'Rp '.number_format((float) $cashSummary['available_blud_cash'], 0, ',', '.');
            $message .= " Catatan: nominal melebihi sisa kas BLUD terkumpul saat ini ({$formattedCash}).";
        }

        return redirect()->route('perencanaan.requisitions.index')
            ->with('success', $message);
    }

    /**
     * Resolve effective quantities, unit prices, SSH compliance, and item/price validation outcomes per detail row.
     */
    private function resolveDetailVerificationOutcomes(Requisition $requisition, array $submittedItems, string $overallStatus): array
    {
        $resolved = [];

        foreach ($submittedItems as $itemData) {
            /** @var RequisitionDetail|null $detail */
            $detail = $requisition->requisitionDetails->firstWhere('id', $itemData['id']);
            if (! $detail) {
                continue;
            }
            $detail->loadMissing('item');

            $isNewItem = (bool) ($detail->is_new_item || $detail->item?->source === 'USULAN_UNIT');
            $itemValidationInput = $itemData['item_validation_status'] ?? null;

            $qtyApproved = (int) $itemData['quantity_approved'];
            if ($isNewItem && $itemValidationInput === 'TIDAK_SAH') {
                $qtyApproved = 0;
            }

            $basePrice = $detail->original_unit_price !== null
                ? (float) $detail->original_unit_price
                : (float) ($detail->item?->standard_price ?? $detail->unit_price);

            $isPriceUpdated = (bool) (
                $detail->is_price_updated
                || (! $isNewItem && $detail->item && abs((float) $detail->unit_price - $basePrice) > 0.001)
            );
            $priceValidationInput = $itemData['price_validation_status'] ?? null;

            $effectiveUnitPrice = (float) $detail->unit_price;
            if ($isPriceUpdated && $priceValidationInput === 'TIDAK_SAH') {
                $effectiveUnitPrice = $basePrice;
            }

            $exceedsSsh = false;
            if (! ($isPriceUpdated && $priceValidationInput === 'TIDAK_SAH')) {
                $exceedsSsh = $detail->item && $effectiveUnitPrice > $basePrice;
            }

            $newItemValidationStatus = null;
            if ($isNewItem) {
                if ($itemValidationInput !== null) {
                    $newItemValidationStatus = $itemValidationInput;
                } elseif ($overallStatus === 'Disetujui') {
                    $newItemValidationStatus = $qtyApproved > 0 ? 'SAH' : 'TIDAK_SAH';
                }
            }

            $newPriceValidationStatus = null;
            if ($isPriceUpdated && $priceValidationInput !== null) {
                $newPriceValidationStatus = $priceValidationInput;
            }

            $resolved[] = [
                'detail' => $detail,
                'is_new_item' => $isNewItem,
                'is_price_updated' => $isPriceUpdated,
                'quantity_approved' => $qtyApproved,
                'effective_unit_price' => $effectiveUnitPrice,
                'subtotal' => $qtyApproved * $effectiveUnitPrice,
                'exceeds_ssh' => $exceedsSsh,
                'new_item_validation_status' => $newItemValidationStatus,
                'new_price_validation_status' => $newPriceValidationStatus,
            ];
        }

        return $resolved;
    }

    /**
     * Print the specified requisition.
     */
    public function print(int|string $id): Response
    {
        $requisition = Requisition::with([
            'division',
            'unit',
            'user',
            'requisitionDetails.item.rbaAccount',
            'rbaAccount',
            'verifiedByPerencanaan',
        ])->findOrFail($id);

        return Inertia::render('Shared/PrintRequisition', [
            'requisition' => $requisition,
        ]);
    }
}
