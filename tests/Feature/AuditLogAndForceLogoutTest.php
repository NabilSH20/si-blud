<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Division;
use App\Models\FiscalYear;
use App\Models\RbaAccount;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuditLogAndForceLogoutTest extends TestCase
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

    public function test_login_logout_and_failed_logins_are_logged_across_all_roles(): void
    {
        $roles = ['divisi', 'perencanaan', 'keuangan', 'admin', 'super_admin'];

        foreach ($roles as $index => $role) {
            $nip = '19900101202001100'.($index + 1);
            $user = User::factory()->create([
                'role' => $role,
                'nip' => $nip,
                'password' => Hash::make('secret123'),
                'is_active' => true,
            ]);

            $this->post('/login', [
                'email' => $nip,
                'password' => 'secret123',
                'captcha' => 'TEST1',
                'fiscal_year' => 2026,
            ])->assertRedirect($user->dashboardPath());

            $this->assertDatabaseHas('activity_logs', [
                'user_id' => $user->id,
                'module' => 'AUTH',
                'action' => 'LOGIN',
            ]);

            $this->post('/logout')->assertRedirect('/');

            $this->assertDatabaseHas('activity_logs', [
                'user_id' => $user->id,
                'module' => 'AUTH',
                'action' => 'LOGOUT',
            ]);
        }

        // Wrong password for known user
        $target = User::where('role', 'perencanaan')->firstOrFail();
        $this->post('/login', [
            'email' => $target->nip,
            'password' => 'wrong-password-secret',
            'captcha' => 'TEST1',
        ])->assertSessionHasErrors('email');

        $wrongPwdLog = ActivityLog::where('action', 'LOGIN_FAILED')
            ->where('user_id', $target->id)
            ->latest('id')
            ->first();

        $this->assertNotNull($wrongPwdLog);
        $this->assertStringNotContainsString('wrong-password-secret', $wrongPwdLog->description);
        $this->assertStringNotContainsString('wrong-password-secret', json_encode($wrongPwdLog->payload_after));

        // Unknown NIP logs LOGIN_FAILED with null user_id
        $this->post('/login', [
            'email' => '999999999999999999',
            'password' => 'any-pass',
            'captcha' => 'TEST1',
        ])->assertSessionHasErrors('email');

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => null,
            'module' => 'AUTH',
            'action' => 'LOGIN_FAILED',
        ]);

        // Inactive user logs LOGIN_FAILED with target user_id
        $inactive = User::factory()->create([
            'role' => 'keuangan',
            'nip' => '199001012020019999',
            'password' => Hash::make('secret123'),
            'is_active' => false,
        ]);

        $this->post('/login', [
            'email' => $inactive->nip,
            'password' => 'secret123',
            'captcha' => 'TEST1',
        ])->assertSessionHasErrors('email');

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $inactive->id,
            'module' => 'AUTH',
            'action' => 'LOGIN_FAILED',
        ]);
    }

    public function test_business_activities_across_all_roles_are_recorded_and_filterable_in_audit_logs(): void
    {
        $division = Division::create([
            'division_code' => 'DIV-AUD',
            'name' => 'Bidang Pelayanan Medik',
            'group' => 'Pelayanan_Keperawatan',
        ]);
        $unit = Unit::create([
            'division_id' => $division->id,
            'unit_code' => 'IGD-AUD',
            'name' => 'Instalasi Gawat Darurat',
        ]);
        $account = RbaAccount::create([
            'account_code' => '5.1.02.01',
            'account_name' => 'Belanja Bahan Habis Pakai',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2026,
            'year' => 2026,
            'total_budget' => 20000000,
            'remaining_budget' => 20000000,
            'spent_budget' => 0,
        ]);
        RbaShift::create([
            'year' => 2026,
            'shift_name' => 'Murni',
            'doc_title' => 'RBA MURNI 2026',
            'period_month' => 'Januari',
            'status' => 'Aktif',
        ]);

        $divisi = User::factory()->create([
            'role' => 'divisi',
            'division_id' => $division->id,
            'unit_id' => $unit->id,
        ]);
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);
        $keuangan = User::factory()->create(['role' => 'keuangan']);
        $admin = User::factory()->create(['role' => 'admin']);
        $superAdmin = User::factory()->superAdmin()->create();

        // 1. Divisi creates requisition
        $this->actingAs($divisi)
            ->post('/divisi/requisitions', [
                'rba_account_id' => $account->id,
                'sub_kegiatan' => 'Pelayanan BLUD',
                'budget_year' => 2026,
                'items' => [
                    [
                        'is_new' => true,
                        'name' => 'Alkohol Swab',
                        'unit_type' => 'Box',
                        'unit_price' => 25000,
                        'quantity' => 4,
                    ],
                ],
            ])
            ->assertRedirect(route('requisitions.index'));

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $divisi->id,
            'module' => 'REQUISITIONS',
            'action' => 'CREATE_REQUISITION',
        ]);

        $req = Requisition::latest('id')->firstOrFail();
        $detail = $req->requisitionDetails()->firstOrFail();

        // 2. Perencanaan approves requisition, creates item, creates RBA shift
        $this->actingAs($perencanaan)
            ->put(route('perencanaan.requisitions.update', $req->id), [
                'status' => 'Disetujui',
                'rba_account_id' => $account->id,
                'items' => [
                    ['id' => $detail->id, 'quantity_approved' => 4, 'item_validation_status' => 'SAH'],
                ],
            ])
            ->assertRedirect(route('perencanaan.requisitions.index'));

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $perencanaan->id,
            'module' => 'REQUISITIONS',
            'action' => 'APPROVE_REQUISITION',
        ]);

        $this->actingAs($perencanaan)
            ->post(route('items.store'), [
                'rba_account_id' => $account->id,
                'item_code' => 'SSH-9001',
                'name' => 'Spuit 3cc',
                'unit_type' => 'Box',
                'standard_price' => 50000,
            ])
            ->assertRedirect(route('items.index'));

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $perencanaan->id,
            'module' => 'ITEMS',
            'action' => 'CREATE_ITEM',
        ]);

        $this->actingAs($perencanaan)
            ->post(route('perencanaan.rba.shifts.store'), [
                'year' => 2026,
                'shift_name' => 'Pergeseran I',
                'doc_title' => 'RBA PERGESERAN I 2026',
                'period_month' => 'Mei',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $perencanaan->id,
            'module' => 'RBA',
            'action' => 'CREATE_RBA_SHIFT',
        ]);

        // 3. Keuangan records revenue & target
        $this->actingAs($keuangan)
            ->post(route('revenues.targets.store'), [
                'fiscal_year' => 2026,
                'targets' => [
                    [
                        'source_name' => 'Pendapatan Pelayanan Gawat Darurat',
                        'target_yearly' => 120000000,
                    ],
                ],
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $keuangan->id,
            'module' => 'REVENUES',
            'action' => 'SAVE_REVENUE_TARGET',
        ]);

        $this->actingAs($keuangan)
            ->post(route('revenues.store'), [
                'source' => 'Pendapatan Pelayanan Gawat Darurat',
                'amount' => 1500000,
                'date' => '2026-04-10',
            ])
            ->assertRedirect(route('revenues.index'));

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $keuangan->id,
            'module' => 'REVENUES',
            'action' => 'CREATE_REVENUE',
        ]);

        // 4. Admin creates division
        $this->actingAs($admin)
            ->post(route('divisions.store'), [
                'division_code' => 'DIV-NEW',
                'name' => 'Bagian Keuangan Test',
                'group' => 'Umum_Kepegawaian',
            ])
            ->assertRedirect(route('divisions.index'));

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $admin->id,
            'module' => 'ORGANIZATIONS',
            'action' => 'CREATE_DIVISION',
        ]);

        // 5. Profile & Password update
        $this->actingAs($divisi)
            ->patch(route('profile.update'), [
                'name' => 'Staf Unit Updated',
                'email' => $divisi->email,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $divisi->id,
            'module' => 'PROFILE',
            'action' => 'UPDATE_PROFILE',
        ]);

        $this->actingAs($divisi)
            ->put(route('password.update'), [
                'current_password' => 'password',
                'password' => 'NewSecret123!',
                'password_confirmation' => 'NewSecret123!',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $divisi->id,
            'module' => 'PROFILE',
            'action' => 'UPDATE_PASSWORD',
        ]);

        // 6. Super Admin filters Audit Logs by role=perencanaan & views active_sessions
        DB::table('sessions')->insert([
            'id' => 'active-perencanaan-session',
            'user_id' => $perencanaan->id,
            'ip_address' => '10.10.1.25',
            'user_agent' => 'Mozilla/5.0 Chrome Windows',
            'payload' => base64_encode(serialize([])),
            'last_activity' => time(),
        ]);

        $this->actingAs($superAdmin)
            ->get(route('superadmin.audit-logs.index', ['role' => 'perencanaan']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('SuperAdmin/AuditLogs/Index')
                ->where('filters.role', 'perencanaan')
                ->has('logs.data', 3)
                ->where('logs.data.0.user.role', 'perencanaan')
                ->has('active_sessions', 1)
                ->where('active_sessions.0.user_id', $perencanaan->id)
                ->where('active_sessions.0.user_role', 'perencanaan')
            );
    }

    public function test_super_admin_can_force_logout_active_user_across_requests_and_user_can_relogin(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $admin = User::factory()->create(['role' => 'admin']);
        $perencanaan = User::factory()->create([
            'role' => 'perencanaan',
            'nip' => '199102022020012002',
            'password' => Hash::make('pass12345'),
            'remember_token' => 'existing-remember-token',
        ]);

        DB::table('sessions')->insert([
            'id' => 'perencanaan-sess-xyz',
            'user_id' => $perencanaan->id,
            'ip_address' => '192.168.10.5',
            'user_agent' => 'PHPUnit Browser',
            'payload' => base64_encode(serialize([])),
            'last_activity' => time(),
        ]);

        // Non-superadmin cannot call force-logout
        $this->actingAs($admin)
            ->post(route('superadmin.audit-logs.force-logout', $perencanaan->id))
            ->assertStatus(403);

        // Super Admin cannot force-logout self
        $this->actingAs($superAdmin)
            ->post(route('superadmin.audit-logs.force-logout', $superAdmin->id))
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertDatabaseMissing('activity_logs', [
            'action' => 'FORCE_LOGOUT',
        ]);

        // Heartbeat returns 200 while session is valid
        $this->actingAs($perencanaan->fresh())
            ->getJson(route('session.heartbeat', ['uid' => $perencanaan->id]))
            ->assertOk()
            ->assertJson(['authenticated' => true]);

        // Super Admin executes force logout on perencanaan user
        $this->actingAs($superAdmin)
            ->post(route('superadmin.audit-logs.force-logout', $perencanaan->id))
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('sessions', ['user_id' => $perencanaan->id]);
        $this->assertNull($perencanaan->fresh()->remember_token);
        $this->assertDatabaseHas('activity_logs', [
            'user_id' => $superAdmin->id,
            'module' => 'AUTH',
            'action' => 'FORCE_LOGOUT',
        ]);

        // Idle tab heartbeat immediately gets 401 forced_logout=true (both authenticated & session-purged)
        $this->actingAs($perencanaan->fresh())
            ->getJson(route('session.heartbeat', ['uid' => $perencanaan->id]))
            ->assertStatus(401)
            ->assertJson(['forced_logout' => true]);

        $this->getJson(route('session.heartbeat', ['uid' => $perencanaan->id]))
            ->assertStatus(401)
            ->assertJson([
                'authenticated' => false,
                'forced_logout' => true,
            ]);

        // Next standard HTTP request by target user is forcefully terminated
        $this->actingAs($perencanaan->fresh())
            ->get('/perencanaan/dashboard')
            ->assertRedirect('/login?forced_logout=1');
        $this->assertGuest();

        // Next Inertia request by target user receives 409 X-Inertia-Location to /login?forced_logout=1
        $this->actingAs($perencanaan->fresh())
            ->get('/perencanaan/dashboard', ['X-Inertia' => 'true'])
            ->assertStatus(409)
            ->assertHeader('X-Inertia-Location', '/login?forced_logout=1');
        $this->assertGuest();

        // Next JSON request by target user receives 401 forced_logout response
        $this->actingAs($perencanaan->fresh())
            ->getJson('/perencanaan/dashboard')
            ->assertStatus(401)
            ->assertJson([
                'forced_logout' => true,
            ]);
        $this->assertGuest();

        // Target user can log back in normally afterwards
        $this->post('/login', [
            'email' => $perencanaan->nip,
            'password' => 'pass12345',
            'captcha' => 'TEST1',
            'fiscal_year' => 2026,
        ])->assertRedirect($perencanaan->dashboardPath());

        $this->assertAuthenticatedAs($perencanaan);

        $this->get('/perencanaan/dashboard')->assertOk();
    }

    public function test_impersonation_sessions_are_excluded_from_audit_log_active_sessions(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $admin = User::factory()->create(['role' => 'admin']);
        $divisi = User::factory()->create(['role' => 'divisi']);
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        DB::table('sessions')->insert([
            [
                'id' => 'real-perencanaan-session',
                'user_id' => $perencanaan->id,
                'ip_address' => '10.10.1.30',
                'user_agent' => 'Mozilla/5.0 Chrome Windows',
                'payload' => base64_encode(json_encode(['_token' => 'abc'])),
                'last_activity' => time(),
            ],
            [
                'id' => 'impersonated-admin-json-session',
                'user_id' => $admin->id,
                'ip_address' => '10.10.1.31',
                'user_agent' => 'Mozilla/5.0 Chrome Windows',
                'payload' => base64_encode(json_encode(['impersonator_id' => $superAdmin->id])),
                'last_activity' => time(),
            ],
            [
                'id' => 'impersonated-divisi-php-session',
                'user_id' => $divisi->id,
                'ip_address' => '10.10.1.32',
                'user_agent' => 'Mozilla/5.0 Chrome Windows',
                'payload' => base64_encode(serialize(['impersonator_id' => $superAdmin->id])),
                'last_activity' => time(),
            ],
        ]);

        $this->actingAs($superAdmin)
            ->get(route('superadmin.audit-logs.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('SuperAdmin/AuditLogs/Index')
                ->has('active_sessions', 1)
                ->where('active_sessions.0.user_id', $perencanaan->id)
            );
    }

    public function test_heartbeat_401_does_not_overwrite_session_cookie(): void
    {
        $response = $this->getJson(route('session.heartbeat', ['uid' => 99999]))
            ->assertStatus(401);

        $sessionCookieName = (string) config('session.cookie');
        $sessionCookies = array_filter(
            $response->headers->getCookies(),
            fn ($cookie) => $cookie->getName() === $sessionCookieName
        );

        $this->assertCount(0, $sessionCookies, 'Heartbeat 401 tidak boleh menimpa cookie sesi browser.');
    }
}
