import {
  FileText,
  MessageSquareText,
  Pen,
  Printer,
  Target,
  X,
} from "lucide-react";
import AuditTrailTimeline from "@/Components/AuditTrailTimeline";
import Modal from "@/Components/Modal";
import { Badge, StatusBadge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { formatDateLong, formatRupiah } from "@/lib/formatters";

const getStatusDescription = (status) => {
  switch (status) {
    case "Pending_Perencanaan":
      return "Usulan belanja sedang ditelaah oleh Bagian Perencanaan untuk kesesuaian Pagu DPA-BLUD dan Katalog SSH.";
    case "Disetujui":
      return "Usulan belanja telah Disetujui (ACC Final) oleh Bagian Perencanaan dan memotong Pagu DPA-BLUD.";
    case "Ditolak":
      return "Usulan belanja memerlukan perbaikan. Periksa catatan evaluasi dari Bagian Perencanaan.";
    default:
      return "Pengajuan sedang dalam proses telaah.";
  }
};

const getStatusBannerClass = (status) => {
  switch (status) {
    case "Disetujui":
      return "border-emerald-200 bg-emerald-50 text-emerald-900";
    case "Ditolak":
      return "border-rose-200 bg-rose-50 text-rose-900";
    default:
      return "border-amber-200 bg-amber-50 text-amber-900";
  }
};

export default function RequisitionDetailModal({
  show = false,
  onClose = () => {},
  requisition = null,
  onEdit = null,
}) {
  if (!requisition) {
    return null;
  }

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

  const totalApprovedCost = details.reduce((sum, d) => {
    const qty =
      d.quantity_approved !== null && d.quantity_approved !== undefined
        ? Number(d.quantity_approved)
        : Number(d.quantity_requested || 0);
    return sum + qty * Number(d.unit_price || 0);
  }, 0);

  return (
    <Modal maxWidth="4xl" onClose={onClose} show={show}>
      <div className="flex max-h-[92vh] flex-col bg-[#F7F8FA]">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <FileText
                aria-hidden="true"
                className="h-5 w-5"
                strokeWidth={1.75}
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  Rincian Usulan Belanja
                </h2>
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                  {requisition.requisition_number}
                </span>
                <Badge tone="slate">
                  TA{" "}
                  {requisition.budget_year ||
                    requisition.fiscal_year ||
                    new Date().getFullYear()}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {requisition.unit?.name || "Unit Kerja"} ·{" "}
                {requisition.division?.name || "Bidang / Bagian"} · Dana 100%
                BLUD
              </p>
            </div>
          </div>

          <button
            aria-label="Tutup dialog rincian"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          <div
            className={`flex flex-col gap-1.5 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${getStatusBannerClass(requisition.status)}`}
          >
            <div>
              <StatusBadge dot status={requisition.status} />
              <p className="mt-1.5 text-xs">
                {getStatusDescription(requisition.status)}
              </p>
            </div>
          </div>

          {/* Section 1: Informasi */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Informasi Usulan Belanja
              </h3>
              <Badge tone="teal">
                {requisition.jenis_belanja === "Campuran"
                  ? "Campuran (Operasi & Modal)"
                  : `Belanja ${requisition.jenis_belanja || "Operasi"} BLUD`}
              </Badge>
            </div>

            <div className="grid gap-x-6 gap-y-4 p-5 text-xs sm:grid-cols-3">
              <div>
                <span className="block font-medium text-slate-500">
                  Nomor Dokumen
                </span>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                  {requisition.requisition_number}
                </p>
              </div>
              <div>
                <span className="block font-medium text-slate-500">
                  Tanggal Pengajuan
                </span>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  {formatDateLong(requisition.submission_date)}
                </p>
              </div>
              <div>
                <span className="block font-medium text-slate-500">
                  Unit Kerja & PIC
                </span>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  {requisition.unit?.name || requisition.division?.name || "-"}
                </p>
                <p className="text-slate-500">
                  {requisition.user?.name || "-"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="block font-medium text-slate-500">
                  Pos Rekening Belanja RBA
                </span>
                {requisition.rba_account ? (
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    <span className="font-mono text-emerald-700">
                      {requisition.rba_account.account_code}
                    </span>{" "}
                    {requisition.rba_account.account_name}
                  </p>
                ) : (
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    -
                  </p>
                )}
              </div>
              <div>
                <span className="block font-medium text-slate-500">
                  Sub Kegiatan
                </span>
                <p className="mt-0.5 text-xs leading-snug font-medium text-slate-800">
                  {requisition.sub_kegiatan ||
                    "Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan"}
                </p>
              </div>
            </div>

            {(requisition.tolok_ukur_output ||
              requisition.tolok_ukur_outcome) && (
              <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 p-5">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Target
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-emerald-600"
                    strokeWidth={1.75}
                  />
                  <span>Tolok Ukur Kinerja (Format RBA)</span>
                </h4>
                <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                  {requisition.tolok_ukur_output && (
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <Badge tone="emerald">
                        Output (Target: {requisition.target_output || "100%"})
                      </Badge>
                      <p className="mt-1.5 leading-relaxed whitespace-pre-line text-slate-700">
                        {requisition.tolok_ukur_output}
                      </p>
                    </div>
                  )}
                  {requisition.tolok_ukur_outcome && (
                    <div className="rounded-lg border border-slate-200 bg-white p-3">
                      <Badge tone="teal">
                        Outcome (Target: {requisition.target_outcome || "100%"})
                      </Badge>
                      <p className="mt-1.5 leading-relaxed whitespace-pre-line text-slate-700">
                        {requisition.tolok_ukur_outcome}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {requisition.urgency_reason && (
              <div className="flex items-start gap-2.5 border-t border-slate-100 bg-amber-50/50 p-5">
                <MessageSquareText
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  strokeWidth={1.75}
                />
                <div>
                  <h4 className="text-xs font-semibold text-amber-900">
                    Justifikasi Urgensi Kebutuhan
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-slate-700">
                    {requisition.urgency_reason}
                  </p>
                </div>
              </div>
            )}
          </div>

          {requisition.notes_perencanaan && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs">
              <span className="block font-semibold text-amber-900">
                Catatan Evaluasi Bagian Perencanaan
              </span>
              <p className="mt-1 text-amber-800">
                {requisition.notes_perencanaan}
              </p>
            </div>
          )}

          {/* Section 2: Rincian Barang */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Rincian Barang yang Diusulkan
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {details.length} item · {totalQty} unit
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="w-10 px-4 py-3 text-center">No</th>
                    <th className="px-4 py-3 text-center">
                      Nama Barang / Jasa
                    </th>
                    <th className="w-24 px-4 py-3 text-center">Volume</th>
                    <th className="w-28 px-4 py-3 text-center">Disetujui</th>
                    <th className="w-32 px-4 py-3 text-center">Harga Satuan</th>
                    <th className="w-36 px-4 py-3 text-center">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {details.map((detail, idx) => (
                    <tr className="hover:bg-slate-50/70" key={detail.id || idx}>
                      <td className="px-4 py-3 text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                            {detail.item?.item_code ||
                              (detail.item_id
                                ? `ITM-${String(detail.item_id).padStart(4, "0")}`
                                : "ITM-BARU")}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {detail.item?.name ||
                              detail.item_name ||
                              detail.manual_item_name}
                          </span>
                          {(detail.is_new_item ||
                            detail.item?.source === "USULAN_UNIT") && (
                            <Badge tone="amber">Baru</Badge>
                          )}
                          {detail.is_price_updated && (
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
                            Spesifikasi:{" "}
                            {detail.item?.specification ||
                              detail.specification ||
                              detail.manual_specification}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center font-medium whitespace-nowrap text-slate-800 tabular-nums">
                        {detail.quantity_requested}{" "}
                        <span className="font-normal text-slate-500">
                          {detail.item?.unit_type || detail.unit_type || "Unit"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-semibold whitespace-nowrap tabular-nums">
                        {detail.quantity_approved !== null &&
                        detail.quantity_approved !== undefined ? (
                          <span className="text-emerald-700">
                            {detail.quantity_approved}{" "}
                            <span className="font-normal text-slate-500">
                              {detail.item?.unit_type ||
                                detail.unit_type ||
                                "Unit"}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[11px] font-normal text-slate-400">
                            Menunggu
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-medium whitespace-nowrap text-slate-700 tabular-nums">
                        <span>{formatRupiah(detail.unit_price)}</span>
                        {detail.is_price_updated &&
                          detail.original_unit_price !== null && (
                            <span className="block text-[10px] text-slate-400 line-through">
                              {formatRupiah(detail.original_unit_price)}
                            </span>
                          )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                        {formatRupiah(detail.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-slate-200 bg-slate-50 text-xs font-semibold">
                  <tr>
                    <td
                      className="px-4 py-3 text-right text-slate-600"
                      colSpan="2"
                    >
                      Total Akumulasi
                    </td>
                    <td className="px-4 py-3 text-center text-slate-800 tabular-nums">
                      {totalQty} diminta
                    </td>
                    <td className="px-4 py-3 text-center text-emerald-700 tabular-nums">
                      {hasApprovedQty
                        ? `${details.reduce((sum, d) => sum + Number(d.quantity_approved ?? 0), 0)} unit`
                        : "-"}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      Total
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-bold whitespace-nowrap text-emerald-700 tabular-nums">
                      {formatRupiah(
                        requisition.status === "Disetujui"
                          ? Number(
                              requisition.total_approved ?? totalApprovedCost
                            )
                          : totalCost
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <AuditTrailTimeline requisition={requisition} />
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-6 py-3.5">
          <Button onClick={onClose} size="sm" variant="secondary">
            Tutup
          </Button>

          <div className="flex items-center gap-2">
            {(requisition.status === "Pending_Perencanaan" ||
              requisition.status === "Ditolak") &&
              onEdit && (
                <Button
                  onClick={() => {
                    onClose();
                    onEdit(requisition);
                  }}
                  size="sm"
                  variant="soft"
                >
                  <Pen
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>
                    {requisition.status === "Ditolak"
                      ? "Revisi & Ajukan Ulang"
                      : "Ubah Usulan"}
                  </span>
                </Button>
              )}

            <a
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
              href={route("requisitions.print", requisition.id)}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Printer
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
              <span>Cetak Nota Dinas</span>
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
}
