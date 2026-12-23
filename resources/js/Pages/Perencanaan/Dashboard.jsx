import { Head, Link } from "@inertiajs/react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  Package,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/Components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/Components/ui/Card";
import { ChartTooltip } from "@/Components/ui/ChartTooltip";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { ProgressListCard } from "@/Components/ui/ProgressListCard";
import { StatCard } from "@/Components/ui/StatCard";
import PerencanaanLayout from "@/Layouts/PerencanaanLayout";
import {
  formatDate,
  formatNumber,
  formatRupiah,
  formatRupiahShort,
} from "@/lib/formatters";

export default function Dashboard({
  total_requests: totalRequests = 0,
  total_to_verify: totalToVerify = 0,
  total_verified: totalVerified = 0,
  total_items: totalItems = 0,
  pending_requisitions: pendingRequisitions = [],
  division_queue: divisionQueue = [],
  active_year: activeYear = new Date().getFullYear(),
  status_data: statusData = {},
  chart_data: chartData = {},
}) {
  const barData = [
    {
      name: "Pendapatan BLUD",
      Target: Number(chartData.target_revenue || 0),
      Realisasi: Number(chartData.realisasi_revenue || 0),
    },
    {
      name: "Belanja BLUD",
      Target: Number(chartData.planned_expense || 0),
      Realisasi: Number(chartData.serapan_expense || 0),
    },
  ];

  const hasBarData = barData.some((d) => d.Target > 0 || d.Realisasi > 0);

  const queueItems = divisionQueue.slice(0, 6).map((div) => {
    const total = Number(div.total || 0);
    const approved = Number(div.approved || 0);
    const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
    return {
      key: div.code || div.name,
      label: div.name,
      valueText: `${div.pending} antre`,
      subtext: `${approved}/${total} selesai (${pct}%)`,
      percent: total > 0 ? pct : 0,
    };
  });

  const verifiedRate =
    totalRequests > 0 ? Math.round((totalVerified / totalRequests) * 100) : 0;

  return (
    <PerencanaanLayout>
      <Head title="Dashboard Perencanaan & Pengadaan - SI-BLUD RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                href={route("perencanaan.rba.index")}
              >
                <FileSpreadsheet
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-slate-500"
                  strokeWidth={1.75}
                />
                <span>Buka RBA</span>
              </Link>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                href={route("perencanaan.requisitions.index")}
              >
                <CheckCircle2
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
                <span>Verifikasi Antrean Usulan</span>
              </Link>
            </>
          }
          description={`Telaah kelayakan Katalog SSH, pemetaan rekening RBA, dan pengesahan Usulan Belanja TA ${activeYear}.`}
          title="Dashboard Perencanaan & Pengadaan"
        />

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            hint={`${statusData.ditolak ?? 0} perlu revisi`}
            icon={FileText}
            iconTone="slate"
            label="Total Usulan Masuk"
            value={formatNumber(totalRequests)}
          />
          <StatCard
            badge={totalToVerify > 0 ? "Perlu aksi" : "Kosong"}
            badgeTone={totalToVerify > 0 ? "amber" : "slate"}
            hint="Siap untuk ditelaah"
            icon={Clock}
            iconTone="amber"
            label="Menunggu Telaah"
            value={formatNumber(totalToVerify)}
          />
          <StatCard
            badge={`${verifiedRate}%`}
            badgeTone="emerald"
            hint="Memotong Pagu DPA-BLUD"
            icon={CheckCircle2}
            iconTone="emerald"
            label="Disetujui (ACC Final)"
            value={formatNumber(totalVerified)}
          />
          <StatCard
            hint="Standar satuan harga aktif"
            icon={Package}
            iconTone="teal"
            label="Item Katalog SSH"
            value={formatNumber(totalItems)}
          />
        </div>

        {/* Analytics Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader>
              <div>
                <CardTitle>Target vs Realisasi Anggaran</CardTitle>
                <CardDescription>
                  Perbandingan target Pendapatan BLUD dan Pagu RBA terhadap
                  realisasi TA {activeYear}
                </CardDescription>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full bg-teal-600"
                  />
                  Target / Pagu
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full bg-emerald-600"
                  />
                  Realisasi
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                {hasBarData ? (
                  <ResponsiveContainer height="100%" width="100%">
                    <BarChart
                      data={barData}
                      margin={{
                        top: 8,
                        right: 12,
                        left: 0,
                        bottom: 4,
                      }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        axisLine={false}
                        dataKey="name"
                        tick={{
                          fill: "#64748B",
                          fontSize: 12,
                        }}
                        tickLine={false}
                      />
                      <YAxis
                        axisLine={false}
                        tick={{
                          fill: "#64748B",
                          fontSize: 11,
                        }}
                        tickFormatter={formatRupiahShort}
                        tickLine={false}
                        width={86}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ fill: "#F1F5F9" }}
                      />
                      <Bar
                        dataKey="Target"
                        fill="#0D9488"
                        maxBarSize={48}
                        name="Target / Pagu"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="Realisasi"
                        fill="#059669"
                        maxBarSize={48}
                        name="Realisasi"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    description={`Belum ada data target atau realisasi untuk TA ${activeYear}.`}
                    icon={FileSpreadsheet}
                    title="Data anggaran belum tersedia"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-4">
            <ProgressListCard
              description="Progres telaah usulan per Bidang / Bagian"
              emptyText="Belum ada antrean usulan dari bidang."
              footerHref={route("perencanaan.requisitions.index")}
              footerLabel="Buka daftar verifikasi"
              items={queueItems}
              title="Antrean per Bidang"
            />
          </div>
        </div>

        {/* Pending Queue Table */}
        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>5 Antrean Usulan Teratas</CardTitle>
              <CardDescription>
                Berkas Usulan Belanja yang berstatus Menunggu Telaah
              </CardDescription>
            </div>
            <Link
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              href={route("perencanaan.requisitions.index", {
                status: "Pending_Perencanaan",
              })}
            >
              <span>Lihat Semua</span>
              <ArrowRight
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
            </Link>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3 text-center">Nomor & Tanggal</th>
                  <th className="px-4 py-3 text-center">Unit Pengusul</th>
                  <th className="px-4 py-3 text-center">
                    Pos Rekening Belanja
                  </th>
                  <th className="px-4 py-3 text-center">Estimasi Biaya</th>
                  <th className="w-28 px-4 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {pendingRequisitions.length > 0 ? (
                  pendingRequisitions.map((req, idx) => (
                    <tr
                      className="even:bg-slate-50/40 hover:bg-slate-100/60"
                      key={req.id}
                    >
                      <td className="px-4 py-3 text-center align-middle text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <span className="block font-mono font-semibold text-slate-900">
                          {req.requisition_number}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {formatDate(req.submission_date || req.created_at)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-medium text-slate-900">
                        {req.unit?.name || req.division?.name || "-"}
                      </td>
                      <td className="max-w-xs px-4 py-3 text-center align-middle">
                        <Badge className="mb-1" tone="slate">
                          {req.jenis_belanja || "Operasi"}
                        </Badge>
                        <p className="truncate text-slate-700">
                          {req.rba_account?.account_name ||
                            "Rekening Belanja RBA"}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                        {formatRupiah(req.total_estimated)}
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <Link
                          className="inline-flex h-8 w-full items-center justify-center rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                          href={route("perencanaan.requisitions.show", req.id)}
                        >
                          Telaah
                        </Link>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        description="Semua Usulan Belanja dari Unit Pengusul telah selesai ditelaah."
                        icon={CheckCircle2}
                        title="Tidak ada antrean menunggu telaah"
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </PerencanaanLayout>
  );
}
