import { Head, Link, router } from "@inertiajs/react";
import {
  AlertCircle,
  Eye,
  FileText,
  Filter,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { useState } from "react";
import Modal from "@/Components/Modal";
import { Badge, StatusBadge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import SuperAdminLayout from "@/Layouts/SuperAdminLayout";
import { formatDate, formatRupiah } from "@/lib/formatters";

const decodePaginationLabel = (label) =>
  String(label || "")
    .replaceAll("&laquo;", "«")
    .replaceAll("&raquo;", "»");

export default function MonitoringRequisitions({
  active_year: activeYear,
  requisitions = { data: [], links: [] },
  divisions = [],
  filters = {},
}) {
  const [q, setQ] = useState(filters.q || "");
  const [status, setStatus] = useState(filters.status || "ALL");
  const [divisionId, setDivisionId] = useState(filters.division_id || "ALL");
  const [selectedReq, setSelectedReq] = useState(null);

  const handleSearch = (e) => {
    e.preventDefault();
    router.get(
      route("superadmin.monitoring.requisitions"),
      { q, status, division_id: divisionId },
      { preserveState: true, replace: true }
    );
  };

  const handleReset = () => {
    setQ("");
    setStatus("ALL");
    setDivisionId("ALL");
    router.get(
      route("superadmin.monitoring.requisitions"),
      {},
      { preserveState: true, replace: true }
    );
  };

  return (
    <SuperAdminLayout>
      <Head
        title={`Monitoring Usulan Belanja TA ${activeYear} - Super Admin`}
      />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Badge dot tone="amber">
              Mode Pengawas (Read-Only)
            </Badge>
          }
          description={`Pantau pergerakan berkas Usulan Belanja dari seluruh Unit Pengusul pada TA ${activeYear}.`}
          title="Monitoring Usulan Belanja"
        />

        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 p-4">
            <form
              className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2 lg:grid-cols-12"
              onSubmit={handleSearch}
            >
              <div className="relative lg:col-span-5">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari nomor berkas atau uraian usulan..."
                  type="text"
                  value={q}
                />
              </div>
              <div className="lg:col-span-3">
                <select
                  aria-label="Filter bidang"
                  className="h-9 w-full truncate rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  onChange={(e) => setDivisionId(e.target.value)}
                  value={divisionId}
                >
                  <option value="ALL">Semua Bidang</option>
                  {divisions.map((div) => (
                    <option key={div.id} value={div.id}>
                      {div.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-2">
                <select
                  aria-label="Filter status usulan"
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  onChange={(e) => setStatus(e.target.value)}
                  value={status}
                >
                  <option value="ALL">Semua Status</option>
                  <option value="Pending_Perencanaan">Menunggu Telaah</option>
                  <option value="Disetujui">Disetujui (ACC Final)</option>
                  <option value="Ditolak">Perlu Revisi</option>
                </select>
              </div>
              <div className="flex items-center gap-2 lg:col-span-2">
                <Button className="flex-1" size="md" type="submit">
                  <Filter
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>Filter</span>
                </Button>
                <Button
                  aria-label="Reset filter"
                  onClick={handleReset}
                  size="icon"
                  title="Reset Filter"
                  variant="secondary"
                >
                  <RotateCcw
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                </Button>
              </div>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3 text-center">Nomor & Tanggal</th>
                  <th className="px-4 py-3 text-center">Bidang</th>
                  <th className="px-4 py-3 text-center">Nilai</th>
                  <th className="px-4 py-3 text-center">Verifikator</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-5 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {requisitions.data.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        icon={FileText}
                        title="Tidak ada Usulan Belanja yang cocok"
                      />
                    </td>
                  </tr>
                ) : (
                  requisitions.data.map((req) => (
                    <tr
                      className="even:bg-slate-50/40 hover:bg-slate-100/60"
                      key={req.id}
                    >
                      <td className="px-5 py-3 text-center align-middle whitespace-nowrap">
                        <span className="block font-mono font-semibold text-slate-900">
                          {req.requisition_number}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {formatDate(req.created_at)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-medium text-slate-900">
                        {req.division?.name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                        {formatRupiah(req.total_amount || req.total_estimated)}
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap text-slate-600">
                        {req.verified_by_perencanaan?.name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <StatusBadge status={req.status} />
                      </td>
                      <td className="px-5 py-3 text-center align-middle whitespace-nowrap">
                        <Button
                          onClick={() => setSelectedReq(req)}
                          size="sm"
                          variant="secondary"
                        >
                          <Eye
                            aria-hidden="true"
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                          />
                          <span>Detail</span>
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {requisitions.links && requisitions.links.length > 3 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500 sm:flex-row">
              <div className="tabular-nums">
                Menampilkan{" "}
                <strong className="text-slate-900">
                  {requisitions.from || 0}
                </strong>{" "}
                -{" "}
                <strong className="text-slate-900">
                  {requisitions.to || 0}
                </strong>{" "}
                dari{" "}
                <strong className="text-slate-900">
                  {requisitions.total || 0}
                </strong>{" "}
                usulan
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {requisitions.links.map((link, idx) => (
                  <Link
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      link.active
                        ? "bg-emerald-600 text-white"
                        : link.url
                          ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          : "pointer-events-none text-slate-300"
                    }`}
                    href={link.url || "#"}
                    key={idx}
                    preserveState
                  >
                    {decodePaginationLabel(link.label)}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal
        maxWidth="lg"
        onClose={() => setSelectedReq(null)}
        show={Boolean(selectedReq)}
      >
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Detail Usulan #{selectedReq?.requisition_number}
              </h3>
              <p className="text-xs text-slate-500">Mode pengawas read-only</p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setSelectedReq(null)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <span className="block text-[11px] text-slate-500">
                  Bidang / Bagian
                </span>
                <span className="font-semibold text-slate-900">
                  {selectedReq?.division?.name || "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Unit Kerja
                </span>
                <span className="font-semibold text-slate-900">
                  {selectedReq?.unit?.name || "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Pemohon
                </span>
                <span className="font-semibold text-slate-900">
                  {selectedReq?.user?.name || "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Total Anggaran
                </span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {formatRupiah(
                    selectedReq?.total_amount || selectedReq?.total_estimated
                  )}
                </span>
              </div>
            </div>

            <div>
              <span className="mb-1 block font-semibold text-slate-700">
                Keperluan Belanja
              </span>
              <div className="rounded-lg border border-slate-200 bg-white p-3 leading-relaxed text-slate-700">
                {selectedReq?.purpose ||
                  selectedReq?.urgency_reason ||
                  "Tidak ada catatan keperluan."}
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                strokeWidth={1.75}
              />
              <span>
                Super Admin bertindak sebagai pengawas berkas. Pengesahan
                belanja tetap menjadi wewenang Bagian Perencanaan.
              </span>
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => setSelectedReq(null)}
              size="sm"
              variant="secondary"
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>
    </SuperAdminLayout>
  );
}
