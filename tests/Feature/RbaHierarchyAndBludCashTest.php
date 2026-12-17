<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Division;
use App\Models\FiscalYear;
use App\Models\RbaAccount;
use App\Models\RbaExpenseItem;
use App\Models\RbaRevenueItem;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Revenue;
use App\Models\Unit;
use App\Models\User;
use App\Services\BludFinancialService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RbaHierarchyAndBludCashTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        FiscalYear::create([
            'year' => 2027,
            'name' => 'Tahun Anggaran 2027',
            'is_active' => true,
            'is_default' => true,
            'is_locked' => false,
        ]);
    }

    public function test_detail_account_with_zero_children_is_not_zeroed_on_edit_and_sums_balance_cleanly(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $accRoot = RbaAccount::create([
            'account_code' => '1',
            'account_name' => 'BELANJA',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2027,
            'total_budget' => 5200000,
            'budget_after_revision' => 5200000,
            'remaining_budget' => 5200000,
        ]);
        $accOp = RbaAccount::create([
            'account_code' => '1.1',
            'parent_code' => '1',
            'account_name' => 'BELANJA OPERASI',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2027,
            'total_budget' => 5200000,
            'budget_after_revision' => 5200000,
            'remaining_budget' => 5200000,
        ]);
        $accBhp = RbaAccount::create([
            'account_code' => '1.1.1',
            'parent_code' => '1.1',
            'account_name' => 'BHP Medis',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2027,
            'total_budget' => 1000000,
            'budget_after_revision' => 1000000,
            'remaining_budget' => 1000000,
        ]);
        // Level 5 account with allocated budget while its level-6 children have 0 budget
        $accObat = RbaAccount::create([
            'account_code' => '1.1.2.1.2',
            'parent_code' => '1.1',
            'account_name' => 'Belanja obat-obatan',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2027,
            'total_budget' => 4200000,
            'budget_after_revision' => 4200000,
            'remaining_budget' => 4200000,
        ]);
        $accObatChild = RbaAccount::create([
            'account_code' => '1.1.2.1.2.1',
            'parent_code' => '1.1.2.1.2',
            'account_name' => 'Belanja obat generik',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2027,
            'total_budget' => 0,
            'budget_after_revision' => 0,
            'remaining_budget' => 0,
        ]);

        $shift = RbaShift::create([
            'year' => 2027,
            'shift_name' => 'Murni',
            'doc_title' => 'RBA MURNI 2027',
            'period_month' => 'Januari 2027',
            'status' => 'Aktif',
        ]);

        $expRoot = RbaExpenseItem::create([
            'rba_shift_id' => $shift->id, 'rba_account_id' => $accRoot->id,
            'account_code' => '1', 'account_name' => 'BELANJA', 'parent_code' => null, 'level' => 1, 'is_header' => true,
            'before_jasa_layanan' => 3640000, 'before_apbd' => 1560000, 'before_total' => 5200000,
            'after_jasa_layanan' => 3640000, 'after_apbd' => 1560000, 'after_total' => 5200000, 'order_index' => 1,
        ]);
        RbaExpenseItem::create([
            'rba_shift_id' => $shift->id, 'rba_account_id' => $accOp->id,
            'account_code' => '1.1', 'account_name' => 'BELANJA OPERASI', 'parent_code' => '1', 'level' => 2, 'is_header' => true,
            'before_jasa_layanan' => 3640000, 'before_apbd' => 1560000, 'before_total' => 5200000,
            'after_jasa_layanan' => 3640000, 'after_apbd' => 1560000, 'after_total' => 5200000, 'order_index' => 2,
        ]);
        $expBhp = RbaExpenseItem::create([
            'rba_shift_id' => $shift->id, 'rba_account_id' => $accBhp->id,
            'account_code' => '1.1.1', 'account_name' => 'BHP Medis', 'parent_code' => '1.1', 'level' => 3, 'is_header' => false,
            'before_jasa_layanan' => 700000, 'before_apbd' => 300000, 'before_total' => 1000000,
            'after_jasa_layanan' => 700000, 'after_apbd' => 300000, 'after_total' => 1000000, 'order_index' => 3,
        ]);
        $expObat = RbaExpenseItem::create([
            'rba_shift_id' => $shift->id, 'rba_account_id' => $accObat->id,
            'account_code' => '1.1.2.1.2', 'account_name' => 'Belanja obat-obatan', 'parent_code' => '1.1', 'level' => 5, 'is_header' => true,
            'before_jasa_layanan' => 2940000, 'before_apbd' => 1260000, 'before_total' => 4200000,
            'after_jasa_layanan' => 2940000, 'after_apbd' => 1260000, 'after_total' => 4200000, 'order_index' => 4,
        ]);
        RbaExpenseItem::create([
            'rba_shift_id' => $shift->id, 'rba_account_id' => $accObatChild->id,
            'account_code' => '1.1.2.1.2.1', 'account_name' => 'Belanja obat generik', 'parent_code' => '1.1.2.1.2', 'level' => 6, 'is_header' => false,
            'before_total' => 0, 'after_total' => 0, 'order_index' => 5,
        ]);

        RbaRevenueItem::create([
            'rba_shift_id' => $shift->id, 'item_code' => '0', 'item_name' => 'PENDAPATAN',
            'parent_code' => null, 'level' => 1, 'is_header' => true,
            'before_amount' => 10000000, 'after_amount' => 10000000, 'order_index' => 1,
        ]);
        RbaRevenueItem::create([
            'rba_shift_id' => $shift->id, 'item_code' => '1', 'item_name' => 'JASA LAYANAN',
            'parent_code' => '0', 'level' => 1, 'is_header' => true,
            'before_amount' => 5000000, 'after_amount' => 5000000, 'order_index' => 2,
        ]);
        RbaRevenueItem::create([
            'rba_shift_id' => $shift->id, 'item_code' => '4', 'item_name' => 'ANGGARAN PENDAPATAN BELANJA DAERAH (APBD)',
            'parent_code' => '0', 'level' => 1, 'is_header' => true,
            'before_amount' => 5000000, 'after_amount' => 5000000, 'order_index' => 3,
        ]);

        // Edit BHP Medis: header rollup must NOT zero out 1.1.2.1.2 (Rp 4.200.000)
        $this->actingAs($perencanaan)
            ->patch(route('perencanaan.rba.items.update', $expBhp->id), [
                'after_jasa_layanan' => 800000,
                'after_hasil_kerjasama' => 0,
                'after_lain_lain_sah' => 0,
                'after_silpa' => 0,
                'after_apbd' => 400000,
            ])
            ->assertRedirect();

        $this->assertEquals(4200000.0, (float) $expObat->fresh()->after_total);
        $this->assertEquals(5400000.0, (float) $expRoot->fresh()->after_total);

        // RbaController::index summary must show blud_after + apbd_after === total_after (no missing 4.2M)
        $this->actingAs($perencanaan)
            ->get(route('perencanaan.rba.index', ['year' => 2027, 'shift_id' => $shift->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.total_after', 5400000)
                ->where('summary.blud_after', 3740000)
                ->where('summary.apbd_after', 1660000)
                ->where('expense_items.3.is_effective_header', false)
            );

        // Perencanaan/ItemController filters out pure group headers ('1', '1.1') while preserving '1.1.2.1.2'
        $this->actingAs($perencanaan)
            ->get(route('items.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) {
                $codes = collect($page->toArray()['props']['rbaAccounts'])->pluck('account_code')->all();
                $this->assertNotContains('1', $codes);
                $this->assertNotContains('1.1', $codes);
                $this->assertContains('1.1.2.1.2', $codes);
            });
    }

    public function test_perencanaan_approval_shows_blud_cash_availability_and_enforces_soft_control_notes(): void
    {
        $division = Division::create(['division_code' => 'DIV-CASH', 'name' => 'Pelayanan Medik', 'group' => 'Pelayanan_Keperawatan']);
        $unit = Unit::create(['division_id' => $division->id, 'unit_code' => 'IGD-C', 'name' => 'IGD Cash Test']);
        $divisi = User::factory()->create(['role' => 'divisi', 'division_id' => $division->id, 'unit_id' => $unit->id]);
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $account = RbaAccount::create([
            'account_code' => '1.1.2.1.1',
            'account_name' => 'BHP Medis',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2027,
            'total_budget' => 50000000,
            'budget_after_revision' => 50000000,
            'remaining_budget' => 50000000,
            'spent_budget' => 0,
        ]);

        RbaShift::create([
            'year' => 2027,
            'shift_name' => 'Murni',
            'doc_title' => 'RBA MURNI 2027',
            'period_month' => 'Januari 2027',
            'status' => 'Aktif',
            'penerimaan_silpa' => 500000,
        ]);

        // Collected BLUD revenue = 1.000.000 + SiLPA 500.000 = 1.500.000 cash available
        Revenue::create([
            'revenue_number' => 'REV-20270101-0001',
            'source' => 'Pendapatan Pelayanan Gawat Darurat',
            'amount' => 1000000,
            'date' => '2027-01-10',
        ]);

        $summary = app(BludFinancialService::class)->getAvailableBludCashSummary(2027);
        $this->assertEquals(1500000.0, $summary['total_cash_inflow']);
        $this->assertEquals(1500000.0, $summary['available_blud_cash']);

        $req = Requisition::create([
            'requisition_number' => 'REQ-20270115-0001',
            'division_id' => $division->id,
            'unit_id' => $unit->id,
            'user_id' => $divisi->id,
            'rba_account_id' => $account->id,
            'sub_kegiatan' => 'Pelayanan IGD',
            'budget_year' => 2027,
            'fiscal_year' => 2027,
            'status' => 'Pending_Perencanaan',
            'submission_date' => '2027-01-15',
            'total_estimated' => 2500000,
        ]);
        $detail = RequisitionDetail::create([
            'requisition_id' => $req->id,
            'item_name' => 'Oksigen Medis',
            'unit_type' => 'Tabung',
            'quantity_requested' => 5,
            'unit_price' => 500000,
            'subtotal' => 2500000,
        ]);

        // Show page passes bludCashSummary
        $this->actingAs($perencanaan)
            ->get(route('perencanaan.requisitions.show', $req->id))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('bludCashSummary.available_blud_cash', 1500000)
            );

        // Attempting to approve 2.500.000 (> 1.500.000 available cash) WITHOUT notes fails (Opsi A)
        $this->actingAs($perencanaan)
            ->put(route('perencanaan.requisitions.update', $req->id), [
                'status' => 'Disetujui',
                'rba_account_id' => $account->id,
                'items' => [
                    ['id' => $detail->id, 'quantity_approved' => 5],
                ],
            ])
            ->assertSessionHasErrors('notes_perencanaan');

        // Approving WITH justification note succeeds (Opsi A soft control) and logs override metadata
        $this->actingAs($perencanaan)
            ->put(route('perencanaan.requisitions.update', $req->id), [
                'status' => 'Disetujui',
                'rba_account_id' => $account->id,
                'notes_perencanaan' => 'Disetujui mendesak sambil menunggu realisasi klaim BPJS Februari.',
                'items' => [
                    ['id' => $detail->id, 'quantity_approved' => 5],
                ],
            ])
            ->assertRedirect(route('perencanaan.requisitions.index'));

        $this->assertEquals('Disetujui', $req->fresh()->status);

        $approvalLog = ActivityLog::where('action', 'APPROVE_REQUISITION')->latest('id')->first();
        $this->assertTrue((bool) ($approvalLog->payload_after['cash_deficit_override'] ?? false));

        $summaryAfter = app(BludFinancialService::class)->getAvailableBludCashSummary(2027);
        $this->assertEquals(-1000000.0, $summaryAfter['available_blud_cash']);
    }
}
