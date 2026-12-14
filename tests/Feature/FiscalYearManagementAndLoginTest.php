<?php

namespace Tests\Feature;

use App\Models\FiscalYear;
use App\Models\Requisition;
use App\Models\Revenue;
use App\Models\User;
use Database\Seeders\DivisionSeeder;
use Database\Seeders\FiscalYearSeeder;
use Database\Seeders\UnitSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class FiscalYearManagementAndLoginTest extends TestCase
{
    use RefreshDatabase;

    protected User $adminUser;

    protected User $divisiUser;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(DivisionSeeder::class);
        $this->seed(UnitSeeder::class);
        $this->seed(FiscalYearSeeder::class);

        $this->adminUser = User::factory()->create([
            'email' => 'admin.test@rsj.com',
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->divisiUser = User::factory()->create([
            'email' => 'lab.test@rsj.com',
            'role' => 'divisi',
            'is_active' => true,
        ]);
    }

    public function test_login_page_renders_active_fiscal_years(): void
    {
        $response = $this->get('/login');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Auth/Login')
            ->has('fiscalYears', 1)
            ->where('defaultYear', 2027)
        );
    }

    public function test_user_can_login_with_specific_fiscal_year(): void
    {
        $response = $this->post('/login', [
            'email' => $this->divisiUser->nip,
            'password' => 'password',
            'fiscal_year' => 2027,
        ]);

        $this->assertAuthenticatedAs($this->divisiUser);
        $this->assertEquals(2027, session('active_year'));
    }

    public function test_user_can_login_when_no_fiscal_years_exist_in_database(): void
    {
        FiscalYear::query()->delete();

        $response = $this->post('/login', [
            'email' => $this->divisiUser->nip,
            'password' => 'password',
            'fiscal_year' => '',
        ]);

        $this->assertAuthenticatedAs($this->divisiUser);
        $this->assertNotNull(session('active_year'));
    }

    public function test_admin_can_view_fiscal_years_management_page(): void
    {
        $response = $this->actingAs($this->adminUser)
            ->get(route('fiscal-years.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Admin/FiscalYears/Index')
            ->has('fiscalYears')
        );
    }

    public function test_admin_can_create_new_fiscal_year(): void
    {
        $response = $this->actingAs($this->adminUser)
            ->post(route('fiscal-years.store'), [
                'year' => 2029,
                'name' => 'Tahun Anggaran 2029',
                'description' => 'Proyeksi 2029',
                'is_active' => true,
                'is_default' => false,
            ]);

        $response->assertRedirect(route('fiscal-years.index'));
        $this->assertDatabaseHas('fiscal_years', [
            'year' => 2029,
            'name' => 'Tahun Anggaran 2029',
            'is_active' => true,
        ]);
    }

    public function test_admin_can_toggle_fiscal_year_status(): void
    {
        $fy2028 = FiscalYear::create([
            'year' => 2028,
            'name' => 'Tahun Anggaran 2028',
            'is_active' => true,
            'is_default' => false,
        ]);

        $response = $this->actingAs($this->adminUser)
            ->patch(route('fiscal-years.toggle-status', $fy2028->id));

        $response->assertRedirect(route('fiscal-years.index'));
        $this->assertFalse((bool) $fy2028->fresh()->is_active);
    }

    public function test_admin_can_set_default_fiscal_year(): void
    {
        $fy2028 = FiscalYear::create([
            'year' => 2028,
            'name' => 'Tahun Anggaran 2028',
            'is_active' => true,
            'is_default' => false,
        ]);

        $response = $this->actingAs($this->adminUser)
            ->patch(route('fiscal-years.set-default', $fy2028->id));

        $response->assertRedirect(route('fiscal-years.index'));
        $this->assertTrue((bool) $fy2028->fresh()->is_default);
        $this->assertFalse((bool) FiscalYear::where('year', 2027)->first()->is_default);
    }

    public function test_requisitions_are_isolated_by_active_year(): void
    {
        FiscalYear::create(['year' => 2025, 'name' => 'TA 2025', 'is_active' => true]);
        FiscalYear::create(['year' => 2026, 'name' => 'TA 2026', 'is_active' => true]);

        // Requisition for 2025
        $req2025 = Requisition::create([
            'requisition_number' => 'REQ-2025-001',
            'division_id' => $this->divisiUser->division_id ?? 1,
            'unit_id' => $this->divisiUser->unit_id,
            'user_id' => $this->divisiUser->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'budget_year' => 2025,
            'fiscal_year' => 2025,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 500000,
        ]);

        // Requisition for 2026
        $req2026 = Requisition::create([
            'requisition_number' => 'REQ-2026-001',
            'division_id' => $this->divisiUser->division_id ?? 1,
            'unit_id' => $this->divisiUser->unit_id,
            'user_id' => $this->divisiUser->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'budget_year' => 2026,
            'fiscal_year' => 2026,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 1000000,
        ]);

        // When user is in active session 2026
        session(['active_year' => 2026]);

        $response = $this->actingAs($this->divisiUser)
            ->get(route('requisitions.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Divisi/Requisitions/Index')
            ->has('requisitions', 1)
            ->where('requisitions.0.requisition_number', 'REQ-2026-001')
        );

        // When user switches to session 2025
        session(['active_year' => 2025]);

        $response2025 = $this->actingAs($this->divisiUser)
            ->get(route('requisitions.index'));

        $response2025->assertOk();
        $response2025->assertInertia(fn (Assert $page) => $page
            ->component('Divisi/Requisitions/Index')
            ->has('requisitions', 1)
            ->where('requisitions.0.requisition_number', 'REQ-2025-001')
        );
    }

    public function test_revenues_are_isolated_by_active_year(): void
    {
        FiscalYear::create(['year' => 2025, 'name' => 'TA 2025', 'is_active' => true]);
        FiscalYear::create(['year' => 2026, 'name' => 'TA 2026', 'is_active' => true]);

        $keuanganUser = User::factory()->create([
            'email' => 'keuangan.test@rsj.com',
            'role' => 'keuangan',
            'is_active' => true,
        ]);

        // Revenue in 2025
        Revenue::create([
            'revenue_number' => 'REV-20250101-0001',
            'source' => 'Instalasi Laboratorium',
            'amount' => 2500000,
            'date' => '2025-05-10',
        ]);

        // Revenue in 2026
        Revenue::create([
            'revenue_number' => 'REV-20260101-0001',
            'source' => 'Instalasi Laboratorium',
            'amount' => 5000000,
            'date' => '2026-06-15',
        ]);

        // Session 2026
        session(['active_year' => 2026]);

        $response = $this->actingAs($keuanganUser)
            ->get(route('revenues.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Keuangan/Revenues/Index')
            ->has('revenues', 1)
            ->where('revenues.0.revenue_number', 'REV-20260101-0001')
            ->where('stats.total_revenue', 5000000)
        );
    }

    public function test_admin_fiscal_year_update_protects_default_and_writes_audit_logs(): void
    {
        $fyDefault = FiscalYear::create([
            'year' => 2026,
            'name' => 'TA 2026',
            'is_active' => true,
            'is_default' => true,
            'is_locked' => false,
        ]);

        // Cannot deactivate default year via update
        $this->actingAs($this->adminUser)
            ->put(route('fiscal-years.update', $fyDefault), [
                'name' => 'TA 2026',
                'is_active' => false,
                'is_default' => true,
            ])
            ->assertRedirect(route('fiscal-years.index'))
            ->assertSessionHas('error');

        $this->assertTrue((bool) $fyDefault->fresh()->is_active);

        // Cannot unset default directly via update
        $this->actingAs($this->adminUser)
            ->put(route('fiscal-years.update', $fyDefault), [
                'name' => 'TA 2026',
                'is_active' => true,
                'is_default' => false,
            ])
            ->assertRedirect(route('fiscal-years.index'))
            ->assertSessionHas('error');

        $this->assertTrue((bool) $fyDefault->fresh()->is_default);

        // Store creates CREATE_YEAR audit log
        $this->actingAs($this->adminUser)
            ->post(route('fiscal-years.store'), [
                'year' => 2028,
                'name' => 'TA 2028',
                'is_active' => true,
                'is_default' => false,
            ])
            ->assertRedirect(route('fiscal-years.index'));

        $this->assertDatabaseHas('activity_logs', [
            'module' => 'FISCAL_YEAR',
            'action' => 'CREATE_YEAR',
            'user_id' => $this->adminUser->id,
        ]);
    }

    public function test_admin_dashboard_filters_cross_year_requisitions_consistently(): void
    {
        FiscalYear::create(['year' => 2026, 'name' => 'TA 2026', 'is_active' => true, 'is_default' => true]);

        Requisition::create([
            'requisition_number' => 'REQ-ADMIN-XY-001',
            'division_id' => $this->divisiUser->division_id ?? 1,
            'unit_id' => $this->divisiUser->unit_id,
            'user_id' => $this->divisiUser->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'budget_year' => 2027,
            'fiscal_year' => 2026,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 750000,
        ]);

        $this->actingAs($this->adminUser)
            ->withSession(['active_year' => 2026])
            ->get(route('admin.dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('requisition_stats.total', 0)
            );
    }
}
