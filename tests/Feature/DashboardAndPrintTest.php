<?php

namespace Tests\Feature;

use App\Models\Budget;
use App\Models\Division;
use App\Models\Item;
use App\Models\RbaAccount;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Revenue;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardAndPrintTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_dashboard_receives_analytics(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Division::create(['name' => 'IGD', 'division_code' => 'IGD-01']);

        $response = $this->actingAs($admin)->get(route('admin.dashboard'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Dashboard')
            ->has('total_users')
            ->has('total_divisions')
        );
    }

    public function test_divisi_dashboard_receives_analytics(): void
    {
        $division = Division::create(['name' => 'Farmasi', 'division_code' => 'FAR-01']);
        $user = User::factory()->create(['role' => 'divisi', 'division_id' => $division->id]);

        Requisition::create([
            'requisition_number' => 'REQ-TEST-001',
            'division_id' => $division->id,
            'user_id' => $user->id,
            'submission_date' => now(),
            'status' => 'Pending_Perencanaan',
        ]);

        $response = $this->actingAs($user)->get(route('divisi.dashboard'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Divisi/Dashboard')
            ->where('total_requests', 1)
            ->where('pending_requests', 1)
            ->where('approved_requests', 0)
        );
    }

    public function test_perencanaan_dashboard_receives_analytics(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);
        Item::create([
            'name' => 'Spuit 5cc',
            'item_code' => 'ITM-001',
            'specification' => 'Spuit 5ml terstandarisasi',
            'unit_type' => 'Box',
            'standard_price' => 25000,
        ]);

        $response = $this->actingAs($perencanaan)->get(route('perencanaan.dashboard'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Perencanaan/Dashboard')
            ->has('total_to_verify')
            ->where('total_items', 1)
        );
    }

    public function test_keuangan_dashboard_receives_analytics(): void
    {
        $keuangan = User::factory()->create(['role' => 'keuangan']);
        Budget::create([
            'account_code' => '5.1.02.01.01.0001',
            'account_name' => 'Belanja Medis Habis Pakai',
            'period_year' => 2026,
            'total_budget' => 10000000,
            'remaining_budget' => 8000000,
        ]);

        $response = $this->actingAs($keuangan)->get(route('keuangan.dashboard'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Keuangan/Dashboard')
            ->where('total_budgets', 1)
            ->where('total_budget_remaining', 8000000)
            ->missing('total_processed')
        );
    }

    public function test_requisition_print_page_renders(): void
    {
        $division = Division::create(['name' => 'Laboratorium', 'division_code' => 'LAB-01']);
        $user = User::factory()->create(['role' => 'divisi', 'division_id' => $division->id]);

        $item = Item::create([
            'name' => 'Tabung EDTA',
            'item_code' => 'ITM-002',
            'specification' => 'Tabung vacuum darah EDTA 3ml',
            'unit_type' => 'Pack',
            'standard_price' => 45000,
        ]);

        $requisition = Requisition::create([
            'requisition_number' => 'REQ-TEST-PRINT',
            'division_id' => $division->id,
            'user_id' => $user->id,
            'submission_date' => now(),
            'status' => Requisition::STATUS_DISETUJUI,
        ]);

        RequisitionDetail::create([
            'requisition_id' => $requisition->id,
            'item_id' => $item->id,
            'quantity_requested' => 2,
            'quantity_approved' => 2,
            'unit_price' => 45000,
            'subtotal' => 90000,
        ]);

        $response = $this->actingAs($user)->get(route('requisitions.print', $requisition->id));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Shared/PrintRequisition')
            ->has('requisition.division')
            ->has('requisition.requisition_details')
        );
    }

    public function test_dashboards_and_monitoring_do_not_double_count_or_truncate(): void
    {
        $year = (int) date('Y');
        $superAdmin = User::factory()->superAdmin()->create();
        $keuangan = User::factory()->create(['role' => 'keuangan']);
        $division = Division::create(['name' => 'Pelayanan', 'division_code' => 'PLY-01']);
        $divUser = User::factory()->create(['role' => 'divisi', 'division_id' => $division->id]);

        // Hierarchical accounts: root '1' + child '1.1' + leaf '1.1.1' (only root '1' = 100jt)
        RbaAccount::create([
            'account_code' => '1',
            'account_name' => 'BELANJA BLUD',
            'parent_code' => null,
            'is_header' => true,
            'level' => 1,
            'period_year' => $year,
            'year' => $year,
            'total_budget' => 100000000,
            'remaining_budget' => 89000000,
            'spent_budget' => 11000000,
        ]);
        RbaAccount::create([
            'account_code' => '1.1',
            'account_name' => 'BELANJA OPERASI',
            'parent_code' => '1',
            'is_header' => true,
            'level' => 2,
            'period_year' => $year,
            'year' => $year,
            'total_budget' => 100000000,
            'remaining_budget' => 89000000,
            'spent_budget' => 11000000,
        ]);
        $leaf = RbaAccount::create([
            'account_code' => '1.1.1',
            'account_name' => 'Belanja BHP Medis Leaf',
            'parent_code' => '1.1',
            'is_header' => false,
            'level' => 3,
            'period_year' => $year,
            'year' => $year,
            'total_budget' => 100000000,
            'remaining_budget' => 89000000,
            'spent_budget' => 11000000,
        ]);

        Revenue::create([
            'revenue_number' => 'REV-TEST-01',
            'source' => 'Poliklinik',
            'amount' => 50000000,
            'date' => "{$year}-06-15",
            'user_id' => $keuangan->id,
        ]);

        // Create 11 approved requisitions of 1jt each -> total = 11jt (more than limit(10) in Finance table)
        $item = Item::create([
            'rba_account_id' => $leaf->id,
            'name' => 'Alkohol Swab',
            'item_code' => 'ITM-TEST-LEAF',
            'specification' => 'Box 100',
            'unit_type' => 'Box',
            'standard_price' => 1000000,
        ]);

        for ($i = 1; $i <= 11; $i++) {
            $req = Requisition::create([
                'requisition_number' => "REQ-TRUNC-{$i}",
                'division_id' => $division->id,
                'user_id' => $divUser->id,
                'rba_account_id' => $leaf->id,
                'fiscal_year' => $year,
                'budget_year' => $year,
                'submission_date' => "{$year}-06-15",
                'status' => Requisition::STATUS_DISETUJUI,
                'total_estimated' => 1000000,
                'total_approved' => 1000000,
            ]);

            RequisitionDetail::create([
                'requisition_id' => $req->id,
                'item_id' => $item->id,
                'item_name' => $item->name,
                'quantity_requested' => 1,
                'quantity_approved' => 1,
                'unit_price' => 1000000,
                'subtotal' => 1000000,
            ]);
        }

        // 1. Super Admin Dashboard must report root sum 100jt (not 300jt) and full 11jt expense
        $this->actingAs($superAdmin)->get(route('superadmin.dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('kpi_perencanaan.total_pagu_murni', 100000000)
                ->where('kpi_keuangan.total_realisasi_belanja', 11000000)
                ->where('kpi_keuangan.surplus_defisit', 39000000)
            );

        // 2. Super Admin Monitoring RBA & Finance must report root sum 100jt and full 11jt disbursed (11 count)
        $this->actingAs($superAdmin)->get(route('superadmin.monitoring.rba'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('total_original', 100000000)
                ->where('total_allocated', 100000000)
            );

        $this->actingAs($superAdmin)->get(route('superadmin.monitoring.finance'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('total_dpa', 100000000)
                ->where('total_disbursed', 11000000)
                ->where('disbursed_count', 11)
                ->where('surplus_deficit', 39000000)
                ->has('disbursed_requisitions', 10)
            );

        // 3. Keuangan Dashboard top_budgets must exclude header nodes (only leaf shown)
        $this->actingAs($keuangan)->get(route('keuangan.dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('total_spent', 11000000)
                ->has('top_budgets', 1)
                ->where('top_budgets.0.full_name', 'Belanja BHP Medis Leaf')
            );
    }
}
