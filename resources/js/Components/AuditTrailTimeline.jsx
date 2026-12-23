import { Check, Clock, X } from "lucide-react";
import { Badge } from "@/Components/ui/Badge";
import { formatDateTime } from "@/lib/formatters";

export default function AuditTrailTimeline({ requisition }) {
  if (!requisition) {
    return null;
  }

  const verifikatorPerencanaan =
    requisition.verified_by_perencanaan || requisition.verifiedByPerencanaan;

  const isApproved = requisition.status === "Disetujui";
  const isRejected = requisition.status === "Ditolak";
  const isPending = requisition.status === "Pending_Perencanaan";
  const isRevision = isPending && Boolean(requisition.notes_perencanaan);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Clock
            aria-hidden="true"
            className="h-4 w-4 text-emerald-600"
            strokeWidth={1.75}
          />
          <h3 className="text-sm font-semibold text-slate-900">
            Jejak Audit & Riwayat Persetujuan
          </h3>
        </div>
        {isRevision && <Badge tone="amber">Berkas Hasil Revisi Unit</Badge>}
      </div>

      <div className="p-5">
        <div className="relative ml-3 space-y-6 border-l border-slate-200 pl-6">
          {/* Stage 1 */}
          <div className="relative">
            <span className="absolute top-0 -left-[33px] flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white ring-4 ring-white">
              <Check aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                Diajukan oleh{" "}
                {requisition.unit?.name ||
                  requisition.division?.name ||
                  "Unit Kerja"}
              </h4>
              <span className="text-xs text-slate-500 tabular-nums">
                {formatDateTime(
                  requisition.created_at || requisition.submission_date
                )}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Diajukan oleh{" "}
              <strong className="font-semibold text-slate-800">
                {requisition.user?.name || "-"}
              </strong>
              {requisition.user?.nip && (
                <span className="text-slate-500">
                  {" "}
                  (NIP: {requisition.user.nip})
                </span>
              )}{" "}
              dengan nomor registrasi{" "}
              <span className="font-mono font-medium text-slate-800">
                {requisition.requisition_number}
              </span>
              .
            </p>
          </div>

          {/* Stage 2 */}
          <div className="relative">
            {isApproved ? (
              <span className="absolute top-0 -left-[33px] flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white ring-4 ring-white">
                <Check
                  aria-hidden="true"
                  className="h-3 w-3"
                  strokeWidth={2.5}
                />
              </span>
            ) : isRejected ? (
              <span className="absolute top-0 -left-[33px] flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white ring-4 ring-white">
                <X aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
              </span>
            ) : (
              <span className="absolute top-0 -left-[33px] flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-white ring-4 ring-white">
                <Clock
                  aria-hidden="true"
                  className="h-3 w-3"
                  strokeWidth={2.2}
                />
              </span>
            )}

            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                Telaah Katalog SSH & Pengesahan Perencanaan
              </h4>
              {(requisition.verified_perencanaan_at ||
                (isApproved && requisition.updated_at)) && (
                <span className="text-xs text-slate-500 tabular-nums">
                  {formatDateTime(
                    requisition.verified_perencanaan_at ||
                      requisition.updated_at
                  )}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {isApproved
                ? "Kuantitas disetujui telah diverifikasi dan disahkan final oleh Bagian Perencanaan. Pagu DPA-BLUD telah terpotong otomatis."
                : isRejected
                  ? "Usulan belanja dikembalikan untuk perbaikan karena ketidaksesuaian spesifikasi, harga, atau pagu anggaran."
                  : isRevision
                    ? "Usulan telah diperbaiki oleh Unit Pengusul dan menunggu penelaahan ulang Bagian Perencanaan."
                    : "Sedang menunggu telaah kuantitas barang, kesesuaian Katalog SSH, dan ketersediaan Pagu DPA-BLUD."}
            </p>

            {isRevision && requisition.notes_perencanaan && (
              <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="font-semibold">Catatan Evaluasi Sebelumnya</p>
                <p className="mt-1 text-amber-800">
                  {requisition.notes_perencanaan}
                </p>
              </div>
            )}

            {isRejected && requisition.notes_perencanaan && (
              <div className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                <p className="font-semibold">Catatan Perbaikan</p>
                <p className="mt-1 text-rose-800">
                  {requisition.notes_perencanaan}
                </p>
              </div>
            )}

            {verifikatorPerencanaan && (
              <div className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                <p className="font-medium">
                  Diverifikasi oleh{" "}
                  <strong className="font-semibold">
                    {verifikatorPerencanaan.name}
                  </strong>
                  {verifikatorPerencanaan.nip && (
                    <span className="text-emerald-800">
                      {" "}
                      (NIP: {verifikatorPerencanaan.nip})
                    </span>
                  )}
                </p>
                {verifikatorPerencanaan.position && (
                  <p className="mt-0.5 text-[11px] text-emerald-800">
                    {verifikatorPerencanaan.position}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
