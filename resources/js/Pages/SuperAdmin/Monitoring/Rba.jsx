import { Head } from "@inertiajs/react";
import {
  ArrowRightLeft,
  FileSpreadsheet,
  History,
  Layers,
  Search,
  Shield,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/Components/ui/Badge";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import SuperAdminLayout from "@/Layouts/SuperAdminLayout";
import {
  formatDateLong,
  formatRupiah,
  formatRupiahShort,
} from "@/lib/formatters";

export default function MonitoringRba({
  active_year: activeYear,
  accounts = [],
  shifts = [],
  total_original: totalOriginal = 0,
  total_allocated: totalAllocated = 0,
}) {
  const [activeTab, setActiveTab] = useState("accounts");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const parentCodeSet = new Set(
    accounts.map((a) => a.parent_code).filter(Boolean)
  );

  const filteredAccounts = accounts.filter((acc) => {
    const matchSearch =
      !searchTerm ||
      acc.account_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      acc.account_name?.toLowerCase().includes(searchTerm.toLowerCase());
    const normalizedCat = (
      acc.kategori_belanja ||
      acc.type ||
      ""
    ).toLowerCase();
    const matchType = typeFilter === "ALL" || normalizedCat === typeFilter;
    return matchSearch && matchType;
  });

  const shiftDiff = Number(totalAllocated) - Number(totalOriginal);

  return (
    <SuperAdminLayout>
      <Head
        title={`Monitoring RBA & Pergeseran TA ${activeYear} - Super Admin`}
      />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Badge dot tone="amber">
              Mode Pengawas (Read-Only)
            </Badge>
          }
          description={`Pengawasan struktur rekening RBA Murni dan jejak RBA Pergeseran TA ${activeYear}.`}
          title="Monitoring RBA & Pergeseran"
        />

        <div className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-xs leading-relaxed text-teal-900">
          <Shield
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
            strokeWidth={1.75}
          />
          <p>
            <strong className="font-semibold">Pemisahan Wewenang:</strong> Super
            Admin mengawasi integritas angka anggaran secara read-only.
            Perubahan akun dan input RBA Pergeseran tetap menjadi wewenang
            Bagian Perencanaan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            hint="Pagu awal sebelum pergeseran"
            icon={FileSpreadsheet}
            iconTone="slate"
            label="Pagu RBA Murni"
            value={formatRupiahShort(totalOriginal)}
          />
          <StatCard
            hint="Total pagu aktif saat ini"
            icon={TrendingUp}
            iconTone="emerald"
            label="Pagu Setelah Pergeseran"
            value={formatRupiahShort(totalAllocated)}
          />
          <StatCard
            hint={
              shiftDiff === 0
                ? "Keseimbangan netral"
                : "Terdapat penyesuaian pagu"
            }
            icon={ArrowRightLeft}
            iconTone="teal"
            label="Selisih Pergeseran"
            value={
              shiftDiff > 0
                ? `+${formatRupiahShort(shiftDiff)}`
                : formatRupiahShort(shiftDiff)
            }
          />
          <StatCard
            hint={`${accounts.length} rekening terdaftar`}
            icon={History}
            iconTone="amber"
            label="Jumlah Pergeseran"
            value={String(shifts.length)}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 pt-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <button
                className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-semibold transition-colors ${
                  activeTab === "accounts"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
                onClick={() => setActiveTab("accounts")}
                type="button"
              >
                <Layers
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                <span>Rekening RBA ({filteredAccounts.length})</span>
              </button>
              <button
                className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-semibold transition-colors ${
                  activeTab === "shifts"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
                onClick={() => setActiveTab("shifts")}
                type="button"
              >
                <History
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                <span>Riwayat Pergeseran ({shifts.length})</span>
              </button>
            </div>

            {activeTab === "accounts" && (
              <div className="flex flex-wrap items-center gap-2 pb-2.5">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    strokeWidth={1.75}
                  />
                  <input
                    className="h-8 w-44 rounded-lg border border-slate-200 pr-3 pl-8 text-xs focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 sm:w-56"
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari kode atau uraian..."
                    type="text"
                    value={searchTerm}
                  />
                </div>
                <select
                  aria-label="Filter kategori belanja"
                  className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  onChange={(e) => setTypeFilter(e.target.value)}
                  value={typeFilter}
                >
                  <option value="ALL">Semua Kategori</option>
                  <option value="operasi">Belanja Operasi</option>
                  <option value="modal">Belanja Modal</option>
                </select>
              </div>
            )}
          </div>

          {activeTab === "accounts" && (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-xs">
                <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3 text-center">Kode Rekening</th>
                    <th className="px-4 py-3 text-center">Uraian Akun</th>
                    <th className="px-4 py-3 text-center">Tipe</th>
                    <th className="px-4 py-3 text-center">Pagu Murni</th>
                    <th className="px-4 py-3 text-center">Penyesuaian</th>
                    <th className="px-5 py-3 text-center">Pagu Definitif</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <EmptyState
                          icon={FileSpreadsheet}
                          title="Tidak ditemukan rekening RBA"
                        />
                      </td>
                    </tr>
                  ) : (
                    filteredAccounts.map((acc) => {
                      const diff =
                        Number(acc.allocated_amount || 0) -
                        Number(acc.original_amount || 0);
                      const isSubHeader = parentCodeSet.has(acc.account_code);
                      const levelCount = Math.max(
                        0,
                        (acc.account_code?.split(".").length || 1) - 1
                      );
                      return (
                        <tr
                          className={`hover:bg-slate-50/60 ${
                            isSubHeader ? "bg-slate-50/70 font-semibold" : ""
                          }`}
                          key={acc.id}
                        >
                          <td className="px-5 py-3 text-center align-middle font-mono font-semibold whitespace-nowrap text-slate-800">
                            {acc.account_code}
                          </td>
                          <td
                            className="px-4 py-3 text-slate-800"
                            style={{
                              paddingLeft: `${levelCount * 1.1 + 1}rem`,
                            }}
                          >
                            {acc.account_name}
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <Badge tone="slate">{acc.type || "Akun"}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap text-slate-600 tabular-nums">
                            {formatRupiah(acc.original_amount)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                            {diff === 0 ? (
                              <span className="text-slate-400">-</span>
                            ) : diff > 0 ? (
                              <span className="text-emerald-700">
                                +{formatRupiah(diff)}
                              </span>
                            ) : (
                              <span className="text-rose-700">
                                {formatRupiah(diff)}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                            {formatRupiah(acc.allocated_amount)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "shifts" && (
            <div className="divide-y divide-slate-100">
              {shifts.length === 0 ? (
                <EmptyState
                  icon={History}
                  title={`Belum ada RBA Pergeseran TA ${activeYear}`}
                />
              ) : (
                shifts.map((shift) => (
                  <div className="p-5 hover:bg-slate-50/50" key={shift.id}>
                    <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          RBA Pergeseran #{shift.shift_number}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Tanggal: {formatDateLong(shift.shift_date)} · Oleh:{" "}
                          {shift.user?.name || "Bagian Perencanaan"}
                        </p>
                      </div>
                      <Badge dot tone="emerald">
                        Disahkan Resmi
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2">
                      <div>
                        <span className="block text-[11px] font-medium text-slate-500">
                          Dasar Hukum / Nomor SK
                        </span>
                        <span className="font-semibold text-slate-800">
                          {shift.reference_document || "-"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] font-medium text-slate-500">
                          Keterangan Pergeseran
                        </span>
                        <span className="text-slate-700">
                          {shift.notes ||
                            "Penyesuaian kebutuhan belanja unit kerja"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>
      </div>
    </SuperAdminLayout>
  );
}
