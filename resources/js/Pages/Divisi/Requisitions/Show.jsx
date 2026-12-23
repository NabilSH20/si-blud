import { Head, Link } from "@inertiajs/react";
import { ArrowLeft, CheckCircle2, Edit3, Plus, Printer } from "lucide-react";
import AuditTrailTimeline from "@/Components/AuditTrailTimeline";
import { Badge, StatusBadge } from "@/Components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/Components/ui/Card";
import DivisiLayout from "@/Layouts/DivisiLayout";
import { formatDateLong, formatRupiah } from "@/lib/formatters";

const getStatusDesc = (status) => {
  switch (status) {
    case "Pending_Perencanaan":
      return {
        title: "Menunggu Telaah Perencanaan",
        desc: "Pengajuan usulan belanja Anda sedang ditelaah oleh Tim Perencanaan untuk kesesuaian pagu dan kewajaran volume RBA BLUD.",
        panelClass: "border-amber-200 bg-amber-50 text-amber-900",
      };
    case "Disetujui":
      return {
        title: "Disetujui (ACC Final)",
        desc: "Usulan belanja telah disahkan oleh Bagian Perencanaan, saldo pagu RBA belanja telah dipotong otomatis, dan siap direalisasikan.",
        panelClass: "border-emerald-200 bg-emerald-50 text-emerald-900",
      };
    case "Ditolak":
      return {
        title: "Perlu Revisi",
        desc: "Pengajuan usulan ini memerlukan perbaikan atau tidak disetujui. Periksa catatan evaluasi dari verifikator.",
        panelClass: "border-rose-200 bg-rose-50 text-rose-900",
      };
    default:
      return {
        title: status || "Menunggu Telaah",
        desc: "Pengajuan sedang dalam proses penelaahan.",
        panelClass: "border-slate-200 bg-slate-50 text-slate-800",
      };
  }
};

