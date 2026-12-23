import { Head, router, useForm, usePage } from "@inertiajs/react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import DeleteConfirmationModal from "@/Components/DeleteConfirmationModal";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import Pagination from "@/Components/Pagination";
import { Badge, getRoleLabel } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import SuperAdminLayout from "@/Layouts/SuperAdminLayout";

const getRoleBadgeTone = (role) => {
  switch (role) {
    case "super_admin":
      return "emerald";
    case "admin":
      return "teal";
    case "perencanaan":
      return "amber";
    case "keuangan":
      return "emerald";
    default:
      return "slate";
  }
};

export default function Index({ users = [], divisions = [], success, error }) {
  const { auth } = usePage().props;
  const currentUserId = auth?.user?.id;

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [divisionFilter, setDivisionFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [detailUser, setDetailUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);
  const [resettingUser, setResettingUser] = useState(null);
  const [impersonatingUser, setImpersonatingUser] = useState(null);
  const [isStartingImpersonate, setIsStartingImpersonate] = useState(false);

  const {
    data: formData,
    setData: setFormData,
    post: postUser,
    put: putUser,
    processing: formProcessing,
    errors: formErrors,
    reset: resetForm,
    clearErrors: clearFormErrors,
  } = useForm({
    name: "",
    nip: "",
    nik: "",
    email: "",
    position: "",
    phone: "",
    role: "divisi",
    division_id: "",
    unit_id: "",
    password: "",
    is_active: true,
  });

  const {
    data: passwordData,
    setData: setPasswordData,
    post: postPassword,
    processing: passwordProcessing,
    errors: passwordErrors,
    reset: resetPasswordForm,
    clearErrors: clearPasswordErrors,
  } = useForm({
    password: "",
  });

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => {
        const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
        const matchesDivision =
          divisionFilter === "ALL" ||
          String(u.division_id) === String(divisionFilter);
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
          u.division?.name?.toLowerCase().includes(q) ||
          u.unit?.name?.toLowerCase().includes(q)
        );
      }),
    [users, search, roleFilter, divisionFilter, statusFilter]
  );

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

  const openCreateModal = () => {
    clearFormErrors();
    resetForm();
    setFormData({
      name: "",
      nip: "",
      nik: "",
      email: "",
      position: "",
      phone: "",
      role: "divisi",
      division_id: "",
      unit_id: "",
      password: "",
      is_active: true,
    });
    setIsCreateOpen(true);
  };

  const openEditModal = (u) => {
    clearFormErrors();
    resetForm();
    setFormData({
      name: u.name || "",
      nip: u.nip || "",
      nik: u.nik || "",
      email: u.email || "",
      position: u.position || "",
      phone: u.phone || "",
      role: u.role || "divisi",
      division_id: u.division_id ? String(u.division_id) : "",
      unit_id: u.unit_id ? String(u.unit_id) : "",
      password: "",
      is_active: Boolean(u.is_active),
    });
    setEditingUser(u);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (editingUser) {
      putUser(route("superadmin.users.update", editingUser.id), {
        onSuccess: () => setEditingUser(null),
      });
    } else {
      postUser(route("superadmin.users.store"), {
        onSuccess: () => setIsCreateOpen(false),
      });
    }
  };

  const confirmImpersonate = () => {
    if (!impersonatingUser || isStartingImpersonate) {
      return;
    }
    router.post(
      route("superadmin.impersonate.start", impersonatingUser.id),
      {},
      {
        onStart: () => setIsStartingImpersonate(true),
        onFinish: () => {
          setIsStartingImpersonate(false);
          setImpersonatingUser(null);
        },
      }
    );
  };

  const handleToggleStatus = (u) => {
    router.patch(
      route("superadmin.users.toggle-status", u.id),
      {},
      { preserveScroll: true }
    );
  };

  const handleDelete = () => {
    if (!deletingUser) {
      return;
    }
    router.delete(route("superadmin.users.destroy", deletingUser.id), {
      preserveScroll: true,
      onSuccess: () => setDeletingUser(null),
    });
  };

  const handleResetPassword = (e) => {
    e.preventDefault();
    if (!resettingUser) {
      return;
    }
    postPassword(route("superadmin.users.reset-password", resettingUser.id), {
      preserveScroll: true,
      onSuccess: () => {
        setResettingUser(null);
        resetPasswordForm();
      },
    });
  };

  const availableUnits = useMemo(() => {
    if (!formData.division_id) {
      return [];
    }
    const div = divisions.find(
      (d) => String(d.id) === String(formData.division_id)
    );
    return div?.units || [];
  }, [divisions, formData.division_id]);

  const hasFilters = Boolean(
    search ||
      roleFilter !== "ALL" ||
      divisionFilter !== "ALL" ||
      statusFilter !== "ALL"
  );

  return (
    <SuperAdminLayout>
      <Head title="Manajemen Akun Pengguna - Super Admin SI-BLUD" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Button onClick={openCreateModal}>
              <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              <span>Tambah Pengguna</span>
            </Button>
          }
          description="Kelola akun pegawai, peran sistem, reset kata sandi darurat, dan mode troubleshooting."
          title="Manajemen Akun Pengguna"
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

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari nama, NIP, email..."
                  type="text"
                  value={search}
                />
                {search && (
                  <button
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    onClick={() => {
                      setSearch("");
                      setCurrentPage(1);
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

              <select
                aria-label="Filter peran"
                className="h-9 rounded-lg border border-slate-200 bg-white pr-8 pl-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                value={roleFilter}
              >
                <option value="ALL">Semua Peran</option>
                <option value="super_admin">Super Admin</option>
                <option value="admin">Admin</option>
                <option value="perencanaan">Perencanaan</option>
                <option value="keuangan">Keuangan</option>
                <option value="divisi">Unit Pengusul</option>
              </select>

              <select
                aria-label="Filter bidang"
                className="h-9 max-w-[200px] truncate rounded-lg border border-slate-200 bg-white pr-8 pl-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                onChange={(e) => {
                  setDivisionFilter(e.target.value);
                  setCurrentPage(1);
                }}
                value={divisionFilter}
              >
                <option value="ALL">Semua Bidang</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter status akun"
                className="h-9 rounded-lg border border-slate-200 bg-white pr-8 pl-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                value={statusFilter}
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">Aktif</option>
                <option value="INACTIVE">Nonaktif</option>
              </select>

              {hasFilters && (
                <Button
                  onClick={() => {
                    setSearch("");
                    setRoleFilter("ALL");
                    setDivisionFilter("ALL");
                    setStatusFilter("ALL");
                    setCurrentPage(1);
                  }}
                  size="sm"
                  variant="secondary"
                >
                  Reset
                </Button>
              )}
            </div>

            <span className="shrink-0 text-xs text-slate-500 tabular-nums">
              <strong className="font-semibold text-slate-900">
                {filteredUsers.length}
              </strong>{" "}
              dari {users.length} pengguna
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="w-14 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3 text-center">Nama</th>
                  <th className="px-4 py-3 text-center">Bidang</th>
                  <th className="w-36 px-4 py-3 text-center">Peran</th>
                  <th className="w-28 px-4 py-3 text-center">Status</th>
                  <th className="w-80 px-4 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <EmptyState
                        description="Ubah kata kunci pencarian atau reset filter."
                        icon={Users}
                        title="Tidak ada pengguna yang cocok"
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((u, idx) => {
                    const isSelf = u.id === currentUserId;
                    const isSuper = u.role === "super_admin";

                    return (
                      <tr
                        className={`even:bg-slate-50/40 hover:bg-slate-100/60 ${
                          u.is_active ? "" : "opacity-75"
                        }`}
                        key={u.id}
                      >
                        <td className="px-4 py-3 text-center align-middle text-slate-400 tabular-nums">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="px-4 py-3 text-center align-middle">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <span className="font-semibold text-slate-900">
                              {u.name}
                            </span>
                            {isSelf && <Badge tone="emerald">Anda</Badge>}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center align-middle font-medium text-slate-800">
                          {u.division?.name || "-"}
                        </td>
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                          <Badge tone={getRoleBadgeTone(u.role)}>
                            {getRoleLabel(u.role)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                          <button
                            className={
                              isSelf ? "cursor-default" : "cursor-pointer"
                            }
                            disabled={isSelf}
                            onClick={() => !isSelf && handleToggleStatus(u)}
                            title={
                              isSelf
                                ? "Tidak dapat menonaktifkan akun sendiri"
                                : "Ubah status aktif"
                            }
                            type="button"
                          >
                            <Badge dot tone={u.is_active ? "emerald" : "slate"}>
                              {u.is_active ? "Aktif" : "Nonaktif"}
                            </Badge>
                          </button>
                        </td>
                        <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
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
                              <span>Detail</span>
                            </Button>
                            {!(isSuper || isSelf) && (
                              <Button
                                onClick={() => setImpersonatingUser(u)}
                                size="sm"
                                title="Masuk sementara (Troubleshooting)"
                                variant="soft"
                              >
                                <UserCog
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                                <span>Troubleshoot</span>
                              </Button>
                            )}
                            <Button
                              onClick={() => openEditModal(u)}
                              size="sm"
                              variant="secondary"
                            >
                              <Pencil
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                              <span>Edit</span>
                            </Button>
                            <Button
                              aria-label={`Reset kata sandi ${u.name}`}
                              onClick={() => {
                                clearPasswordErrors();
                                setResettingUser(u);
                                setPasswordData("password", "");
                              }}
                              size="sm"
                              title="Reset Kata Sandi Darurat"
                              variant="secondary"
                            >
                              <KeyRound
                                aria-hidden="true"
                                className="h-3.5 w-3.5 text-amber-600"
                                strokeWidth={1.75}
                              />
                            </Button>
                            {!(isSelf || isSuper) && (
                              <Button
                                aria-label={`Hapus ${u.name}`}
                                className="border border-rose-200/80 bg-white hover:bg-rose-50"
                                onClick={() => setDeletingUser(u)}
                                size="sm"
                                title="Hapus Akun"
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

      {/* Create / Edit Modal */}
      <Modal
        maxWidth="lg"
        onClose={() => {
          setIsCreateOpen(false);
          setEditingUser(null);
        }}
        show={isCreateOpen || Boolean(editingUser)}
      >
        <form className="p-6" onSubmit={handleFormSubmit}>
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                {editingUser
                  ? `Edit Pengguna: ${editingUser.name}`
                  : "Tambah Pengguna Baru"}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Konfigurasi kredensial, peran sistem, dan Unit Kerja penugasan.
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => {
                setIsCreateOpen(false);
                setEditingUser(null);
              }}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="sa-user-name"
                >
                  Nama Lengkap & Gelar <span className="text-rose-500">*</span>
                </label>
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="sa-user-name"
                  onChange={(e) => setFormData("name", e.target.value)}
                  placeholder="Contoh: drg. Ahmad Fauzi, Sp.BM"
                  required
                  type="text"
                  value={formData.name}
                />
                <InputError message={formErrors.name} />
              </div>
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="sa-user-email"
                >
                  Alamat Email <span className="text-rose-500">*</span>
                </label>
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="sa-user-email"
                  onChange={(e) => setFormData("email", e.target.value)}
                  placeholder="nama@rsjtampan.riau.go.id"
                  required
                  type="email"
                  value={formData.email}
                />
                <InputError message={formErrors.email} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="sa-user-nip"
                >
                  NIP (PNS / PPPK)
                </label>
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="sa-user-nip"
                  onChange={(e) => setFormData("nip", e.target.value)}
                  placeholder="198501012010011000"
                  type="text"
                  value={formData.nip}
                />
                <InputError message={formErrors.nip} />
              </div>
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="sa-user-nik"
                >
                  NIK (KTP)
                </label>
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="sa-user-nik"
                  onChange={(e) => setFormData("nik", e.target.value)}
                  placeholder="1471010101850000"
                  type="text"
                  value={formData.nik}
                />
                <InputError message={formErrors.nik} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="sa-user-role"
                >
                  Peran Sistem <span className="text-rose-500">*</span>
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 pr-8 pl-3 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="sa-user-role"
                  onChange={(e) => {
                    const nextRole = e.target.value;
                    setFormData({
                      ...formData,
                      role: nextRole,
                      division_id:
                        nextRole === "divisi" ? formData.division_id : "",
                      unit_id: nextRole === "divisi" ? formData.unit_id : "",
                    });
                  }}
                  required
                  value={formData.role}
                >
                  <option value="divisi">
                    Unit Pengusul (Instalasi / Ruang)
                  </option>
                  <option value="perencanaan">Bagian Perencanaan</option>
                  <option value="keuangan">Bagian Keuangan</option>
                  <option value="admin">Admin Master Data</option>
                  <option value="super_admin">Super Admin</option>
                </select>
                <InputError message={formErrors.role} />
              </div>
              <div>
                <label
                  className="mb-1 block text-xs font-semibold text-slate-700"
                  htmlFor="sa-user-password"
                >
                  {editingUser
                    ? "Kata Sandi Baru (Opsional)"
                    : "Kata Sandi Awal *"}
                </label>
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="sa-user-password"
                  onChange={(e) => setFormData("password", e.target.value)}
                  placeholder={
                    editingUser
                      ? "Kosongkan jika tidak diubah"
                      : "Minimal 8 karakter"
                  }
                  required={!editingUser}
                  type="password"
                  value={formData.password}
                />
                <InputError message={formErrors.password} />
              </div>
            </div>

            {formData.role === "divisi" && (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <span className="block text-xs font-semibold text-slate-800">
                  Penugasan Unit Pengusul
                </span>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      className="mb-1 block text-xs font-medium text-slate-700"
                      htmlFor="sa-user-division"
                    >
                      Bidang / Bagian <span className="text-rose-500">*</span>
                    </label>
                    <select
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                      id="sa-user-division"
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          division_id: e.target.value,
                          unit_id: "",
                        })
                      }
                      required
                      value={formData.division_id}
                    >
                      <option value="">Pilih Bidang</option>
                      {divisions.map((d) => (
                        <option key={d.id} value={d.id}>
                          [{d.division_code}] {d.name}
                        </option>
                      ))}
                    </select>
                    <InputError message={formErrors.division_id} />
                  </div>
                  <div>
                    <label
                      className="mb-1 block text-xs font-medium text-slate-700"
                      htmlFor="sa-user-unit"
                    >
                      Unit Kerja <span className="text-rose-500">*</span>
                    </label>
                    <select
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 disabled:bg-slate-100"
                      disabled={!formData.division_id}
                      id="sa-user-unit"
                      onChange={(e) => setFormData("unit_id", e.target.value)}
                      required
                      value={formData.unit_id}
                    >
                      <option value="">Pilih Unit Kerja</option>
                      {availableUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          [{u.unit_code}] {u.name}
                        </option>
                      ))}
                    </select>
                    <InputError message={formErrors.unit_id} />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <ProcessIndicator
              active={formProcessing}
              phases={["Menyimpan pengguna"]}
            />
            <div className="ml-auto flex items-center gap-2">
              <Button
                onClick={() => {
                  setIsCreateOpen(false);
                  setEditingUser(null);
                }}
                size="sm"
                variant="secondary"
              >
                Batal
              </Button>
              <Button disabled={formProcessing} size="sm" type="submit">
                {editingUser ? "Simpan Perubahan" : "Buat Pengguna"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        maxWidth="sm"
        onClose={() => {
          clearPasswordErrors();
          setResettingUser(null);
        }}
        show={Boolean(resettingUser)}
      >
        <form className="p-6" onSubmit={handleResetPassword}>
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <KeyRound
                aria-hidden="true"
                className="h-4 w-4"
                strokeWidth={1.75}
              />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Reset Kata Sandi Darurat
              </h3>
              <p className="text-xs text-slate-500">
                Akun: {resettingUser?.name}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Kata sandi pengguna akan langsung diperbarui dan seluruh sesi
              aktifnya dihentikan.
            </p>
            <div>
              <label
                className="mb-1 block text-xs font-semibold text-slate-700"
                htmlFor="reset-pw-input"
              >
                Kata Sandi Baru <span className="text-rose-500">*</span>
              </label>
              <input
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                id="reset-pw-input"
                onChange={(e) => setPasswordData("password", e.target.value)}
                placeholder="Minimal 8 karakter"
                required
                type="password"
                value={passwordData.password}
              />
              <InputError message={passwordErrors.password} />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              onClick={() => setResettingUser(null)}
              size="sm"
              variant="secondary"
            >
              Batal
            </Button>
            <Button disabled={passwordProcessing} size="sm" type="submit">
              {passwordProcessing ? "Menyimpan..." : "Perbarui Kata Sandi"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Impersonate Confirmation Modal */}
      <Modal
        maxWidth="sm"
        onClose={() => !isStartingImpersonate && setImpersonatingUser(null)}
        show={Boolean(impersonatingUser)}
      >
        <div className="p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <Eye aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Mulai Mode Troubleshooting?
              </h3>
              <p className="text-xs text-slate-500">
                Masuk sebagai {impersonatingUser?.name}
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-600">
            Sesi troubleshooting dicatat pada Audit Log Sistem. Anda dapat
            kembali ke akun Super Admin kapan saja melalui banner di bagian atas
            halaman.
          </p>

          <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              disabled={isStartingImpersonate}
              onClick={() => setImpersonatingUser(null)}
              size="sm"
              variant="secondary"
            >
              Batal
            </Button>
            <Button
              disabled={isStartingImpersonate}
              onClick={confirmImpersonate}
              size="sm"
            >
              <Eye
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
              <span>
                {isStartingImpersonate ? "Memproses..." : "Mulai Troubleshoot"}
              </span>
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        maxWidth="md"
        onClose={() => setDetailUser(null)}
        show={Boolean(detailUser)}
      >
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Detail Akun Pengguna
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
              <span className="block text-[11px] text-slate-500">
                No. Telepon
              </span>
              <span className="font-mono font-medium text-slate-900">
                {detailUser?.phone || "-"}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-500">Bidang</span>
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
              <Badge tone={getRoleBadgeTone(detailUser?.role)}>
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
        itemCode={deletingUser?.nip || deletingUser?.email}
        itemName={deletingUser?.name}
        message="Akun pengguna ini akan dihapus permanen dari sistem SI-BLUD RS Jiwa Tampan."
        onClose={() => setDeletingUser(null)}
        onConfirm={handleDelete}
        show={Boolean(deletingUser)}
        title="Hapus Akun Pengguna?"
      />
    </SuperAdminLayout>
  );
}
