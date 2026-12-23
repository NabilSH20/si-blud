import { Head, router, usePage } from "@inertiajs/react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  Plus,
  Printer,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import DeleteConfirmationModal from "@/Components/DeleteConfirmationModal";
import Pagination from "@/Components/Pagination";
import { Badge, StatusBadge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import DivisiLayout from "@/Layouts/DivisiLayout";
import { formatDate, formatRupiah } from "@/lib/formatters";
import RequisitionDetailModal from "@/Pages/Shared/RequisitionDetailModal";
import RequisitionFormModal from "./Partials/RequisitionFormModal";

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
  rbaAccounts = [],
  items = [],
  subKegiatanOptions = [],
  defaultFiscalYear = new Date().getFullYear(),
  active_year,
  userDivision,
  userUnit,
  selectedJenis = "ALL",
  success,
  error,
}) {
  const page = usePage();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [jenisFilter, setJenisFilter] = useState(selectedJenis);
  const [currentPage, setCurrentPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRequisition, setSelectedRequisition] = useState(null);
  const [modalInitialJenis, setModalInitialJenis] = useState("Operasi");
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailRequisition, setDetailRequisition] = useState(null);
  const [deletingRequisition, setDeletingRequisition] = useState(null);
  const itemsPerPage = 10;

  const clearModalQueryParams = () => {
    if (typeof window === "undefined") {
      return;
    }
    const url = new URL(window.location.href);
    let changed = false;
    for (const param of ["create", "edit", "jenis"]) {
      if (url.searchParams.has(param)) {
        url.searchParams.delete(param);
        changed = true;
      }
    }
    if (changed) {
      const cleanSearch = url.searchParams.toString();
      const cleanUrl =
        url.pathname + (cleanSearch ? `?${cleanSearch}` : "") + url.hash;
      window.history.replaceState(window.history.state, "", cleanUrl);
    }
  };

  const lastHandledQueryRef = useRef("");

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const s = params.get("status");
    setStatusFilter(s || "ALL");
    const createParam = params.get("create");
    const editId = params.get("edit");
    const queryKey = `${page.url}|${window.location.search}`;

    if (createParam && lastHandledQueryRef.current !== queryKey) {
      lastHandledQueryRef.current = queryKey;
      const jenisParam = params.get("jenis") || "Operasi";
      handleOpenCreateModal(jenisParam);
      clearModalQueryParams();
      setTimeout(clearModalQueryParams, 150);
      return;
    }
    if (!createParam && params.has("jenis")) {
      setJenisFilter(params.get("jenis") || "ALL");
    }
    if (
      editId &&
      requisitions.length > 0 &&
      lastHandledQueryRef.current !== queryKey
    ) {
      lastHandledQueryRef.current = queryKey;
      const found = requisitions.find((r) => String(r.id) === String(editId));
      if (
        found &&
        (found.status === "Pending_Perencanaan" || found.status === "Ditolak")
      ) {
        handleOpenEditModal(found);
      }
      clearModalQueryParams();
      setTimeout(clearModalQueryParams, 150);
    }
  }, [requisitions, page.url]);

  const handleOpenCreateModal = (jenis = "Operasi") => {
    setSelectedRequisition(null);
    setModalInitialJenis(jenis);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (req) => {
    setSelectedRequisition(req);
    setModalInitialJenis(req.jenis_belanja || "Operasi");
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedRequisition(null);
    clearModalQueryParams();
  };

  const handleOpenDetailModal = (req) => {
    setDetailRequisition(req);
    setIsDetailModalOpen(true);
  };

  const handleCloseDetailModal = () => {
    setIsDetailModalOpen(false);
    setDetailRequisition(null);
  };

  const handleDelete = () => {
    if (!deletingRequisition) {
      return;
    }
    router.delete(route("requisitions.destroy", deletingRequisition.id), {
      preserveScroll: true,
      onSuccess: () => setDeletingRequisition(null),
    });
  };

  const filteredRequisitions = useMemo(
    () =>
      requisitions.filter((req) => {
        const matchesStatus =
          statusFilter === "ALL" || req.status === statusFilter;
        const matchesJenis =
          jenisFilter === "ALL" || req.jenis_belanja === jenisFilter;
        if (!search.trim()) {
          return matchesStatus && matchesJenis;
        }
        const q = search.toLowerCase();
        const matchesSearch =
          req.requisition_number?.toLowerCase().includes(q) ||
          req.nomor_surat_unit?.toLowerCase().includes(q) ||
          req.sub_kegiatan?.toLowerCase().includes(q) ||
          req.rba_account?.account_name?.toLowerCase().includes(q) ||
          req.rba_account?.account_code?.toLowerCase().includes(q) ||
          req.user?.name?.toLowerCase().includes(q);
        return matchesStatus && matchesJenis && matchesSearch;
      }),
    [requisitions, search, statusFilter, jenisFilter]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, jenisFilter]);

  const totalPages = Math.ceil(filteredRequisitions.length / itemsPerPage) || 1;
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedRequisitions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRequisitions.slice(start, start + itemsPerPage);
  }, [filteredRequisitions, currentPage]);

  const summaryStats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let totalApprovedValue = 0;
    for (const r of requisitions) {
      if (r.status === "Pending_Perencanaan") {
        pending += 1;
      } else if (r.status === "Disetujui") {
        approved += 1;
        totalApprovedValue += Number(r.total_approved ?? 0);
      }
    }
    return {
      total: requisitions.length,
      pending,
      approved,
      totalApprovedValue,
    };
  }, [requisitions]);

  const unitDisplayName =
    userUnit?.name || userDivision?.name || "Unit Pengusul";
  const currentYear = active_year || defaultFiscalYear;

  return (
    <DivisiLayout>
      <Head title="Usulan Belanja - SI-BLUD RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <>
              <Badge dot tone="teal">
                TA {currentYear}
              </Badge>
              <Button
                onClick={() =>
                  handleOpenCreateModal(
                    jenisFilter === "Modal" ? "Modal" : "Operasi"
                  )
                }
                size="md"
                variant="primary"
              >
                <Plus
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                Tambah Usulan
              </Button>
            </>
          }
          description={`Kebutuhan belanja operasional dan modal ${unitDisplayName} bersumber dari dana BLUD RSJ Tampan.`}
          title="Daftar Usulan Belanja"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            hint={`Seluruh pengajuan TA ${currentYear}`}
            icon={ClipboardList}
            iconTone="emerald"
            label="Total Usulan"
            value={summaryStats.total}
          />
          <StatCard
            hint="Dalam antrean Bagian Perencanaan"
            icon={Clock}
            iconTone="amber"
            label="Menunggu Telaah"
            value={summaryStats.pending}
          />
          <StatCard
            hint="Selesai disahkan (ACC Final)"
            icon={CheckCircle2}
            iconTone="teal"
            label="Disetujui"
            value={summaryStats.approved}
          />
          <StatCard
            hint="Akumulasi nilai ACC Final"
            icon={Wallet}
            iconTone="emerald"
            label="Nilai Disetujui"
            value={formatRupiah(summaryStats.totalApprovedValue)}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  aria-label="Cari usulan belanja"
                  className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nomor, rekening, sub kegiatan..."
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
                className="h-9 rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => setJenisFilter(e.target.value)}
                value={jenisFilter}
              >
                <option value="ALL">Semua Jenis Belanja</option>
                <option value="Operasi">Belanja Operasional</option>
                <option value="Modal">Belanja Modal</option>
                <option value="Campuran">Belanja Campuran</option>
              </select>

              <select
                aria-label="Filter Status Usulan"
                className="h-9 rounded-lg border border-slate-200 bg-white pr-8 pl-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => setStatusFilter(e.target.value)}
                value={statusFilter}
              >
                <option value="ALL">Semua Status</option>
                <option value="Pending_Perencanaan">Menunggu Telaah</option>
                <option value="Disetujui">Disetujui (ACC Final)</option>
                <option value="Ditolak">Perlu Revisi</option>
              </select>
            </div>

            <span className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
              <span className="font-semibold text-slate-900">
                {filteredRequisitions.length}
              </span>{" "}
              dari {requisitions.length} usulan
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-10 px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No
                  </th>
                  <th className="px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No. Dokumen &amp; Tanggal
                  </th>
                  <th className="px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Sub Kegiatan
                  </th>
                  <th className="px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Rekening Belanja RBA
                  </th>
                  <th className="px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Total &amp; Item
                  </th>
                  <th className="px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Status
                  </th>
                  <th className="px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRequisitions.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        action={
                          !(
                            search ||
                            statusFilter !== "ALL" ||
                            jenisFilter !== "ALL"
                          ) && (
                            <Button
                              onClick={() => handleOpenCreateModal("Operasi")}
                              size="sm"
                              variant="primary"
                            >
                              <Plus
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                              Buat Usulan Pertama
                            </Button>
                          )
                        }
                        description="Gunakan tombol Tambah Usulan untuk membuat pengajuan kebutuhan belanja unit Anda."
                        icon={ClipboardList}
                        title={
                          search ||
                          statusFilter !== "ALL" ||
                          jenisFilter !== "ALL"
                            ? "Tidak ada usulan yang sesuai filter"
                            : "Belum ada usulan belanja dari unit Anda"
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedRequisitions.map((req, idx) => {
                    let totalCost = 0;
                    if (req.status === "Disetujui") {
                      totalCost = Number(req.total_approved ?? 0);
                    } else if (Number(req.total_estimated || 0) > 0) {
                      totalCost = Number(req.total_estimated);
                    } else if (req.requisition_details) {
                      totalCost = req.requisition_details.reduce(
                        (sum, d) =>
                          sum +
                          Number(d.quantity_requested || 0) *
                            Number(d.unit_price || 0),
                        0
                      );
                    }
                    const itemCount = req.requisition_details?.length || 0;
                    const canModify = [
                      "Pending_Perencanaan",
                      "Ditolak",
                    ].includes(req.status);

                    return (
                      <tr
                        className="transition-colors even:bg-slate-50/40 hover:bg-slate-100/60"
                        key={req.id}
                      >
                        <td className="px-3 py-3 text-center align-middle text-xs whitespace-nowrap text-slate-500 tabular-nums">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="px-3 py-3 text-center align-middle whitespace-nowrap">
                          <div className="inline-flex flex-col items-center gap-1">
                            <Badge
                              className="w-fit font-mono font-semibold"
                              tone="emerald"
                            >
                              {req.requisition_number}
                            </Badge>
                            <div className="text-[11px] text-slate-500">
                              {formatDate(
                                req.submission_date || req.created_at
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="max-w-[180px] px-3 py-3 text-center align-middle">
                          <div
                            className="truncate text-sm font-semibold text-slate-900"
                            title={req.sub_kegiatan}
                          >
                            {req.sub_kegiatan ||
                              "Pelayanan dan Penunjang Pelayanan BLUD"}
                          </div>
                        </td>
                        <td className="max-w-[160px] px-3 py-3 text-center align-middle">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <Badge tone={getJenisTone(req.jenis_belanja)}>
                              {req.jenis_belanja || "Operasi"}
                            </Badge>
                            <span className="font-mono text-[11px] font-medium text-slate-600">
                              {req.rba_account?.account_code ||
                                (req.jenis_belanja === "Campuran"
                                  ? "MULTI"
                                  : "-")}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center align-middle whitespace-nowrap">
                          <div className="text-xs font-semibold text-slate-900 tabular-nums">
                            {formatRupiah(totalCost)}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-slate-500 tabular-nums">
                            {itemCount} item
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center align-middle whitespace-nowrap">
                          <StatusBadge status={req.status} />
                        </td>
                        <td className="px-3 py-3 text-center align-middle whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <Button
                              className="px-2.5"
                              onClick={() => handleOpenDetailModal(req)}
                              size="sm"
                              variant="secondary"
                            >
                              Detail
                            </Button>

                            {canModify && (
                              <Button
                                className="px-2.5"
                                onClick={() => handleOpenEditModal(req)}
                                size="sm"
                                title={
                                  req.status === "Ditolak"
                                    ? "Revisi dan ajukan ulang usulan"
                                    : "Ubah usulan belanja"
                                }
                                variant="soft"
                              >
                                <Edit3
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                                {req.status === "Ditolak" ? "Revisi" : "Edit"}
                              </Button>
                            )}

                            <a
                              aria-label="Cetak berkas usulan"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                              href={route("requisitions.print", req.id)}
                              rel="noopener noreferrer"
                              target="_blank"
                              title="Cetak Berkas Usulan Resmi"
                            >
                              <Printer
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                            </a>

                            {canModify && (
                              <Button
                                aria-label={`Hapus usulan ${req.requisition_number}`}
                                className="h-8 w-8 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                onClick={() => setDeletingRequisition(req)}
                                size="icon"
                                title="Hapus Usulan Belanja"
                                variant="ghost"
                              >
                                <Trash2
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                              </Button>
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

      <RequisitionFormModal
        defaultFiscalYear={defaultFiscalYear}
        initialJenis={modalInitialJenis}
        items={items}
        onClose={handleCloseModal}
        rbaAccounts={rbaAccounts}
        requisition={selectedRequisition}
        show={isModalOpen}
        subKegiatanOptions={subKegiatanOptions}
        userDivision={userDivision}
        userUnit={userUnit}
      />

      <RequisitionDetailModal
        onClose={handleCloseDetailModal}
        onEdit={(req) => handleOpenEditModal(req)}
        requisition={detailRequisition}
        show={isDetailModalOpen}
      />

      <DeleteConfirmationModal
        itemCode={deletingRequisition?.requisition_number}
        itemName={deletingRequisition?.sub_kegiatan}
        message={`Apakah Anda yakin ingin menghapus usulan belanja ${deletingRequisition?.requisition_number}?`}
        onClose={() => setDeletingRequisition(null)}
        onConfirm={handleDelete}
        show={Boolean(deletingRequisition)}
        title="Hapus Usulan Belanja"
      />
    </DivisiLayout>
  );
}
