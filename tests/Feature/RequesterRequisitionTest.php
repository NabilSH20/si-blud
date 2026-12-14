<?php

namespace Tests\Feature;

use App\Models\Division;
use App\Models\Item;
use App\Models\RbaAccount;
use App\Models\Requisition;
use App\Models\RequisitionDetail;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RequesterRequisitionTest extends TestCase
{
    use RefreshDatabase;

    private Division $medikDivision;

    private Division $penunjangDivision;

    private Unit $farmasiUnit;

    private Unit $radiologiUnit;

    private User $farmasiUser;

    private User $radiologiUser;

    private RbaAccount $rbaOperasiBlud;

    private RbaAccount $rbaModalBlud;

    private RbaAccount $rbaApbd;

    private Item $itemObat;

    private Item $itemAlkesModal;

    protected function setUp(): void
    {
        parent::setUp();

        session(['active_year' => 2027]);

        // 1. Setup Divisions & Units (RSJ Tampan structure)
        $this->medikDivision = Division::create([
            'name' => 'Bidang Pelayanan Medik',
            'division_code' => 'MEDIK',
            'group' => 'Pelayanan_Keperawatan',
        ]);

        $this->penunjangDivision = Division::create([
            'name' => 'Bidang Penunjang Medik & Diklit',
            'division_code' => 'PENUNJANG_DIKLIT',
            'group' => 'Pelayanan_Keperawatan',
        ]);

        $this->farmasiUnit = Unit::create([
            'division_id' => $this->medikDivision->id,
            'name' => 'Instalasi Farmasi',
            'unit_code' => 'FAR',
        ]);

        $this->radiologiUnit = Unit::create([
            'division_id' => $this->penunjangDivision->id,
            'name' => 'Instalasi Radiologi',
            'unit_code' => 'RAD',
        ]);

        // 2. Setup Users with NIP and Position
        $this->farmasiUser = User::factory()->create([
            'name' => 'apt. Siti Rahma, S.Farm',
            'nip' => '198705122011012003',
            'position' => 'Kepala Instalasi Farmasi',
            'role' => 'divisi',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'is_active' => true,
        ]);

        $this->radiologiUser = User::factory()->create([
            'name' => 'dr. Agus Radiolog, Sp.Rad',
            'nip' => '198302152008011002',
            'position' => 'Kepala Instalasi Radiologi',
            'role' => 'divisi',
            'division_id' => $this->penunjangDivision->id,
            'unit_id' => $this->radiologiUnit->id,
            'is_active' => true,
        ]);

        // 3. Setup RBA Accounts (BLUD vs APBD)
        $this->rbaOperasiBlud = RbaAccount::create([
            'account_code' => '5.1.02.01.01.0001',
            'account_name' => 'Belanja Bahan Obat-Obatan BLUD',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'total_budget' => 500000000,
            'remaining_budget' => 500000000,
            'period_year' => 2026,
        ]);

        $this->rbaModalBlud = RbaAccount::create([
            'account_code' => '5.2.02.08.01.0001',
            'account_name' => 'Belanja Modal Alat Kedokteran Radiologi BLUD',
            'kategori_belanja' => 'Modal',
            'sumber_dana' => 'BLUD',
            'total_budget' => 800000000,
            'remaining_budget' => 800000000,
            'period_year' => 2026,
        ]);

        $this->rbaApbd = RbaAccount::create([
            'account_code' => '5.1.02.99.99.9999',
            'account_name' => 'Belanja Bersumber Dana APBD',
            'kategori_belanja' => 'Operasi',
            'sumber_dana' => 'APBD',
            'total_budget' => 100000000,
            'remaining_budget' => 100000000,
            'period_year' => 2026,
        ]);

        // 4. Setup Items
        $this->itemObat = Item::create([
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'item_code' => 'FAR-001',
            'name' => 'Risperidone 2mg Tablet',
            'specification' => 'Box 5 blister @ 10 tablet',
            'unit_type' => 'Box',
            'standard_price' => 75000,
        ]);

        $this->itemAlkesModal = Item::create([
            'rba_account_id' => $this->rbaModalBlud->id,
            'item_code' => 'RAD-001',
            'name' => 'X-Ray Film Digitizer Scanner',
            'specification' => 'High resolution medical scanner DICOM compliant',
            'unit_type' => 'Unit',
            'standard_price' => 150000000,
        ]);
    }

    public function test_index_page_provides_modal_blud_accounts_and_planning_options(): void
    {
        $response = $this->actingAs($this->farmasiUser)->get(route('requisitions.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Divisi/Requisitions/Index')
            ->where('defaultFiscalYear', 2027)
            ->has('subKegiatanOptions')
            ->has('rbaAccounts', 2) // only BLUD (Operasi & Modal), APBD is excluded
            ->where('userUnit.unit_code', 'FAR')
            ->where('userDivision.division_code', 'MEDIK')
        );

        $this->assertFalse(Route::has('requisitions.create'));
    }

    public function test_unit_can_submit_belanja_operasi_blud_for_fiscal_year_2027(): void
    {
        $payload = [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'nomor_surat_unit' => '045/FAR/RSJ/X/2026',
            'urgency_reason' => 'Perencanaan kebutuhan obat antipsikotik pasien rawat inap dan rawat jalan untuk TA 2027.',
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 100,
                ],
            ],
        ];

        $response = $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), $payload);

        $response->assertRedirect(route('requisitions.index'));
        $this->assertDatabaseHas('requisitions', [
            'unit_id' => $this->farmasiUnit->id,
            'division_id' => $this->medikDivision->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'nomor_surat_unit' => '045/FAR/RSJ/X/2026',
            'status' => 'Pending_Perencanaan',
            'total_estimated' => 7500000, // 100 * 75,000
        ]);

        $requisition = Requisition::where('user_id', $this->farmasiUser->id)->first();
        $this->assertCount(1, $requisition->requisitionDetails);
        $this->assertEquals(7500000, $requisition->requisitionDetails->first()->subtotal);
    }

    public function test_unit_can_submit_belanja_modal_blud_for_fiscal_year_2027(): void
    {
        $payload = [
            'rba_account_id' => $this->rbaModalBlud->id,
            'jenis_belanja' => 'Modal',
            'sub_kegiatan' => 'Pengadaan Sarana dan Prasarana Medis/Non-Medis (Belanja Modal)',
            'fiscal_year' => 2027,
            'nomor_surat_unit' => '012/RAD/MODAL/2026',
            'urgency_reason' => 'Digitalisasi layanan radiologi RSJ Tampan sesuai standar akreditasi rumah sakit.',
            'items' => [
                [
                    'item_id' => $this->itemAlkesModal->id,
                    'quantity' => 1,
                ],
            ],
        ];

        $response = $this->actingAs($this->radiologiUser)->post(route('requisitions.store'), $payload);

        $response->assertRedirect(route('requisitions.index'));
        $this->assertDatabaseHas('requisitions', [
            'unit_id' => $this->radiologiUnit->id,
            'division_id' => $this->penunjangDivision->id,
            'user_id' => $this->radiologiUser->id,
            'jenis_belanja' => 'Modal',
            'sumber_dana' => 'BLUD',
            'fiscal_year' => 2027,
            'total_estimated' => 150000000,
        ]);
    }

    public function test_data_isolation_unit_only_views_its_own_requisitions(): void
    {
        // 1. Create requisition for Farmasi
        Requisition::create([
            'requisition_number' => 'REQ-20261001-0001',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 5000000,
        ]);

        // 2. Create requisition for Radiologi
        Requisition::create([
            'requisition_number' => 'REQ-20261001-0002',
            'division_id' => $this->penunjangDivision->id,
            'unit_id' => $this->radiologiUnit->id,
            'user_id' => $this->radiologiUser->id,
            'rba_account_id' => $this->rbaModalBlud->id,
            'jenis_belanja' => 'Modal',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pengadaan Sarana dan Prasarana Medis/Non-Medis (Belanja Modal)',
            'fiscal_year' => 2027,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 150000000,
        ]);

        // Acting as Farmasi User -> must ONLY see 1 requisition (Farmasi), NOT Radiologi
        $responseFarmasi = $this->actingAs($this->farmasiUser)->get(route('requisitions.index'));
        $responseFarmasi->assertOk();
        $responseFarmasi->assertInertia(fn (Assert $page) => $page
            ->component('Divisi/Requisitions/Index')
            ->has('requisitions', 1)
            ->where('requisitions.0.requisition_number', 'REQ-20261001-0001')
            ->where('requisitions.0.unit_id', $this->farmasiUnit->id)
        );

        // Acting as Radiologi User -> must ONLY see 1 requisition (Radiologi), NOT Farmasi
        $responseRadiologi = $this->actingAs($this->radiologiUser)->get(route('requisitions.index'));
        $responseRadiologi->assertOk();
        $responseRadiologi->assertInertia(fn (Assert $page) => $page
            ->component('Divisi/Requisitions/Index')
            ->has('requisitions', 1)
            ->where('requisitions.0.requisition_number', 'REQ-20261001-0002')
            ->where('requisitions.0.unit_id', $this->radiologiUnit->id)
        );
    }

    public function test_show_and_print_requisition_page_loads_with_complete_document_data(): void
    {
        $requisition = Requisition::create([
            'requisition_number' => 'REQ-20261001-0003',
            'nomor_surat_unit' => '99/FAR/NOTA/2026',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'urgency_reason' => 'Stok obat krisis untuk triwulan I TA 2027.',
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 750000,
        ]);

        RequisitionDetail::create([
            'requisition_id' => $requisition->id,
            'item_id' => $this->itemObat->id,
            'item_name' => $this->itemObat->name,
            'unit_type' => 'Box',
            'specification' => $this->itemObat->specification,
            'quantity_requested' => 10,
            'unit_price' => 75000,
            'subtotal' => 750000,
        ]);

        // Test Show Page
        $showResponse = $this->actingAs($this->farmasiUser)->get(route('requisitions.show', $requisition->id));
        $showResponse->assertOk();
        $showResponse->assertInertia(fn (Assert $page) => $page
            ->component('Divisi/Requisitions/Show')
            ->where('requisition.requisition_number', 'REQ-20261001-0003')
            ->where('requisition.fiscal_year', 2027)
            ->where('requisition.sub_kegiatan', 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan')
            ->where('requisition.nomor_surat_unit', '99/FAR/NOTA/2026')
            ->has('requisition.requisition_details', 1)
        );

        // Test Print Page
        $printResponse = $this->actingAs($this->farmasiUser)->get(route('requisitions.print', $requisition->id));
        $printResponse->assertOk();
        $printResponse->assertInertia(fn (Assert $page) => $page
            ->component('Shared/PrintRequisition')
            ->where('requisition.requisition_number', 'REQ-20261001-0003')
            ->where('requisition.fiscal_year', 2027)
            ->where('requisition.user.nip', '198705122011012003')
        );
    }

    public function test_index_page_provides_master_data_for_popup_modal(): void
    {
        $response = $this->actingAs($this->farmasiUser)->get(route('requisitions.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Divisi/Requisitions/Index')
            ->where('defaultFiscalYear', 2027)
            ->has('rbaAccounts', 2) // only BLUD (Operasi & Modal)
            ->has('items', 2)
            ->has('subKegiatanOptions', 5)
            ->where('userUnit.unit_code', 'FAR')
            ->where('userDivision.division_code', 'MEDIK')
        );
    }

    public function test_unit_can_update_pending_requisition(): void
    {
        $requisition = Requisition::create([
            'requisition_number' => 'REQ-20261001-0010',
            'nomor_surat_unit' => '001/FAR/2026',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'urgency_reason' => 'Draft awal.',
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 750000,
        ]);

        RequisitionDetail::create([
            'requisition_id' => $requisition->id,
            'item_id' => $this->itemObat->id,
            'item_name' => $this->itemObat->name,
            'unit_type' => 'Box',
            'specification' => $this->itemObat->specification,
            'quantity_requested' => 10,
            'unit_price' => 75000,
            'subtotal' => 750000,
        ]);

        $updatePayload = [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Penyelenggaraan Tata Kelola dan Administrasi BLUD',
            'fiscal_year' => 2027,
            'nomor_surat_unit' => '001/FAR/REV/2026',
            'urgency_reason' => 'Revisi peningkatan kebutuhan obat untuk 1 tahun ke depan.',
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 25, // 25 * 75,000 = 1,875,000
                ],
            ],
        ];

        $response = $this->actingAs($this->farmasiUser)->put(route('requisitions.update', $requisition->id), $updatePayload);

        $response->assertRedirect(route('requisitions.index'));
        $response->assertSessionHas('success');

        $this->assertDatabaseHas('requisitions', [
            'id' => $requisition->id,
            'nomor_surat_unit' => '001/FAR/REV/2026',
            'sub_kegiatan' => 'Penyelenggaraan Tata Kelola dan Administrasi BLUD',
            'total_estimated' => 1875000,
            'status' => 'Pending_Perencanaan',
        ]);

        $this->assertDatabaseHas('requisition_details', [
            'requisition_id' => $requisition->id,
            'item_id' => $this->itemObat->id,
            'quantity_requested' => 25,
            'subtotal' => 1875000,
        ]);
    }

    public function test_unit_cannot_update_non_pending_requisition(): void
    {
        $requisition = Requisition::create([
            'requisition_number' => 'REQ-20261001-0020',
            'nomor_surat_unit' => '002/FAR/2026',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'status' => Requisition::STATUS_DISETUJUI, // Sudah disetujui final oleh perencanaan
            'submission_date' => today(),
            'total_estimated' => 750000,
        ]);

        $updatePayload = [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 50,
                ],
            ],
        ];

        $response = $this->actingAs($this->farmasiUser)->put(route('requisitions.update', $requisition->id), $updatePayload);

        $response->assertSessionHas('error');
        $this->assertEquals(750000, $requisition->fresh()->total_estimated);
    }

    public function test_unit_cannot_update_other_units_requisition(): void
    {
        $radiologiReq = Requisition::create([
            'requisition_number' => 'REQ-20261001-0030',
            'division_id' => $this->penunjangDivision->id,
            'unit_id' => $this->radiologiUnit->id,
            'user_id' => $this->radiologiUser->id,
            'rba_account_id' => $this->rbaModalBlud->id,
            'jenis_belanja' => 'Modal',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pengadaan Sarana dan Prasarana Medis/Non-Medis (Belanja Modal)',
            'fiscal_year' => 2027,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 150000000,
        ]);

        $payload = [
            'rba_account_id' => $this->rbaModalBlud->id,
            'jenis_belanja' => 'Modal',
            'sub_kegiatan' => 'Pengadaan Sarana dan Prasarana Medis/Non-Medis (Belanja Modal)',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemAlkesModal->id,
                    'quantity' => 2,
                ],
            ],
        ];

        // Farmasi user attempts to update Radiologi's requisition
        $response = $this->actingAs($this->farmasiUser)->put(route('requisitions.update', $radiologiReq->id), $payload);

        $response->assertForbidden();
    }

    public function test_unit_can_submit_requisition_with_adjusted_item_price_and_updates_master_item(): void
    {
        // Initial price: 75,000
        $this->assertEquals(75000, (float) $this->itemObat->standard_price);

        $payload = [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'nomor_surat_unit' => '088/FAR/RSJ/2026',
            'urgency_reason' => 'Kenaikan harga pasar obat antipsikotik.',
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 10,
                    'unit_price' => 85000, // Adjusted from 75,000 to 85,000
                ],
            ],
        ];

        $response = $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), $payload);

        $response->assertRedirect(route('requisitions.index'));

        // Verify requisition detail saved adjusted price, original price snapshot, and pending price validation status
        $this->assertDatabaseHas('requisition_details', [
            'item_id' => $this->itemObat->id,
            'quantity_requested' => 10,
            'unit_price' => 85000,
            'original_unit_price' => 75000,
            'is_price_updated' => true,
            'price_validation_status' => 'PENDING',
            'subtotal' => 850000,
        ]);

        // Master standard_price MUST NOT be overwritten prematurely before Perencanaan validation
        $freshItem = $this->itemObat->fresh();
        $this->assertEquals(75000, (float) $freshItem->standard_price);
        $this->assertEquals(85000, (float) $freshItem->pending_price);
        $this->assertEquals('PENDING', $freshItem->price_status);
        $this->assertEquals($this->farmasiUnit->id, $freshItem->price_origin_unit_id);
    }

    public function test_unit_can_submit_requisition_with_brand_new_manual_item(): void
    {
        $payload = [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'nomor_surat_unit' => '099/FAR/RSJ/2026',
            'urgency_reason' => 'Pengadaan item baru yang belum terdaftar di katalog.',
            'items' => [
                [
                    'is_new' => true,
                    'name' => 'Kassa Steril 16x16 Onemed',
                    'specification' => 'Steril isi 10 pouch per box',
                    'unit_type' => 'Box',
                    'unit_price' => 45000,
                    'quantity' => 50,
                ],
            ],
        ];

        $response = $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), $payload);

        $response->assertRedirect(route('requisitions.index'));

        // Verify the new item was created in items table
        $this->assertDatabaseHas('items', [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'name' => 'Kassa Steril 16x16 Onemed',
            'specification' => 'Steril isi 10 pouch per box',
            'unit_type' => 'Box',
            'standard_price' => 45000,
            'source' => 'USULAN_UNIT',
            'origin_unit_id' => $this->farmasiUnit->id,
        ]);

        $newItem = Item::where('name', 'Kassa Steril 16x16 Onemed')->first();
        $this->assertNotNull($newItem);
        $this->assertStringStartsWith('ITM-', $newItem->item_code);
        $this->assertTrue($newItem->isFromUnit());

        // Verify requisition detail is linked to the newly created item with BARU validation tracking
        $this->assertDatabaseHas('requisition_details', [
            'item_id' => $newItem->id,
            'item_name' => 'Kassa Steril 16x16 Onemed',
            'unit_type' => 'Box',
            'is_new_item' => true,
            'item_validation_status' => 'PENDING',
            'quantity_requested' => 50,
            'unit_price' => 45000,
            'subtotal' => 2250000,
        ]);
    }

    public function test_unit_can_update_requisition_with_price_changes_and_manual_items(): void
    {
        $requisition = Requisition::create([
            'requisition_number' => 'REQ-20261001-0050',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 750000,
        ]);

        RequisitionDetail::create([
            'requisition_id' => $requisition->id,
            'item_id' => $this->itemObat->id,
            'item_name' => $this->itemObat->name,
            'unit_type' => $this->itemObat->unit_type,
            'quantity_requested' => 10,
            'unit_price' => 75000,
            'subtotal' => 750000,
        ]);

        $updatePayload = [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 10,
                    'unit_price' => 90000, // Updated price
                ],
                [
                    'is_new' => true,
                    'name' => 'Alkohol Swab Onemed Extra',
                    'specification' => 'Box isi 100 pcs',
                    'unit_type' => 'Box',
                    'unit_price' => 25000,
                    'quantity' => 20,
                ],
            ],
        ];

        $response = $this->actingAs($this->farmasiUser)->put(route('requisitions.update', $requisition->id), $updatePayload);

        $response->assertRedirect(route('requisitions.index'));

        // Total: (10 * 90,000) + (20 * 25,000) = 900,000 + 500,000 = 1,400,000
        $this->assertEquals(1400000, (float) $requisition->fresh()->total_estimated);

        // Catalog standard_price stays 75,000 until Perencanaan approves pending_price 90,000
        $freshObat = $this->itemObat->fresh();
        $this->assertEquals(75000, (float) $freshObat->standard_price);
        $this->assertEquals(90000, (float) $freshObat->pending_price);
        $this->assertEquals('PENDING', $freshObat->price_status);

        $this->assertDatabaseHas('items', [
            'name' => 'Alkohol Swab Onemed Extra',
            'standard_price' => 25000,
            'source' => 'USULAN_UNIT',
            'origin_unit_id' => $this->farmasiUnit->id,
        ]);

        $this->assertDatabaseHas('requisition_details', [
            'requisition_id' => $requisition->id,
            'item_id' => $this->itemObat->id,
            'unit_price' => 90000,
            'original_unit_price' => 75000,
            'is_price_updated' => true,
            'price_validation_status' => 'PENDING',
        ]);
    }

    public function test_requester_can_delete_pending_requisition(): void
    {
        $requisition = Requisition::create([
            'requisition_number' => 'REQ-FAR-DELETE-001',
            'submission_date' => now(),
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan Farmasi',
            'fiscal_year' => 2027,
            'budget_year' => 2027,
            'status' => 'Pending_Perencanaan',
            'total_estimated' => 50000,
        ]);

        RequisitionDetail::create([
            'requisition_id' => $requisition->id,
            'item_id' => $this->itemObat->id,
            'quantity_requested' => 1,
            'unit_price' => 50000,
            'subtotal' => 50000,
        ]);

        $response = $this->actingAs($this->farmasiUser)->delete(route('requisitions.destroy', $requisition->id));

        $response->assertRedirect(route('requisitions.index'));
        $this->assertDatabaseMissing('requisitions', ['id' => $requisition->id]);
        $this->assertDatabaseMissing('requisition_details', ['requisition_id' => $requisition->id]);
    }

    public function test_requester_cannot_delete_approved_requisition(): void
    {
        $requisition = Requisition::create([
            'requisition_number' => 'REQ-FAR-LOCKED-001',
            'submission_date' => now(),
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan Farmasi',
            'fiscal_year' => 2027,
            'budget_year' => 2027,
            'status' => Requisition::STATUS_DISETUJUI,
            'total_estimated' => 50000,
        ]);

        $response = $this->actingAs($this->farmasiUser)->delete(route('requisitions.destroy', $requisition->id));

        $this->assertDatabaseHas('requisitions', ['id' => $requisition->id]);
    }

    public function test_requester_can_submit_campuran_requisition_with_both_operasional_and_modal_items(): void
    {
        $payload = [
            'sub_kegiatan' => 'PELAYANAN FARMASI 2027',
            'fiscal_year' => 2027,
            'nomor_surat_unit' => '099/FAR/CAMPURAN/2026',
            'urgency_reason' => 'Pengajuan gabungan kebutuhan operasional obat dan modal alat penyimpanan obat.',
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 10,
                    'unit_price' => 75000,
                    'jenis_belanja' => 'Operasi',
                    'rba_account_id' => $this->rbaOperasiBlud->id,
                ],
                [
                    'item_id' => $this->itemAlkesModal->id,
                    'quantity' => 2,
                    'unit_price' => 150000000,
                    'jenis_belanja' => 'Modal',
                    'rba_account_id' => $this->rbaModalBlud->id,
                ],
            ],
        ];

        $response = $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), $payload);

        $response->assertRedirect(route('requisitions.index'));

        $this->assertDatabaseHas('requisitions', [
            'unit_id' => $this->farmasiUnit->id,
            'jenis_belanja' => 'Campuran',
            'sub_kegiatan' => 'PELAYANAN FARMASI 2027',
            'total_operasional' => 750000, // 10 * 75.000
            'total_modal' => 300000000, // 2 * 150.000.000
            'total_estimated' => 300750000,
        ]);

        $requisition = Requisition::where('nomor_surat_unit', '099/FAR/CAMPURAN/2026')->first();
        $this->assertNotNull($requisition);
        $this->assertCount(2, $requisition->requisitionDetails);
    }

    public function test_requester_can_create_requisition_with_program_and_performance_indicators(): void
    {
        $payload = [
            'program' => 'Program Peningkatan Pelayanan Kesehatan Pada BLUD RSJ',
            'kegiatan' => '1. Pelayanan Kesehatan Jiwa',
            'sub_kegiatan' => 'PELAYANAN FARMASI 2027',
            'tolok_ukur_output' => 'Tersedianya obat-obatan dan perbekalan farmasi',
            'target_output' => '100%',
            'tolok_ukur_outcome' => 'Pelayanan resep obat tepat waktu < 15 menit',
            'target_outcome' => '95%',
            'nomor_surat_unit' => '101/FAR/RBA/2027',
            'urgency_reason' => 'Kebutuhan obat rutin rawat inap',
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'rba_account_id' => $this->rbaOperasiBlud->id,
                    'jenis_belanja' => 'Operasi',
                    'quantity' => 20,
                    'unit_price' => 75000,
                    'is_new' => false,
                ],
            ],
        ];

        $response = $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), $payload);
        $response->assertRedirect(route('requisitions.index'));

        $this->assertDatabaseHas('requisitions', [
            'unit_id' => $this->farmasiUnit->id,
            'program' => 'Program Peningkatan Pelayanan Kesehatan Pada BLUD RSJ',
            'kegiatan' => '1. Pelayanan Kesehatan Jiwa',
            'sub_kegiatan' => 'PELAYANAN FARMASI 2027',
            'tolok_ukur_output' => 'Tersedianya obat-obatan dan perbekalan farmasi',
            'target_output' => '100%',
            'tolok_ukur_outcome' => 'Pelayanan resep obat tepat waktu < 15 menit',
            'target_outcome' => '95%',
        ]);

        $requisition = Requisition::where('nomor_surat_unit', '101/FAR/RBA/2027')->first();
        $this->assertNotNull($requisition);

        // Test Print View renders program and indicators
        $printResponse = $this->actingAs($this->farmasiUser)->get(route('requisitions.print', $requisition->id));
        $printResponse->assertOk();
    }

    public function test_requester_can_edit_and_resubmit_rejected_requisition(): void
    {
        $requisition = Requisition::create([
            'requisition_number' => 'REQ-REJECT-001',
            'nomor_surat_unit' => '099/FAR/REJ/2026',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan',
            'fiscal_year' => 2027,
            'budget_year' => 2028,
            'status' => 'Ditolak',
            'submission_date' => today(),
            'total_estimated' => 750000,
            'total_approved' => 500000,
            'notes_perencanaan' => 'Harap perbaiki spesifikasi dan kuantitas barang.',
        ]);

        RequisitionDetail::create([
            'requisition_id' => $requisition->id,
            'item_id' => $this->itemObat->id,
            'item_name' => $this->itemObat->name,
            'unit_type' => $this->itemObat->unit_type,
            'specification' => $this->itemObat->specification,
            'quantity_requested' => 10,
            'quantity_approved' => null,
            'unit_price' => 75000,
            'subtotal' => 750000,
        ]);

        // 1. Requisitions edit route is closed, modal handled on index
        $this->assertFalse(Route::has('requisitions.edit'));
        $indexResponse = $this->actingAs($this->farmasiUser)->get(route('requisitions.index', ['edit' => $requisition->id]));
        $indexResponse->assertOk();

        // 2. Resubmit updated requisition
        $resubmitPayload = [
            'sub_kegiatan' => 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan - Revisi',
            'nomor_surat_unit' => '099/FAR/REJ/2026/REV',
            'urgency_reason' => 'Telah diperbaiki sesuai catatan perencana.',
            'fiscal_year' => 2027,
            'budget_year' => 2028,
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 20,
                    'unit_price' => 75000,
                    'is_new' => false,
                ],
            ],
        ];

        $updateResponse = $this->actingAs($this->farmasiUser)->put(
            route('requisitions.update', $requisition->id),
            $resubmitPayload
        );

        $updateResponse->assertRedirect(route('requisitions.index'));
        $updateResponse->assertSessionHas('success');

        $freshReq = $requisition->fresh();
        $this->assertEquals('Pending_Perencanaan', $freshReq->status);
        $this->assertEquals(0, $freshReq->total_approved);
        $this->assertEquals(1500000, $freshReq->total_estimated);
        $this->assertEquals('099/FAR/REJ/2026/REV', $freshReq->nomor_surat_unit);
        $this->assertEquals('Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan - Revisi', $freshReq->sub_kegiatan);
    }

    public function test_deleting_requisition_clears_orphan_pending_price_on_master_item(): void
    {
        $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Pelayanan Farmasi 2027',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 5,
                    'unit_price' => 88000,
                ],
            ],
        ])->assertRedirect(route('requisitions.index'));

        $this->actingAs($this->radiologiUser)->post(route('requisitions.store'), [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Pelayanan Radiologi 2027',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 3,
                    'unit_price' => 92000,
                ],
            ],
        ])->assertRedirect(route('requisitions.index'));

        $reqFarmasi = Requisition::where('unit_id', $this->farmasiUnit->id)->latest('id')->firstOrFail();
        $reqRadiologi = Requisition::where('unit_id', $this->radiologiUnit->id)->latest('id')->firstOrFail();

        $freshItem = $this->itemObat->fresh();
        $this->assertEquals('PENDING', $freshItem->price_status);
        $this->assertEquals(92000, (float) $freshItem->pending_price);

        // Deleting Radiologi requisition must fall back pending_price to Farmasi's pending requisition
        $this->actingAs($this->radiologiUser)->delete(route('requisitions.destroy', $reqRadiologi->id))
            ->assertRedirect(route('requisitions.index'));

        $freshItem = $this->itemObat->fresh();
        $this->assertEquals('PENDING', $freshItem->price_status);
        $this->assertEquals(88000, (float) $freshItem->pending_price);
        $this->assertEquals($this->farmasiUnit->id, $freshItem->price_origin_unit_id);

        // Deleting the last pending requisition must clear pending_price completely
        $this->actingAs($this->farmasiUser)->delete(route('requisitions.destroy', $reqFarmasi->id))
            ->assertRedirect(route('requisitions.index'));

        $freshItem = $this->itemObat->fresh();
        $this->assertEquals('NONE', $freshItem->price_status);
        $this->assertNull($freshItem->pending_price);
        $this->assertNull($freshItem->price_origin_unit_id);
    }

    public function test_removing_price_updated_item_during_update_clears_orphan_pending_price(): void
    {
        $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sub_kegiatan' => 'Pelayanan Farmasi 2027',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 5,
                    'unit_price' => 95000,
                ],
                [
                    'item_id' => $this->itemAlkesModal->id,
                    'quantity' => 1,
                    'unit_price' => 150000000,
                ],
            ],
        ])->assertRedirect(route('requisitions.index'));

        $this->assertEquals('PENDING', $this->itemObat->fresh()->price_status);

        $requisition = Requisition::where('unit_id', $this->farmasiUnit->id)->latest('id')->firstOrFail();

        // Update requisition removing itemObat completely
        $this->actingAs($this->farmasiUser)->put(route('requisitions.update', $requisition->id), [
            'rba_account_id' => $this->rbaModalBlud->id,
            'jenis_belanja' => 'Modal',
            'sub_kegiatan' => 'Pengadaan Alat Radiologi',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemAlkesModal->id,
                    'quantity' => 1,
                    'unit_price' => 150000000,
                ],
            ],
        ])->assertRedirect(route('requisitions.index'));

        $freshItem = $this->itemObat->fresh();
        $this->assertEquals('NONE', $freshItem->price_status);
        $this->assertNull($freshItem->pending_price);
        $this->assertNull($freshItem->price_origin_unit_id);
    }

    public function test_store_rejects_rejected_catalog_item_and_apbd_account(): void
    {
        $rejectedItem = Item::create([
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'item_code' => 'REJ-001',
            'name' => 'Barang Ditolak Katalog',
            'unit_type' => 'Unit',
            'standard_price' => 100000,
            'source' => 'DITOLAK',
        ]);

        // 1. Rejects DITOLAK catalog item
        $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), [
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'sub_kegiatan' => 'Pelayanan Farmasi',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $rejectedItem->id,
                    'quantity' => 1,
                ],
            ],
        ])->assertSessionHasErrors('items.0.item_id');

        // 2. Rejects APBD account on top-level and item-level
        $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), [
            'rba_account_id' => $this->rbaApbd->id,
            'sub_kegiatan' => 'Pelayanan Farmasi',
            'fiscal_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'rba_account_id' => $this->rbaApbd->id,
                    'quantity' => 1,
                ],
            ],
        ])->assertSessionHasErrors(['rba_account_id', 'items.0.rba_account_id']);
    }

    public function test_index_cross_year_fiscal_year_filter_does_not_leak_other_budget_year(): void
    {
        Requisition::create([
            'requisition_number' => 'REQ-CROSS-2027',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan 2027',
            'fiscal_year' => 2026,
            'budget_year' => 2027,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 75000,
        ]);

        Requisition::create([
            'requisition_number' => 'REQ-LEGACY-2026',
            'division_id' => $this->medikDivision->id,
            'unit_id' => $this->farmasiUnit->id,
            'user_id' => $this->farmasiUser->id,
            'rba_account_id' => $this->rbaOperasiBlud->id,
            'jenis_belanja' => 'Operasi',
            'sumber_dana' => 'BLUD',
            'sub_kegiatan' => 'Pelayanan 2026',
            'fiscal_year' => 2026,
            'budget_year' => 2026,
            'status' => 'Pending_Perencanaan',
            'submission_date' => today(),
            'total_estimated' => 75000,
        ]);

        $this->actingAs($this->farmasiUser)
            ->get(route('requisitions.index', ['fiscal_year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('requisitions', 1)
                ->where('requisitions.0.requisition_number', 'REQ-LEGACY-2026')
            );

        // ?create=1&jenis=Modal must still return all requisition types & reset selectedJenis to ALL
        $this->actingAs($this->farmasiUser)
            ->get(route('requisitions.index', ['create' => 1, 'jenis' => 'Modal']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('selectedJenis', 'ALL')
                ->has('requisitions', 1)
                ->where('requisitions.0.requisition_number', 'REQ-CROSS-2027')
            );
    }

    public function test_index_and_print_eager_load_item_rba_account_for_campuran_requisition(): void
    {
        $this->actingAs($this->farmasiUser)->post(route('requisitions.store'), [
            'sub_kegiatan' => 'PELAYANAN CAMPURAN 2027',
            'fiscal_year' => 2027,
            'budget_year' => 2027,
            'items' => [
                [
                    'item_id' => $this->itemObat->id,
                    'quantity' => 2,
                    'unit_price' => 75000,
                ],
                [
                    'item_id' => $this->itemAlkesModal->id,
                    'quantity' => 1,
                    'unit_price' => 150000000,
                ],
            ],
        ])->assertRedirect(route('requisitions.index'));

        $requisition = Requisition::where('sub_kegiatan', 'PELAYANAN CAMPURAN 2027')->firstOrFail();
        $this->assertEquals('Campuran', $requisition->jenis_belanja);

        $this->actingAs($this->farmasiUser)
            ->get(route('requisitions.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('requisitions.0.requisition_details', 2)
                ->where('requisitions.0.requisition_details.0.item.rba_account.kategori_belanja', 'Operasi')
                ->where('requisitions.0.requisition_details.1.item.rba_account.kategori_belanja', 'Modal')
            );

        $this->actingAs($this->farmasiUser)
            ->get(route('requisitions.print', $requisition->id))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('requisition.requisition_details.0.item.rba_account.kategori_belanja', 'Operasi')
                ->where('requisition.requisition_details.1.item.rba_account.kategori_belanja', 'Modal')
            );
    }
}
