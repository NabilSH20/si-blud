<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\FiscalYear;
use App\Models\Item;
use App\Models\RbaAccount;
use App\Models\RbaExpenseItem;
use App\Models\RbaRevenueItem;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Revenue;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class P2CleanupAndHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        FiscalYear::create([
            'year' => 2026,
            'name' => 'Tahun Anggaran 2026',
            'is_active' => true,
            'is_default' => true,
            'is_locked' => false,
        ]);
    }

    public function test_nine_hardened_models_use_explicit_fillable_instead_of_unguarded(): void
    {
        $models = [
            User::class,
            Division::class,
            Unit::class,
            Item::class,
            RequisitionDetail::class,
            RbaShift::class,
            RbaExpenseItem::class,
            RbaRevenueItem::class,
            Revenue::class,
        ];

        foreach ($models as $modelClass) {
            $instance = new $modelClass();
            $this->assertNotEmpty($instance->getFillable(), "{$modelClass} must define explicit \$fillable attributes.");
        }
    }

    public function test_filter_root_accounts_prevents_double_counting_hierarchical_budgets(): void
    {
        $accounts = collect([
            new RbaAccount(['account_code' => '1', 'total_budget' => 100000]),
            new RbaAccount(['account_code' => '1.1', 'total_budget' => 60000]),
            new RbaAccount(['account_code' => '1.1.2.1', 'total_budget' => 60000]),
            new RbaAccount(['account_code' => '1.2', 'total_budget' => 40000]),
        ]);

        $roots = RbaAccount::filterRootAccounts($accounts);
        $this->assertCount(1, $roots);
        $this->assertEquals('1', $roots->first()->account_code);
        $this->assertEquals(100000, (float) $roots->sum('total_budget'));
    }

    public function test_sequential_document_numbers_do_not_collide_after_deletion(): void
    {
        $division = Division::create([
            'division_code' => 'MED',
            'name' => 'Medik',
            'group' => 'Pelayanan_Keperawatan',
        ]);
        $unit = Unit::create([
            'division_id' => $division->id,
            'unit_code' => 'IGD',
            'name' => 'IGD',
        ]);
        $divisi = User::factory()->create([
            'role' => 'divisi',
            'division_id' => $division->id,
            'unit_id' => $unit->id,
        ]);
        $keuangan = User::factory()->create(['role' => 'keuangan']);

        // Buat 2 requisition, hapus yang pertama, buat yang ke-3 -> tidak boleh bentrok
        for ($i = 0; $i < 2; $i++) {
            $this->actingAs($divisi)->post(route('requisitions.store'), [
                'budget_year' => 2026,
                'sub_kegiatan' => 'Pelayanan BLUD',
                'items' => [
                    ['is_new' => true, 'name' => "Barang {$i}", 'unit_type' => 'Box', 'unit_price' => 10000, 'quantity' => 1],
                ],
            ])->assertRedirect();
        }

        $firstReq = Requisition::orderBy('id')->firstOrFail();
        $firstReq->requisitionDetails()->delete();
        $firstReq->delete();

        $this->actingAs($divisi)->post(route('requisitions.store'), [
            'budget_year' => 2026,
            'sub_kegiatan' => 'Pelayanan BLUD',
            'items' => [
                ['is_new' => true, 'name' => 'Barang Ketiga', 'unit_type' => 'Box', 'unit_price' => 10000, 'quantity' => 1],
            ],
        ])->assertRedirect();

        $this->assertEquals(2, Requisition::count());
        $this->assertStringEndsWith('-0003', Requisition::latest('id')->firstOrFail()->requisition_number);

        // Buat 2 revenue, hapus yang pertama, buat yang ke-3 -> tidak boleh bentrok
        for ($i = 0; $i < 2; $i++) {
            $this->actingAs($keuangan)->post(route('revenues.store'), [
                'source' => 'Pendapatan Pelayanan Gawat Darurat',
                'amount' => 500000,
                'date' => '2026-06-15',
            ])->assertRedirect();
        }

        Revenue::orderBy('id')->firstOrFail()->delete();

        $this->actingAs($keuangan)->post(route('revenues.store'), [
            'source' => 'Pendapatan Pelayanan Gawat Darurat',
            'amount' => 750000,
            'date' => '2026-06-15',
        ])->assertRedirect();

        $this->assertEquals(2, Revenue::count());
        $this->assertEquals('REV-20260615-0003', Revenue::latest('id')->firstOrFail()->revenue_number);
    }
}
