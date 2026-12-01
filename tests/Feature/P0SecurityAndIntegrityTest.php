<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\FiscalYear;
use App\Models\RbaAccount;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\RevenueTarget;
use App\Models\SystemSetting;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class P0SecurityAndIntegrityTest extends TestCase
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

        FiscalYear::create([
            'year' => 2025,
            'name' => 'Tahun Anggaran 2025',
            'is_active' => true,
            'is_default' => false,
            'is_locked' => true,
        ]);
    }

    public function test_inactive_user_session_is_blocked_and_sessions_purged_on_toggle(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $target = User::factory()->create(['role' => 'divisi', 'is_active' => true]);

        DB::table('sessions')->insert([
            'id' => 'test-session-id-123',
            'user_id' => $target->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'PHPUnit',
            'payload' => base64_encode(serialize([])),
            'last_activity' => time(),
        ]);

        $this->actingAs($admin)
            ->patch(route('users.toggle-status', $target->id))
            ->assertRedirect();

        $this->assertFalse($target->fresh()->is_active);
        $this->assertDatabaseMissing('sessions', ['user_id' => $target->id]);

        $response = $this->actingAs($target->fresh())->get('/divisi/dashboard');
        $response->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_super_admin_profile_edit_redirects_to_superadmin_dashboard(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $this->actingAs($superAdmin)
            ->get(route('profile.edit'))
            ->assertRedirect(route('superadmin.dashboard', ['profile' => 'true']));
    }

    public function test_super_admin_cannot_impersonate_inactive_user_and_stop_validates_impersonator(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $inactive = User::factory()->create(['role' => 'divisi', 'is_active' => false]);

        $this->actingAs($superAdmin)
            ->post(route('superadmin.impersonate.start', $inactive->id))
            ->assertRedirect();

        $this->assertEquals($superAdmin->id, auth()->id());
        $this->assertNull(session('impersonator_id'));

        $activeUser = User::factory()->create(['role' => 'divisi', 'is_active' => true]);
        $this->actingAs($superAdmin)
            ->post(route('superadmin.impersonate.start', $activeUser->id))
            ->assertRedirect($activeUser->dashboardPath());

        // Jika impersonator berubah menjadi nonaktif/bukan super_admin, stop() harus memaksa logout
        $superAdmin->update(['is_active' => false]);
        $this->post(route('superadmin.impersonate.leave'))
            ->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_setting_controller_rejects_unknown_keys_and_strips_http_method_field(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        $this->actingAs($superAdmin)
            ->post(route('superadmin.settings.update'), [
                '_method' => 'POST',
                'hospital_name' => 'RSJ Tampan Terverifikasi',
            ])
            ->assertSessionHasNoErrors();

        $this->assertEquals('RSJ Tampan Terverifikasi', SystemSetting::get('hospital_name'));
        $this->assertDatabaseMissing('system_settings', ['key_name' => '_method']);

        $this->actingAs($superAdmin)
            ->post(route('superadmin.settings.update'), [
                'malicious_arbitrary_key' => 'hacked',
            ])
            ->assertSessionHasErrors('settings');

        $this->assertDatabaseMissing('system_settings', ['key_name' => 'malicious_arbitrary_key']);
    }

    public function test_locked_fiscal_year_blocks_cross_year_mutations(): void
    {
        $division = Division::create([
            'division_code' => 'DIV-01',
            'name' => 'Bidang Pelayanan Medik',
            'group' => 'Pelayanan_Keperawatan',
        ]);
        $unit = Unit::create([
            'division_id' => $division->id,
            'unit_code' => 'IGD',
            'name' => 'Instalasi Gawat Darurat',
        ]);

        $divisi = User::factory()->create([
            'role' => 'divisi',
            'division_id' => $division->id,
            'unit_id' => $unit->id,
        ]);
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);
        $keuangan = User::factory()->create(['role' => 'keuangan']);

        // Sesi berada di tahun terbuka 2026
        session(['active_year' => 2026]);

        // 1. Divisi mencoba mengajukan requisition ke tahun terkunci 2025
        $this->actingAs($divisi)
            ->post('/divisi/requisitions', [
                'sub_kegiatan' => 'Pelayanan BLUD',
                'budget_year' => 2025,
                'items' => [
                    [
                        'is_new' => true,
                        'name' => 'Sarung Tangan Medis',
                        'unit_type' => 'Box',
                        'unit_price' => 50000,
                        'quantity' => 2,
                    ],
                ],
            ])
            ->assertStatus(403);

        // 2. Perencanaan mencoba memverifikasi requisition milik tahun terkunci 2025
        $req2025 = Requisition::create([
            'requisition_number' => 'REQ-20250101-0001',
            'division_id' => $division->id,
            'unit_id' => $unit->id,
            'user_id' => $divisi->id,
            'sub_kegiatan' => 'Pelayanan BLUD',
            'budget_year' => 2025,
            'fiscal_year' => 2025,
            'status' => 'Pending_Perencanaan',
            'submission_date' => '2025-01-10',
            'total_estimated' => 100000,
        ]);
        $detail2025 = RequisitionDetail::create([
            'requisition_id' => $req2025->id,
            'item_name' => 'Masker Medis',
            'unit_type' => 'Box',
            'quantity_requested' => 2,
            'unit_price' => 50000,
            'subtotal' => 100000,
        ]);

        $this->actingAs($perencanaan)
            ->put(route('perencanaan.requisitions.update', $req2025->id), [
                'status' => 'Disetujui',
                'items' => [
                    ['id' => $detail2025->id, 'quantity_approved' => 2],
                ],
            ])
            ->assertStatus(403);

        // 3. Keuangan mencoba mencatat pendapatan pada tanggal tahun terkunci 2025
        $this->actingAs($keuangan)
            ->post(route('revenues.store'), [
                'source' => 'Pendapatan Pelayanan Gawat Darurat',
                'amount' => 1000000,
                'date' => '2025-05-15',
            ])
            ->assertStatus(403);
    }

    public function test_perencanaan_cannot_re_approve_already_processed_requisition_to_prevent_double_deduction(): void
    {
        $division = Division::create([
            'division_code' => 'DIV-02',
            'name' => 'Bidang Keperawatan',
            'group' => 'Pelayanan_Keperawatan',
        ]);
        $unit = Unit::create([
            'division_id' => $division->id,
            'unit_code' => 'RI-01',
            'name' => 'Rawat Inap',
        ]);

        $perencanaan = User::factory()->create(['role' => 'perencanaan']);
        $divisi = User::factory()->create([
            'role' => 'divisi',
            'division_id' => $division->id,
            'unit_id' => $unit->id,
        ]);

        $account = RbaAccount::create([
            'account_code' => '1.1.2.1.01',
            'account_name' => 'Belanja Bahan Habis Pakai',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2026,
            'year' => 2026,
            'total_budget' => 10000000,
            'remaining_budget' => 10000000,
            'spent_budget' => 0,
        ]);

        $req = Requisition::create([
            'requisition_number' => 'REQ-20260101-0001',
            'division_id' => $division->id,
            'unit_id' => $unit->id,
            'user_id' => $divisi->id,
            'rba_account_id' => $account->id,
            'sub_kegiatan' => 'Pelayanan BLUD',
            'budget_year' => 2026,
            'fiscal_year' => 2026,
            'status' => 'Pending_Perencanaan',
            'submission_date' => '2026-01-10',
            'total_estimated' => 2000000,
        ]);
        $detail = RequisitionDetail::create([
            'requisition_id' => $req->id,
            'item_name' => 'Spuit 3cc',
            'unit_type' => 'Box',
            'quantity_requested' => 20,
            'unit_price' => 100000,
            'subtotal' => 2000000,
        ]);

        // Approval pertama: sah dan memotong pagu sekali
        $this->actingAs($perencanaan)
            ->put(route('perencanaan.requisitions.update', $req->id), [
                'status' => 'Disetujui',
                'rba_account_id' => $account->id,
                'items' => [['id' => $detail->id, 'quantity_approved' => 20]],
            ])
            ->assertRedirect(route('perencanaan.requisitions.index'));

        $this->assertEquals(8000000, (float) $account->fresh()->remaining_budget);
        $this->assertEquals(2000000, (float) $account->fresh()->spent_budget);

        // Approval ulang pada status Disetujui harus ditolak dan tidak memotong pagu kedua kali
        $this->actingAs($perencanaan)
            ->put(route('perencanaan.requisitions.update', $req->id), [
                'status' => 'Disetujui',
                'rba_account_id' => $account->id,
                'items' => [['id' => $detail->id, 'quantity_approved' => 20]],
            ])
            ->assertSessionHas('error');

        $this->assertEquals(8000000, (float) $account->fresh()->remaining_budget);
        $this->assertEquals(2000000, (float) $account->fresh()->spent_budget);
    }

    public function test_revenue_targets_persist_may_aug_oct_dec_and_weekly_without_data_loss(): void
    {
        $keuangan = User::factory()->create(['role' => 'keuangan']);

        $this->actingAs($keuangan)
            ->post(route('revenues.targets.store'), [
                'fiscal_year' => 2026,
                'targets' => [
                    [
                        'source_name' => 'Pendapatan Pelayanan Gawat Darurat',
                        'category' => 'Jasa Layanan',
                        'target_yearly' => 120000000,
                        'target_weekly' => 2307692,
                        'target_jan' => 10000000,
                        'target_feb' => 10000000,
                        'target_mar' => 10000000,
                        'target_apr' => 10000000,
                        'target_mei' => 11000000,
                        'target_jun' => 10000000,
                        'target_jul' => 10000000,
                        'target_agu' => 12000000,
                        'target_sep' => 10000000,
                        'target_okt' => 13000000,
                        'target_nov' => 10000000,
                        'target_des' => 14000000,
                    ],
                ],
            ])
            ->assertRedirect();

        $saved = RevenueTarget::where('fiscal_year', 2026)
            ->where('source_name', 'Pendapatan Pelayanan Gawat Darurat')
            ->firstOrFail();

        $this->assertEquals(11000000, (float) $saved->target_may);
        $this->assertEquals(12000000, (float) $saved->target_aug);
        $this->assertEquals(13000000, (float) $saved->target_oct);
        $this->assertEquals(14000000, (float) $saved->target_dec);

        $serialized = $saved->toArray();
        $this->assertEquals(11000000, $serialized['target_mei']);
        $this->assertEquals(12000000, $serialized['target_agu']);
        $this->assertEquals(13000000, $serialized['target_okt']);
        $this->assertEquals(14000000, $serialized['target_des']);
        $this->assertEquals(2307692, $serialized['target_weekly']);
    }
}
