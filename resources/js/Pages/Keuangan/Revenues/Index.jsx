import { Head, Link, useForm, usePage } from "@inertiajs/react";
import {
  AlertCircle,
  Eye,
  HandCoins,
  Plus,
  ReceiptText,
  Search,
  Table,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import DeleteConfirmationModal from "@/Components/DeleteConfirmationModal";
import Modal from "@/Components/Modal";
import Pagination from "@/Components/Pagination";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import KeuanganLayout from "@/Layouts/KeuanganLayout";
import { formatDateLong, formatRupiah } from "@/lib/formatters";
import RevenueFormModal from "./Partials/RevenueFormModal";
import RevenueTargetModal from "./Partials/RevenueTargetModal";

export default function Index({
  revenues = [],
  stats = {},
  grouped_sources = null,
  sources = [],
  targets = [],
  default_date = "",
  active_year = new Date().getFullYear(),
  selected_year = null,
}) {
  const { url, props } = usePage();
  const flashError = props?.flash?.error;
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const lastHandledCreateRef = useRef("");
  const [selectedRevenue, setSelectedRevenue] = useState(null);
  const [detailRevenue, setDetailRevenue] = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { delete: destroy, processing } = useForm();

  const clearCreateQueryParam = () => {
    if (typeof window === "undefined") {
      return;
    }
    const parsed = new URL(window.location.href);
    if (parsed.searchParams.has("create")) {
      parsed.searchParams.delete("create");
      const qs = parsed.searchParams.toString();
      const cleanUrl = parsed.pathname + (qs ? `?${qs}` : "") + parsed.hash;
      window.history.replaceState(window.history.state, "", cleanUrl);
    }
  };

  useEffect(() => {
    const parsed = new URL(url, "http://dummy.test");
    const currentCategory = parsed.searchParams.get("category") || "Semua";
    setSelectedCategory(currentCategory);

    const createParam = parsed.searchParams.get("create");
    if (
      (createParam === "true" || createParam === "1") &&
      lastHandledCreateRef.current !== url
    ) {
      lastHandledCreateRef.current = url;
      setIsCreateModalOpen(true);
      clearCreateQueryParam();
      setTimeout(clearCreateQueryParam, 150);
    }
  }, [url]);

  const filteredRevenues = useMemo(
    () =>
      revenues.filter((item) => {
        const matchesCategory =
          selectedCategory === "Semua" || item.category === selectedCategory;
        const query = searchQuery.toLowerCase();
        const matchesSearch =
          !searchQuery ||
          item.revenue_number?.toLowerCase().includes(query) ||
          item.source?.toLowerCase().includes(query) ||
          item.description?.toLowerCase().includes(query);
        return matchesCategory && matchesSearch;
      }),
    [revenues, selectedCategory, searchQuery]
  );

  const totalPages = Math.ceil(filteredRevenues.length / itemsPerPage) || 1;
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, searchQuery]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedRevenues = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRevenues.slice(start, start + itemsPerPage);
  }, [filteredRevenues, currentPage]);

  const handleDeleteClick = (revenue) => {
    setSelectedRevenue(revenue);
    setShowDeleteModal(true);
  };

  const confirmDelete = () => {
    if (!selectedRevenue) {
      return;
    }
    destroy(route("revenues.destroy", selectedRevenue.id), {
      preserveScroll: true,
      onSuccess: () => {
        setShowDeleteModal(false);
        setSelectedRevenue(null);
      },
    });
  };

  const displayYear = selected_year || active_year;

  return (
    <KeuanganLayout>
      <Head title="Pendapatan SI-BLUD - RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <>
              <Button
                onClick={() => setIsTargetModalOpen(true)}
                size="md"
                variant="soft"
              >
                <Target
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                Atur Target Pendapatan
              </Button>
              <Link
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                href={route("reports.revenue-monthly-matrix")}
              >
                <Table
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                Matriks 12 Bulan
              </Link>
              <Button
                onClick={() => setIsCreateModalOpen(true)}
                size="md"
                variant="primary"
              >
                <Plus
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                Catat Pendapatan Baru
              </Button>
            </>
          }
          description="Pencatatan arus kas masuk dari unit layanan, farmasi, poliklinik, dan penunjang medis."
          title={`Penerimaan Pendapatan BLUD${selectedCategory === "Semua" ? "" : ` (${selectedCategory})`}`}
        />

        {flashError && (
          <div
            className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            role="alert"
          >
            <AlertCircle
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-rose-600"
              strokeWidth={1.75}
            />
            <p className="flex-1">{flashError}</p>
          </div>
        )}

        {stats.is_future_planning && (
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
            <Wallet
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              strokeWidth={1.75}
            />
            <div className="flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-slate-900">
                  Tahun Perencanaan Anggaran ({displayYear})
                </p>
                <Badge tone="slate">
                  Tahun Penginputan {stats.current_input_year}
                </Badge>
              </div>
              <p className="leading-relaxed text-slate-600">
                {Number(stats.total_revenue || 0) > 0
                  ? `Realisasi kas tahun ${displayYear} tercatat ${formatRupiah(stats.total_revenue)}. Realisasi tahun berjalan (${stats.current_input_year}): ${formatRupiah(stats.ongoing_year_realized)}.`
                  : `Realisasi kas tahun ${displayYear} masih Rp 0 karena periode belum berjalan. Acuan realisasi tahun berjalan (${stats.current_input_year}): ${formatRupiah(stats.ongoing_year_realized)}.`}
              </p>
            </div>
          </div>
        )}

        {stats.target_rba > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
            <div>
              <span className="font-medium text-emerald-800">
                Target RBA ({displayYear}):{" "}
              </span>
              <span className="font-mono font-semibold tabular-nums">
                {formatRupiah(stats.target_rba)}
              </span>
            </div>
            <span className="text-emerald-300">&bull;</span>
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-emerald-800">Capaian:</span>
              <Badge tone="emerald">{stats.achievement_rate}%</Badge>
            </div>
            <span className="text-emerald-300">&bull;</span>
            <span className="text-slate-700 tabular-nums">
              Jasa Layanan: <strong>{formatRupiah(stats.jasa_layanan)}</strong>{" "}
              / {formatRupiah(stats.target_jasa_layanan)}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            hint={`Akumulasi TA ${displayYear}`}
            icon={Wallet}
            iconTone="emerald"
            label="Total Pendapatan"
            value={formatRupiah(stats.total_revenue)}
          />
          <StatCard
            hint="Penerimaan bulan berjalan"
            icon={TrendingUp}
            iconTone="teal"
            label="Bulan Ini"
            value={formatRupiah(stats.monthly_revenue)}
          />
          <StatCard
            hint="Penerimaan hari ini"
            icon={HandCoins}
            iconTone="slate"
            label="Hari Ini"
            value={formatRupiah(stats.today_revenue)}
          />
          <StatCard
            hint="Jumlah bukti kas masuk"
            icon={ReceiptText}
            iconTone="amber"
            label="Total Transaksi"
            value={stats.total_transactions ?? 0}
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
                aria-label="Cari transaksi pendapatan"
                className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari nomor bukti, pos rekening, atau keterangan..."
                type="text"
                value={searchQuery}
              />
              {searchQuery && (
                <button
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  onClick={() => setSearchQuery("")}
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
            <span className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
              <span className="font-semibold text-slate-900">
                {filteredRevenues.length}
              </span>{" "}
              dari {revenues.length} transaksi
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-12 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Nomor Bukti
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Tanggal
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Pos Rekening / Unit Layanan
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Nominal
                  </th>
                  <th className="w-32 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRevenues.length > 0 ? (
                  paginatedRevenues.map((item, index) => (
                    <tr
                      className="transition-colors even:bg-slate-50/40 hover:bg-slate-100/60"
                      key={item.id}
                    >
                      <td className="px-4 py-3.5 text-center align-middle text-slate-500 tabular-nums">
                        {(currentPage - 1) * itemsPerPage + index + 1}
                      </td>
                      <td className="px-5 py-3.5 text-center align-middle font-mono font-semibold whitespace-nowrap text-slate-900">
                        {item.revenue_number}
                      </td>
                      <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap text-slate-600">
                        {formatDateLong(item.date)}
                      </td>
                      <td className="px-5 py-3.5 text-center align-middle">
                        <div className="inline-flex flex-col items-center gap-1">
                          <Badge tone="slate">
                            {item.category || "Jasa Layanan"}
                          </Badge>
                          <span className="font-semibold text-slate-900">
                            {item.source}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-center align-middle font-mono font-semibold whitespace-nowrap text-emerald-700 tabular-nums">
                        {formatRupiah(item.amount)}
                      </td>
                      <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <Button
                            onClick={() => setDetailRevenue(item)}
                            size="sm"
                            variant="secondary"
                          >
                            <Eye
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            Detail
                          </Button>
                          <Button
                            aria-label={`Hapus bukti ${item.revenue_number}`}
                            className="h-8 w-8 border border-rose-200/80 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            onClick={() => handleDeleteClick(item)}
                            size="icon"
                            title="Hapus Catatan"
                            variant="ghost"
                          >
                            <Trash2
                              aria-hidden="true"
                              className="h-4 w-4"
                              strokeWidth={1.75}
                            />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        description="Tidak ada penerimaan pendapatan yang sesuai dengan pencarian Anda."
                        icon={Wallet}
                        title="Belum ada transaksi pendapatan"
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={currentPage}
            itemsPerPage={itemsPerPage}
            onPageChange={(p) => setCurrentPage(p)}
            totalItems={filteredRevenues.length}
            totalPages={totalPages}
          />
        </Card>
      </div>

      <Modal
        maxWidth="md"
        onClose={() => setDetailRevenue(null)}
        show={Boolean(detailRevenue)}
      >
        <div className="bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Detail Penerimaan Kas
              </h3>
              <p className="font-mono text-xs text-slate-500">
                {detailRevenue?.revenue_number || "-"}
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setDetailRevenue(null)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <span className="block text-[11px] text-slate-500">
                  Tanggal
                </span>
                <span className="font-semibold text-slate-900">
                  {detailRevenue?.date
                    ? formatDateLong(detailRevenue.date)
                    : "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Nominal
                </span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatRupiah(detailRevenue?.amount || 0)}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Kategori
                </span>
                <Badge tone="slate">
                  {detailRevenue?.category || "Jasa Layanan"}
                </Badge>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Sumber Layanan
                </span>
                <span className="font-semibold text-slate-900">
                  {detailRevenue?.source || "-"}
                </span>
              </div>
            </div>
            <div>
              <span className="mb-1 block font-semibold text-slate-700">
                Keterangan
              </span>
              <div className="rounded-lg border border-slate-200 bg-white p-3 leading-relaxed text-slate-700">
                {detailRevenue?.description || "Tidak ada keterangan tambahan."}
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => setDetailRevenue(null)}
              size="sm"
              variant="secondary"
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirmationModal
        confirmText="Ya, Hapus Catatan"
        itemCode={selectedRevenue?.revenue_number}
        itemName={
          selectedRevenue
            ? `${selectedRevenue.source} (${formatRupiah(selectedRevenue.amount)})`
            : ""
        }
        message="Transaksi penerimaan kas ini akan dihapus secara permanen dari pembukuan SI-BLUD RS Jiwa Tampan."
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedRevenue(null);
        }}
        onConfirm={confirmDelete}
        processing={processing}
        show={Boolean(showDeleteModal && selectedRevenue)}
        title="Hapus Bukti Penerimaan Kas?"
      />

      <RevenueFormModal
        default_date={default_date}
        grouped_sources={grouped_sources}
        onClose={() => {
          setIsCreateModalOpen(false);
          clearCreateQueryParam();
        }}
        show={isCreateModalOpen}
        sources={sources}
      />

      <RevenueTargetModal
        existing_targets={targets}
        fiscal_year={displayYear}
        grouped_sources={grouped_sources}
        onClose={() => setIsTargetModalOpen(false)}
        show={isTargetModalOpen}
      />
    </KeuanganLayout>
  );
}
