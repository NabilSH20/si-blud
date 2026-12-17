<?php

namespace App\Models;

use App\Services\BludFinancialService;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RbaShift extends Model
{
    use HasFactory;

    protected $fillable = [
        'year',
        'shift_name',
        'doc_title',
        'period_month',
        'penerimaan_silpa',
        'penerimaan_divestasi',
        'penerimaan_pinjaman',
        'pengeluaran_investasi',
        'pengeluaran_pokok_utang',
        'status',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'penerimaan_silpa' => 'decimal:2',
            'penerimaan_divestasi' => 'decimal:2',
            'penerimaan_pinjaman' => 'decimal:2',
            'pengeluaran_investasi' => 'decimal:2',
            'pengeluaran_pokok_utang' => 'decimal:2',
        ];
    }

    protected $appends = [
        'shift_number',
        'shift_date',
        'reference_document',
    ];

    public function getShiftNumberAttribute(): string
    {
        return $this->shift_name ?: (string) $this->id;
    }

    public function getShiftDateAttribute(): ?string
    {
        return $this->created_at?->format('Y-m-d');
    }

    public function getReferenceDocumentAttribute(): ?string
    {
        return $this->doc_title;
    }

    public function expenseItems(): HasMany
    {
        return $this->hasMany(RbaExpenseItem::class, 'rba_shift_id')->orderBy('order_index');
    }

    public function revenueItems(): HasMany
    {
        return $this->hasMany(RbaRevenueItem::class, 'rba_shift_id')->orderBy('order_index');
    }

    /**
     * Determine whether an expense item acts as a pure aggregation header
     * rather than an editable account with direct allocation.
     */
    public static function isEffectiveHeaderItem(RbaExpenseItem $item, Collection $allItems): bool
    {
        if (! $item->is_header) {
            return false;
        }

        $children = $allItems->where('parent_code', $item->account_code);
        if ($children->isEmpty()) {
            return false;
        }

        $hasAllocatedChild = $children->contains(
            fn ($c) => abs((float) $c->before_total) > 0.001 || abs((float) $c->after_total) > 0.001
        );

        if ($hasAllocatedChild) {
            return true;
        }

        $hasDirectAllocation = abs((float) $item->before_total) > 0.001 || abs((float) $item->after_total) > 0.001;

        return $item->level < 5 && ! $hasDirectAllocation;
    }

    /**
     * Activate this shift and synchronize leaf items to rba_accounts (Budgets).
     */
    public function activate(): void
    {
        DB::transaction(function () {
            $items = $this->expenseItems()->get();

            // Proteksi Defisit Pagu: pastikan tidak ada rekening aktif yang digeser di bawah realisasi belanja
            foreach ($items as $item) {
                if (static::isEffectiveHeaderItem($item, $items)) {
                    continue;
                }

                $account = RbaAccount::where('account_code', $item->account_code)
                    ->where('period_year', $this->year)
                    ->first();

                if ($account) {
                    $minRequired = (float) $account->spent_budget;

                    if ((float) $item->after_total < $minRequired) {
                        $formattedSpent = 'Rp '.number_format($account->spent_budget, 0, ',', '.');

                        throw ValidationException::withMessages([
                            'after_total' => "Pagu setelah pergeseran pada rekening [{$item->account_code} - {$item->account_name}] tidak boleh lebih kecil dari realisasi belanja yang telah disetujui ({$formattedSpent}).",
                        ]);
                    }
                }
            }

            app(BludFinancialService::class)->assertShiftWithinFundingCeilings($this);

            // Set all other shifts for the same year to Arsip
            static::where('year', $this->year)
                ->where('id', '!=', $this->id)
                ->update(['status' => 'Arsip']);

            $this->update(['status' => 'Aktif']);

            // Sync with rba_accounts for this specific period_year
            foreach ($items as $item) {
                // Find or create matching RbaAccount by account_code and period_year
                $account = RbaAccount::where('account_code', $item->account_code)
                    ->where('period_year', $this->year)
                    ->first();

                if ($account) {
                    $item->update(['rba_account_id' => $account->id]);
                    $account->update([
                        'parent_code' => $item->parent_code,
                        'total_budget' => $item->after_total,
                        'budget_after_revision' => $item->after_total,
                        'remaining_budget' => max(0, (float) $item->after_total - (float) $account->spent_budget),
                        'account_name' => $item->account_name,
                        'period_year' => $this->year,
                    ]);
                } else {
                    $kategori = str_starts_with($item->account_code, '1.2') ? 'Modal' : 'Operasi';
                    $sumber = ($item->after_apbd > 0 && $item->after_jasa_layanan == 0) ? 'APBD' : 'BLUD';

                    $newAccount = RbaAccount::create([
                        'account_code' => $item->account_code,
                        'parent_code' => $item->parent_code,
                        'account_name' => $item->account_name,
                        'kategori_belanja' => $kategori,
                        'sumber_dana' => $sumber,
                        'period_year' => $this->year,
                        'total_budget' => $item->after_total,
                        'budget_after_revision' => $item->after_total,
                        'remaining_budget' => $item->after_total,
                        'spent_budget' => 0,
                    ]);

                    $item->update(['rba_account_id' => $newAccount->id]);
                }
            }

            RbaAccount::syncHeaderRollupsForYear((int) $this->year);
        });
    }
}
