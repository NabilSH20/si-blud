import { Head, Link } from "@inertiajs/react";
import {
  ArrowRight,
  FileSpreadsheet,
  PiggyBank,
  ReceiptText,
  TrendingUp,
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
import KeuanganLayout from "@/Layouts/KeuanganLayout";
import { formatDate, formatRupiah, formatRupiahShort } from "@/lib/formatters";

export default function Dashboard({
  total_budgets: totalBudgets = 0,
  total_budget_remaining: totalBudgetRemaining = 0,
  total_revenue: totalRevenue = 0,
  total_spent: totalSpent = 0,
  top_budgets: topBudgets = [],
  revenue_trend: revenueTrend = [],
  recent_revenues: recentRevenues = [],
  active_year: activeYear = new Date().getFullYear(),
}) {
  const surplusDeficit = Number(totalRevenue || 0) - Number(totalSpent || 0);
  const isSurplus = surplusDeficit >= 0;

  const totalInitialPagu =
    Number(totalSpent || 0) + Number(totalBudgetRemaining || 0);
  const remainingPct =
    totalInitialPagu > 0
      ? Math.round((Number(totalBudgetRemaining || 0) / totalInitialPagu) * 100)
      : 0;

  const hasTrendData = revenueTrend.some(
    (m) => Number(m.pendapatan || 0) > 0 || Number(m.belanja || 0) > 0
  );

  const paguProgressItems = topBudgets.map((b, idx) => {
    const spent = Number(b.terpakai || 0);
    const remaining = Number(b.sisa || 0);
    const total = Number(b.total || spent + remaining);
    const pct = total > 0 ? Math.round((spent / total) * 100) : 0;
    return {
      key: b.full_name || b.name || idx,
      label: b.full_name || b.name,
      title: b.full_name || b.name,
      valueText: `${pct}%`,
      subtext: `${formatRupiahShort(spent)} dari ${formatRupiahShort(total)}`,
      percent: pct,
    };
  });

  return (
    <KeuanganLayout>
      <Head title="Dashboard Keuangan - SI-BLUD RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                href={route("revenues.index")}
              >
                <Wallet
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-slate-500"
                  strokeWidth={1.75}
                />
                <span>Kelola Pendapatan</span>
              </Link>
              <Link
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                href={route("reports.revenue-monthly-matrix")}
              >
                <FileSpreadsheet
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
                <span>Matriks 12 Bulan</span>
              </Link>
            </>
          }
          description={`Pemantauan arus kas Pendapatan BLUD, serapan Pagu DPA-BLUD, dan Surplus / Defisit Operasional TA ${activeYear}.`}
          title="Dashboard Bagian Keuangan"
        />

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            hint="Akumulasi penerimaan kas masuk"
            icon={Wallet}
            iconTone="emerald"
            label="Total Pendapatan BLUD"
            value={formatRupiahShort(totalRevenue)}
          />
          <StatCard
            hint="Usulan Disetujui (ACC Final)"
            icon={ReceiptText}
            iconTone="rose"
            label="Realisasi Belanja"
            value={formatRupiahShort(totalSpent)}
          />
          <StatCard
            badge={isSurplus ? "Surplus" : "Defisit"}
            badgeTone={isSurplus ? "teal" : "rose"}
            hint="Pendapatan dikurangi belanja"
            icon={TrendingUp}
            iconTone={isSurplus ? "teal" : "rose"}
            label="Saldo Operasional"
            value={formatRupiahShort(surplusDeficit)}
          />
          <StatCard
            badge={`${remainingPct}% sisa`}
            badgeTone="amber"
            hint={`${totalBudgets} rekening DPA-BLUD`}
            icon={PiggyBank}
            iconTone="amber"
            label="Sisa Pagu DPA-BLUD"
            value={formatRupiahShort(totalBudgetRemaining)}
          />
        </div>

        {/* Analytics Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader>
              <div>
                <CardTitle>Tren Pendapatan vs Realisasi Belanja</CardTitle>
                <CardDescription>
                  Arus kas bulanan BLUD sepanjang tahun {activeYear}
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
                {hasTrendData ? (
                  <ResponsiveContainer height="100%" width="100%">
                    <AreaChart
                      data={revenueTrend}
                      margin={{
                        top: 8,
                        right: 12,
                        left: 0,
                        bottom: 0,
                      }}
                    >
                      <defs>
                        <linearGradient
                          id="keuRevGrad"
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
                        fill="url(#keuRevGrad)"
                        name="Pendapatan BLUD"
                        stroke="#059669"
                        strokeWidth={2}
                        type="monotone"
                      />
                      <Area
                        dataKey="belanja"
                        fill="transparent"
                        name="Realisasi Belanja"
                        stroke="#0D9488"
                        strokeDasharray="4 4"
                        strokeWidth={2}
                        type="monotone"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    description={`Belum ada data penerimaan atau belanja pada TA ${activeYear}.`}
                    icon={TrendingUp}
                    title="Belum ada tren kas bulanan"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-4">
            <ProgressListCard
              description="Persentase terpakai pada 5 pos pagu terbesar"
              emptyText="Belum ada data pagu DPA-BLUD."
              footerHref={route("budgets.index")}
              footerLabel="Lihat semua pagu DPA"
              items={paguProgressItems}
              title="Top 5 Serapan Pagu DPA"
            />
          </div>
        </div>

        {/* Recent Revenues Table */}
        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Transaksi Pendapatan Terbaru</CardTitle>
              <CardDescription>
                6 pencatatan kas masuk Pendapatan BLUD terakhir pada TA{" "}
                {activeYear}
              </CardDescription>
            </div>
            <Link
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              href={route("revenues.index")}
            >
              <span>Lihat Semua Pendapatan</span>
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
                  <th className="px-5 py-3 text-center">Tanggal</th>
                  <th className="px-4 py-3 text-center">No. Bukti</th>
                  <th className="px-4 py-3 text-center">Sumber Pendapatan</th>
                  <th className="px-4 py-3 text-center">Kategori</th>
                  <th className="px-5 py-3 text-center">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {recentRevenues.length > 0 ? (
                  recentRevenues.map((rev) => (
                    <tr
                      className="even:bg-slate-50/40 hover:bg-slate-100/60"
                      key={rev.id}
                    >
                      <td className="px-5 py-3 text-center align-middle whitespace-nowrap text-slate-600">
                        {formatDate(rev.date)}
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-mono font-medium whitespace-nowrap text-slate-800">
                        {rev.revenue_number || "-"}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-center align-middle font-medium text-slate-900">
                        {rev.source || rev.description || "-"}
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <Badge tone="emerald">
                          {rev.category || "Pendapatan BLUD"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-center align-middle font-semibold whitespace-nowrap text-emerald-700 tabular-nums">
                        {formatRupiah(rev.amount)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5}>
                      <EmptyState
                        description="Catat penerimaan kas masuk melalui menu Pendapatan BLUD."
                        icon={Wallet}
                        title="Belum ada transaksi pendapatan"
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </KeuanganLayout>
  );
}
