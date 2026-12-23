import { Head, router, useForm, usePage } from "@inertiajs/react";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import DeleteConfirmationModal from "@/Components/DeleteConfirmationModal";
import Modal from "@/Components/Modal";
import Pagination from "@/Components/Pagination";
import { Badge, getRoleLabel } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import AdminLayout from "@/Layouts/AdminLayout";
import UserFormModal from "./Partials/UserFormModal";

const getRoleTone = (role) => {
  switch (role) {
    case "keuangan":
      return "emerald";
    case "perencanaan":
      return "amber";
    case "divisi":
      return "teal";
    default:
      return "slate";
  }
};

export default function Index({ users = [], divisions = [], success, error }) {
  const currentAuthUser = usePage().props.auth?.user;
  const { url } = usePage();

  const getInitialParams = () => {
    if (typeof window === "undefined") {
      return { role: "ALL", division: "ALL" };
    }
    const params = new URLSearchParams(window.location.search);
    return {
      role: params.get("role") || "ALL",
      division: params.get("division") || params.get("division_id") || "ALL",
    };
  };

  const initial = getInitialParams();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState(initial.role);
  const [divisionFilter, setDivisionFilter] = useState(initial.division);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [deletingUser, setDeletingUser] = useState(null);
  const [detailUser, setDetailUser] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const itemsPerPage = 10;

  const { delete: destroy, processing } = useForm();

  const updateUrl = (role, div) => {
    if (typeof window === "undefined") {
      return;
    }
    const currentUrl = new URL(window.location.href);
    if (role && role !== "ALL") {
      currentUrl.searchParams.set("role", role);
    } else {
      currentUrl.searchParams.delete("role");
    }
    if (div && div !== "ALL") {
      currentUrl.searchParams.set("division", div);
    } else {
      currentUrl.searchParams.delete("division");
      currentUrl.searchParams.delete("division_id");
    }
    window.history.replaceState({}, "", currentUrl.toString());
  };

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const roleParam = params.get("role");
    const divParam = params.get("division") || params.get("division_id");

    if (roleParam) {
      setRoleFilter(roleParam);
    } else if (!divParam) {
      setRoleFilter("ALL");
    }

    if (divParam) {
      const matched = divisions.find(
        (d) => String(d.id) === String(divParam) || d.division_code === divParam
      );
      setDivisionFilter(matched ? String(matched.id) : divParam);
    } else {
      setDivisionFilter("ALL");
    }

    if (params.get("create")) {
      setIsCreateOpen(true);
    }
    const editId = params.get("edit");
    if (editId && users.length > 0) {
      const found = users.find((u) => String(u.id) === String(editId));
      if (found) {
        setEditingUser(found);
      }
    }
  }, [url, divisions, users]);

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => {
        const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
        const matchesDivision =
          divisionFilter === "ALL" ||
          String(u.division_id) === String(divisionFilter) ||
          u.division?.division_code === divisionFilter;
        const matchesStatus =
          statusFilter === "ALL" ||
          (statusFilter === "ACTIVE" && u.is_active) ||
          (statusFilter === "INACTIVE" && !u.is_active);

        if (!(matchesRole && matchesDivision && matchesStatus)) {
          return false;
        }

        if (!search.trim()) {
          return true;
        }
        const q = search.toLowerCase();
        return (
          u.name?.toLowerCase().includes(q) ||
          u.nip?.toLowerCase().includes(q) ||
          u.nik?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.position?.toLowerCase().includes(q) ||
          u.phone?.toLowerCase().includes(q) ||
          u.division?.name?.toLowerCase().includes(q) ||
          u.division?.division_code?.toLowerCase().includes(q) ||
          u.unit?.name?.toLowerCase().includes(q) ||
          u.unit?.unit_code?.toLowerCase().includes(q)
        );
      }),
    [users, search, roleFilter, divisionFilter, statusFilter]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, roleFilter, divisionFilter, statusFilter]);

  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage) || 1;
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredUsers.slice(start, start + itemsPerPage);
  }, [filteredUsers, currentPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const activeUsersCount = useMemo(
    () => users.filter((u) => u.is_active).length,
    [users]
  );
  const unitPengusulCount = useMemo(
    () => users.filter((u) => u.role === "divisi").length,
    [users]
  );
  const verifikatorCount = useMemo(
    () =>
      users.filter((u) => u.role === "perencanaan" || u.role === "keuangan")
        .length,
    [users]
  );

  const handleDelete = () => {
    if (!deletingUser) {
      return;
    }
    destroy(route("users.destroy", deletingUser.id), {
      onSuccess: () => setDeletingUser(null),
    });
  };

  const handleToggleStatus = (u) => {
    router.patch(
      route("users.toggle-status", u.id),
      {},
      {
        preserveScroll: true,
      }
    );
  };

  return (
    <AdminLayout>
      <Head title="Kelola Pengguna - RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Button
              onClick={() => setIsCreateOpen(true)}
              size="md"
              variant="primary"
            >
              <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              Tambah Pengguna
            </Button>
          }
          description="Kelola akun login, unit penugasan, dan hak akses pegawai di lingkungan RS Jiwa Tampan."
          title="Kelola Pengguna"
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
            hint="Seluruh akun terdaftar"
            icon={Users}
            iconTone="emerald"
            label="Total Pengguna"
            value={users.length}
          />
          <StatCard
            hint="Dapat mengakses sistem"
            icon={UserCheck}
            iconTone="teal"
            label="Akun Aktif"
            value={activeUsersCount}
          />
          <StatCard
            hint="Staf instalasi & ruangan"
            icon={Users}
            iconTone="slate"
            label="Unit Pengusul"
            value={unitPengusulCount}
          />
          <StatCard
            hint="Perencanaan & Keuangan"
            icon={ShieldCheck}
            iconTone="amber"
            label="Verifikator"
            value={verifikatorCount}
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
                  aria-label="Cari pengguna"
                  className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, NIP, email, unit..."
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
                aria-label="Filter Bidang / Bagian"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => {
                  setDivisionFilter(e.target.value);
                  updateUrl(roleFilter, e.target.value);
                }}
                value={divisionFilter}
              >
                <option value="ALL">Semua Bidang / Bagian</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter Peran"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  updateUrl(e.target.value, divisionFilter);
                }}
                value={roleFilter}
              >
                <option value="ALL">Semua Peran</option>
                <option value="divisi">Unit Pengusul</option>
                <option value="perencanaan">Perencanaan</option>
                <option value="keuangan">Keuangan</option>
                <option value="admin">Admin</option>
              </select>

              <select
                aria-label="Filter Status Akun"
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                onChange={(e) => setStatusFilter(e.target.value)}
                value={statusFilter}
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">Aktif</option>
                <option value="INACTIVE">Nonaktif</option>
              </select>
            </div>

            <span className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
              <span className="font-semibold text-slate-900">
                {filteredUsers.length}
              </span>{" "}
              dari {users.length} pengguna
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-12 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Nama Pegawai
                  </th>
                  <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Bidang / Bagian
                  </th>
                  <th className="w-44 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Unit Kerja
                  </th>
                  <th className="w-32 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Peran
                  </th>
                  <th className="w-24 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Status
                  </th>
                  <th className="w-44 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        description="Coba ubah kata kunci pencarian atau ganti filter bidang, peran, dan status."
                        icon={Users}
                        title="Tidak ada data pengguna yang sesuai"
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((u, idx) => {
                    const isSelf = currentAuthUser?.id === u.id;
                    const isProtectedSuperAdmin =
                      u.role === "super_admin" &&
                      currentAuthUser?.role !== "super_admin";
                    const statusDisabled = isSelf || isProtectedSuperAdmin;

                    let statusTitle = "Klik untuk Nonaktifkan";
                    if (isSelf) {
                      statusTitle = "Akun Anda";
                    } else if (isProtectedSuperAdmin) {
                      statusTitle = "Akun Super Admin dilindungi";
                    } else if (!u.is_active) {
                      statusTitle = "Klik untuk Aktifkan";
                    }

                    return (
                      <tr
                        className={`transition-colors even:bg-slate-50/40 hover:bg-slate-100/60 ${
                          u.is_active ? "" : "opacity-75"
                        }`}
                        key={u.id}
                      >
                        <td className="px-4 py-3.5 text-center align-middle text-xs whitespace-nowrap text-slate-500 tabular-nums">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle">
                          <div className="inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-slate-900">
                            <span>{u.name}</span>
                            {isSelf && <Badge tone="emerald">Anda</Badge>}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle">
                          {u.division ? (
                            <Badge tone="emerald">
                              {u.division.name} ({u.division.division_code})
                            </Badge>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle text-xs font-semibold text-slate-800">
                          {u.unit ? u.unit.name : "-"}
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          <Badge dot tone={getRoleTone(u.role)}>
                            {getRoleLabel(u.role)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          <button
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                              u.is_active
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-slate-200 bg-slate-100 text-slate-600"
                            } ${
                              statusDisabled
                                ? "cursor-default opacity-75"
                                : "hover:opacity-85"
                            }`}
                            disabled={statusDisabled}
                            onClick={() =>
                              !statusDisabled && handleToggleStatus(u)
                            }
                            title={statusTitle}
                            type="button"
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                u.is_active ? "bg-emerald-600" : "bg-slate-400"
                              }`}
                            />
                            {u.is_active ? "Aktif" : "Nonaktif"}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          {isProtectedSuperAdmin ? (
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <Button
                                onClick={() => setDetailUser(u)}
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
                              <Badge tone="slate">Dilindungi</Badge>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-center gap-1.5">
                              <Button
                                onClick={() => setDetailUser(u)}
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
                                onClick={() => setEditingUser(u)}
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
                              {!isSelf && u.role !== "super_admin" && (
                                <Button
                                  aria-label={`Hapus pengguna ${u.name}`}
                                  className="h-8 w-8 border border-rose-200/80 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                  onClick={() => setDeletingUser(u)}
                                  size="icon"
                                  title="Hapus Pengguna"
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
                          )}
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
            totalItems={filteredUsers.length}
            totalPages={totalPages}
          />
        </Card>
      </div>

      <Modal
        maxWidth="md"
        onClose={() => setDetailUser(null)}
        show={Boolean(detailUser)}
      >
        <div className="bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Detail Pegawai
              </h3>
              <p className="text-xs text-slate-500">
                {detailUser?.name || "-"}
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setDetailUser(null)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <span className="block text-[11px] text-slate-500">Nama</span>
              <span className="font-semibold text-slate-900">
                {detailUser?.name || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">Email</span>
              <span className="font-medium break-all text-slate-900">
                {detailUser?.email || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">NIP</span>
              <span className="font-mono font-medium text-slate-900">
                {detailUser?.nip || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">NIK</span>
              <span className="font-mono font-medium text-slate-900">
                {detailUser?.nik || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">Jabatan</span>
              <span className="font-medium text-slate-900">
                {detailUser?.position || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">No. HP</span>
              <span className="font-mono font-medium text-slate-900">
                {detailUser?.phone || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">
                Bidang / Bagian
              </span>
              <span className="font-medium text-slate-900">
                {detailUser?.division?.name || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">
                Unit Kerja
              </span>
              <span className="font-medium text-slate-900">
                {detailUser?.unit?.name || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">Peran</span>
              <Badge dot tone={getRoleTone(detailUser?.role)}>
                {getRoleLabel(detailUser?.role)}
              </Badge>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">Status</span>
              <Badge dot tone={detailUser?.is_active ? "emerald" : "slate"}>
                {detailUser?.is_active ? "Aktif" : "Nonaktif"}
              </Badge>
            </div>
          </div>
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => setDetailUser(null)}
              size="sm"
              variant="secondary"
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirmationModal
        confirmText="Ya, Hapus Akun"
        itemCode={deletingUser?.nip || deletingUser?.email}
        itemName={deletingUser?.name}
        message="Akun pengguna ini akan dihapus secara permanen dari sistem SI-BLUD RS Jiwa Tampan."
        onClose={() => setDeletingUser(null)}
        onConfirm={handleDelete}
        processing={processing}
        show={Boolean(deletingUser)}
        title="Hapus Akun Pengguna?"
      />

      <UserFormModal
        divisions={divisions}
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        show={isCreateOpen}
        user={null}
      />

      <UserFormModal
        divisions={divisions}
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        show={Boolean(editingUser)}
        user={editingUser}
      />
    </AdminLayout>
  );
}
