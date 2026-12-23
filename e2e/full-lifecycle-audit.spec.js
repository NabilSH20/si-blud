import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'test-results', 'e2e_screenshots');

const USERS = {
  superAdmin: { nip: '198501012010011000', password: 'password', label: 'Super Admin' },
  keuangan: { nip: '199001012020011013', password: 'password', label: 'Keuangan' },
  perencanaan: { nip: '199001012020011012', password: 'password', label: 'Perencanaan' },
  igd: { nip: '199001012020011001', password: 'password', label: 'IGD (Unit)' },
};

async function snap(page, name) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${name}.png`),
    fullPage: true,
  });
}

async function loginAs(page, user, fiscalYear) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.waitForSelector('#fiscal_year');

  const optionExists = await page.locator(`#fiscal_year option[value="${fiscalYear}"]`).count();
  expect(optionExists, `Fiscal year ${fiscalYear} option should exist on login screen`).toBeGreaterThan(0);

  await page.selectOption('#fiscal_year', String(fiscalYear));
  await page.fill('#email', user.nip);
  await page.fill('#password', user.password);
  await page.fill('#captcha', 'TEST1');

  await Promise.all([
    page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15000 }),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForLoadState('networkidle');
}

async function logout(page) {
  // Profile trigger sits inside top-right <header> and toggles the menu containing "Keluar (Log Out)"
  const headerButtons = page.locator('header button');
  const count = await headerButtons.count();
  let clickedLogout = false;

  for (let i = count - 1; i >= 0; i--) {
    const btn = headerButtons.nth(i);
    if (!(await btn.isVisible())) continue;
    await btn.click();
    const logoutBtn = page.getByRole('button', { name: /Keluar \(Log Out\)/i });
    if (await logoutBtn.isVisible({ timeout: 1200 }).catch(() => false)) {
      await Promise.all([
        page.waitForURL(/\/login/, { timeout: 15000 }),
        logoutBtn.click(),
      ]);
      clickedLogout = true;
      break;
    }
  }

  if (!clickedLogout) {
    // Fallback link in case rendered as <a>
    const logoutLink = page.locator('a:has-text("Keluar"), button:has-text("Keluar")').first();
    await Promise.all([
      page.waitForURL(/\/login/, { timeout: 15000 }),
      logoutLink.click(),
    ]);
  }
  await page.waitForLoadState('networkidle');
}

async function dismissSweetAlertIfPresent(page) {
  await page.waitForTimeout(300);
  const confirmBtn = page.locator('.swal2-popup:not(.swal2-toast) button.swal2-confirm:visible').first();
  if (await confirmBtn.isVisible({ timeout: 800 }).catch(() => false)) {
    const isEnabled = await confirmBtn.isEnabled().catch(() => false);
    if (isEnabled) {
      await confirmBtn.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(300);
    }
  }
}

