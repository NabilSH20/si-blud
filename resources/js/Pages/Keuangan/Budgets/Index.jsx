import { Head } from "@inertiajs/react";
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Info,
  Landmark,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Pagination from "@/Components/Pagination";
import { Badge } from "@/Components/ui/Badge";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import KeuanganLayout from "@/Layouts/KeuanganLayout";
import { formatRupiah } from "@/lib/formatters";

export default function Index({ budgets = [], success, error }) {
  const [search, setSearch] = useState("");
  const [selectedYear, setSelectedYear] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const parentCodeSet = useMemo(
    () => new Set(budgets.map((b) => b.parent_code).filter(Boolean)),
    [budgets]
  );

  const years = useMemo(() => {
    const set = new Set(budgets.map((b) => b.period_year).filter(Boolean));
    return ["ALL", ...Array.from(set).sort((a, b) => b - a)];
  }, [budgets]);

  const filteredBudgets = useMemo(
    () =>
      budgets.filter((budget) => {
        const matchesYear =
          selectedYear === "ALL" ||
          String(budget.period_year) === String(selectedYear);
        if (!search.trim()) {
          return matchesYear;
        }
        const q = search.toLowerCase();
        const matchesSearch =
          budget.account_name?.toLowerCase().includes(q) ||
          budget.account_code?.toLowerCase().includes(q);
        return matchesYear && matchesSearch;
      }),
    [budgets, search, selectedYear]
  );

  const leafSummary = useMemo(() => {
    let totalPagu = 0;
    let totalRemaining = 0;
    let leafCount = 0;
    for (const b of filteredBudgets) {
      if (!parentCodeSet.has(b.account_code)) {
        totalPagu += Number(b.total_budget || 0);
        totalRemaining += Number(b.remaining_budget || 0);
        leafCount += 1;
      }
    }
    return { totalPagu, totalRemaining, leafCount };
  }, [filteredBudgets, parentCodeSet]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedYear]);

  const totalPages = Math.ceil(filteredBudgets.length / itemsPerPage) || 1;
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedBudgets = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredBudgets.slice(start, start + itemsPerPage);
  }, [filteredBudgets, currentPage]);

  return (
    <KeuanganLayout>
      <Head title="Pagu Anggaran - RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          description="Monitoring alokasi pagu anggaran belanja tahunan serta kontrol sisa saldo realisasi pengadaan."
          title="Pagu Anggaran Rumah Sakit"
        />

        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
          <Info
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
            strokeWidth={1.75}
          />
          <p>
            <strong className="font-semibold text-slate-900">Informasi:</strong>{" "}
            Nilai pagu anggaran dikendalikan terpusat melalui RBA. Untuk
            menyesuaikan pagu, silakan ajukan perubahan atau pergeseran RBA
            melalui Bagian Perencanaan.
          </p>
        </div>

        {success && (
          <div
            className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
            role="status"
          >
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-emerald-600"
              strokeWidth={1.75}
            />
            <p className="flex-1">{success}</p>
          </div>
        )}

        {error && (
          <div
            className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            role="alert"
          >
            <AlertCircle
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-rose-600"
              strokeWidth={1.75}
            />
            <p className="flex-1">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            hint="Akun belanja tingkat akhir (leaf)"
            icon={Landmark}
            iconTone="emerald"
            label="Total Pagu Rekening"
            value={formatRupiah(leafSummary.totalPagu)}
          />
          <StatCard
            hint="Saldo belum terpakai"
            icon={Wallet}
            iconTone="teal"
            label="Total Sisa Pagu"
            value={formatRupiah(leafSummary.totalRemaining)}
          />
          <StatCard
            hint={`${filteredBudgets.length} baris termasuk induk`}
            icon={Info}
            iconTone="slate"
            label="Rekening Transaksi"
            value={leafSummary.leafCount}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:w-80">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
              <input
                aria-label="Cari rekening pagu"
                className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode atau nama rekening..."
                type="text"
                value={search}
              />
              {search && (
                <button
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  onClick={() => setSearch("")}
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

            {years.length > 2 && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <span className="mr-1 text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                  Tahun:
                </span>
                {years.map((y) => (
                  <button
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      selectedYear === y
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                    key={y}
                    onClick={() => setSelectedYear(y)}
                    type="button"
                  >
                    {y === "ALL" ? "Semua" : y}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-14 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                    Kode Rekening
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Nama Rekening Anggaran
                  </th>
                  <th className="w-24 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Tahun
                  </th>
                  <th className="w-44 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Total Pagu
                  </th>
                  <th className="w-44 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Sisa Pagu
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredBudgets.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        description={
                          search || selectedYear !== "ALL"
                            ? "Tidak ada rekening yang cocok dengan filter pencarian."
                            : "Belum ada data Pagu DPA-BLUD."
                        }
                        icon={Inbox}
                        title="Belum ada data pagu anggaran"
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedBudgets.map((budget, idx) => {
                    const isParent = parentCodeSet.has(budget.account_code);
                    const levelCount = Math.max(
                      0,
                      (budget.account_code?.split(".").length || 1) - 1
                    );
                    return (
                      <tr
                        className="transition-colors hover:bg-slate-50/70"
                        key={budget.id}
                      >
                        <td className="px-4 py-3.5 text-center whitespace-nowrap text-slate-500 tabular-nums">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle font-mono font-semibold whitespace-nowrap text-slate-900">
                          {budget.account_code}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-sm text-slate-800 ${
                            isParent ? "font-semibold" : "font-normal"
                          }`}
                          style={{
                            paddingLeft: `${levelCount * 1.25 + 1.25}rem`,
                          }}
                        >
                          {isParent && (
                            <span
                              aria-hidden="true"
                              className="mr-2 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-slate-400"
                            />
                          )}
                          {budget.account_name}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <Badge tone="slate">{budget.period_year}</Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-sm font-medium whitespace-nowrap text-slate-800 tabular-nums">
                          {formatRupiah(budget.total_budget)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-sm font-semibold whitespace-nowrap text-emerald-700 tabular-nums">
                          {formatRupiah(budget.remaining_budget)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={currentPage}
            itemsPerPage={itemsPerPage}
            onPageChange={(p) => setCurrentPage(p)}
            totalItems={filteredBudgets.length}
            totalPages={totalPages}
          />
        </Card>
      </div>
    </KeuanganLayout>
  );
}
