<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class RbaAccount extends Model
{
    use HasFactory;

    protected $table = 'rba_accounts';

    protected $fillable = [
        'account_code',
        'parent_code',
        'account_name',
        'kategori_belanja',
        'sumber_dana',
        'period_year',
        'total_budget',
        'budget_after_revision',
        'remaining_budget',
        'spent_budget',
    ];

    protected function casts(): array
    {
        return [
            'period_year' => 'integer',
            'total_budget' => 'decimal:2',
            'budget_after_revision' => 'decimal:2',
            'remaining_budget' => 'decimal:2',
            'spent_budget' => 'decimal:2',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(Item::class, 'rba_account_id');
    }

    public function requisitions(): HasMany
    {
        return $this->hasMany(Requisition::class, 'rba_account_id');
    }

    protected $appends = [
        'kode_rekening',
        'uraian_rekening',
        'original_amount',
        'allocated_amount',
        'type',
    ];

    // Accessors for backward compatibility
    public function getKodeRekeningAttribute(): string
    {
        return (string) ($this->account_code ?? '');
    }

    public function getUraianRekeningAttribute(): string
    {
        return (string) ($this->account_name ?? '');
    }

    public function getOriginalAmountAttribute(): float
    {
        return (float) $this->total_budget;
    }

    public function getAllocatedAmountAttribute(): float
    {
        return (float) ($this->budget_after_revision !== null ? $this->budget_after_revision : $this->total_budget);
    }

    public function getTypeAttribute(): string
    {
        return strtolower($this->kategori_belanja ?: 'belanja');
    }

    /**
     * Resolve the RbaAccount for a specific target year based on an account ID or account instance.
     * If the account's period_year matches $targetYear, it returns that account.
     * If not, it looks for an RbaAccount with the same account_code and period_year = $targetYear.
     * If none exists for the target year, falls back to the original account.
     */
    public static function resolveForYear(int|string|RbaAccount|null $accountOrId, int $targetYear): ?RbaAccount
    {
        if (! $accountOrId) {
            return null;
        }

        $account = $accountOrId instanceof RbaAccount ? $accountOrId : static::find($accountOrId);
        if (! $account) {
            return null;
        }

        if ((int) $account->period_year === (int) $targetYear) {
            return $account;
        }

        $matchingYearAccount = static::where('account_code', $account->account_code)
            ->where('period_year', $targetYear)
            ->first();

        return $matchingYearAccount ?: $account;
    }

    /**
     * Compare two dot-delimited account codes numerically per segment so
     * "1.1.2.1.2" and "1.1.2.1.2.1" sort before "1.1.2.1.10".
     */
    public static function compareAccountCodes(?string $first, ?string $second): int
    {
        $partsA = explode('.', trim((string) ($first ?? '')));
        $partsB = explode('.', trim((string) ($second ?? '')));
        $maxLength = max(count($partsA), count($partsB));

        for ($i = 0; $i < $maxLength; $i++) {
            if (! isset($partsA[$i])) {
                return -1;
            }

            if (! isset($partsB[$i])) {
                return 1;
            }

            $segA = $partsA[$i];
            $segB = $partsB[$i];

            if (ctype_digit($segA) && ctype_digit($segB)) {
                $cmp = (int) $segA <=> (int) $segB;
            } else {
                $cmp = strnatcasecmp($segA, $segB);
            }

            if ($cmp !== 0) {
                return $cmp;
            }
        }

        return 0;
    }

    /**
     * Sort a collection of account models or associative arrays hierarchically by code.
     */
    public static function sortByCode(Collection $items, string $codeKey = 'account_code'): Collection
    {
        return $items
            ->sort(function (mixed $a, mixed $b) use ($codeKey): int {
                $codeA = is_array($a) ? ($a[$codeKey] ?? '') : ($a->{$codeKey} ?? '');
                $codeB = is_array($b) ? ($b[$codeKey] ?? '') : ($b->{$codeKey} ?? '');

                return static::compareAccountCodes((string) $codeA, (string) $codeB);
            })
            ->values();
    }

    /**
     * Filter a collection of accounts/rows down to root nodes in the result set to prevent double-counting.
     */
    public static function filterRootAccounts(Collection $items, string $codeKey = 'account_code'): Collection
    {
        $codes = $items->pluck($codeKey)->all();

        return $items->filter(function ($item) use ($codes, $codeKey) {
            $code = is_array($item) ? ($item[$codeKey] ?? '') : ($item->{$codeKey} ?? '');
            $parts = explode('.', (string) $code);
            $prefix = '';
            for ($i = 0; $i < count($parts) - 1; $i++) {
                $prefix .= ($i === 0 ? '' : '.').$parts[$i];
                if (in_array($prefix, $codes, true)) {
                    return false;
                }
            }

            return true;
        })->values();
    }

    /**
     * Filter a collection of RbaAccount records to effective spendable accounts
     * (leaf nodes or detail-level accounts whose sub-accounts carry zero allocation).
     */
    public static function filterEffectiveLeafAccounts(Collection $accounts): Collection
    {
        $parentCodes = $accounts->pluck('parent_code')->filter()->unique()->all();

        return $accounts->filter(function (RbaAccount $account) use ($accounts, $parentCodes) {
            if (! in_array($account->account_code, $parentCodes, true)) {
                return true;
            }

            $children = $accounts->where('parent_code', $account->account_code);
            $hasAllocatedChild = $children->contains(fn ($c) => abs((float) $c->total_budget) > 0.001);
            if ($hasAllocatedChild) {
                return false;
            }

            return (float) $account->total_budget > 0.001 || substr_count((string) $account->account_code, '.') >= 4;
        })->values();
    }

    /**
     * Synchronize spent_budget and remaining_budget on parent/header RbaAccount rows
     * for a given fiscal year by rolling up descendant leaf accounts bottom-up.
     */
    public static function syncHeaderRollupsForYear(int $year): void
    {
        $accounts = static::where('period_year', $year)->lockForUpdate()->get();
        if ($accounts->isEmpty()) {
            return;
        }

        $byCode = $accounts->keyBy('account_code');
        $childrenByParent = [];

        foreach ($accounts as $account) {
            $code = (string) $account->account_code;
            $parentCode = $account->parent_code;

            if (! $parentCode && str_contains($code, '.')) {
                $parentCode = substr($code, 0, strrpos($code, '.'));
            }

            if ($parentCode && $parentCode !== $code && $byCode->has($parentCode)) {
                $childrenByParent[$parentCode][] = $code;
            }
        }

        if (empty($childrenByParent)) {
            return;
        }

        // Process deepest header nodes first so grandparent rollups accumulate updated child totals
        $headerCodes = array_keys($childrenByParent);
        usort($headerCodes, fn (string $a, string $b) => substr_count($b, '.') <=> substr_count($a, '.'));

        // Preload any approved requisitions directly attached to header accounts (e.g., parent nodes with 0-budget sub-items)
        $headerIds = $headerCodes
            ? $accounts->whereIn('account_code', $headerCodes)->pluck('id')->all()
            : [];
        $directHeaderSpent = ! empty($headerIds)
            ? DB::table('requisition_details as rd')
                ->join('requisitions as r', 'r.id', '=', 'rd.requisition_id')
                ->where('r.status', Requisition::STATUS_DISETUJUI)
                ->whereIn('r.rba_account_id', $headerIds)
                ->where(function ($q) use ($year) {
                    $q->where('r.budget_year', $year)
                        ->orWhere(function ($sq) use ($year) {
                            $sq->whereNull('r.budget_year')->where('r.fiscal_year', $year);
                        });
                })
                ->selectRaw('r.rba_account_id as acc_id, SUM(rd.subtotal) as sum_spent')
                ->groupBy('r.rba_account_id')
                ->pluck('sum_spent', 'acc_id')
            : collect();

        foreach ($headerCodes as $headerCode) {
            $header = $byCode->get($headerCode);
            if (! $header) {
                continue;
            }

            $sumSpent = (float) ($directHeaderSpent[$header->id] ?? 0.0);
            foreach ($childrenByParent[$headerCode] as $childCode) {
                $child = $byCode->get($childCode);
                if ($child) {
                    $sumSpent += (float) $child->spent_budget;
                }
            }

            $totalBudget = (float) $header->total_budget;
            $newRemaining = max(0.0, $totalBudget - $sumSpent);

            if (abs((float) $header->spent_budget - $sumSpent) >= 0.01
                || abs((float) $header->remaining_budget - $newRemaining) >= 0.01) {
                $header->update([
                    'spent_budget' => $sumSpent,
                    'remaining_budget' => $newRemaining,
                ]);
            }
        }
    }
}
