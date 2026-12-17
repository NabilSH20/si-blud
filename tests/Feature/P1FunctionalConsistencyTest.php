<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\FiscalYear;
use App\Models\Item;
use App\Models\RbaAccount;
use App\Models\RbaExpenseItem;
use App\Models\RbaShift;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Revenue;
use App\Models\RevenueTarget;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class P1FunctionalConsistencyTest extends TestCase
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

    public function test_revenue_monthly_matrix_includes_all_official_and_normalized_sources(): void
    {
        $keuangan = User::factory()->create(['role' => 'keuangan']);

        $officialEntries = [
            ['source' => 'Pendapatan Pelayanan Psikologi & Psikometri', 'amount' => 1500000, 'date' => '2026-02-10'],
            ['source' => 'Pendapatan Hasil Kerja Sama Fasilitas ( Parkir )', 'amount' => 2500000, 'date' => '2026-03-11'],
            ['source' => 'Jasa Giro', 'amount' => 500000, 'date' => '2026-04-12'],
            ['source' => 'Pendapatan Bunga', 'amount' => 750000, 'date' => '2026-05-13'],
            ['source' => 'Pendapatan Lain-Lain BLUD', 'amount' => 1250000, 'date' => '2026-06-14'],
        ];

        foreach ($officialEntries as $entry) {
            $this->actingAs($keuangan)
                ->post(route('revenues.store'), $entry)
                ->assertRedirect(route('revenues.index'));
        }

        // Tambah data historis dengan penamaan lama
        Revenue::create([
            'revenue_number' => 'REV-LEGACY-001',
            'source' => 'Jasa Giro BLUD',
            'amount' => 1000000,
            'date' => '2026-07-01',
        ]);

        $expectedTotal = 1500000 + 2500000 + 500000 + 750000 + 1250000 + 1000000;

        $this->actingAs($keuangan)
            ->get(route('reports.revenue-monthly-matrix', ['year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Keuangan/Reports/RevenueMonthlyMatrix')
                ->where('grand_total.total_realisasi', $expectedTotal)
            );
    }

    public function test_rba_index_does_not_create_junk_shift_for_unregistered_year_via_get(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $this->actingAs($perencanaan)
            ->get(route('perencanaan.rba.index', ['year' => 9999]))
            ->assertOk();

        $this->assertEquals(0, RbaShift::where('year', 9999)->count());
        $this->assertNotEquals(9999, session('active_year'));
    }

    public function test_rba_activate_and_update_item_sync_budget_after_revision_and_rollup_headers_dynamically(): void
    {
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $shift = RbaShift::create([
            'year' => 2026,
            'shift_name' => 'Pergeseran Uji',
            'doc_title' => 'RBA PERGESERAN UJI',
            'period_month' => 'Mei 2026',
            'status' => 'Draft',
        ]);

        $accRoot = RbaAccount::create(['account_code' => '1', 'parent_code' => null, 'account_name' => 'BELANJA', 'period_year' => 2026, 'total_budget' => 0, 'budget_after_revision' => 0, 'remaining_budget' => 0, 'spent_budget' => 0]);
        $accModal = RbaAccount::create(['account_code' => '1.2', 'parent_code' => '1', 'account_name' => 'BELANJA MODAL', 'kategori_belanja' => 'Modal', 'period_year' => 2026, 'total_budget' => 0, 'budget_after_revision' => 0, 'remaining_budget' => 0, 'spent_budget' => 0]);
        $accModalBlud = RbaAccount::create(['account_code' => '1.2.1', 'parent_code' => '1.2', 'account_name' => 'Belanja Modal BLUD', 'kategori_belanja' => 'Modal', 'period_year' => 2026, 'total_budget' => 0, 'budget_after_revision' => 0, 'remaining_budget' => 0, 'spent_budget' => 0]);
        $accTanah = RbaAccount::create(['account_code' => '1.2.1.1', 'parent_code' => '1.2.1', 'account_name' => 'Belanja Modal Tanah', 'kategori_belanja' => 'Modal', 'period_year' => 2026, 'total_budget' => 0, 'budget_after_revision' => 0, 'remaining_budget' => 0, 'spent_budget' => 0]);

        $expRoot = RbaExpenseItem::create(['rba_shift_id' => $shift->id, 'rba_account_id' => $accRoot->id, 'account_code' => '1', 'parent_code' => null, 'account_name' => 'BELANJA', 'level' => 1, 'is_header' => true, 'order_index' => 1]);
        $expModal = RbaExpenseItem::create(['rba_shift_id' => $shift->id, 'rba_account_id' => $accModal->id, 'account_code' => '1.2', 'parent_code' => '1', 'account_name' => 'BELANJA MODAL', 'level' => 2, 'is_header' => true, 'order_index' => 2]);
        $expModalBlud = RbaExpenseItem::create(['rba_shift_id' => $shift->id, 'rba_account_id' => $accModalBlud->id, 'account_code' => '1.2.1', 'parent_code' => '1.2', 'account_name' => 'Belanja Modal BLUD', 'level' => 3, 'is_header' => true, 'order_index' => 3]);
        $expTanah = RbaExpenseItem::create(['rba_shift_id' => $shift->id, 'rba_account_id' => $accTanah->id, 'account_code' => '1.2.1.1', 'parent_code' => '1.2.1', 'account_name' => 'Belanja Modal Tanah', 'level' => 4, 'is_header' => false, 'order_index' => 4]);

        RevenueTarget::create([
            'fiscal_year' => 2026,
            'source_name' => 'Pendapatan Pelayanan Rawat Jalan',
            'category' => 'Jasa Layanan',
            'period_type' => 'monthly',
            'target_yearly' => 100000000,
        ]);

        $this->actingAs($perencanaan)
            ->patch(route('perencanaan.rba.items.update', $expTanah->id), [
                'after_jasa_layanan' => 50000000,
                'after_hasil_kerjasama' => 0,
                'after_lain_lain_sah' => 0,
                'after_silpa' => 0,
                'after_apbd' => 0,
            ])
            ->assertRedirect();

        $this->assertEquals(50000000, (float) $expModalBlud->fresh()->after_total);
        $this->assertEquals(50000000, (float) $expModal->fresh()->after_total);
        $this->assertEquals(50000000, (float) $expRoot->fresh()->after_total);

        $this->actingAs($perencanaan)
            ->patch(route('perencanaan.rba.activate', $shift->id))
            ->assertRedirect();

        $accTanah->refresh();
        $accRoot->refresh();
        $this->assertEquals(50000000, (float) $accTanah->total_budget);
        $this->assertEquals(50000000, (float) $accTanah->budget_after_revision);
        $this->assertEquals(50000000, (float) $accRoot->total_budget);
        $this->assertEquals(50000000, (float) $accRoot->budget_after_revision);
    }

    public function test_standard_price_submission_from_other_unit_does_not_wipe_existing_pending_price(): void
    {
        $division = Division::create([
            'division_code' => 'MED',
            'name' => 'Pelayanan Medik',
            'group' => 'Pelayanan_Keperawatan',
        ]);
        $unitA = Unit::create(['division_id' => $division->id, 'unit_code' => 'IGD', 'name' => 'IGD']);
        $unitB = Unit::create(['division_id' => $division->id, 'unit_code' => 'FAR', 'name' => 'Farmasi']);

        $userA = User::factory()->create(['role' => 'divisi', 'division_id' => $division->id, 'unit_id' => $unitA->id]);
        $userB = User::factory()->create(['role' => 'divisi', 'division_id' => $division->id, 'unit_id' => $unitB->id]);
        $perencanaan = User::factory()->create(['role' => 'perencanaan']);

        $account = RbaAccount::create([
            'account_code' => '1.1.2.1.01',
            'account_name' => 'BMHP',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'period_year' => 2026,
            'total_budget' => 50000000,
            'remaining_budget' => 50000000,
            'spent_budget' => 0,
        ]);

        $item = Item::create([
            'rba_account_id' => $account->id,
            'item_code' => 'ITM-0001',
            'name' => 'Kasa Steril',
            'unit_type' => 'Box',
            'standard_price' => 25000,
            'source' => 'STANDAR',
        ]);

        // Unit A mengajukan pembaruan harga 30000
        $this->actingAs($userA)->post(route('requisitions.store'), [
            'budget_year' => 2026,
            'rba_account_id' => $account->id,
            'sub_kegiatan' => 'Pelayanan BLUD',
            'items' => [
                ['item_id' => $item->id, 'unit_price' => 30000, 'quantity' => 5],
            ],
        ])->assertRedirect();

        $item->refresh();
        $this->assertEquals('PENDING', $item->price_status);
        $this->assertEquals(30000, (float) $item->pending_price);

        // Unit B mengajukan item sama dengan harga standar 25000 -> tidak boleh menghapus pending_price milik Unit A
        $this->actingAs($userB)->post(route('requisitions.store'), [
            'budget_year' => 2026,
            'rba_account_id' => $account->id,
            'sub_kegiatan' => 'Pelayanan BLUD',
            'items' => [
                ['item_id' => $item->id, 'unit_price' => 25000, 'quantity' => 3],
            ],
        ])->assertRedirect();

        $item->refresh();
        $this->assertEquals('PENDING', $item->price_status);
        $this->assertEquals(30000, (float) $item->pending_price);

        // Unit B juga mengajukan pembaruan harga 32000 pada pengajuan baru, lalu Perencanaan menolak milik Unit A -> milik Unit B masih PENDING
        $reqC = Requisition::create([
            'requisition_number' => 'REQ-UNITC-01',
            'division_id' => $division->id,
            'unit_id' => $unitB->id,
            'user_id' => $userB->id,
            'rba_account_id' => $account->id,
            'sub_kegiatan' => 'Pelayanan BLUD',
            'budget_year' => 2026,
            'fiscal_year' => 2026,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 64000,
        ]);
        RequisitionDetail::create([
            'requisition_id' => $reqC->id,
            'item_id' => $item->id,
            'item_name' => $item->name,
            'unit_type' => 'Box',
            'quantity_requested' => 2,
            'unit_price' => 32000,
            'original_unit_price' => 25000,
            'is_price_updated' => true,
            'price_validation_status' => 'PENDING',
            'subtotal' => 64000,
        ]);

        $reqA = Requisition::where('unit_id', $unitA->id)->firstOrFail();
        $detailA = $reqA->requisitionDetails()->firstOrFail();

        $this->actingAs($perencanaan)->put(route('perencanaan.requisitions.update', $reqA->id), [
            'status' => 'Disetujui',
            'items' => [
                ['id' => $detailA->id, 'quantity_approved' => 5, 'price_validation_status' => 'TIDAK_SAH'],
            ],
        ])->assertRedirect();

        // Karena reqC masih Pending_Perencanaan dengan price_validation_status=PENDING, master item tetap PENDING
        $this->assertEquals('PENDING', $item->fresh()->price_status);
    }

    public function test_super_admin_user_controller_rejects_mismatched_unit_and_division(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $div1 = Division::create(['division_code' => 'D1', 'name' => 'Divisi 1', 'group' => 'Pelayanan_Keperawatan']);
        $div2 = Division::create(['division_code' => 'D2', 'name' => 'Divisi 2', 'group' => 'Pelayanan_Keperawatan']);
        $unit2 = Unit::create(['division_id' => $div2->id, 'unit_code' => 'U2', 'name' => 'Unit 2']);

        $this->actingAs($superAdmin)
            ->post(route('superadmin.users.store'), [
                'name' => 'Staf Salah Unit',
                'email' => 'salahunit@rsj.com',
                'password' => 'Rahasia2026Aman',
                'role' => 'divisi',
                'division_id' => $div1->id,
                'unit_id' => $unit2->id,
            ])
            ->assertSessionHasErrors('unit_id');

        $this->assertDatabaseMissing('users', ['email' => 'salahunit@rsj.com']);
    }
}
