import { Head, router } from "@inertiajs/react";
import {
  Activity,
  FileSpreadsheet,
  Printer,
  Search,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import KeuanganLayout from "@/Layouts/KeuanganLayout";
import { formatRupiah } from "@/lib/formatters";

const MONTHS_HEADER = [
  { num: 1, label: "Jan" },
  { num: 2, label: "Feb" },
  { num: 3, label: "Mar" },
  { num: 4, label: "Apr" },
  { num: 5, label: "Mei" },
  { num: 6, label: "Jun" },
  { num: 7, label: "Jul" },
  { num: 8, label: "Agu" },
  { num: 9, label: "Sep" },
  { num: 10, label: "Okt" },
  { num: 11, label: "Nov" },
  { num: 12, label: "Des" },
];

const getAchievementTone = (pct) => {
  if (pct >= 100) {
    return "emerald";
  }
  if (pct >= 50) {
    return "teal";
  }
  if (pct > 0) {
    return "amber";
  }
  return "slate";
};

export default function RevenueMonthlyMatrix({
  selected_year = new Date().getFullYear(),
  available_years = [],
  matrix = {},
  category_totals = {},
  grand_total = {},
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");

  const handleYearChange = (year) => {
    router.get(
      route("reports.revenue-monthly-matrix"),
      { year },
      { preserveState: true }
    );
  };

  const categories = useMemo(
    () => ["Semua", ...Object.keys(matrix || {})],
    [matrix]
  );

  const exportToCSV = () => {
    const csvCell = (val) => `"${String(val ?? "").replace(/"/gu, '""')}"`;
    const lines = [
      [
        "No",
        "Kategori",
        "Uraian Sumber Pendapatan",
        "Target Anggaran",
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "Mei",
        "Jun",
        "Jul",
        "Agu",
        "Sep",
        "Okt",
        "Nov",
        "Des",
        "Total Realisasi",
        "Sisa Anggaran",
        "% Capaian",
      ]
        .map(csvCell)
        .join(","),
    ];

    let rowNo = 1;
    for (const [cat, items] of Object.entries(matrix || {})) {
      if (selectedCategory !== "Semua" && selectedCategory !== cat) {
        continue;
      }
      const filteredItems = items.filter(
        (item) =>
          !searchQuery ||
          item.source_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      for (const item of filteredItems) {
        const currentRowNo = rowNo;
        rowNo += 1;
        lines.push(
          [
            currentRowNo,
            cat,
            item.source_name,
            item.target_yearly,
            item.months?.[1] || 0,
            item.months?.[2] || 0,
            item.months?.[3] || 0,
            item.months?.[4] || 0,
            item.months?.[5] || 0,
            item.months?.[6] || 0,
            item.months?.[7] || 0,
            item.months?.[8] || 0,
            item.months?.[9] || 0,
            item.months?.[10] || 0,
            item.months?.[11] || 0,
            item.months?.[12] || 0,
            item.total_realisasi,
            item.sisa_anggaran,
            `${item.persentase}%`,
          ]
            .map(csvCell)
            .join(",")
        );
      }
    }

    const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `Matriks_Pendapatan_BLUD_${selected_year}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <KeuanganLayout>
      <Head
        title={`Matriks Realisasi Pendapatan 12 Bulan TA ${selected_year} - RSJ Tampan`}
      />

      <div className="space-y-6">
        <PageHeader
          actions={
            <>
              <div className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
                <span className="text-xs text-slate-500">Tahun:</span>
                <select
                  aria-label="Pilih tahun anggaran"
                  className="border-none bg-transparent p-0 pr-5 text-xs font-semibold text-slate-900 focus:ring-0"
                  onChange={(e) => handleYearChange(e.target.value)}
                  value={selected_year}
                >
                  {available_years.map((yr) => (
                    <option key={yr} value={yr}>
                      TA {yr}
                    </option>
                  ))}
                </select>
              </div>
              <Button onClick={exportToCSV} size="md" variant="secondary">
                <FileSpreadsheet
                  aria-hidden="true"
                  className="h-4 w-4 text-emerald-600"
                  strokeWidth={1.75}
                />
                Ekspor CSV
              </Button>
              <a
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
                href={route("reports.revenue-monthly-matrix.print", {
                  year: selected_year,
                })}
                rel="noreferrer"
                target="_blank"
              >
                <Printer
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                Cetak Landscape
              </a>
            </>
          }
          description={`Komparasi target dan realisasi kas bulanan (Januari s/d Desember) TA ${selected_year}.`}
          title="Matriks Realisasi Pendapatan 12 Bulan"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            hint={`Total Target BLUD TA ${selected_year}`}
            icon={Target}
            iconTone="slate"
            label="Target Anggaran"
            value={formatRupiah(grand_total.target_yearly)}
          />
          <StatCard
            hint="Akumulasi 12 bulan (Jan s/d Des)"
            icon={TrendingUp}
            iconTone="emerald"
            label="Total Realisasi Kas"
            value={formatRupiah(grand_total.total_realisasi)}
          />
          <StatCard
            hint={
              grand_total.sisa_anggaran < 0
                ? "Surplus / melampaui target"
                : "Target tersisa belum terealisasi"
            }
            icon={Wallet}
            iconTone="teal"
            label="Sisa Target"
            value={formatRupiah(grand_total.sisa_anggaran)}
          />
          <StatCard
            badge={grand_total.persentase >= 100 ? "Tercapai" : "Berjalan"}
            badgeTone={grand_total.persentase >= 100 ? "emerald" : "teal"}
            hint="Rasio realisasi terhadap target"
            icon={Activity}
            iconTone="emerald"
            label="Capaian Realisasi"
            value={`${grand_total.persentase ?? 0}%`}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedCategory === cat
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  type="button"
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                aria-label="Cari uraian pos layanan"
                className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari uraian pos layanan..."
                type="text"
                value={searchQuery}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs text-slate-700">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100 font-semibold text-slate-900">
                <tr>
                  <th
                    className="w-12 border-r border-slate-200 px-3 py-3 text-center"
                    rowSpan={2}
                  >
                    No
                  </th>
                  <th
                    className="min-w-[220px] border-r border-slate-200 px-4 py-3 text-center"
                    rowSpan={2}
                  >
                    Uraian Rekening Pendapatan
                  </th>
                  <th
                    className="min-w-[140px] border-r border-slate-200 px-3 py-3 text-center"
                    rowSpan={2}
                  >
                    Target Anggaran
                  </th>
                  <th
                    className="border-b border-slate-200 bg-slate-50 px-2 py-2 text-center"
                    colSpan={12}
                  >
                    Realisasi Kas Bulanan (TA {selected_year})
                  </th>
                  <th
                    className="min-w-[140px] border-l border-slate-200 px-3 py-3 text-center"
                    rowSpan={2}
                  >
                    Total Realisasi
                  </th>
                  <th
                    className="min-w-[140px] border-l border-slate-200 px-3 py-3 text-center"
                    rowSpan={2}
                  >
                    Sisa Anggaran
                  </th>
                  <th
                    className="min-w-[70px] border-l border-slate-200 px-2.5 py-3 text-center"
                    rowSpan={2}
                  >
                    %
                  </th>
                </tr>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-600">
                  {MONTHS_HEADER.map((m) => (
                    <th
                      className="min-w-[100px] border-r border-slate-200 px-2.5 py-1.5 text-center"
                      key={m.num}
                    >
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                <tr className="border-b border-emerald-200 bg-emerald-50/70 font-semibold text-slate-900">
                  <td className="border-r border-emerald-100 px-3 py-3 text-center">
                    4
                  </td>
                  <td className="border-r border-emerald-100 px-4 py-3 text-emerald-950 uppercase">
                    Pendapatan BLUD (Total Keseluruhan)
                  </td>
                  <td className="border-r border-emerald-100 px-3 py-3 text-right font-mono text-emerald-950 tabular-nums">
                    {formatRupiah(grand_total.target_yearly)}
                  </td>
                  {MONTHS_HEADER.map((m) => (
                    <td
                      className="border-r border-emerald-100 px-2.5 py-3 text-right font-mono text-[11px] text-emerald-900 tabular-nums"
                      key={m.num}
                    >
                      {formatRupiah(grand_total.months?.[m.num] || 0)}
                    </td>
                  ))}
                  <td className="border-l border-emerald-100 px-3 py-3 text-right font-mono text-emerald-950 tabular-nums">
                    {formatRupiah(grand_total.total_realisasi)}
                  </td>
                  <td className="border-l border-emerald-100 px-3 py-3 text-right font-mono text-slate-900 tabular-nums">
                    {formatRupiah(grand_total.sisa_anggaran)}
                  </td>
                  <td className="border-l border-emerald-100 px-2.5 py-3 text-center">
                    <Badge tone="emerald">{grand_total.persentase ?? 0}%</Badge>
                  </td>
                </tr>

                {Object.entries(matrix || {}).map(
                  ([category, items], catIdx) => {
                    if (
                      selectedCategory !== "Semua" &&
                      selectedCategory !== category
                    ) {
                      return null;
                    }
                    const catTotal = category_totals[category] || {};
                    const catNumber = `4.${catIdx + 1}`;
                    const filteredItems = items.filter(
                      (item) =>
                        !searchQuery ||
                        item.source_name
                          .toLowerCase()
                          .includes(searchQuery.toLowerCase())
                    );
                    if (filteredItems.length === 0) {
                      return null;
                    }

                    return (
                      <Fragment key={category}>
                        <tr className="border-y border-slate-200 bg-slate-50 font-semibold text-slate-800">
                          <td className="border-r border-slate-200 px-3 py-2.5 text-center">
                            {catNumber}
                          </td>
                          <td className="border-r border-slate-200 px-4 py-2.5 tracking-wide text-slate-900 uppercase">
                            {category}
                          </td>
                          <td className="border-r border-slate-200 px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatRupiah(catTotal.target_yearly)}
                          </td>
                          {MONTHS_HEADER.map((m) => (
                            <td
                              className="border-r border-slate-200 px-2.5 py-2.5 text-right font-mono text-[11px] font-medium text-slate-700 tabular-nums"
                              key={m.num}
                            >
                              {formatRupiah(catTotal.months?.[m.num] || 0)}
                            </td>
                          ))}
                          <td className="border-l border-slate-200 px-3 py-2.5 text-right font-mono text-emerald-700 tabular-nums">
                            {formatRupiah(catTotal.total_realisasi)}
                          </td>
                          <td className="border-l border-slate-200 px-3 py-2.5 text-right font-mono font-medium text-slate-800 tabular-nums">
                            {formatRupiah(catTotal.sisa_anggaran)}
                          </td>
                          <td className="border-l border-slate-200 px-2.5 py-2.5 text-center font-mono text-[11px] text-emerald-700 tabular-nums">
                            {catTotal.persentase ?? 0}%
                          </td>
                        </tr>

                        {filteredItems.map((item, itemIdx) => (
                          <tr
                            className="transition-colors hover:bg-slate-50/70"
                            key={item.source_name}
                          >
                            <td className="border-r border-slate-100 px-3 py-2 text-center text-[11px] text-slate-400 tabular-nums">
                              {catNumber}.{itemIdx + 1}
                            </td>
                            <td className="border-r border-slate-100 px-4 py-2 pl-6 font-medium text-slate-800">
                              {item.source_name}
                            </td>
                            <td className="border-r border-slate-100 px-3 py-2 text-right font-mono font-medium text-slate-900 tabular-nums">
                              {formatRupiah(item.target_yearly)}
                            </td>
                            {MONTHS_HEADER.map((m) => {
                              const val = item.months?.[m.num] || 0;
                              return (
                                <td
                                  className="border-r border-slate-100 px-2.5 py-2 text-right font-mono text-[11px] tabular-nums"
                                  key={m.num}
                                >
                                  {val > 0 ? (
                                    <span className="text-slate-800">
                                      {formatRupiah(val)}
                                    </span>
                                  ) : (
                                    <span className="text-slate-300">-</span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="border-l border-slate-100 px-3 py-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                              {formatRupiah(item.total_realisasi)}
                            </td>
                            <td className="border-l border-slate-100 px-3 py-2 text-right font-mono text-slate-700 tabular-nums">
                              {formatRupiah(item.sisa_anggaran)}
                            </td>
                            <td className="border-l border-slate-100 px-2.5 py-2 text-center">
                              <Badge tone={getAchievementTone(item.persentase)}>
                                {item.persentase}%
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-emerald-600"
                />
                &gt;= 100% Target Tercapai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-teal-600"
                />
                &gt;= 50%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-amber-500"
                />
                &lt; 50%
              </span>
            </div>
            <span>
              Sisa Anggaran dalam kurung{" "}
              <strong className="font-semibold text-slate-800">(Rp xxx)</strong>{" "}
              berarti capaian melampaui target.
            </span>
          </div>
        </Card>
      </div>
    </KeuanganLayout>
  );
}
