import { Head, Link } from "@inertiajs/react";
import { AlertTriangle, ArrowRight, Printer, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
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
import KeuanganLayout from "@/Layouts/KeuanganLayout";
import { formatRupiah, formatRupiahShort } from "@/lib/formatters";

const PIE_COLORS = [
  "#059669",
  "#0d9488",
  "#10b981",
  "#14b8a6",
  "#34d399",
  "#d97706",
  "#64748b",
];

export default function SurplusDeficit({
  period_year = new Date().getFullYear(),
  summary = {},
  revenue_sources = [],
  expense_categories = [],
}) {
  const isSurplus = summary.is_surplus;
  const [pageRev, setPageRev] = useState(1);
  const [pageExp, setPageExp] = useState(1);
  const itemsPerPage = 5;

  const totalRevPages = Math.max(
    1,
    Math.ceil(revenue_sources.length / itemsPerPage)
  );
  const paginatedRevenues = revenue_sources.slice(
    (pageRev - 1) * itemsPerPage,
    pageRev * itemsPerPage
  );

  const totalExpPages = Math.max(
    1,
    Math.ceil(expense_categories.length / itemsPerPage)
  );
  const paginatedExpenses = expense_categories.slice(
    (pageExp - 1) * itemsPerPage,
    pageExp * itemsPerPage
  );

  useEffect(() => {
    if (pageRev > totalRevPages) {
      setPageRev(totalRevPages);
    }
  }, [pageRev, totalRevPages]);

  useEffect(() => {
    if (pageExp > totalExpPages) {
      setPageExp(totalExpPages);
    }
  }, [pageExp, totalExpPages]);

  const comparisonData = [
    {
      name: "Pendapatan BLUD",
      Target_RBA: summary.target_revenue || 0,
      Realisasi: summary.total_revenue || 0,
    },
    {
      name: "Belanja Operasional",
      Target_RBA: summary.planned_expense || 0,
      Realisasi: summary.total_expense || 0,
    },
  ];

  const pieRevenueData = revenue_sources.map((item, index) => ({
    name: item.source,
    value: Number(item.total_amount || 0),
    fill: PIE_COLORS[index % PIE_COLORS.length],
  }));

  return (
    <KeuanganLayout>
      <Head
        title={`Laporan Operasional Surplus/Defisit ${period_year} - SI-BLUD RSJ Tampan`}
      />

      <div className="space-y-6">
        <PageHeader
          actions={
            <a
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
              href={route("reports.surplus-deficit.print")}
              rel="noreferrer"
              target="_blank"
            >
              <Printer
                aria-hidden="true"
                className="h-4 w-4"
                strokeWidth={1.75}
              />
              Cetak Laporan
            </a>
          }
          description={`Evaluasi kinerja keuangan SI-BLUD Tahun Anggaran ${period_year}.`}
          title="Laporan Operasional (Surplus / Defisit)"
        />

        {summary.has_discrepancy && (
          <div
            className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4"
            role="alert"
          >
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
              strokeWidth={1.75}
            />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-rose-900">
                Perhatian: Ditemukan Selisih Data Realisasi Belanja
              </h3>
              <p className="text-xs text-rose-800">
                Sistem mendeteksi selisih sebesar{" "}
                <strong>{formatRupiah(summary.discrepancy_amount)}</strong>{" "}
                antara total transaksi riil yang disetujui dengan selisih pagu
                awal dan sisa di buku Pagu Anggaran.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="relative overflow-hidden border-[#BCE7CE] bg-gradient-to-br from-[#F5FCF7] via-[#EAF8EF] to-[#DAF2E3] p-5 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.09),0_2px_6px_-2px_rgba(15,23,42,0.05)] transition-all duration-150 [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-[0_12px_24px_-6px_rgba(15,23,42,0.13),0_4px_10px_-3px_rgba(15,23,42,0.06)]">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#168A47] to-[#40A845]"
            />
            <p className="text-[11px] font-semibold tracking-wide text-emerald-900/75 uppercase">
              Realisasi Pendapatan
            </p>
            <p className="mt-1.5 truncate text-xl font-bold tracking-tight text-emerald-800 tabular-nums sm:text-2xl">
              {formatRupiah(summary.total_revenue)}
            </p>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-700">
                <span>Capaian RBA</span>
                <span className="tabular-nums">
                  {summary.revenue_achievement ?? 0}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#168A47] to-[#40A845]"
                  style={{
                    width: `${Math.min(Number(summary.revenue_achievement || 0), 100)}%`,
                  }}
                />
              </div>
            </div>
          </Card>

          <Card className="relative overflow-hidden border-[#F3DC8D] bg-gradient-to-br from-[#FFFDF4] via-[#FEF8DC] to-[#FCEEC0] p-5 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.09),0_2px_6px_-2px_rgba(15,23,42,0.05)] transition-all duration-150 [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-[0_12px_24px_-6px_rgba(15,23,42,0.13),0_4px_10px_-3px_rgba(15,23,42,0.06)]">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#E09F00] to-[#F0C020]"
            />
            <p className="text-[11px] font-semibold tracking-wide text-amber-950/75 uppercase">
              Realisasi Belanja Operasional
            </p>
            <p className="mt-1.5 truncate text-xl font-bold tracking-tight text-amber-800 tabular-nums sm:text-2xl">
              {formatRupiah(summary.total_expense)}
            </p>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-700">
                <span>Serapan Pagu</span>
                <span className="tabular-nums">
                  {summary.expense_absorption ?? 0}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#E09F00] to-[#F0C020]"
                  style={{
                    width: `${Math.min(Number(summary.expense_absorption || 0), 100)}%`,
                  }}
                />
              </div>
            </div>
          </Card>

          <Card
            className={`relative overflow-hidden p-5 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.09),0_2px_6px_-2px_rgba(15,23,42,0.05)] transition-all duration-150 [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-[0_12px_24px_-6px_rgba(15,23,42,0.13),0_4px_10px_-3px_rgba(15,23,42,0.06)] ${
              isSurplus
                ? "border-[#B6E5DF] bg-gradient-to-br from-[#F3FCFB] via-[#E7F8F6] to-[#D4F1ED]"
                : "border-[#F5C0C0] bg-gradient-to-br from-[#FFF7F7] via-[#FDEEEE] to-[#FBDCDC]"
            }`}
          >
            <div
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${
                isSurplus
                  ? "from-[#0D9488] to-[#2AA876]"
                  : "from-[#D03030] to-[#E84545]"
              }`}
            />
            <div className="flex items-center justify-between gap-2">
              <p
                className={`text-[11px] font-semibold tracking-wide uppercase ${
                  isSurplus ? "text-teal-900/75" : "text-rose-950/75"
                }`}
              >
                Saldo Bersih Operasional
              </p>
              <Badge className="bg-white/90" tone={isSurplus ? "teal" : "rose"}>
                {isSurplus ? "SURPLUS" : "DEFISIT"}
              </Badge>
            </div>
            <p
              className={`mt-1.5 truncate text-xl font-bold tracking-tight tabular-nums sm:text-2xl ${
                isSurplus ? "text-teal-800" : "text-rose-800"
              }`}
            >
              {formatRupiah(summary.surplus_deficit)}
            </p>
            <p className="mt-3 text-xs text-slate-600">
              {isSurplus
                ? "Pendapatan melampaui beban belanja."
                : "Beban belanja melebihi penerimaan."}
            </p>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader>
              <div>
                <CardTitle>Target RBA vs Realisasi Aktual</CardTitle>
                <CardDescription>
                  Perbandingan target perencanaan bisnis dengan transaksi
                  aktual.
                </CardDescription>
              </div>
              <Badge tone="slate">RBA: {summary.rba_status || "Murni"}</Badge>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer height="100%" width="100%">
                  <BarChart
                    data={comparisonData}
                    margin={{
                      top: 12,
                      right: 12,
                      left: 8,
                      bottom: 0,
                    }}
                  >
                    <CartesianGrid
                      stroke="#f1f5f9"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      axisLine={false}
                      dataKey="name"
                      tick={{
                        fontSize: 12,
                        fill: "#475569",
                      }}
                      tickLine={false}
                    />
                    <YAxis
                      axisLine={false}
                      tick={{
                        fontSize: 11,
                        fill: "#64748b",
                      }}
                      tickFormatter={formatRupiahShort}
                      tickLine={false}
                      width={86}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip formatter={(v) => formatRupiah(v)} />
                      }
                    />
                    <Legend
                      formatter={(val) => (
                        <span className="text-xs font-medium text-slate-600">
                          {val === "Target_RBA"
                            ? "Target RBA"
                            : "Realisasi Aktual"}
                        </span>
                      )}
                      height={28}
                      iconType="circle"
                      verticalAlign="bottom"
                    />
                    <Bar
                      dataKey="Target_RBA"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="Realisasi"
                      fill="#059669"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>Plafon belanja dan target dari penetapan DPA.</span>
                <Link
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:text-emerald-800"
                  href={route("reports.index")}
                >
                  Lihat DPA
                  <ArrowRight
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader>
              <div>
                <CardTitle>Komposisi Pendapatan BLUD</CardTitle>
                <CardDescription>
                  Distribusi aliran kas masuk per unit penghasil.
                </CardDescription>
              </div>
              <Badge tone="emerald">Per Sumber</Badge>
            </CardHeader>
            <CardContent>
              {pieRevenueData.some((d) => d.value > 0) ? (
                <>
                  <div className="h-48 w-full">
                    <ResponsiveContainer height="100%" width="100%">
                      <PieChart>
                        <Pie
                          cx="50%"
                          cy="50%"
                          data={pieRevenueData}
                          dataKey="value"
                          innerRadius={48}
                          isAnimationActive={false}
                          outerRadius={76}
                          paddingAngle={2}
                        />
                        <Tooltip
                          content={
                            <ChartTooltip formatter={(v) => formatRupiah(v)} />
                          }
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-3 grid max-h-28 grid-cols-1 gap-x-3 gap-y-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {pieRevenueData.map((item) => (
                      <div
                        className="flex min-w-0 items-center justify-between gap-2 text-[11px]"
                        key={item.name}
                      >
                        <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
                          <span
                            aria-hidden="true"
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: item.fill }}
                          />
                          <span className="truncate" title={item.name}>
                            {item.name}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono font-medium text-slate-800 tabular-nums">
                          {formatRupiahShort(item.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex h-64 w-full items-center justify-center">
                  <EmptyState icon={Wallet} title="Belum ada data penerimaan" />
                </div>
              )}
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  Total sumber: <strong>{revenue_sources.length} Unit</strong>
                </span>
                <Link
                  className="font-medium text-emerald-700 hover:text-emerald-800"
                  href={route("revenues.index")}
                >
                  Kelola Pendapatan
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Rincian Penerimaan Kas per Sumber</CardTitle>
              <Link
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800"
                href={route("revenues.index", { create: true })}
              >
                + Catat Kas
              </Link>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs text-slate-700">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Sumber Layanan
                    </th>
                    <th className="w-24 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Transaksi
                    </th>
                    <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Realisasi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedRevenues.length > 0 ? (
                    paginatedRevenues.map((item, idx) => (
                      <tr
                        className="hover:bg-slate-50/70"
                        key={`${item.source}-${idx}`}
                      >
                        <td className="px-5 py-3 font-medium text-slate-800">
                          {item.source}
                        </td>
                        <td className="px-4 py-3 text-center text-slate-600 tabular-nums">
                          {item.count}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                          {formatRupiah(item.total_amount)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        className="px-5 py-8 text-center text-slate-400"
                        colSpan={3}
                      >
                        Belum ada catatan pendapatan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {totalRevPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3">
                <span className="text-xs text-slate-500">
                  Halaman {pageRev} dari {totalRevPages}
                </span>
                <div className="flex gap-1.5">
                  <Button
                    disabled={pageRev === 1}
                    onClick={() => setPageRev((p) => Math.max(1, p - 1))}
                    size="sm"
                    variant="secondary"
                  >
                    Prev
                  </Button>
                  <Button
                    disabled={pageRev === totalRevPages}
                    onClick={() =>
                      setPageRev((p) => Math.min(totalRevPages, p + 1))
                    }
                    size="sm"
                    variant="secondary"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Rincian Beban Belanja per Rekening</CardTitle>
              <Link
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                href={route("reports.index")}
              >
                Detail DPA
                <ArrowRight
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
              </Link>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs text-slate-700">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Kode &amp; Nama Rekening
                    </th>
                    <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Beban Terpakai
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedExpenses.length > 0 ? (
                    paginatedExpenses.map((cat, idx) => {
                      const levelCount = (cat.account_code.match(/\./gu) || [])
                        .length;
                      const isRoot = levelCount === 0;
                      return (
                        <tr
                          className="hover:bg-slate-50/70"
                          key={`${cat.account_code}-${idx}`}
                        >
                          <td className="px-5 py-2.5">
                            <div
                              className="flex items-center gap-2.5"
                              style={{
                                paddingLeft: `${levelCount * 0.75}rem`,
                              }}
                            >
                              <span className="w-12 shrink-0 font-mono text-[11px] font-medium text-slate-400">
                                {cat.account_code}
                              </span>
                              <span
                                className={
                                  isRoot || levelCount === 1
                                    ? "font-semibold text-slate-900 uppercase"
                                    : "font-medium text-slate-700"
                                }
                              >
                                {cat.account_name}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-2.5 text-right font-mono font-semibold text-amber-700 tabular-nums">
                            {formatRupiah(cat.spent)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        className="px-5 py-8 text-center text-slate-400"
                        colSpan={2}
                      >
                        Belum ada realisasi belanja.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {totalExpPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3">
                <span className="text-xs text-slate-500">
                  Halaman {pageExp} dari {totalExpPages}
                </span>
                <div className="flex gap-1.5">
                  <Button
                    disabled={pageExp === 1}
                    onClick={() => setPageExp((p) => Math.max(1, p - 1))}
                    size="sm"
                    variant="secondary"
                  >
                    Prev
                  </Button>
                  <Button
                    disabled={pageExp === totalExpPages}
                    onClick={() =>
                      setPageExp((p) => Math.min(totalExpPages, p + 1))
                    }
                    size="sm"
                    variant="secondary"
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </KeuanganLayout>
  );
}
