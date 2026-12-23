import { Head, router, useForm } from "@inertiajs/react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Edit3,
  Eye,
  FileText,
  Lock,
  Plus,
  Search,
  Shield,
  Star,
  Trash2,
  Unlock,
  Wallet,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import DeleteConfirmationModal from "@/Components/DeleteConfirmationModal";
import Modal from "@/Components/Modal";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import SuperAdminLayout from "@/Layouts/SuperAdminLayout";
import { formatRupiah } from "@/lib/formatters";

export default function Index({
  fiscalYears = [],
  stats = {},
  success,
  error,
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [selectedYear, setSelectedYear] = useState(null);
  const [detailYear, setDetailYear] = useState(null);
  const [deletingYear, setDeletingYear] = useState(null);

  const { data, setData, post, put, processing, errors, reset, clearErrors } =
    useForm({
      year: "",
      name: "",
      description: "",
      is_active: true,
      is_default: false,
      is_locked: false,
    });

  const handleOpenCreate = () => {
    reset();
    clearErrors();
    setModalMode("create");
    setSelectedYear(null);
    const nextYear = new Date().getFullYear() + 1;
    setData({
      year: nextYear,
      name: `Tahun Anggaran ${nextYear}`,
      description: "",
      is_active: true,
      is_default: false,
      is_locked: false,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (fy) => {
    reset();
    clearErrors();
    setModalMode("edit");
    setSelectedYear(fy);
    setData({
      year: fy.year,
      name: fy.name,
      description: fy.description || "",
      is_active: Boolean(fy.is_active),
      is_default: Boolean(fy.is_default),
      is_locked: Boolean(fy.is_locked),
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedYear(null);
    reset();
    clearErrors();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (modalMode === "create") {
      post(route("superadmin.fiscal-years.store"), {
        onSuccess: () => handleCloseModal(),
      });
    } else {
      put(route("superadmin.fiscal-years.update", selectedYear.id), {
        onSuccess: () => handleCloseModal(),
      });
    }
  };

  const handleToggleStatus = (fy) => {
    router.patch(
      route("superadmin.fiscal-years.toggle-status", fy.id),
      {},
      { preserveScroll: true }
    );
  };

  const handleSetDefault = (fy) => {
    router.patch(
      route("superadmin.fiscal-years.set-default", fy.id),
      {},
      { preserveScroll: true }
    );
  };

  const handleDelete = () => {
    if (!deletingYear) {
      return;
    }
    router.delete(route("superadmin.fiscal-years.destroy", deletingYear.id), {
      preserveScroll: true,
      onSuccess: () => setDeletingYear(null),
    });
  };

  const filteredYears = useMemo(
    () =>
      fiscalYears.filter((fy) => {
        if (statusFilter === "ACTIVE" && !fy.is_active) {
          return false;
        }
        if (statusFilter === "INACTIVE" && fy.is_active) {
          return false;
        }
        if (statusFilter === "LOCKED" && !fy.is_locked) {
          return false;
        }
        if (statusFilter === "UNLOCKED" && fy.is_locked) {
          return false;
        }
        if (!search.trim()) {
          return true;
        }
        const q = search.toLowerCase();
        return (
          String(fy.year).includes(q) ||
          fy.name?.toLowerCase().includes(q) ||
          fy.description?.toLowerCase().includes(q)
        );
      }),
    [fiscalYears, search, statusFilter]
  );

  return (
    <SuperAdminLayout>
      <Head title="Tahun Anggaran & Tutup Buku - Super Admin" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Button onClick={handleOpenCreate}>
              <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              <span>Tambah Tahun Anggaran</span>
            </Button>
          }
          description="Kelola periode tahun fiskal, status aktif, tahun default, dan penguncian Tutup Buku anggaran."
          title="Tahun Anggaran & Tutup Buku"
        />

        {success && (
          <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-emerald-600"
              strokeWidth={1.75}
            />
            <span>{success}</span>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
            <AlertCircle
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-rose-600"
              strokeWidth={1.75}
            />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            badge="Default"
            badgeTone="teal"
            hint="Dipakai saat sesi login pertama"
            icon={Star}
            iconTone="amber"
            label="Tahun Default Sistem"
            value={String(stats.default_year || "-")}
          />
          <StatCard
            hint={`Dari ${stats.total_years ?? 0} total periode`}
            icon={Calendar}
            iconTone="emerald"
            label="Tahun Aktif"
            value={String(stats.active_years_count ?? 0)}
          />
          <StatCard
            badge={
              Number(stats.locked_years_count || 0) > 0 ? "Locked" : "Aman"
            }
            badgeTone={
              Number(stats.locked_years_count || 0) > 0 ? "rose" : "slate"
            }
            hint="Mutasi baru ditolak sistem"
            icon={Lock}
            iconTone="rose"
            label="Tutup Buku (Terkunci)"
            value={String(stats.locked_years_count ?? 0)}
          />
          <StatCard
            hint="Histori fiskal terintegrasi"
            icon={Shield}
            iconTone="slate"
            label="Total Periode"
            value={String(stats.total_years ?? 0)}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari tahun atau keterangan..."
                  type="text"
                  value={search}
                />
                {search && (
                  <button
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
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
                aria-label="Filter status tahun anggaran"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                onChange={(e) => setStatusFilter(e.target.value)}
                value={statusFilter}
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">Aktif</option>
                <option value="INACTIVE">Nonaktif</option>
                <option value="LOCKED">Terkunci</option>
                <option value="UNLOCKED">Terbuka</option>
              </select>

              {(search || statusFilter !== "ALL") && (
                <Button
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("ALL");
                  }}
                  size="sm"
                  variant="secondary"
                >
                  Reset
                </Button>
              )}
            </div>

            <span className="text-xs text-slate-500 tabular-nums">
              <strong className="font-semibold text-slate-900">
                {filteredYears.length}
              </strong>{" "}
              dari {fiscalYears.length} periode
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3 text-center">Tahun Anggaran</th>
                  <th className="px-4 py-3 text-center">Status Akses</th>
                  <th className="px-4 py-3 text-center">Status Buku</th>
                  <th className="px-4 py-3 text-center">Transaksi Terdata</th>
                  <th className="px-4 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredYears.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        description="Ubah kata kunci atau filter status."
                        icon={Calendar}
                        title="Tidak ada tahun anggaran ditemukan"
                      />
                    </td>
                  </tr>
                ) : (
                  filteredYears.map((fy, idx) => (
                    <tr
                      className={`even:bg-slate-50/40 hover:bg-slate-100/60 ${
                        fy.is_active ? "" : "opacity-75"
                      }`}
                      key={fy.id}
                    >
                      <td className="px-4 py-3 text-center align-middle text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <div className="inline-flex items-center justify-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {fy.name}
                          </span>
                          {fy.is_default && <Badge tone="teal">Default</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <button
                          disabled={fy.is_default && fy.is_active}
                          onClick={() => handleToggleStatus(fy)}
                          title={
                            fy.is_default
                              ? "Tahun default tidak dapat dinonaktifkan"
                              : "Ubah status aktif"
                          }
                          type="button"
                        >
                          <Badge dot tone={fy.is_active ? "emerald" : "slate"}>
                            {fy.is_active ? "Aktif" : "Ditutup"}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <Badge tone={fy.is_locked ? "rose" : "emerald"}>
                          {fy.is_locked ? (
                            <>
                              <Lock
                                aria-hidden="true"
                                className="h-3 w-3"
                                strokeWidth={1.75}
                              />
                              Terkunci
                            </>
                          ) : (
                            <>
                              <Unlock
                                aria-hidden="true"
                                className="h-3 w-3"
                                strokeWidth={1.75}
                              />
                              Terbuka
                            </>
                          )}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <div className="inline-flex flex-col items-center space-y-0.5">
                          <div className="flex items-center gap-1.5 font-medium text-slate-800 tabular-nums">
                            <FileText
                              aria-hidden="true"
                              className="h-3.5 w-3.5 text-slate-400"
                              strokeWidth={1.75}
                            />
                            <span>{fy.requisitions_count || 0} Usulan</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 tabular-nums">
                            <Wallet
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            <span>{formatRupiah(fy.revenues_sum || 0)}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          {!fy.is_default && fy.is_active && (
                            <Button
                              onClick={() => handleSetDefault(fy)}
                              size="sm"
                              variant="soft"
                            >
                              <Star
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                              <span>Set Default</span>
                            </Button>
                          )}
                          <Button
                            onClick={() => setDetailYear(fy)}
                            size="sm"
                            variant="secondary"
                          >
                            <Eye
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            <span>Detail</span>
                          </Button>
                          <Button
                            onClick={() => handleOpenEdit(fy)}
                            size="sm"
                            variant="secondary"
                          >
                            <Edit3
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            <span>Edit</span>
                          </Button>
                          {!fy.is_default && (
                            <Button
                              aria-label={`Hapus tahun ${fy.year}`}
                              className="border border-rose-200/80 bg-white hover:bg-rose-50"
                              onClick={() => setDeletingYear(fy)}
                              size="sm"
                              variant="ghost"
                            >
                              <Trash2
                                aria-hidden="true"
                                className="h-3.5 w-3.5 text-rose-600"
                                strokeWidth={1.75}
                              />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Create / Edit Fiscal Year Modal */}
      <Modal maxWidth="md" onClose={handleCloseModal} show={isModalOpen}>
        <form className="p-6" onSubmit={handleSubmit}>
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {modalMode === "create"
                  ? "Tambah Tahun Anggaran Baru"
                  : "Edit Tahun Anggaran"}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Konfigurasi periode fiskal SI-BLUD RSJ Tampan.
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={handleCloseModal}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label
                className="mb-1 block text-xs font-semibold text-slate-700"
                htmlFor="fy-year"
              >
                Tahun Anggaran (4 Digit){" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 disabled:bg-slate-100 disabled:text-slate-500"
                disabled={modalMode === "edit"}
                id="fy-year"
                onChange={(e) => setData("year", e.target.value)}
                placeholder="Contoh: 2027"
                type="number"
                value={data.year}
              />
              {errors.year && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.year}
                </p>
              )}
            </div>

            <div>
              <label
                className="mb-1 block text-xs font-semibold text-slate-700"
                htmlFor="fy-name"
              >
                Nama / Label Tahun <span className="text-rose-500">*</span>
              </label>
              <input
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                id="fy-name"
                onChange={(e) => setData("name", e.target.value)}
                placeholder="Contoh: Tahun Anggaran 2027"
                type="text"
                value={data.name}
              />
              {errors.name && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <label
                className="mb-1 block text-xs font-semibold text-slate-700"
                htmlFor="fy-desc"
              >
                Deskripsi / Catatan
              </label>
              <textarea
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                id="fy-desc"
                onChange={(e) => setData("description", e.target.value)}
                placeholder="Keterangan peruntukan atau catatan fiskal..."
                rows={2}
                value={data.description}
              />
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-3 text-xs">
              <label className="flex items-center gap-2.5 text-slate-700">
                <input
                  checked={data.is_active}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 disabled:opacity-60"
                  disabled={
                    modalMode === "edit" && Boolean(selectedYear?.is_default)
                  }
                  onChange={(e) => setData("is_active", e.target.checked)}
                  type="checkbox"
                />
                <span className="font-medium">
                  Status Aktif (tersedia di pilihan login)
                </span>
              </label>

              <label className="flex items-center gap-2.5 text-slate-700">
                <input
                  checked={data.is_default}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 disabled:opacity-60"
                  disabled={
                    modalMode === "edit" && Boolean(selectedYear?.is_default)
                  }
                  onChange={(e) => setData("is_default", e.target.checked)}
                  type="checkbox"
                />
                <span className="font-medium">
                  Jadikan Tahun Default Sistem
                </span>
              </label>

              <label className="flex items-center gap-2.5 text-rose-700">
                <input
                  checked={data.is_locked}
                  className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-600"
                  onChange={(e) => setData("is_locked", e.target.checked)}
                  type="checkbox"
                />
                <span className="font-medium">
                  Tutup Buku (kunci dari mutasi baru)
                </span>
              </label>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button onClick={handleCloseModal} size="sm" variant="secondary">
              Batal
            </Button>
            <Button disabled={processing} size="sm" type="submit">
              {processing ? "Menyimpan..." : "Simpan Tahun Anggaran"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Detail Fiscal Year Modal */}
      <Modal
        maxWidth="md"
        onClose={() => setDetailYear(null)}
        show={Boolean(detailYear)}
      >
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Detail Tahun Anggaran
              </h3>
              <p className="text-xs text-slate-500">
                {detailYear?.name || "-"}
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setDetailYear(null)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <span className="block text-[11px] text-slate-500">Tahun</span>
                <span className="font-mono font-semibold text-slate-900">
                  {detailYear?.year || "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Default Sistem
                </span>
                <span className="font-semibold text-slate-900">
                  {detailYear?.is_default ? "Ya" : "Tidak"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Status Akses
                </span>
                <Badge dot tone={detailYear?.is_active ? "emerald" : "slate"}>
                  {detailYear?.is_active ? "Aktif" : "Ditutup"}
                </Badge>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Status Buku
                </span>
                <Badge tone={detailYear?.is_locked ? "rose" : "emerald"}>
                  {detailYear?.is_locked ? "Terkunci" : "Terbuka"}
                </Badge>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Jumlah Usulan
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {detailYear?.requisitions_count || 0} Usulan
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Total Pendapatan
                </span>
                <span className="font-semibold text-emerald-700 tabular-nums">
                  {formatRupiah(detailYear?.revenues_sum || 0)}
                </span>
              </div>
            </div>
            <div>
              <span className="mb-1 block font-semibold text-slate-700">
                Deskripsi / Catatan
              </span>
              <div className="rounded-lg border border-slate-200 bg-white p-3 leading-relaxed text-slate-700">
                {detailYear?.description || "Tidak ada catatan tambahan."}
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => setDetailYear(null)}
              size="sm"
              variant="secondary"
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirmationModal
        message={`Apakah Anda yakin ingin menghapus Tahun Anggaran ${deletingYear?.year}? Data yang dihapus tidak dapat dipulihkan.`}
        onClose={() => setDeletingYear(null)}
        onConfirm={handleDelete}
        show={Boolean(deletingYear)}
        title="Hapus Tahun Anggaran"
      />
    </SuperAdminLayout>
  );
}
