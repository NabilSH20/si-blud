<?php

namespace Tests\Feature;

use App\Http\Controllers\Perencanaan\RbaController;
use App\Models\FiscalYear;
use App\Models\Item;
use App\Models\RbaAccount;
use App\Models\RbaExpenseItem;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\Revenue;
use App\Models\RevenueTarget;
use App\Models\User;
use App\Services\BludFinancialService;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SeederIntegrityTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_seeder_revenues_rba_hierarchy_items_and_requisitions_are_consistent(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(DemoSeeder::class);

        // 1. All seeded revenues must match canonical 2027 RevenueTarget source names
        $targetSources = RevenueTarget::where('fiscal_year', 2027)->pluck('source_name')->all();
        $revenues = Revenue::all();

        $this->assertCount(16, $revenues);
        foreach ($revenues as $revenue) {
            $this->assertContains(
                $revenue->source,
                $targetSources,
                "Revenue [{$revenue->revenue_number}] uses non-canonical source [{$revenue->source}]."
            );
        }

        // 2. RBA 2027 hierarchy roll-ups must be exact from Level 6 up to Root '1' (Murni BLUD Rp 32.96M)
        $accounts = RbaAccount::where('period_year', 2027)->get()->keyBy('account_code');

        $this->assertEquals(32960000000.00, (float) $accounts['1']->total_budget);
        $this->assertEquals(30460000000.00, (float) $accounts['1.1']->total_budget);
        $this->assertEquals(6000000000.00, (float) $accounts['1.1.1']->total_budget);
        $this->assertEquals(24460000000.00, (float) $accounts['1.1.2']->total_budget);
        $this->assertEquals(2500000000.00, (float) $accounts['1.2']->total_budget);
        $this->assertEquals(3700000000.00, (float) $accounts['1.1.2.1.2']->total_budget);
        $this->assertEquals(3400000000.00, (float) $accounts['1.1.2.1.17']->total_budget);
        $this->assertEquals(400000000.00, (float) $accounts['1.2.1.3']->total_budget);

        // 3. Active shift Murni 2027 must be Murni BLUD (APBD = 0) and Berimbang against RevenueTarget + SiLPA
        $activeShift = RbaShift::where('year', 2027)->where('status', 'Aktif')->firstOrFail();
        $rootExp = $activeShift->expenseItems()->where('account_code', '1')->firstOrFail();

        $this->assertEquals(31390000000.00, (float) $rootExp->after_jasa_layanan);
        $this->assertEquals(370000000.00, (float) $rootExp->after_hasil_kerjasama);
        $this->assertEquals(700000000.00, (float) $rootExp->after_lain_lain_sah);
        $this->assertEquals(500000000.00, (float) $rootExp->after_silpa);
        $this->assertEquals(0.00, (float) $rootExp->after_apbd);

        $ceiling = app(BludFinancialService::class)->getFundingCeilingSummary($activeShift);
        $this->assertTrue($ceiling['is_balanced']);
        $this->assertEqualsWithDelta(9887914.00, $ceiling['total_remaining'], 0.01);

        // 4. Every SSH item must point to an RBA account with positive budget
        $zeroBudgetItems = Item::with('rbaAccount')
            ->get()
            ->filter(fn (Item $item) => ! $item->rbaAccount || (float) $item->rbaAccount->total_budget <= 0);

        $this->assertCount(0, $zeroBudgetItems, 'Found SSH items pointing to zero-budget RBA accounts.');

        // 5. Every seeded requisition must point to a true leaf RbaAccount with positive budget
        $parentCodes = $accounts->pluck('parent_code')->filter()->unique()->all();
        $requisitions = Requisition::with('rbaAccount')->get();

        $this->assertGreaterThan(0, $requisitions->count());
        foreach ($requisitions as $req) {
            $this->assertNotNull($req->rbaAccount);
            $this->assertNotContains(
                $req->rbaAccount->account_code,
                $parentCodes,
                "Requisition [{$req->requisition_number}] points to header account [{$req->rbaAccount->account_code}]."
            );
            $this->assertGreaterThan(0.0, (float) $req->rbaAccount->total_budget);
        }

        // 6. Root '1' spent_budget must equal total approved requisitions in 2027
        $expectedSpent = (float) Requisition::where('fiscal_year', 2027)
            ->where('status', Requisition::STATUS_DISETUJUI)
            ->sum('total_approved');

        $this->assertEqualsWithDelta($expectedSpent, (float) $accounts['1']->spent_budget, 0.01);
    }

    public function test_rba_funding_ceilings_new_year_init_and_report_consistency(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(DemoSeeder::class);

        $perencanaan = User::where('role', 'perencanaan')->firstOrFail();
        $keuangan = User::where('role', 'keuangan')->firstOrFail();
        $activeShift = RbaShift::where('year', 2027)->where('status', 'Aktif')->firstOrFail();

        $itemBhp = RbaExpenseItem::where('rba_shift_id', $activeShift->id)
            ->where('account_code', '1.1.2.1.1')
            ->firstOrFail();

        // 1. updateItem rejects exceeding Jasa Layanan ceiling and rejects APBD > 0 in Murni BLUD mode
        $this->actingAs($perencanaan)
            ->patch(route('perencanaan.rba.items.update', $itemBhp->id), [
                'after_jasa_layanan' => (float) $itemBhp->after_jasa_layanan + 50000000,
                'after_hasil_kerjasama' => 0,
                'after_lain_lain_sah' => 0,
                'after_silpa' => 0,
                'after_apbd' => 1000000,
            ])
            ->assertSessionHasErrors(['after_jasa_layanan', 'after_apbd']);

        // 2. Opening a brand-new fiscal year (2028) initializes pagu at 0 and rejects > 0 allocation when target = 0
        FiscalYear::create([
            'year' => 2028,
            'name' => 'Tahun Anggaran 2028',
            'is_active' => true,
            'is_default' => false,
        ]);

        $this->actingAs($perencanaan)
            ->get(route('perencanaan.rba.index', ['year' => 2028]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.total_after', 0)
                ->where('revenue_summary.total_target_after', 0)
            );

        $shift2028 = RbaShift::where('year', 2028)->firstOrFail();
        $item2028Bhp = RbaExpenseItem::where('rba_shift_id', $shift2028->id)
            ->where('account_code', '1.1.2.1.1')
            ->firstOrFail();

        $this->actingAs($perencanaan)
            ->patch(route('perencanaan.rba.items.update', $item2028Bhp->id), [
                'after_jasa_layanan' => 1000000,
                'after_hasil_kerjasama' => 0,
                'after_lain_lain_sah' => 0,
                'after_silpa' => 0,
                'after_apbd' => 0,
            ])
            ->assertSessionHasErrors('after_jasa_layanan');

        // 3. Draft shift over ceiling cannot be activated via model or controller
        $draftOver = RbaShift::create([
            'year' => 2027,
            'shift_name' => 'Pergeseran Over',
            'doc_title' => 'RBA OVER',
            'period_month' => 'Mei 2027',
            'status' => 'Draft',
        ]);
        RbaExpenseItem::create([
            'rba_shift_id' => $draftOver->id,
            'account_code' => '1',
            'account_name' => 'BELANJA',
            'level' => 1,
            'is_header' => true,
            'after_jasa_layanan' => 50000000000,
            'after_total' => 50000000000,
        ]);
        RbaExpenseItem::create([
            'rba_shift_id' => $draftOver->id,
            'account_code' => '1.1.2.1.1',
            'account_name' => 'BHP Medis',
            'parent_code' => '1',
            'level' => 2,
            'is_header' => false,
            'after_jasa_layanan' => 50000000000,
            'after_total' => 50000000000,
        ]);

        try {
            $draftOver->activate();
            $this->fail('Expected ValidationException when activating shift over revenue ceiling.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('jasa_layanan', $e->errors());
        }

        $this->actingAs($perencanaan)
            ->patch(route('perencanaan.rba.activate', $draftOver->id))
            ->assertSessionHas('error');

        // 4. storeTarget forbids perencanaan (403), allows keuangan, warns when lowered below active pagu, and updateItem allows reduction
        $this->actingAs($perencanaan)
            ->post(route('revenues.targets.store'), [
                'fiscal_year' => 2027,
                'targets' => [['source_name' => 'Pendapatan Pelayanan Rawat Inap', 'target_yearly' => 1000000000]],
            ])
            ->assertForbidden();

        $this->actingAs($keuangan)
            ->post(route('revenues.targets.store'), [
                'fiscal_year' => 2027,
                'targets' => [['source_name' => 'Pendapatan Pelayanan Rawat Inap', 'target_yearly' => 10000000000]],
            ])
            ->assertRedirect()
            ->assertSessionHas('warning');

        $this->actingAs($perencanaan)
            ->patch(route('perencanaan.rba.items.update', $itemBhp->id), [
                'after_jasa_layanan' => 2000000000,
                'after_hasil_kerjasama' => 0,
                'after_lain_lain_sah' => 0,
                'after_silpa' => 0,
                'after_apbd' => 0,
            ])
            ->assertSessionHasNoErrors();

        // 5. ReportController Operasi filter excludes root '1' (30.46B - 600M reduced above = 29.86B)
        $this->actingAs($keuangan)
            ->get(route('reports.index', ['year' => 2027, 'kategori' => 'Operasi']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.total_initial', 29860000000)
            );

        // 6. buildRingkasanData uses BLUD-only sums for child rows under BELANJA OPERASI BLUD even if APBD > 0
        $shiftMixed = RbaShift::create([
            'year' => 2029,
            'shift_name' => 'Murni',
            'doc_title' => 'RBA 2029',
            'period_month' => 'Januari 2029',
            'status' => 'Aktif',
        ]);
        RbaExpenseItem::create([
            'rba_shift_id' => $shiftMixed->id, 'account_code' => '1', 'account_name' => 'BELANJA',
            'level' => 1, 'is_header' => true, 'after_jasa_layanan' => 700, 'after_apbd' => 300, 'after_total' => 1000,
        ]);
        RbaExpenseItem::create([
            'rba_shift_id' => $shiftMixed->id, 'account_code' => '1.1', 'account_name' => 'BELANJA OPERASI',
            'parent_code' => '1', 'level' => 2, 'is_header' => true, 'after_jasa_layanan' => 700, 'after_apbd' => 300, 'after_total' => 1000,
        ]);
        RbaExpenseItem::create([
            'rba_shift_id' => $shiftMixed->id, 'account_code' => '1.1.1', 'account_name' => 'Belanja Pegawai',
            'parent_code' => '1.1', 'level' => 3, 'is_header' => false, 'after_jasa_layanan' => 200, 'after_apbd' => 100, 'after_total' => 300,
        ]);
        RbaExpenseItem::create([
            'rba_shift_id' => $shiftMixed->id, 'account_code' => '1.1.2.1', 'account_name' => 'Belanja Barang dan Jasa',
            'parent_code' => '1.1', 'level' => 4, 'is_header' => false, 'after_jasa_layanan' => 500, 'after_apbd' => 200, 'after_total' => 700,
        ]);

        $ringkasan = app(RbaController::class)->buildRingkasanData($shiftMixed, 2029);
        $this->assertEquals(700.0, $ringkasan['belanja']['operasi_blud']['after']);
        $this->assertEquals(200.0, $ringkasan['belanja']['pegawai']['after']);
        $this->assertEquals(500.0, $ringkasan['belanja']['barang_jasa_blud']['after']);
        $this->assertEquals(300.0, $ringkasan['belanja']['apbd']['after']);
    }
}
