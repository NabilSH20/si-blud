import { Head, Link, usePage } from "@inertiajs/react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge, StatusBadge } from "@/Components/ui/Badge";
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
import DivisiLayout from "@/Layouts/DivisiLayout";
import { formatDate, formatRupiah, formatRupiahShort } from "@/lib/formatters";

export default function Dashboard({
  total_requests: totalRequests = 0,
  pending_requests: pendingRequests = 0,
  approved_requests: approvedRequests = 0,
  rejected_requests: rejectedRequests = 0,
  total_estimated: totalEstimated = 0,
  total_approved: totalApproved = 0,
  recent_requisitions: recentRequisitions = [],
  monthly_submissions: monthlySubmissions = [],
  jenis_breakdown: jenisBreakdown = [],
  active_year: activeYear = new Date().getFullYear(),
  user_division: userDivision = null,
  user_unit: userUnit = null,
}) {
  const { auth } = usePage().props;
  const user = auth?.user || {};
  const unitName = userUnit?.name || user?.unit?.name || "Unit Pengusul";
  const divisionName =
    userDivision?.name || user?.division?.name || "RSJ Tampan Prov. Riau";

  const approvalRate =
    totalRequests > 0
      ? Math.round((approvedRequests / totalRequests) * 100)
      : 0;

  const hasTrendData = monthlySubmissions.some(
    (m) => Number(m.diajukan || 0) > 0 || Number(m.disetujui || 0) > 0
  );

  const jenisItems = jenisBreakdown.map((item) => ({
    key: item.name,
    label: `Belanja ${item.name}`,
    valueText: `${item.count} (${item.percentage}%)`,
    subtext:
      Number(item.amount || 0) > 0 ? formatRupiahShort(item.amount) : undefined,
    percent: Number(item.percentage || 0),
  }));

  return (
    <DivisiLayout>
      <Head title="Dashboard Unit Pengusul - SI-BLUD RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Link
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
              href={route("requisitions.index", { create: true })}
            >
              <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              <span>Buat Usulan Baru</span>
            </Link>
          }
          description={`${unitName} · ${divisionName} · TA ${activeYear}`}
          title="Dashboard Unit Pengusul"
        />

        {rejectedRequests > 0 && (
          <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                strokeWidth={1.75}
              />
              <div className="text-xs">
                <p className="font-semibold text-rose-900">
                  Ada {rejectedRequests} Usulan Belanja yang Perlu Revisi
                </p>
                <p className="mt-0.5 text-rose-700">
                  Periksa catatan telaah dari Bagian Perencanaan dan ajukan
                  ulang berkas Anda.
                </p>
              </div>
            </div>
            <Link
              className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-rose-600 px-3 text-xs font-medium text-white transition-colors hover:bg-rose-700"
              href={route("requisitions.index", {
                status: "Ditolak",
              })}
            >
              Lihat Berkas
            </Link>
          </div>
        )}

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            hint={`Estimasi: ${formatRupiahShort(totalEstimated)}`}
            icon={FileText}
            iconTone="teal"
            label="Total Usulan"
            value={`${totalRequests}`}
          />
          <StatCard
            hint="Sedang ditelaah Bagian Perencanaan"
            icon={Clock}
            iconTone="amber"
            label="Menunggu Telaah"
            value={`${pendingRequests}`}
          />
          <StatCard
            badge={`${approvalRate}%`}
            badgeTone="emerald"
            hint={`Disetujui: ${formatRupiahShort(totalApproved)}`}
            icon={CheckCircle2}
            iconTone="emerald"
            label="Disetujui (ACC Final)"
            value={`${approvedRequests}`}
          />
          <StatCard
            hint="Dapat diperbaiki & diajukan ulang"
            icon={AlertTriangle}
            iconTone="rose"
            label="Perlu Revisi"
            value={`${rejectedRequests}`}
          />
        </div>

        {/* Analytics Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader>
              <div>
                <CardTitle>Tren Pengajuan Bulanan Unit</CardTitle>
                <CardDescription>
                  Nilai Usulan Belanja diajukan dibandingkan nilai Disetujui
                  (ACC Final) TA {activeYear}
                </CardDescription>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full bg-teal-600"
                  />
                  Diajukan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full bg-emerald-600"
                  />
                  Disetujui
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                {hasTrendData ? (
                  <ResponsiveContainer height="100%" width="100%">
                    <AreaChart
                      data={monthlySubmissions}
                      margin={{
                        top: 8,
                        right: 12,
                        left: 0,
                        bottom: 0,
                      }}
                    >
                      <defs>
                        <linearGradient
                          id="unitApprovedGrad"
                          x1="0"
                          x2="0"
                          y1="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#059669"
                            stopOpacity={0.14}
                          />
                          <stop
                            offset="95%"
                            stopColor="#059669"
                            stopOpacity={0.01}
                          />
                        </linearGradient>
                      </defs>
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
                      <Tooltip content={<ChartTooltip />} />
                      <Area
                        dataKey="diajukan"
                        fill="transparent"
                        name="Diajukan"
                        stroke="#0D9488"
                        strokeDasharray="4 4"
                        strokeWidth={2}
                        type="monotone"
                      />
                      <Area
                        dataKey="disetujui"
                        fill="url(#unitApprovedGrad)"
                        name="Disetujui"
                        stroke="#059669"
                        strokeWidth={2}
                        type="monotone"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    description={`Belum ada Usulan Belanja dari unit Anda pada TA ${activeYear}.`}
                    icon={TrendingUp}
                    title="Belum ada tren pengajuan"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-4">
            <ProgressListCard
              description="Proporsi Operasi, Modal, dan Campuran"
              emptyText="Belum ada data jenis belanja."
              footerHref={route("requisitions.index")}
              footerLabel="Buka semua usulan"
              items={jenisItems}
              title="Komposisi Jenis Belanja"
            />
          </div>
        </div>

        {/* Recent Requisitions Table */}
        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Usulan Belanja Terkini</CardTitle>
              <CardDescription>
                5 pengajuan terbaru dari unit Anda pada TA {activeYear}
              </CardDescription>
            </div>
            <Link
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              href={route("requisitions.index")}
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
                  <th className="px-4 py-3 text-center">
                    Rekening Belanja RBA
                  </th>
                  <th className="px-4 py-3 text-center">Jenis</th>
                  <th className="px-4 py-3 text-center">Nilai</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {recentRequisitions.length > 0 ? (
                  recentRequisitions.map((req, index) => {
                    const nominal =
                      req.status === "Disetujui"
                        ? Number(req.total_approved || 0)
                        : Number(req.total_estimated || 0);
                    return (
                      <tr
                        className="even:bg-slate-50/40 hover:bg-slate-100/60"
                        key={req.id}
                      >
                        <td className="px-4 py-3 text-center align-middle text-slate-400 tabular-nums">
                          {index + 1}
                        </td>
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                          <span className="block font-mono font-semibold text-slate-900">
                            {req.requisition_number}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {formatDate(req.submission_date || req.created_at)}
                          </span>
                        </td>
                        <td className="max-w-xs px-4 py-3 text-center align-middle">
                          <div className="truncate font-medium text-slate-800">
                            {req.rba_account?.account_name ||
                              (req.jenis_belanja === "Campuran"
                                ? "Multi-Rekening (Operasi & Modal)"
                                : "Rekening RBA")}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {req.rba_account?.account_code ||
                              (req.jenis_belanja === "Campuran"
                                ? "MULTI"
                                : "-")}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                          <Badge tone="slate">
                            {req.jenis_belanja || "Operasi"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center align-middle font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                          {formatRupiah(nominal)}
                        </td>
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                          <StatusBadge status={req.status} />
                        </td>
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                          <Link
                            className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                            href={route("requisitions.show", req.id)}
                          >
                            Detail
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        action={
                          <Link
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700"
                            href={route("requisitions.index", { create: true })}
                          >
                            <Plus
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            <span>Buat Usulan Baru</span>
                          </Link>
                        }
                        description="Belum ada Usulan Belanja pada tahun anggaran ini."
                        icon={FileText}
                        title="Belum ada pengajuan"
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </DivisiLayout>
  );
}
