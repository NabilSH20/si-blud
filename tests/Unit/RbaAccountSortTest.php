<?php

namespace Tests\Unit;

use App\Models\RbaAccount;
use PHPUnit\Framework\TestCase;

class RbaAccountSortTest extends TestCase
{
    public function test_sort_by_code_orders_segments_numerically_and_hierarchically(): void
    {
        $items = collect([
            ['account_code' => '1.1.2.1.10'],
            ['account_code' => '1.1.2.1.2.1'],
            ['account_code' => '1.1.2.1.2'],
            ['account_code' => '1.1.2.1.1'],
            ['account_code' => '1.2'],
            ['account_code' => '1.1.2.1.9'],
            ['account_code' => '1.1'],
        ]);

        $sorted = RbaAccount::sortByCode($items)->pluck('account_code')->all();

        $this->assertSame([
            '1.1',
            '1.1.2.1.1',
            '1.1.2.1.2',
            '1.1.2.1.2.1',
            '1.1.2.1.9',
            '1.1.2.1.10',
            '1.2',
        ], $sorted);
    }
}
