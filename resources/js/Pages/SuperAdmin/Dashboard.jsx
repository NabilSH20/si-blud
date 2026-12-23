import { Head, Link } from "@inertiajs/react";
import {
  Activity,
  ArrowRight,
  FileSpreadsheet,
  Server,
  TrendingUp,
  Users,
  Wallet,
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
import SuperAdminLayout from "@/Layouts/SuperAdminLayout";
import {
  formatRupiah,
  formatRupiahShort,
  formatTimeOnly,
} from "@/lib/formatters";

const getActionTone = (action) => {
  switch (action) {
    case "LOGIN":
    case "IMPERSONATE_STOP":
    case "UNLOCK_YEAR":
      return "emerald";
    case "LOGOUT":
    case "DELETE_USER":
    case "LOCK_YEAR":
      return "rose";
    case "IMPERSONATE_START":
      return "amber";
    default:
      return "teal";
  }
};

export default function Dashboard({
  active_year: activeYear,
  kpi_perencanaan: kpiPerencanaan = {},
  kpi_keuangan: kpiKeuangan = {},
  kpi_users: kpiUsers = {},
  monthly_cashflow: monthlyCashflow = [],
  recent_audit_logs: recentAuditLogs = [],
  requisitions_by_division: requisitionsByDivision = [],
  server_info: serverInfo = {},
}) {
  const paguAktif = Number(kpiPerencanaan.total_pagu_pergeseran || 0);
  const paguMurni = Number(kpiPerencanaan.total_pagu_murni || 0);
  const realisasiBelanja = Number(kpiKeuangan.total_realisasi_belanja || 0);
  const totalRevenue = Number(kpiKeuangan.total_revenue || 0);
  const surplusDefisit = Number(kpiKeuangan.surplus_defisit || 0);
  const isSurplus = surplusDefisit >= 0;

  const serapanPct =
    paguAktif > 0 ? Math.round((realisasiBelanja / paguAktif) * 1000) / 10 : 0;

  const hasCashflowData = monthlyCashflow.some(
    (m) => Number(m.pendapatan || 0) > 0 || Number(m.belanja || 0) > 0
  );

  const maxDivCount = Math.max(
    1,
    ...requisitionsByDivision.map((d) => Number(d.count || 0))
  );

  const divisionItems = requisitionsByDivision
    .slice()
    .sort((a, b) => Number(b.count || 0) - Number(a.count || 0))
    .slice(0, 6)
    .map((d, idx) => ({
      key: d.code || d.name || idx,
      label: d.name,
      valueText: `${d.count || 0} usulan`,
      subtext:
        Number(d.approved_amount || 0) > 0
          ? `Disetujui: ${formatRupiahShort(d.approved_amount)}`
          : undefined,
      percent:
        Number(d.count || 0) > 0
          ? (Number(d.count || 0) / maxDivCount) * 100
          : 0,
    }));

  return (
    <SuperAdminLayout>
      <Head title="Dashboard Global - Super Admin SI-BLUD" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Link
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
              href={route("superadmin.monitoring.rba")}
            >
              <span>Monitoring RBA</span>
            </Link>
          }
          description={`Ringkasan eksekutif lintas modul Perencanaan, Keuangan, Unit Kerja, dan Keamanan Sistem TA ${activeYear}.`}
          title="Dashboard Eksekutif Global"
        />

        {/* 4 KPI Stat Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            badge={paguAktif === paguMurni ? "RBA Murni" : "Pergeseran"}
            badgeTone={paguAktif === paguMurni ? "emerald" : "amber"}
            hint={`RBA Murni: ${formatRupiahShort(paguMurni)}`}
            icon={FileSpreadsheet}
            iconTone="emerald"
            label="Pagu RBA Aktif"
            value={formatRupiahShort(paguAktif)}
          />
          <StatCard
            badge={`${serapanPct}% serapan`}
            badgeTone="amber"
            hint={`${kpiKeuangan.disetujui ?? 0} usulan Disetujui (ACC Final)`}
            icon={Wallet}
            iconTone="amber"
            label="Realisasi Belanja"
            value={formatRupiahShort(realisasiBelanja)}
          />
          <StatCard
            badge={isSurplus ? "Surplus" : "Defisit"}
            badgeTone={isSurplus ? "teal" : "rose"}
            hint={`Saldo: ${formatRupiahShort(surplusDefisit)}`}
            icon={TrendingUp}
            iconTone={isSurplus ? "teal" : "rose"}
            label="Pendapatan BLUD"
            value={formatRupiahShort(totalRevenue)}
          />
          <StatCard
            badge={`${kpiUsers.active ?? 0} aktif`}
            badgeTone="emerald"
            hint={`${kpiUsers.divisions_count ?? 0} bidang · ${kpiUsers.units_count ?? 0} unit kerja`}
            icon={Users}
            iconTone="rose"
            label="Pengguna Terdaftar"
            value={String(kpiUsers.total ?? 0)}
          />
        </div>

        {/* Analytics Row (2/3 Area Chart + 1/3 Progress List) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader>
              <div>
                <CardTitle>Arus Kas BLUD Bulanan</CardTitle>
                <CardDescription>
                  Perbandingan realisasi Pendapatan BLUD dan belanja Disetujui
                  (ACC Final) TA {activeYear}
                </CardDescription>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full bg-emerald-600"
                  />
                  Pendapatan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full bg-teal-600"
                  />
                  Belanja
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                {hasCashflowData ? (
                  <ResponsiveContainer height="100%" width="100%">
                    <AreaChart
                      data={monthlyCashflow}
                      margin={{
                        top: 8,
                        right: 12,
                        left: 0,
                        bottom: 0,
                      }}
                    >
                      <defs>
                        <linearGradient
                          id="saRevenueGrad"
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
                        dataKey="pendapatan"
                        fill="url(#saRevenueGrad)"
                        name="Pendapatan BLUD"
                        stroke="#059669"
                        strokeWidth={2}
                        type="monotone"
                      />
                      <Area
                        dataKey="belanja"
                        fill="transparent"
                        name="Belanja Disetujui"
                        stroke="#0D9488"
                        strokeDasharray="4 4"
                        strokeWidth={2}
                        type="monotone"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    description={`Belum ada transaksi pendapatan atau belanja disetujui pada TA ${activeYear}.`}
                    icon={TrendingUp}
                    title="Belum ada data arus kas"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-4">
            <ProgressListCard
              description="Sebaran pengajuan per Bidang / Bagian"
              emptyText="Belum ada usulan belanja pada tahun anggaran ini."
              footerHref={route("superadmin.monitoring.requisitions")}
              footerLabel="Lihat monitoring usulan"
              items={divisionItems}
              title="Usulan per Bidang"
            />
          </div>
        </div>

        {/* Bottom Row: Audit Log Table + Status & Environment Card */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="overflow-hidden lg:col-span-8">
            <CardHeader>
              <div>
                <CardTitle>Aktivitas Sistem Terkini</CardTitle>
                <CardDescription>
                  10 rekaman audit log terbaru dari seluruh modul
                </CardDescription>
              </div>
              <Link
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                href={route("superadmin.audit-logs.index")}
              >
                <span>Semua Audit Log</span>
                <ArrowRight
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
              </Link>
            </CardHeader>

            <div className="overflow-x-auto">
              {recentAuditLogs.length === 0 ? (
                <EmptyState
                  icon={Activity}
                  title="Belum ada aktivitas tercatat"
                />
              ) : (
                <table className="min-w-full divide-y divide-slate-100 text-xs">
                  <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3 text-center">Aksi</th>
                      <th className="px-3 py-3 text-center">Deskripsi</th>
                      <th className="px-3 py-3 text-center">Pengguna</th>
                      <th className="px-4 py-3 text-center">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {recentAuditLogs.map((log) => (
                      <tr
                        className="even:bg-slate-50/40 hover:bg-slate-100/60"
                        key={log.id}
                      >
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                          <Badge tone={getActionTone(log.action)}>
                            {log.action}
                          </Badge>
                        </td>
                        <td
                          className="max-w-[230px] truncate px-3 py-3 text-left align-middle text-slate-700"
                          title={log.description}
                        >
                          {log.description}
                        </td>
                        <td
                          className="max-w-[160px] truncate px-3 py-3 text-center align-middle text-slate-600"
                          title={log.user?.name || "Sistem"}
                        >
                          <span className="font-medium text-slate-900">
                            {log.user?.name || "Sistem"}
                          </span>
                          {log.impersonator && (
                            <span className="ml-1 text-[11px] text-amber-700">
                              (via {log.impersonator.name})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center align-middle font-mono text-[11px] whitespace-nowrap text-slate-500 tabular-nums">
                          {formatTimeOnly(log.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </Card>

          <div className="space-y-4 lg:col-span-4">
            <Card>
              <CardHeader>
                <CardTitle>Ringkasan Status Usulan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-lg border border-amber-200/80 bg-amber-50/60 px-3 py-2.5">
                  <span className="font-medium text-amber-900">
                    Menunggu Telaah
                  </span>
                  <span className="font-bold text-amber-900 tabular-nums">
                    {kpiPerencanaan.pending_perencanaan ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-emerald-200/80 bg-emerald-50/60 px-3 py-2.5">
                  <span className="font-medium text-emerald-900">
                    Disetujui (ACC Final)
                  </span>
                  <span className="font-bold text-emerald-900 tabular-nums">
                    {kpiKeuangan.disetujui ?? 0}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-rose-200/80 bg-rose-50/60 px-3 py-2.5">
                  <span className="font-medium text-rose-900">
                    Perlu Revisi
                  </span>
                  <span className="font-bold text-rose-900 tabular-nums">
                    {kpiKeuangan.ditolak ?? 0}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Server
                    aria-hidden="true"
                    className="h-4 w-4 text-slate-500"
                    strokeWidth={1.75}
                  />
                  <CardTitle>Lingkungan Server</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Versi PHP</span>
                  <span className="font-mono font-medium text-slate-900">
                    {serverInfo.php_version}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Versi Laravel</span>
                  <span className="font-mono font-medium text-slate-900">
                    {serverInfo.laravel_version}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Environment</span>
                  <Badge tone="emerald">{serverInfo.environment}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Surplus / Defisit</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      isSurplus ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {formatRupiah(surplusDefisit)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
}
