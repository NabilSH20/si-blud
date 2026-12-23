import { Head, Link } from "@inertiajs/react";
import {
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  PieChart,
  Shield,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useState } from "react";
import Modal from "@/Components/Modal";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import SuperAdminLayout from "@/Layouts/SuperAdminLayout";
import { formatDate, formatRupiah, formatRupiahShort } from "@/lib/formatters";

const decodePaginationLabel = (label) =>
  String(label || "")
    .replaceAll("&laquo;", "«")
    .replaceAll("&raquo;", "»");

export default function MonitoringFinance({
  active_year: activeYear,
  revenues = { data: [], links: [] },
  total_revenue: totalRevenue = 0,
  total_dpa: totalDpa = 0,
  total_disbursed: totalDisbursedProp = null,
  surplus_deficit: surplusDeficitProp = null,
  disbursed_count: disbursedCountProp = null,
  disbursed_requisitions: disbursedRequisitions = [],
}) {
  const [selectedRevenue, setSelectedRevenue] = useState(null);
  const fallbackDisbursed = disbursedRequisitions.reduce(
    (sum, r) =>
      sum +
      (Number(r.total_amount ?? r.total_approved ?? r.total_estimated) || 0),
    0
  );
  const totalDisbursed =
    totalDisbursedProp === null
      ? fallbackDisbursed
      : Number(totalDisbursedProp);
  const totalDisbursedCount =
    disbursedCountProp === null
      ? disbursedRequisitions.length
      : Number(disbursedCountProp);
  const surplusDeficit =
    surplusDeficitProp === null
      ? Number(totalRevenue) - totalDisbursed
      : Number(surplusDeficitProp);
  const isSurplus = surplusDeficit >= 0;

  return (
    <SuperAdminLayout>
      <Head
        title={`Monitoring Kas & Realisasi TA ${activeYear} - Super Admin`}
      />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Badge dot tone="amber">
              Mode Pengawas (Read-Only)
            </Badge>
          }
          description={`Ikhtisar realisasi Pendapatan BLUD dan belanja Disetujui (ACC Final) TA ${activeYear}.`}
          title="Monitoring Kas & Realisasi"
        />

        <div className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-xs leading-relaxed text-teal-900">
          <Shield
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
            strokeWidth={1.75}
          />
          <p>
            <strong className="font-semibold">Pemisahan Wewenang:</strong>{" "}
            Penatausahaan kas masuk dikelola Bagian Keuangan, pengesahan belanja
            unit divalidasi Bagian Perencanaan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            hint={`Total penerimaan kas TA ${activeYear}`}
            icon={TrendingUp}
            iconTone="emerald"
            label="Realisasi Pendapatan BLUD"
            value={formatRupiahShort(totalRevenue)}
          />
          <StatCard
            hint="Akumulasi Pagu DPA-BLUD"
            icon={FileSpreadsheet}
            iconTone="slate"
            label="Pagu DPA-BLUD"
            value={formatRupiahShort(totalDpa)}
          />
          <StatCard
            hint={`${totalDisbursedCount} berkas Disetujui (ACC Final)`}
            icon={Wallet}
            iconTone="teal"
            label="Realisasi Belanja"
            value={formatRupiahShort(totalDisbursed)}
          />
          <StatCard
            badge={isSurplus ? "Surplus" : "Defisit"}
            badgeTone={isSurplus ? "emerald" : "rose"}
            hint="Pendapatan dikurangi belanja"
            icon={PieChart}
            iconTone={isSurplus ? "emerald" : "rose"}
            label="Surplus / Defisit"
            value={formatRupiahShort(surplusDeficit)}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="flex flex-col overflow-hidden lg:col-span-7">
            <CardHeader>
              <div>
                <CardTitle>Catatan Pendapatan BLUD</CardTitle>
                <CardDescription>
                  Penerimaan kas fungsional RSJ Tampan
                </CardDescription>
              </div>
              <Badge tone="emerald">
                {revenues.total || revenues.data?.length || 0} entri
              </Badge>
            </CardHeader>

            <div className="flex-1 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-xs">
                <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3 text-center">Bukti & Tanggal</th>
                    <th className="px-4 py-3 text-center">Sumber Layanan</th>
                    <th className="px-4 py-3 text-center">Nominal</th>
                    <th className="px-5 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {!revenues.data || revenues.data.length === 0 ? (
                    <tr>
                      <td colSpan={4}>
                        <EmptyState
                          icon={Wallet}
                          title={`Belum ada Pendapatan BLUD TA ${activeYear}`}
                        />
                      </td>
                    </tr>
                  ) : (
                    revenues.data.map((rev) => (
                      <tr
                        className="even:bg-slate-50/40 hover:bg-slate-100/60"
                        key={rev.id}
                      >
                        <td className="px-5 py-3 text-center align-middle whitespace-nowrap">
                          <span className="block font-mono font-semibold text-slate-900">
                            {rev.revenue_number}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {formatDate(rev.date)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center align-middle font-medium text-slate-800">
                          {rev.source}
                        </td>
                        <td className="px-4 py-3 text-center align-middle font-semibold whitespace-nowrap text-emerald-700 tabular-nums">
                          +{formatRupiah(rev.amount)}
                        </td>
                        <td className="px-5 py-3 text-center align-middle whitespace-nowrap">
                          <Button
                            onClick={() => setSelectedRevenue(rev)}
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

            {revenues.links && revenues.links.length > 3 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                <span className="tabular-nums">
                  Hal {revenues.current_page || 1} dari{" "}
                  {revenues.last_page || 1}
                </span>
                <div className="flex items-center gap-1">
                  {revenues.links.map((link, idx) => (
                    <Link
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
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

          <Card className="flex flex-col overflow-hidden lg:col-span-5">
            <CardHeader>
              <div>
                <CardTitle>10 Belanja Disetujui Terkini</CardTitle>
                <CardDescription>
                  Usulan Belanja berstatus Disetujui (ACC Final)
                </CardDescription>
              </div>
            </CardHeader>

            <div className="flex-1 divide-y divide-slate-100">
              {disbursedRequisitions.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Belum ada belanja disetujui"
                />
              ) : (
                disbursedRequisitions.map((req) => (
                  <div
                    className="px-5 py-3.5 hover:bg-slate-50/60"
                    key={req.id}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {req.requisition_number}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(
                          req.total_amount ??
                            req.total_approved ??
                            req.total_estimated
                        )}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">
                        {req.division?.name || "Bidang"} ·{" "}
                        {req.unit?.name || "Unit"}
                      </span>
                      <Badge tone="emerald">ACC Final</Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        maxWidth="md"
        onClose={() => setSelectedRevenue(null)}
        show={Boolean(selectedRevenue)}
      >
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Detail Pendapatan BLUD
              </h3>
              <p className="font-mono text-xs text-slate-500">
                {selectedRevenue?.revenue_number || "-"}
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setSelectedRevenue(null)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <span className="block text-[11px] text-slate-500">
                  Tanggal
                </span>
                <span className="font-semibold text-slate-900">
                  {selectedRevenue?.date
                    ? formatDate(selectedRevenue.date)
                    : "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Nominal
                </span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {formatRupiah(selectedRevenue?.amount || 0)}
                </span>
              </div>
              <div className="col-span-2">
                <span className="block text-[11px] text-slate-500">
                  Sumber Layanan
                </span>
                <span className="font-semibold text-slate-900">
                  {selectedRevenue?.source || "-"}
                </span>
              </div>
            </div>
            <div>
              <span className="mb-1 block font-semibold text-slate-700">
                Keterangan
              </span>
              <div className="rounded-lg border border-slate-200 bg-white p-3 leading-relaxed text-slate-700">
                {selectedRevenue?.description || "Tidak ada catatan tambahan."}
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => setSelectedRevenue(null)}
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