export default function Show({ requisition }) {
  const statusInfo = getStatusDesc(requisition.status);
  const details =
    requisition.requisition_details || requisition.requisitionDetails || [];

  const totalCost = details.reduce(
    (sum, d) =>
      sum + Number(d.quantity_requested || 0) * Number(d.unit_price || 0),
    0
  );
  const totalQty = details.reduce(
    (sum, d) => sum + Number(d.quantity_requested || 0),
    0
  );
  const hasApprovedQty = details.some(
    (d) => d.quantity_approved !== null && d.quantity_approved !== undefined
  );
  const canModify = ["Pending_Perencanaan", "Ditolak"].includes(
    requisition.status
  );
  const fiscalYear =
    requisition.budget_year ||
    requisition.fiscal_year ||
    new Date().getFullYear();

  return (
    <DivisiLayout>
      <Head
        title={`Rincian ${requisition.requisition_number} - SI-BLUD RSJ Tampan`}
      />

      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800"
              href={route("requisitions.index")}
            >
              <ArrowLeft
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
              Kembali ke Daftar Usulan
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {requisition.requisition_number}
              </h1>
              <StatusBadge status={requisition.status} />
              <Badge tone="slate">TA {fiscalYear}</Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canModify && (
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100"
                href={route("requisitions.index", {
                  edit: requisition.id,
                })}
              >
                <Edit3
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
                {requisition.status === "Ditolak"
                  ? "Revisi & Ajukan Ulang"
                  : "Edit Usulan"}
              </Link>
            )}
            <a
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              href={route("requisitions.print", requisition.id)}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Printer
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
              Cetak Nota Dinas
            </a>
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
              href={route("requisitions.index", {
                create: true,
                jenis: requisition.jenis_belanja || "Operasi",
              })}
            >
              <Plus
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
              Buat Usulan Baru
            </Link>
          </div>
        </div>

        <div
          className={`rounded-xl border px-4 py-3.5 ${statusInfo.panelClass}`}
        >
          <p className="text-xs font-semibold tracking-wide uppercase">
            {statusInfo.title}
          </p>
          <p className="mt-1 text-xs leading-relaxed opacity-90">
            {statusInfo.desc}
          </p>
        </div>

        {requisition.status === "Pending_Perencanaan" &&
          requisition.notes_perencanaan && (
            <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4">
              <CheckCircle2
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-teal-600"
                strokeWidth={1.75}
              />
              <div className="flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-xs font-semibold tracking-wide text-teal-900 uppercase">
                    Usulan Berhasil Diajukan Ulang
                  </h4>
                  <Badge tone="teal">Menunggu Telaah Ulang</Badge>
                </div>
                <p className="text-xs leading-relaxed text-teal-800">
                  Berkas usulan belanja perbaikan ini telah terkirim ke antrean
                  Bagian Perencanaan untuk diverifikasi kembali.
                </p>
              </div>
            </div>
          )}

        <Card>
          <CardHeader>
            <CardTitle>Identitas Dokumen Usulan Belanja</CardTitle>
            <Badge tone="emerald">Dana BLUD RSJ Tampan</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <span className="text-slate-500">Nomor Dokumen</span>
                <p className="font-mono text-sm font-semibold text-slate-900">
                  {requisition.requisition_number}
                </p>
                {requisition.nomor_surat_unit && (
                  <p className="text-[11px] text-slate-500">
                    Nota Dinas:{" "}
                    <span className="font-medium text-slate-700">
                      {requisition.nomor_surat_unit}
                    </span>
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <span className="text-slate-500">Tanggal Pengajuan</span>
                <p className="font-semibold text-slate-900">
                  {formatDateLong(
                    requisition.submission_date || requisition.created_at
                  )}
                </p>
                <p className="text-[11px] text-slate-500">
                  Tahun Anggaran:{" "}
                  <span className="font-medium text-emerald-700">
                    TA {fiscalYear}
                  </span>
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-slate-500">Unit Kerja &amp; Pemohon</span>
                <p className="font-semibold text-slate-900">
                  {requisition.unit?.name || requisition.division?.name || "-"}
                </p>
                <p className="text-[11px] text-slate-500">
                  PIC: {requisition.user?.name || "-"}
                </p>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <span className="text-slate-500">Pos Rekening Belanja RBA</span>
                {requisition.rba_account ? (
                  <p className="font-semibold text-slate-900">
                    <span className="font-mono text-emerald-700">
                      [{requisition.rba_account.account_code}]
                    </span>{" "}
                    {requisition.rba_account.account_name}
                  </p>
                ) : (
                  <p className="text-slate-400">-</p>
                )}
              </div>
              <div className="space-y-1">
                <span className="text-slate-500">Sub Kegiatan</span>
                <p className="leading-snug font-medium text-slate-800">
                  {requisition.sub_kegiatan ||
                    "Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan"}
                </p>
              </div>
            </div>

            {requisition.urgency_reason && (
              <div className="border-t border-slate-100 pt-3 text-xs">
                <span className="font-semibold text-slate-700">
                  Latar Belakang / Urgensi:
                </span>
                <p className="mt-1 leading-relaxed whitespace-pre-line text-slate-600">
                  {requisition.urgency_reason}
                </p>
              </div>
            )}

            {requisition.notes_perencanaan && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
                <span className="font-semibold text-amber-900">
                  Catatan Perencanaan:
                </span>
                <p className="mt-0.5 text-amber-800">
                  {requisition.notes_perencanaan}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Rincian Barang yang Diusulkan</CardTitle>
            <span className="text-xs text-slate-500 tabular-nums">
              {details.length} macam barang &bull; {totalQty} unit
            </span>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-12 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Nama Barang / Jasa
                  </th>
                  <th className="w-28 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Volume Usulan
                  </th>
                  <th className="w-28 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Volume Disetujui
                  </th>
                  <th className="w-36 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Harga Satuan
                  </th>
                  <th className="w-40 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {details.map((detail, idx) => {
                  const isNewItem = Boolean(
                    detail.is_new_item || detail.item?.source === "USULAN_UNIT"
                  );
                  const isPriceUpdated = Boolean(detail.is_price_updated);
                  return (
                    <tr
                      className="transition-colors hover:bg-slate-50/60"
                      key={detail.id || idx}
                    >
                      <td className="px-4 py-3 text-center whitespace-nowrap text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900">
                            {detail.item?.name ||
                              detail.item_name ||
                              detail.manual_item_name}
                          </span>
                          {isNewItem && <Badge tone="amber">Baru</Badge>}
                          {isPriceUpdated && (
                            <Badge tone="teal">Harga Diperbarui</Badge>
                          )}
                          {detail.item_validation_status === "SAH" && (
                            <Badge tone="emerald">Sah</Badge>
                          )}
                          {detail.item_validation_status === "TIDAK_SAH" && (
                            <Badge tone="rose">Tidak Sah</Badge>
                          )}
                        </div>
                        {(detail.item?.specification ||
                          detail.specification ||
                          detail.manual_specification) && (
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {detail.item?.specification ||
                              detail.specification ||
                              detail.manual_specification}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center font-medium whitespace-nowrap text-slate-700 tabular-nums">
                        {detail.quantity_requested}{" "}
                        <span className="text-[11px] text-slate-400">
                          {detail.unit_type || detail.item?.unit_type || "Unit"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold whitespace-nowrap tabular-nums">
                        {detail.quantity_approved !== null &&
                        detail.quantity_approved !== undefined ? (
                          <span className="text-emerald-700">
                            {detail.quantity_approved}{" "}
                            <span className="text-[11px] font-normal text-slate-400">
                              {detail.unit_type ||
                                detail.item?.unit_type ||
                                "Unit"}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-slate-700 tabular-nums">
                        {formatRupiah(detail.unit_price)}
                        {isPriceUpdated &&
                          detail.original_unit_price !== null && (
                            <span className="block text-[11px] text-slate-400 line-through">
                              {formatRupiah(detail.original_unit_price)}
                            </span>
                          )}
                        {detail.price_validation_status === "SAH" && (
                          <Badge className="mt-1" tone="teal">
                            Harga Baru Sah
                          </Badge>
                        )}
                        {detail.price_validation_status === "TIDAK_SAH" && (
                          <Badge className="mt-1" tone="rose">
                            Pakai Harga Awal
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-emerald-700 tabular-nums">
                        {formatRupiah(detail.subtotal)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50 text-xs font-semibold">
                <tr>
                  <td
                    className="px-5 py-3 text-right tracking-wide text-slate-600 uppercase"
                    colSpan={2}
                  >
                    {requisition.status === "Disetujui"
                      ? "Total Anggaran Disetujui"
                      : "Total Estimasi Belanja"}
                  </td>
                  <td className="px-4 py-3 text-center text-slate-800 tabular-nums">
                    {totalQty} unit
                  </td>
                  <td className="px-4 py-3 text-center text-emerald-700 tabular-nums">
                    {hasApprovedQty
                      ? `${details.reduce((sum, d) => sum + Number(d.quantity_approved ?? 0), 0)} unit`
                      : "-"}
                  </td>
                  <td />
                  <td className="px-4 py-3 text-right text-sm font-bold whitespace-nowrap text-emerald-700 tabular-nums">
                    {formatRupiah(
                      requisition.status === "Disetujui"
                        ? Number(requisition.total_approved ?? 0)
                        : totalCost
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Riwayat &amp; Jejak Audit Pengajuan</CardTitle>
          </CardHeader>
          <CardContent>
            <AuditTrailTimeline requisition={requisition} />
          </CardContent>
        </Card>

        <div className="pb-4">
          <Link
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            href={route("requisitions.index")}
          >
            <ArrowLeft
              aria-hidden="true"
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
            />
            Kembali ke Daftar Usulan
          </Link>
        </div>
      </div>
    </DivisiLayout>
  );
}
