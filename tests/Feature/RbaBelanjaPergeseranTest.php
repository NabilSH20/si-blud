<?php

namespace Tests\Feature;

use App\Models\RbaAccount;
use App\Models\RbaExpenseItem;
use App\Models\RbaRevenueItem;
use App\Models\RbaShift;
use App\Models\RevenueTarget;
use App\Models\User;
use Database\Seeders\RbaPergeseran3Seeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RbaBelanjaPergeseranTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RbaPergeseran3Seeder::class);
    }

    public function test_perencanaan_can_view_rba_shifts_and_matrix_items(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $response = $this->actingAs($perencanaan)->get(route('perencanaan.rba.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Perencanaan/RBA/Index')
            ->has('shifts')
            ->has('current_shift')
            ->has('expense_items')
            ->has('revenue_items')
            ->has('summary')
            ->has('revenue_summary')
            ->where('current_shift.shift_name', 'Pergeseran III')
            ->where('current_shift.status', 'Aktif')
        );
    }

    public function test_perencanaan_can_create_new_shift_cloning_baseline(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $response = $this->actingAs($perencanaan)->post(route('perencanaan.rba.shifts.store'), [
            'year' => 2026,
            'shift_name' => 'Pergeseran IV',
            'doc_title' => 'RENCANA BISNIS DAN ANGGARAN PERGESERAN IV',
            'period_month' => 'November 2026',
            'notes' => 'Penyusunan pergeseran akhir tahun 2026',
        ]);

        $newShift = RbaShift::where('shift_name', 'Pergeseran IV')->first();
        $this->assertNotNull($newShift);
        $this->assertEquals('Draft', $newShift->status);
        $this->assertGreaterThan(0, $newShift->expenseItems()->count());
        $this->assertGreaterThan(0, $newShift->revenueItems()->count());

        $response->assertRedirect(route('perencanaan.rba.index', ['shift_id' => $newShift->id]));
    }

    public function test_perencanaan_can_update_expense_item_and_recalculate_headers(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);
        $item = RbaExpenseItem::where('account_code', '1.1.2.1.2')->firstOrFail(); // Belanja obat-obatan

        $response = $this->actingAs($perencanaan)->patch(route('perencanaan.rba.items.update', $item->id), [
            'after_jasa_layanan' => 2400000000,
            'after_hasil_kerjasama' => 0,
            'after_lain_lain_sah' => 0,
            'after_silpa' => 0,
            'after_apbd' => 0,
            'keterangan' => 'Penambahan anggaran kebutuhan obat triwulan IV',
        ]);

        $response->assertRedirect();

        $item->refresh();
        $this->assertEquals(2400000000, (float) $item->after_total);
        $this->assertEquals('Penambahan anggaran kebutuhan obat triwulan IV', $item->keterangan);

        // Verify parent 1.1.2.1 is updated
        $header1121 = RbaExpenseItem::where('account_code', '1.1.2.1')->firstOrFail();
        $this->assertGreaterThan(0, (float) $header1121->after_total);
    }

    public function test_perencanaan_views_keuangan_revenue_targets_read_only_and_rejects_mutation(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);
        $keuangan = User::factory()->create(['role' => 'keuangan']);
        $revItem = RbaRevenueItem::where('item_name', 'Pendapatan Pelayanan Rawat Jalan')->firstOrFail();

        $this->actingAs($perencanaan)
            ->patch(route('perencanaan.rba.revenue-items.update', $revItem->id), [
                'after_amount' => 6000000000,
            ])
            ->assertForbidden();

        // Keuangan sets authoritative target -> synced into RBA revenue_items & Ringkasan
        $this->actingAs($keuangan)
            ->post(route('revenues.targets.store'), [
                'fiscal_year' => 2026,
                'targets' => [
                    [
                        'source_name' => 'Pendapatan Pelayanan Rawat Jalan',
                        'category' => 'Jasa Layanan',
                        'target_yearly' => 6000000000,
                    ],
                ],
            ])
            ->assertRedirect();

        $rootHeader = RbaRevenueItem::where('item_code', '0')->firstOrFail();
        $this->assertEquals(6000000000, (float) $rootHeader->after_amount);
    }

    public function test_perencanaan_can_activate_shift_and_sync_to_budgets(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);
        $shift = RbaShift::where('shift_name', 'Pergeseran II')->firstOrFail();

        $response = $this->actingAs($perencanaan)->patch(route('perencanaan.rba.activate', $shift->id));

        $response->assertRedirect(route('perencanaan.rba.index', ['shift_id' => $shift->id]));

        $shift->refresh();
        $this->assertEquals('Aktif', $shift->status);

        // Other shifts set to Arsip
        $shift3 = RbaShift::where('shift_name', 'Pergeseran III')->firstOrFail();
        $this->assertEquals('Arsip', $shift3->status);
    }

    public function test_perencanaan_can_view_print_belanja_landscape(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $response = $this->actingAs($perencanaan)->get(route('perencanaan.rba.print-belanja'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Perencanaan/RBA/PrintBelanja')
            ->has('shift')
            ->has('items')
        );
    }

    public function test_perencanaan_can_view_print_pendapatan(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $response = $this->actingAs($perencanaan)->get(route('perencanaan.rba.print-pendapatan'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Perencanaan/RBA/PrintPendapatan')
            ->has('shift')
            ->has('items')
        );
    }

    public function test_perencanaan_can_delete_shift_version(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        // Create a new draft shift
        $shift = RbaShift::create([
            'year' => 2026,
            'shift_name' => 'Pergeseran IV Uji Hapus',
            'doc_title' => 'RBA PERGESERAN IV UJI HAPUS',
            'period_month' => 'Desember 2026',
            'status' => 'Draft',
        ]);

        RbaExpenseItem::create([
            'rba_shift_id' => $shift->id,
            'account_code' => '1.1.2.1.99',
            'account_name' => 'Belanja Uji Hapus',
            'before_total' => 1000000,
            'after_total' => 1000000,
        ]);

        $response = $this->actingAs($perencanaan)->delete(route('perencanaan.rba.shifts.destroy', $shift->id));

        $response->assertRedirect(route('perencanaan.rba.index', ['year' => 2026, 'tab' => 'SHIFTS']));
        $this->assertDatabaseMissing('rba_shifts', ['id' => $shift->id]);
        $this->assertDatabaseMissing('rba_expense_items', ['account_code' => '1.1.2.1.99']);
    }

    public function test_perencanaan_cannot_delete_only_remaining_shift(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        // Delete other shifts so only 1 remains in 2026
        $shifts = RbaShift::where('year', 2026)->get();
        foreach ($shifts->skip(1) as $s) {
            $s->delete();
        }

        $soleShift = RbaShift::where('year', 2026)->firstOrFail();

        $response = $this->actingAs($perencanaan)->delete(route('perencanaan.rba.shifts.destroy', $soleShift->id));

        $response->assertRedirect();
        $response->assertSessionHas('error');
        $this->assertDatabaseHas('rba_shifts', ['id' => $soleShift->id]);
    }

    public function test_perencanaan_can_access_rba_tab_shifts(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $response = $this->actingAs($perencanaan)->get(route('perencanaan.rba.index', ['tab' => 'SHIFTS']));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Perencanaan/RBA/Index')
            ->where('active_tab', 'SHIFTS')
        );
    }

    public function test_activate_shift_updates_period_year_on_existing_account(): void
    {
        // 1. Buat RbaAccount dengan period_year = Tahun A (misal: 2027)
        $account2027 = RbaAccount::create([
            'account_code' => '5.1.02.01.01.0002',
            'account_name' => 'Belanja Bahan Medis Awal',
            'period_year' => 2027,
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'total_budget' => 5000000,
            'remaining_budget' => 5000000,
            'spent_budget' => 0,
        ]);

        // 2. Buat RbaShift + RbaExpenseItem untuk Tahun B (2028)
        $shift2028 = RbaShift::create([
            'year' => 2028,
            'shift_name' => 'Pergeseran I 2028',
            'doc_title' => 'RBA 2028',
            'period_month' => 'Januari 2028',
            'status' => 'Draft',
        ]);

        RbaExpenseItem::create([
            'rba_shift_id' => $shift2028->id,
            'account_code' => '5.1.02.01.01.0002',
            'account_name' => 'Belanja Bahan Medis Baru',
            'before_total' => 0,
            'after_total' => 10000000,
        ]);

        RevenueTarget::create([
            'fiscal_year' => 2028,
            'source_name' => 'Pendapatan Pelayanan Rawat Jalan',
            'category' => 'Jasa Layanan',
            'period_type' => 'monthly',
            'target_yearly' => 50000000,
        ]);

        // 3. Panggil activate()
        $shift2028->activate();

        // 4. Assert akun 2027 tidak ditimpa (tetap 2027) dan akun 2028 baru dibuat
        $account2027->refresh();
        $this->assertEquals(2027, $account2027->period_year);
        $this->assertEquals(5000000, (float) $account2027->total_budget);

        $account2028 = RbaAccount::where('account_code', '5.1.02.01.01.0002')
            ->where('period_year', 2028)
            ->first();
        $this->assertNotNull($account2028);
        $this->assertEquals(2028, $account2028->period_year);
        $this->assertEquals(10000000, (float) $account2028->total_budget);
        $this->assertEquals('Belanja Bahan Medis Baru', $account2028->account_name);
    }
}
