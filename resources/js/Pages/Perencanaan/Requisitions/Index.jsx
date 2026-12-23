import { Head, usePage } from "@inertiajs/react";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  FileText,
  Printer,
  Search,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Pagination from "@/Components/Pagination";
import { Badge, StatusBadge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import PerencanaanLayout from "@/Layouts/PerencanaanLayout";
import { formatDate, formatRupiah } from "@/lib/formatters";
import RequisitionDetailModal from "@/Pages/Shared/RequisitionDetailModal";
import QuickVerificationModal from "./Partials/QuickVerificationModal";

const normalizeDateStr = (raw) => {
  if (!raw) {
    return "";
  }
  return String(raw).slice(0, 10);
};

const getJenisTone = (jenis) => {
  if (jenis === "Modal") {
    return "teal";
  }
  if (jenis === "Campuran") {
    return "slate";
  }
  return "emerald";
};

export default function Index({
  requisitions = [],
  units = [],
  bludCashSummary = null,
  success,
  error,
  selectedYear = String(new Date().getFullYear()),
}) {
  const page = usePage();
  const currentActiveYear =
    page.props.active_year || selectedYear || String(new Date().getFullYear());

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [jenisFilter, setJenisFilter] = useState("ALL");
  const [unitFilter, setUnitFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [quickVerifyReq, setQuickVerifyReq] = useState(null);
  const [detailReq, setDetailReq] = useState(null);
  const itemsPerPage = 10;

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const s = params.get("status");
      setStatusFilter(s || "ALL");
    }
  }, [page.url]);

  const unitOptions = useMemo(() => {
    if (units.length > 0) {
      return units;
    }
    const map = new Map();
    for (const req of requisitions) {
      if (req.unit?.id && !map.has(req.unit.id)) {
        map.set(req.unit.id, req.unit);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      (a.name || "").localeCompare(b.name || "")
    );
  }, [units, requisitions]);

  const filteredRequisitions = useMemo(
    () =>
      requisitions.filter((req) => {
        const matchesStatus =
          statusFilter === "ALL" || req.status === statusFilter;
        const matchesJenis =
          jenisFilter === "ALL" || req.jenis_belanja === jenisFilter;
        const matchesUnit =
          unitFilter === "ALL" || String(req.unit_id) === String(unitFilter);
        const reqDate = normalizeDateStr(req.submission_date || req.created_at);
        const matchesDateFrom = !dateFrom || (reqDate && reqDate >= dateFrom);
        const matchesDateTo = !dateTo || (reqDate && reqDate <= dateTo);

        if (
          !(
            matchesStatus &&
            matchesJenis &&
            matchesUnit &&
            matchesDateFrom &&
            matchesDateTo
          )
        ) {
          return false;
        }

        if (!search.trim()) {
          return true;
        }

        const q = search.toLowerCase();
        return (
          req.requisition_number?.toLowerCase().includes(q) ||
          req.nomor_surat_unit?.toLowerCase().includes(q) ||
          req.sub_kegiatan?.toLowerCase().includes(q) ||
          req.rba_account?.account_name?.toLowerCase().includes(q) ||
          req.rba_account?.account_code?.toLowerCase().includes(q) ||
          req.division?.name?.toLowerCase().includes(q) ||
          req.unit?.name?.toLowerCase().includes(q) ||
          req.user?.name?.toLowerCase().includes(q)
        );
      }),
    [
      requisitions,
      search,
      statusFilter,
      jenisFilter,
      unitFilter,
      dateFrom,
      dateTo,
    ]
  );

  const hasActiveFilters = Boolean(
    search.trim() ||
      jenisFilter !== "ALL" ||
      unitFilter !== "ALL" ||
      dateFrom ||
      dateTo
  );

  const handleResetFilters = () => {
    setSearch("");
    setJenisFilter("ALL");
    setUnitFilter("ALL");
    setDateFrom("");
    setDateTo("");
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, jenisFilter, unitFilter, dateFrom, dateTo]);

  const totalPages = Math.ceil(filteredRequisitions.length / itemsPerPage) || 1;
  const paginatedRequisitions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRequisitions.slice(start, start + itemsPerPage);
  }, [filteredRequisitions, currentPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const pendingCount = useMemo(
    () => requisitions.filter((r) => r.status === "Pending_Perencanaan").length,
    [requisitions]
  );

  const availableCash = Number(bludCashSummary?.available_blud_cash || 0);

  return (
    <PerencanaanLayout>
      <Head title="Verifikasi Usulan Belanja - SI-BLUD RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            pendingCount > 0 ? (
              <Badge dot tone="amber">
                {pendingCount} Menunggu Telaah
              </Badge>
            ) : (
              <Badge dot tone="emerald">
                Semua Berkas Selesai Ditelaah
              </Badge>
            )
          }
          description={`Periksa spesifikasi barang, kesesuaian Katalog SSH, dan ketersediaan pagu RBA TA ${currentActiveYear}.`}
          title="Verifikasi Usulan Belanja"
        />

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

        {bludCashSummary && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard
              hint={`Kas masuk: ${formatRupiah(bludCashSummary.collected_revenue)} • SiLPA: ${formatRupiah(bludCashSummary.silpa_awal)}`}
              icon={TrendingUp}
              iconTone="emerald"
              label={`Dana BLUD + SiLPA (TA ${bludCashSummary.fiscal_year})`}
              value={formatRupiah(bludCashSummary.total_cash_inflow)}
            />
            <StatCard
              hint="Akumulasi usulan disetujui (ACC Final)"
              icon={FileCheck2}
              iconTone="amber"
              label="Belanja Dikonfirmasi"
              value={formatRupiah(bludCashSummary.spent_approved)}
            />
            <StatCard
              hint={
                availableCash >= 0
                  ? "Kas BLUD tersedia mencukupi"
                  : "Kas defisit; ACC besar wajib catatan"
              }
              icon={Wallet}
              iconTone={availableCash >= 0 ? "teal" : "rose"}
              label="Sisa Kas BLUD Tersedia"
              value={formatRupiah(availableCash)}
            />
          </div>
        )}

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-60">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  aria-label="Cari usulan belanja"
                  className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nomor, unit, rekening, PIC..."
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

              <select
                aria-label="Filter Jenis Belanja"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => setJenisFilter(e.target.value)}
                value={jenisFilter}
              >
                <option value="ALL">Semua Jenis Belanja</option>
                <option value="Operasi">Belanja Operasional</option>
                <option value="Modal">Belanja Modal</option>
                <option value="Campuran">Belanja Campuran</option>
              </select>

              <select
                aria-label="Filter Unit Pengusul"
                className="h-9 max-w-[200px] truncate rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => setUnitFilter(e.target.value)}
                value={unitFilter}
              >
                <option value="ALL">Semua Unit Pengusul</option>
                {unitOptions.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  aria-label="Dari tanggal pengajuan"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setDateFrom(e.target.value)}
                  type="date"
                  value={dateFrom}
                />
                <span className="text-[11px] text-slate-400">s/d</span>
                <input
                  aria-label="Sampai tanggal pengajuan"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setDateTo(e.target.value)}
                  type="date"
                  value={dateTo}
                />
              </div>

              {hasActiveFilters && (
                <Button
                  onClick={handleResetFilters}
                  size="sm"
                  variant="secondary"
                >
                  Reset
                </Button>
              )}
            </div>

            <span className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
              <span className="font-semibold text-slate-900">
                {filteredRequisitions.length}
              </span>{" "}
              dari {requisitions.length} pengajuan
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-12 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No
                  </th>
                  <th className="w-28 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Tanggal
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Nomor &amp; Rekening RBA
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Unit Pengusul
                  </th>
                  <th className="w-28 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Jenis
                  </th>
                  <th className="w-36 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Estimasi Biaya
                  </th>
                  <th className="w-44 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Status
                  </th>
                  <th className="w-36 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedRequisitions.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <EmptyState
                        description={
                          hasActiveFilters || statusFilter !== "ALL"
                            ? "Coba sesuaikan kata kunci pencarian, tanggal, unit, atau filter yang dipilih."
                            : "Belum ada usulan belanja dari Unit Pengusul pada tahun anggaran ini."
                        }
                        icon={FileText}
                        title="Tidak ada berkas usulan ditemukan"
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedRequisitions.map((req, idx) => {
                    const isPending = req.status === "Pending_Perencanaan";
                    const detailsList =
                      req.requisition_details || req.requisitionDetails || [];
                    const itemCount = detailsList.length;
                    const hasNewItems = detailsList.some((d) =>
                      Boolean(d.is_new_item || d.item?.source === "USULAN_UNIT")
                    );
                    const hasPriceUpdates = detailsList.some((d) =>
                      Boolean(d.is_price_updated)
                    );

                    return (
                      <tr
                        className="transition-colors even:bg-slate-50/40 hover:bg-slate-100/60"
                        key={req.id}
                      >
                        <td className="px-4 py-3.5 text-center align-middle text-slate-500 tabular-nums">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          <span className="font-medium text-slate-800">
                            {formatDate(req.submission_date || req.created_at)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle">
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <Badge
                              className="font-mono font-semibold"
                              tone="emerald"
                            >
                              {req.requisition_number}
                            </Badge>
                            {hasNewItems && (
                              <Badge tone="amber">Barang Baru</Badge>
                            )}
                            {hasPriceUpdates && (
                              <Badge tone="teal">Harga Diperbarui</Badge>
                            )}
                          </div>
                          {req.rba_account && (
                            <p className="mt-1 font-mono text-[11px] text-slate-500">
                              [{req.rba_account.account_code}]
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle font-semibold text-slate-900">
                          {req.unit?.name ||
                            req.division?.name ||
                            "Unit Pengusul"}
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle">
                          <Badge tone={getJenisTone(req.jenis_belanja)}>
                            {req.jenis_belanja || "Operasi"}
                          </Badge>
                          {itemCount > 0 && (
                            <span className="mt-0.5 block text-[11px] text-slate-500 tabular-nums">
                              {itemCount} item
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle font-mono font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                          {formatRupiah(req.total_estimated)}
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          <StatusBadge status={req.status} />
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            {isPending ? (
                              <>
                                <Button
                                  onClick={() => setQuickVerifyReq(req)}
                                  size="sm"
                                  title="Verifikasi kuantitas dan teruskan berkas"
                                  variant="primary"
                                >
                                  <CheckCircle2
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                  />
                                  Telaah
                                </Button>
                                <Button
                                  onClick={() => setDetailReq(req)}
                                  size="sm"
                                  variant="secondary"
                                >
                                  Detail
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button
                                  onClick={() => setDetailReq(req)}
                                  size="sm"
                                  variant="secondary"
                                >
                                  Detail
                                </Button>
                                <a
                                  className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-100"
                                  href={route(
                                    "perencanaan.requisitions.print",
                                    req.id
                                  )}
                                  rel="noreferrer"
                                  target="_blank"
                                  title="Cetak Dokumen Resmi RBA / Nota Dinas"
                                >
                                  <Printer
                                    aria-hidden="true"
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                  />
                                  Cetak
                                </a>
                              </>
                            )}
                          </div>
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
            totalItems={filteredRequisitions.length}
            totalPages={totalPages}
          />
        </Card>
      </div>

      <QuickVerificationModal
        bludCashSummary={bludCashSummary}
        onClose={() => setQuickVerifyReq(null)}
        requisition={quickVerifyReq}
        show={quickVerifyReq !== null}
      />

      <RequisitionDetailModal
        onClose={() => setDetailReq(null)}
        requisition={detailReq}
        show={Boolean(detailReq)}
      />
    </PerencanaanLayout>
  );
}