test.describe('Full BLUD E2E Lifecycle Audit (Fiscal Year 2029)', () => {
  test('Executes complete flow from TA creation through RBA Murni, Requisition, Pergeseran, Surplus Report, Monitoring & Lock', async ({ page }) => {
    test.setTimeout(240_000);

    const pageErrors = [];
    const httpErrors = [];

    page.on('pageerror', (err) => {
      pageErrors.push(`[pageerror] ${err.message}`);
    });

    page.on('response', (res) => {
      const status = res.status();
      if (status >= 400) {
        const url = res.url();
        // Ignore favicon if missing
        if (!url.endsWith('favicon.ico')) {
          httpErrors.push(`[HTTP ${status}] ${res.request().method()} ${url}`);
        }
      }
    });

    // =========================================================================
    // STAGE 1: Super Admin creates Fiscal Year 2029
    // =========================================================================
    await test.step('1. Super Admin creates Fiscal Year 2029', async () => {
      await loginAs(page, USERS.superAdmin, 2027);
      await page.goto('/super-admin/fiscal-years', { waitUntil: 'networkidle' });

      await page.getByRole('button', { name: /Tambah Tahun Anggaran/i }).click();
      await page.locator('input[placeholder="Contoh: 2027"]').fill('2029');
      await page.locator('input[placeholder="Contoh: Tahun Anggaran 2027"]').fill('Tahun Anggaran 2029');
      await page.getByRole('button', { name: /Simpan Tahun Anggaran/i }).click();

      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);
      await expect(page.getByText('Tahun Anggaran 2029').first()).toBeVisible({ timeout: 10000 });
      await snap(page, '01-superadmin-fiscal-year-2029');
      await logout(page);
    });

    // =========================================================================
    // STAGE 2: Keuangan sets revenue targets & records 50,000,000 actual revenue
    // =========================================================================
    await test.step('2. Keuangan sets revenue targets and records actual revenue on 2029', async () => {
      await loginAs(page, USERS.keuangan, 2029);
      await page.goto('/keuangan/revenues', { waitUntil: 'networkidle' });

      // 2a. Set Revenue Target
      await page.getByRole('button', { name: /Atur Target Pendapatan/i }).click();
      const targetForm = page.locator('#target-form');
      await expect(targetForm).toBeVisible({ timeout: 5000 });
      const firstTargetInput = targetForm.locator('input[type="number"]').first();
      await firstTargetInput.fill('50000000');

      await page.locator('button[type="submit"][form="target-form"]').click();
      const confirmTargetBtn = page.getByRole('button', { name: /Ya, Simpan Target/i });
      await expect(confirmTargetBtn).toBeVisible({ timeout: 5000 });
      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/keuangan/revenues/targets') && res.request().method() === 'POST'),
        confirmTargetBtn.click(),
      ]);
      await expect(targetForm).toBeHidden({ timeout: 10000 });
      await page.locator('.swal2-container').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});

      // 2b. Record Actual Revenue = 50,000,000 (so 50jt Pendapatan > 5jt Belanja => Surplus 45jt)
      await page.getByRole('button', { name: /Catat Pendapatan Baru/i }).click();
      const categorySelect = page.locator('select').filter({ has: page.locator('option:has-text("Pilih Kategori...")') }).first();
      await expect(categorySelect).toBeVisible({ timeout: 5000 });
      const catValue = await categorySelect.locator('option:not([disabled])').first().getAttribute('value');
      await categorySelect.selectOption(catValue);

      const sourceSelect = page.locator('select').filter({ has: page.locator('option:has-text("Pilih Unit Layanan...")') }).first();
      await expect(sourceSelect).toBeEnabled();
      const srcValue = await sourceSelect.locator('option:not([disabled])').first().getAttribute('value');
      await sourceSelect.selectOption(srcValue);

      await page.locator('input[type="date"]').first().fill('2029-03-15');
      await page.locator('input[placeholder="contoh: 5000000"]').fill('50000000');
      await page.locator('textarea').first().fill('Pendapatan Layanan Rawat Jalan [E2E] TA 2029');

      await page.getByRole('button', { name: /Catat Kas Masuk/i }).click();
      // SweetAlert2 confirmation
      const swalConfirm = page.getByRole('button', { name: /Ya, Catat Kas Masuk/i });
      await expect(swalConfirm).toBeVisible({ timeout: 5000 });
      await Promise.all([
        page.waitForResponse((res) => res.url().endsWith('/keuangan/revenues') && res.request().method() === 'POST'),
        swalConfirm.click(),
      ]);
      await page.waitForLoadState('networkidle');
      await page.locator('.swal2-container').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});

      await expect(page.getByText(/Pendapatan Layanan Rawat Jalan \[E2E\] TA 2029/i)).toBeVisible({ timeout: 10000 });
      await snap(page, '02-keuangan-revenues-2029');
      await logout(page);
    });

    // =========================================================================
    // STAGE 3: Perencanaan configures RBA Murni 2029 (Revenue Target & Expense Budget)
    // =========================================================================
    let chosenAccountCode = '';
    await test.step('3. Perencanaan initializes & configures RBA Murni for 2029', async () => {
      await loginAs(page, USERS.perencanaan, 2029);
      await page.goto('/perencanaan/rba?year=2029', { waitUntil: 'networkidle' });
      await expect(page.getByText(/Murni/i).first()).toBeVisible({ timeout: 10000 });

      // 3a. Target Pendapatan tab -> read-only mirror of Keuangan target (50,000,000), no edit button
      await page.getByRole('button', { name: /Target Pendapatan/i }).first().click();
      await expect(page.getByText(/Otoritas Bagian Keuangan/i)).toBeVisible({ timeout: 5000 });
      await expect(page.getByRole('button', { name: /^Atur Target$/i })).toHaveCount(0);
      await expect(page.locator('tbody tr').filter({ hasText: 'PENDAPATAN' }).first()).toContainText('50.000.000');

      // 3b. Anggaran Belanja BLUD tab -> set initial budget on first editable leaf row ("Atur Pagu" in Tampilan Ringkas, "Ubah" in Matriks)
      await page.getByRole('button', { name: /Anggaran Belanja BLUD/i }).first().click();
      const editPagubtns = page.locator('tbody tr').filter({ has: page.getByRole('button', { name: /^(Atur Pagu|Ubah)$/i }) });
      await expect(editPagubtns.first()).toBeVisible({ timeout: 5000 });
      const rowCount = await editPagubtns.count();
      expect(rowCount).toBeGreaterThan(0);

      // Pick first editable leaf row and capture its account code for Stage 4 consistency
      const targetRow = editPagubtns.first();
      const rowText = await targetRow.innerText();
      const codeMatch = rowText.match(/(\d+(?:\.\d+)+)/);
      if (codeMatch) chosenAccountCode = codeMatch[1];

      await targetRow.getByRole('button', { name: /^(Atur Pagu|Ubah)$/i }).click();
      const expBudgetInput = page.locator('input[type="number"]').first();
      await expBudgetInput.fill('10000000');
      const saveExpBtn = page.getByRole('button', { name: /Simpan Alokasi Belanja/i });
      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/perencanaan/rba/items/') && ['PATCH', 'PUT', 'POST'].includes(res.request().method())),
        saveExpBtn.click(),
      ]);
      await expect(saveExpBtn).toBeHidden({ timeout: 10000 });
      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);

      await snap(page, '03-perencanaan-rba-murni-2029');
      await logout(page);
    });

    // =========================================================================
    // STAGE 4: Unit (IGD) submits Requisition on TA 2029 (5,000,000)
    // =========================================================================
    await test.step('4. Unit (IGD) submits Requisition for TA 2029', async () => {
      await loginAs(page, USERS.igd, 2029);
      await page.goto('/divisi/requisitions', { waitUntil: 'networkidle' });

      await page.getByRole('button', { name: /Tambah Usulan/i }).first().click();
      const modalForm = page.locator('form').filter({ hasText: 'Informasi Program & Kegiatan' });
      await expect(modalForm).toBeVisible({ timeout: 5000 });

      // If we captured an account code in RBA Murni, select matching option in Pos Rekening select
      const accountSelect = modalForm.locator('select').first();
      if (chosenAccountCode) {
        const matchOpt = accountSelect.locator(`option:has-text("${chosenAccountCode}")`).first();
        if (await matchOpt.count()) {
          const val = await matchOpt.getAttribute('value');
          if (val) await accountSelect.selectOption(val);
        }
      }

      // Fill Nota Dinas & Reason
      await modalForm.locator('input[placeholder*="020/"]').fill('020/IGD/E2E/2029');
      await modalForm.locator('input[placeholder*="Kebutuhan operasional"]').fill('Pengadaan Operasional IGD E2E TA 2029');

      // Add a manual new item (Volume 10 x 500,000 = 5,000,000) so we also exercise "Barang Baru" approval flow
      const catalogInput = modalForm.locator('input[placeholder*="Cari & pilih barang"]');
      await catalogInput.click();
      await catalogInput.fill('__E2E_ITEM_BARU__');
      const switchManualBtn = modalForm.getByRole('button', { name: /Input Manual sebagai Barang Baru/i });
      await expect(switchManualBtn).toBeVisible({ timeout: 3000 });
      await switchManualBtn.click();

      await modalForm.locator('input[placeholder*="Ketik nama barang baru"]').fill('[E2E] Paket BHP Medis IGD 2029');
      // Volume, Satuan, Harga Satuan inputs live in the grid right below
      const numberInputs = modalForm.locator('input[type="number"]');
      await numberInputs.nth(0).fill('10');      // Volume = 10
      await numberInputs.nth(1).fill('500000');  // Harga Satuan = 500,000 => Subtotal 5,000,000

      await modalForm.getByRole('button', { name: /Tambah ke Daftar Usulan/i }).click();
      await expect(modalForm.getByText('[E2E] Paket BHP Medis IGD 2029')).toBeVisible({ timeout: 3000 });

      const kirimBtn = page.getByRole('button', { name: /Kirim Usulan Belanja/i });
      await expect(kirimBtn).toBeVisible({ timeout: 5000 });
      await Promise.all([
        page.waitForResponse((res) => res.url().endsWith('/divisi/requisitions') && res.request().method() === 'POST'),
        kirimBtn.click(),
      ]);
      await expect(modalForm).toBeHidden({ timeout: 10000 });
      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);

      await expect(page.getByText(/020\/IGD\/E2E\/2029|Pengadaan Operasional IGD E2E TA 2029/i).first()).toBeVisible({ timeout: 10000 });
      await snap(page, '04-divisi-requisition-submitted-2029');
      await logout(page);
    });

    // =========================================================================
    // STAGE 5: Perencanaan approves Requisition (Sah Semua + ACC Final) & checks RBA Murni
    // =========================================================================
    await test.step('5. Perencanaan verifies & approves Requisition, checks RBA Murni absorption', async () => {
      await loginAs(page, USERS.perencanaan, 2029);
      await page.goto('/perencanaan/requisitions', { waitUntil: 'networkidle' });

      const reqRow = page.locator('tbody tr').filter({ hasText: /020\/IGD\/E2E\/2029|Pengadaan Operasional IGD E2E TA 2029|IGD/i }).first();
      await expect(reqRow).toBeVisible({ timeout: 10000 });
      await reqRow.getByRole('button', { name: /Telaah/i }).click();

      const sahSemuaBtn = page.getByRole('button', { name: /Sah Semua/i });
      await expect(sahSemuaBtn).toBeVisible({ timeout: 5000 });
      await sahSemuaBtn.click();

      await page.fill('#modal_notes_perencanaan', 'Disetujui dalam Audit E2E 2029');
      const accBtn = page.getByRole('button', { name: /Sahkan Pengajuan \(ACC Final\)/i });
      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/perencanaan/requisitions/') && res.request().method() === 'PUT'),
        accBtn.click(),
      ]);
      await expect(accBtn).toBeHidden({ timeout: 10000 });
      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);

      await snap(page, '05-perencanaan-requisition-approved-2029');

      // Verify RBA Murni Ringkasan & SiLPA (synchronized with Keuangan realization) + Rincian Usulan Belanja
      await page.goto('/perencanaan/rba?year=2029', { waitUntil: 'networkidle' });
      await expect(page.getByText(/Sinkron Keuangan/i)).toBeVisible({ timeout: 8000 });
      await expect(page.getByText(/45\.000\.000/).first()).toBeVisible({ timeout: 8000 });
      await snap(page, '05a-perencanaan-rba-ringkasan-2029');

      await page.getByRole('button', { name: /Rincian Usulan Belanja/i }).first().click();
      await expect(page.getByText(/\[E2E\] Paket BHP Medis IGD 2029/i).first()).toBeVisible({ timeout: 8000 });
      await snap(page, '05b-perencanaan-rba-rincian-usulan-2029');
    });

    // =========================================================================
    // STAGE 6: Perencanaan creates & activates RBA Pergeseran I & checks Print Views
    // =========================================================================
    await test.step('6. Perencanaan creates & activates RBA Pergeseran I + Print Views', async () => {
      await page.getByRole('button', { name: /Kelola Versi & Pergeseran/i }).first().click();
      await page.getByRole('button', { name: /Pergeseran Baru/i }).click();

      const shiftDialog = page.locator('form').filter({ hasText: 'Pergeseran' }).last();
      await expect(shiftDialog).toBeVisible({ timeout: 5000 });

      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/perencanaan/rba/shifts') && res.request().method() === 'POST'),
        shiftDialog.locator('button[type="submit"]').click(),
      ]);
      await expect(shiftDialog).toBeHidden({ timeout: 10000 });
      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);

      await expect(page.getByText(/Pergeseran I/i).first()).toBeVisible({ timeout: 10000 });

      // Adjust budget allocation inside Pergeseran I
      await page.getByRole('button', { name: /Anggaran Belanja BLUD/i }).first().click();
      const firstEditBtn = page.locator('tbody tr').getByRole('button', { name: /^(Atur Pagu|Ubah)$/i }).first();
      await expect(firstEditBtn).toBeVisible({ timeout: 5000 });
      await firstEditBtn.click();
      const modalNumInput = page.locator('input[type="number"]').first();
      await modalNumInput.fill('12000000');
      const saveShiftExpBtn = page.getByRole('button', { name: /Simpan Alokasi Belanja/i });
      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/perencanaan/rba/items/') && ['PATCH', 'PUT', 'POST'].includes(res.request().method())),
        saveShiftExpBtn.click(),
      ]);
      await expect(saveShiftExpBtn).toBeHidden({ timeout: 10000 });
      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);

      // Activate Pergeseran I
      await page.getByRole('button', { name: /Kelola Versi & Pergeseran/i }).first().click();
      const activateBtn = page.getByRole('button', { name: /Aktifkan Versi/i }).first();
      await expect(activateBtn).toBeVisible({ timeout: 5000 });
      await activateBtn.click();

      const confirmActivateBtn = page.getByRole('button', { name: /Ya, Jadikan Acuan Resmi/i });
      await expect(confirmActivateBtn).toBeVisible({ timeout: 5000 });
      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/perencanaan/rba/') && res.url().includes('/activate') && res.request().method() === 'PATCH'),
        confirmActivateBtn.click(),
      ]);
      await expect(confirmActivateBtn).toBeHidden({ timeout: 10000 });
      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);
      await snap(page, '06-perencanaan-rba-pergeseran-aktif-2029');

      // Check all 4 RBA print routes return HTTP 200 without crashing
      for (const printPath of [
        '/perencanaan/rba/print-ringkasan?year=2029',
        '/perencanaan/rba/print-belanja?year=2029',
        '/perencanaan/rba/print-pendapatan?year=2029',
        '/perencanaan/rba/print-rincian-belanja?year=2029',
      ]) {
        const res = await page.goto(printPath, { waitUntil: 'networkidle' });
        expect(res.status(), `${printPath} should return 200`).toBe(200);
      }

      await page.goto('/perencanaan/rba?year=2029', { waitUntil: 'networkidle' });
      await logout(page);
    });

    // =========================================================================
    // STAGE 7: Keuangan verifies Budgets, Reports & Surplus/Defisit (Surplus!)
    // =========================================================================
    await test.step('7. Keuangan checks Budgets, Reports, and Surplus/Defisit', async () => {
      await loginAs(page, USERS.keuangan, 2029);

      await page.goto('/keuangan/budgets', { waitUntil: 'networkidle' });
      await expect(page.getByText(/Pagu Anggaran Rumah Sakit/i)).toBeVisible();
      await snap(page, '07a-keuangan-budgets-2029');

      await page.goto('/keuangan/reports?year=2029', { waitUntil: 'networkidle' });
      await expect(page.getByText(/Laporan Realisasi Anggaran SI-BLUD/i)).toBeVisible();
      await snap(page, '07b-keuangan-reports-2029');

      await page.goto('/keuangan/reports/surplus-deficit', { waitUntil: 'networkidle' });
      await expect(page.getByText(/Laporan Operasional \(Surplus \/ Defisit\)/i)).toBeVisible();
      // Should display Surplus because 50,000,000 Pendapatan > 5,000,000 Belanja
      await expect(page.getByText(/SURPLUS/i).first()).toBeVisible({ timeout: 5000 });
      // Confirm no false budget-ledger discrepancy alert appears after header rollup sync
      await expect(page.getByText(/Ditemukan Selisih Data Realisasi Belanja/i)).toHaveCount(0);
      await snap(page, '07c-keuangan-surplus-deficit-2029');

      // Print surplus-deficit report check
      const printSdRes = await page.goto('/keuangan/reports/surplus-deficit/print', { waitUntil: 'networkidle' });
      expect(printSdRes.status()).toBe(200);

      await page.goto('/keuangan/reports/surplus-deficit', { waitUntil: 'networkidle' });
      await logout(page);
    });

    // =========================================================================
    // STAGE 8: Super Admin monitors all modules, checks Audit Logs, Lock/Unlock 2029
    // =========================================================================
    await test.step('8. Super Admin checks Monitoring, Audit Logs, and Fiscal Year Lock/Unlock', async () => {
      await loginAs(page, USERS.superAdmin, 2029);

      for (const monPath of [
        '/super-admin/monitoring/rba',
        '/super-admin/monitoring/requisitions',
        '/super-admin/monitoring/finance',
        '/super-admin/audit-logs',
      ]) {
        const res = await page.goto(monPath, { waitUntil: 'networkidle' });
        expect(res.status(), `${monPath} should return 200`).toBe(200);
      }
      await snap(page, '08a-superadmin-audit-logs-2029');

      // Lock & Unlock TA 2029 via Edit modal checkbox
      await page.goto('/super-admin/fiscal-years', { waitUntil: 'networkidle' });
      const row2029 = page.locator('tbody tr').filter({ hasText: 'Tahun Anggaran 2029' }).first();
      await expect(row2029).toBeVisible({ timeout: 8000 });
      await row2029.getByRole('button', { name: /Edit/i }).click();

      const lockCheckbox = page.locator('label', { hasText: /Tutup Buku/i }).locator('input[type="checkbox"]');
      await expect(lockCheckbox).toBeVisible({ timeout: 5000 });
      await lockCheckbox.check();

      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/super-admin/fiscal-years/') && res.request().method() === 'PUT'),
        page.getByRole('button', { name: /Simpan Tahun Anggaran/i }).click(),
      ]);
      await expect(lockCheckbox).toBeHidden({ timeout: 10000 });
      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);
      await expect(page.locator('tbody tr').filter({ hasText: 'Tahun Anggaran 2029' }).getByText('Terkunci')).toBeVisible({ timeout: 8000 });
      await snap(page, '08b-superadmin-locked-2029');

      const lockedRow2029 = page.locator('tbody tr').filter({ hasText: 'Tahun Anggaran 2029' }).first();
      await lockedRow2029.getByRole('button', { name: /Edit/i }).click();
      await expect(lockCheckbox).toBeVisible({ timeout: 5000 });
      await lockCheckbox.uncheck();

      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/super-admin/fiscal-years/') && res.request().method() === 'PUT'),
        page.getByRole('button', { name: /Simpan Tahun Anggaran/i }).click(),
      ]);
      await expect(lockCheckbox).toBeHidden({ timeout: 10000 });
      await page.waitForLoadState('networkidle');
      await dismissSweetAlertIfPresent(page);
      await expect(page.locator('tbody tr').filter({ hasText: 'Tahun Anggaran 2029' }).getByText('Terbuka')).toBeVisible({ timeout: 8000 });
      await snap(page, '08c-superadmin-unlocked-2029');
    });

    // Assert zero runtime JS errors or HTTP >= 400 errors throughout entire E2E flow
    expect(pageErrors, `Unexpected JS pageerrors:\n${pageErrors.join('\n')}`).toEqual([]);
    expect(httpErrors, `Unexpected HTTP >= 400 responses:\n${httpErrors.join('\n')}`).toEqual([]);
  });
});
