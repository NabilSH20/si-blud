import { Head, router, useForm } from "@inertiajs/react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Edit3,
  Eye,
  Lock,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import DeleteConfirmationModal from "@/Components/DeleteConfirmationModal";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import { StatCard } from "@/Components/ui/StatCard";
import AdminLayout from "@/Layouts/AdminLayout";
import { formatRupiah } from "@/lib/formatters";

export default function Index({ fiscalYears = [], success, error }) {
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
      post(route("fiscal-years.store"), {
        onSuccess: () => handleCloseModal(),
      });
    } else {
      put(route("fiscal-years.update", selectedYear.id), {
        onSuccess: () => handleCloseModal(),
      });
    }
  };

  const handleToggleStatus = (fy) => {
    router.patch(
      route("fiscal-years.toggle-status", fy.id),
      {},
      { preserveScroll: true }
    );
  };

  const handleSetDefault = (fy) => {
    router.patch(
      route("fiscal-years.set-default", fy.id),
      {},
      { preserveScroll: true }
    );
  };

  const handleDelete = () => {
    if (!deletingYear) {
      return;
    }
    router.delete(route("fiscal-years.destroy", deletingYear.id), {
      preserveScroll: true,
      onSuccess: () => setDeletingYear(null),
    });
  };

  const filteredYears = useMemo(
    () =>
      fiscalYears.filter((fy) => {
        const matchesStatus =
          statusFilter === "ALL" ||
          (statusFilter === "ACTIVE" && fy.is_active) ||
          (statusFilter === "INACTIVE" && !fy.is_active);
        if (!matchesStatus) {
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

  const defaultYear = fiscalYears.find((y) => y.is_default);
  const activeCount = fiscalYears.filter((y) => y.is_active).length;

  return (
    <AdminLayout>
      <Head title="Tahun Anggaran - RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Button onClick={handleOpenCreate} size="md" variant="primary">
              <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              Tambah Tahun Anggaran
            </Button>
          }
          description="Pengaturan tahun anggaran akses login, status buka atau tutup tahun, dan penetapan tahun anggaran default."
          title="Tahun Anggaran"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            badge="Default"
            badgeTone="emerald"
            hint="Terpilih otomatis saat membuka halaman login"
            icon={Star}
            iconTone="emerald"
            label="Tahun Default"
            value={defaultYear ? `TA ${defaultYear.year}` : "-"}
          />
          <StatCard
            hint="Dapat dipilih untuk akses transaksi"
            icon={CheckCircle2}
            iconTone="teal"
            label="Tahun Aktif"
            value={activeCount}
          />
          <StatCard
            hint="Tersimpan dalam sistem SI-BLUD"
            icon={Calendar}
            iconTone="slate"
            label="Total Tahun Terdaftar"
            value={fiscalYears.length}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  aria-label="Cari tahun anggaran"
                  className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari tahun atau keterangan..."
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
                aria-label="Filter status tahun anggaran"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => setStatusFilter(e.target.value)}
                value={statusFilter}
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">Aktif (Buka Akses)</option>
                <option value="INACTIVE">Nonaktif (Ditutup)</option>
              </select>
            </div>

            <span className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
              <span className="font-semibold text-slate-900">
                {filteredYears.length}
              </span>{" "}
              dari {fiscalYears.length} tahun
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-14 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Tahun Anggaran
                  </th>
                  <th className="w-52 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Data Terkait
                  </th>
                  <th className="w-32 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Status Akses
                  </th>
                  <th className="w-64 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredYears.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <EmptyState
                        description="Coba ubah kata kunci pencarian atau ubah filter status."
                        icon={Calendar}
                        title="Tidak ada tahun anggaran yang sesuai"
                      />
                    </td>
                  </tr>
                ) : (
                  filteredYears.map((fy, idx) => (
                    <tr
                      className={`transition-colors even:bg-slate-50/40 hover:bg-slate-100/60 ${
                        fy.is_active ? "" : "opacity-75"
                      }`}
                      key={fy.id}
                    >
                      <td className="px-4 py-3.5 text-center align-middle text-xs whitespace-nowrap text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-5 py-3.5 text-center align-middle">
                        <div className="inline-flex flex-wrap items-center justify-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {fy.name}
                          </span>
                          {fy.is_default && <Badge tone="teal">Default</Badge>}
                          {fy.is_locked && (
                            <Badge tone="rose">
                              <Lock
                                aria-hidden="true"
                                className="h-3 w-3"
                                strokeWidth={1.75}
                              />
                              Terkunci
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-center align-middle">
                        <div className="inline-flex flex-col items-center gap-0.5 text-xs">
                          <span className="font-medium text-slate-800 tabular-nums">
                            {fy.requisitions_count || 0} Usulan Belanja
                          </span>
                          <span className="font-medium text-emerald-700 tabular-nums">
                            {formatRupiah(fy.revenues_sum)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                        {fy.is_default ? (
                          <Badge dot tone="emerald">
                            Aktif
                          </Badge>
                        ) : (
                          <button
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                              fy.is_active
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200"
                            }`}
                            onClick={() => handleToggleStatus(fy)}
                            title={
                              fy.is_active
                                ? "Klik untuk menonaktifkan"
                                : "Klik untuk mengaktifkan"
                            }
                            type="button"
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                fy.is_active ? "bg-emerald-600" : "bg-slate-400"
                              }`}
                            />
                            {fy.is_active ? "Aktif" : "Ditutup"}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          {!fy.is_default && (
                            <Button
                              onClick={() => handleSetDefault(fy)}
                              size="sm"
                              title="Jadikan tahun anggaran default saat login"
                              variant="soft"
                            >
                              <Star
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                              Set Default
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
                            Detail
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
                            Edit
                          </Button>
                          {!fy.is_default && (
                            <Button
                              aria-label={`Hapus tahun anggaran ${fy.year}`}
                              className="h-8 w-8 border border-rose-200/80 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              onClick={() => setDeletingYear(fy)}
                              size="icon"
                              title="Hapus Tahun Anggaran"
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Modal maxWidth="md" onClose={handleCloseModal} show={isModalOpen}>
        <div className="bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <Calendar
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {modalMode === "create"
                    ? "Tambah Tahun Anggaran"
                    : `Ubah TA ${selectedYear?.year}`}
                </h3>
                <p className="text-xs text-slate-500">
                  Pengaturan akses dan label tahun anggaran.
                </p>
              </div>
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

          <form className="space-y-4" onSubmit={handleSubmit}>
            {modalMode === "create" ? (
              <div>
                <label
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                  htmlFor="fy_year"
                >
                  Tahun Anggaran (4 Digit){" "}
                  <span className="text-rose-600">*</span>
                </label>
                <input
                  className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 font-mono text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  id="fy_year"
                  max="2050"
                  min="2020"
                  onChange={(e) => {
                    const val = e.target.value;
                    setData((prev) => ({
                      ...prev,
                      year: val,
                      name: val ? `Tahun Anggaran ${val}` : prev.name,
                    }));
                  }}
                  placeholder="Contoh: 2027"
                  required
                  type="number"
                  value={data.year}
                />
                <InputError className="mt-1" message={errors.year} />
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <span className="block text-[11px] font-medium text-slate-500">
                  Tahun Anggaran Kalender
                </span>
                <p className="mt-0.5 font-mono text-lg font-bold text-emerald-800">
                  TA {selectedYear?.year}
                </p>
              </div>
            )}

            <div>
              <label
                className="mb-1.5 block text-xs font-medium text-slate-700"
                htmlFor="fy_name"
              >
                Nama / Label Resmi <span className="text-rose-600">*</span>
              </label>
              <input
                className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                id="fy_name"
                onChange={(e) => setData("name", e.target.value)}
                placeholder="Contoh: Tahun Anggaran 2027"
                required
                type="text"
                value={data.name}
              />
              <InputError className="mt-1" message={errors.name} />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  className="block text-xs font-medium text-slate-700"
                  htmlFor="fy_description"
                >
                  Deskripsi / Catatan
                </label>
                <span className="text-[11px] text-slate-400">Opsional</span>
              </div>
              <textarea
                className="block w-full resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                id="fy_description"
                onChange={(e) => setData("description", e.target.value)}
                placeholder="Catatan dasar penetapan tahun anggaran..."
                rows={2}
                value={data.description}
              />
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <label
                className={`flex items-start gap-2.5 ${
                  modalMode === "edit" && selectedYear?.is_default
                    ? "cursor-not-allowed opacity-70"
                    : "cursor-pointer"
                }`}
                htmlFor="fy_is_active"
              >
                <input
                  checked={data.is_active}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  disabled={
                    modalMode === "edit" && Boolean(selectedYear?.is_default)
                  }
                  id="fy_is_active"
                  onChange={(e) => setData("is_active", e.target.checked)}
                  type="checkbox"
                />
                <div>
                  <span className="block text-xs font-semibold text-slate-900">
                    Status Aktif (Buka Akses)
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    Muncul pada pilihan tahun saat login dan transaksi.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-start gap-2.5 border-t border-slate-200/80 pt-3 ${
                  modalMode === "edit" && selectedYear?.is_default
                    ? "cursor-not-allowed opacity-70"
                    : "cursor-pointer"
                }`}
                htmlFor="fy_is_default"
              >
                <input
                  checked={data.is_default}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  disabled={
                    modalMode === "edit" && Boolean(selectedYear?.is_default)
                  }
                  id="fy_is_default"
                  onChange={(e) => setData("is_default", e.target.checked)}
                  type="checkbox"
                />
                <div>
                  <span className="block text-xs font-semibold text-slate-900">
                    Jadikan Tahun Default
                  </span>
                  <span className="mt-0.5 block text-[11px] text-slate-500">
                    Otomatis terpilih saat pengguna membuka sistem.
                  </span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <ProcessIndicator
                active={processing}
                phases={["Menyimpan tahun anggaran"]}
              />
              <div className="ml-auto flex items-center gap-2">
                <Button
                  disabled={processing}
                  onClick={handleCloseModal}
                  size="md"
                  variant="secondary"
                >
                  Batal
                </Button>
                <Button
                  disabled={processing}
                  size="md"
                  type="submit"
                  variant="primary"
                >
                  Simpan
                </Button>
              </div>
            </div>
          </form>
        </div>
      </Modal>

      <Modal
        maxWidth="md"
        onClose={() => setDetailYear(null)}
        show={Boolean(detailYear)}
      >
        <div className="bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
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
                  Status Akses
                </span>
                <Badge dot tone={detailYear?.is_active ? "emerald" : "slate"}>
                  {detailYear?.is_active ? "Aktif" : "Ditutup"}
                </Badge>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Usulan Belanja
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {detailYear?.requisitions_count || 0} Usulan
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Pendapatan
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
        itemCode={`TA ${deletingYear?.year}`}
        itemName={deletingYear?.name}
        message={`Apakah Anda yakin ingin menghapus Tahun Anggaran ${deletingYear?.year}?`}
        onClose={() => setDeletingYear(null)}
        onConfirm={handleDelete}
        show={Boolean(deletingYear)}
        title="Hapus Tahun Anggaran"
      />
    </AdminLayout>
  );
}
