import { Head, router } from "@inertiajs/react";
import {
  Activity,
  FileSpreadsheet,
  Landmark,
  Printer,
  Search,
  TrendingDown,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import KeuanganLayout from "@/Layouts/KeuanganLayout";
import { formatRupiah } from "@/lib/formatters";

const getPercentageTone = (pct) => {
  if (pct > 80) {
    return "rose";
  }
  if (pct > 50) {
    return "amber";
  }
  if (pct > 0) {
    return "emerald";
  }
  return "slate";
};

export default function Index({
  budgets = [],
  summary = {},
  filters = {},
  availableYears = [],
}) {
  const [search, setSearch] = useState(filters.search || "");

  useEffect(() => {
    setSearch(filters.search || "");
  }, [filters.search]);

  const parentCodeSet = useMemo(() => {
    const codes = budgets.map((b) => b.account_code).filter(Boolean);
    const parents = new Set();
    for (const code of codes) {
      const prefix = `${code}.`;
      if (codes.some((other) => other !== code && other.startsWith(prefix))) {
        parents.add(code);
      }
    }
    return parents;
  }, [budgets]);

  const handleFilter = (
    e,
    newSearch = search,
    newKategori = filters.kategori,
    newYear = filters.year
  ) => {
    if (e) {
      e.preventDefault();
    }
    router.get(
      route("reports.index"),
      { search: newSearch, kategori: newKategori, year: newYear },
      { preserveState: true, replace: true }
    );
  };

  const printUrl = route("reports.print", {
    search: filters.search,
    kategori: filters.kategori,
    year: filters.year,
  });

  return (
    <KeuanganLayout>
      <Head title="Laporan Realisasi Anggaran SI-BLUD - RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <a
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
              href={printUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Printer
                aria-hidden="true"
                className="h-4 w-4"
                strokeWidth={1.75}
              />
              Cetak Rekapitulasi
            </a>
          }
          description="Akuntabilitas dan rekapitulasi penyerapan anggaran pengadaan RSJ Tampan Provinsi Riau."
          title="Laporan Realisasi Anggaran SI-BLUD"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            hint="Total Pagu DPA-BLUD"
            icon={Landmark}
            iconTone="slate"
            label="Total Pagu DPA"
            value={formatRupiah(summary.total_initial)}
          />
          <StatCard
            hint="Total belanja terealisasi"
            icon={TrendingDown}
            iconTone="rose"
            label="Realisasi Belanja"
            value={formatRupiah(summary.total_spent)}
          />
          <StatCard
            hint="Saldo pagu masih tersedia"
            icon={Wallet}
            iconTone="emerald"
            label="Total Sisa Pagu DPA"
            value={formatRupiah(summary.total_remaining)}
          />
          <StatCard
            hint="Rasio realisasi terhadap pagu"
            icon={Activity}
            iconTone="teal"
            label="Serapan Fisik"
            value={`${summary.overall_percentage ?? 0}%`}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
            <div className="flex w-full items-center gap-1.5 sm:w-80">
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  aria-label="Cari kode atau nama rekening"
                  className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" &&
                    handleFilter(
                      null,
                      e.target.value,
                      filters.kategori,
                      filters.year
                    )
                  }
                  placeholder="Cari kode atau nama rekening..."
                  type="text"
                  value={search}
                />
                {search && (
                  <button
                    aria-label="Bersihkan pencarian"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    onClick={() => {
                      setSearch("");
                      handleFilter(null, "", filters.kategori, filters.year);
                    }}
                    type="button"
                  >
                    <X
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                      strokeWidth={1.75}
                    />
                  </button>
                )}
              </div>
              <Button
                onClick={() =>
                  handleFilter(null, search, filters.kategori, filters.year)
                }
                size="sm"
                variant="secondary"
              >
                Cari
              </Button>
            </div>

            <select
              aria-label="Filter jenis belanja"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none sm:w-48"
              onChange={(e) =>
                handleFilter(null, search, e.target.value, filters.year)
              }
              value={filters.kategori || ""}
            >
              <option value="">Semua Jenis Belanja</option>
              <option value="Operasi">Belanja Operasi</option>
              <option value="Modal">Belanja Modal</option>
            </select>

            <select
              aria-label="Filter tahun anggaran"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none sm:w-28"
              onChange={(e) =>
                handleFilter(null, search, filters.kategori, e.target.value)
              }
              value={filters.year || ""}
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <span className="text-xs text-slate-500 tabular-nums sm:ml-auto">
              {budgets.length} rekening anggaran
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                    Kode Rekening
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Nama Rekening Anggaran
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                    Total Pagu
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                    Total Terpakai
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                    Sisa Pagu
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                    % Realisasi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {budgets.length > 0 ? (
                  budgets.map((budget) => {
                    const levelCount = (budget.account_code.match(/\./gu) || [])
                      .length;
                    const isParent = parentCodeSet.has(budget.account_code);
                    const isRoot = levelCount === 0;

                    return (
                      <tr
                        className="transition-colors hover:bg-slate-50/70"
                        key={budget.id}
                      >
                        <td className="px-5 py-3 text-center align-middle font-mono font-semibold whitespace-nowrap text-slate-800">
                          {budget.account_code}
                        </td>
                        <td
                          className="px-5 py-3"
                          style={{
                            paddingLeft: `${levelCount * 1.1 + 1.25}rem`,
                          }}
                        >
                          <div className="flex items-center gap-2">
                            {isParent && (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400"
                              />
                            )}
                            <span
                              className={`${
                                isParent
                                  ? "font-semibold text-slate-900"
                                  : "font-normal text-slate-700"
                              } ${isRoot || levelCount === 1 ? "uppercase" : ""}`}
                            >
                              {budget.account_name}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium whitespace-nowrap text-slate-900 tabular-nums">
                          {formatRupiah(budget.total_budget)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-medium whitespace-nowrap text-rose-700 tabular-nums">
                          {formatRupiah(budget.total_spent)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-semibold whitespace-nowrap text-emerald-700 tabular-nums">
                          {formatRupiah(budget.remaining_budget)}
                        </td>
                        <td className="px-5 py-3 text-center whitespace-nowrap">
                          <Badge
                            className="min-w-[3.25rem] justify-center tabular-nums"
                            tone={getPercentageTone(budget.percentage)}
                          >
                            {budget.percentage}%
                          </Badge>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        description="Belum ada data pagu anggaran yang terdaftar untuk filter ini."
                        icon={FileSpreadsheet}
                        title="Data tidak ditemukan"
                      />
                    </td>
                  </tr>
                )}
              </tbody>
              {budgets.length > 0 && (
                <tfoot className="border-t border-slate-200 bg-slate-50">
                  <tr>
                    <td
                      className="px-5 py-3.5 text-right text-[11px] font-semibold tracking-wide text-slate-600 uppercase"
                      colSpan={2}
                    >
                      Total Rekapitulasi
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-sm font-bold whitespace-nowrap text-slate-900 tabular-nums">
                      {formatRupiah(summary.total_initial)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-sm font-bold whitespace-nowrap text-rose-700 tabular-nums">
                      {formatRupiah(summary.total_spent)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-sm font-bold whitespace-nowrap text-emerald-700 tabular-nums">
                      {formatRupiah(summary.total_remaining)}
                    </td>
                    <td className="px-5 py-3.5 text-center font-mono text-sm font-bold whitespace-nowrap text-teal-700 tabular-nums">
                      {summary.overall_percentage ?? 0}%
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </Card>
      </div>
    </KeuanganLayout>
  );
}
