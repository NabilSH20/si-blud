import { useForm } from "@inertiajs/react";
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";

const REQUESTER_DIVISION_CODES = [
  "MEDIK",
  "RAWAT",
  "PENUNJANG_DIKLIT",
  "YAN",
  "PENUNJANG",
];

const ROLE_OPTIONS = [
  {
    id: "divisi",
    name: "Unit Pengusul",
    subtext: "Instalasi / Ruangan",
    icon: Building2,
  },
  {
    id: "perencanaan",
    name: "Perencanaan",
    subtext: "RBA & Verifikasi",
    icon: ClipboardCheck,
  },
  {
    id: "keuangan",
    name: "Keuangan",
    subtext: "Pencairan & Kas",
    icon: Wallet,
  },
  {
    id: "admin",
    name: "Admin",
    subtext: "Master Sistem",
    icon: ShieldCheck,
  },
];

export default function UserFormModal({
  show = false,
  isOpen = false,
  onClose = () => {},
  user = null,
  divisions = [],
}) {
  const isVisible = Boolean(show || isOpen);
  const isEdit = Boolean(user?.id);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [clientErrors, setClientErrors] = useState({});

  const { data, setData, post, put, processing, errors, reset, clearErrors } =
    useForm({
      name: "",
      nip: "",
      nik: "",
      email: "",
      position: "",
      phone: "",
      password: "",
      role: "divisi",
      division_id: "",
      unit_id: "",
      is_active: true,
    });

  useEffect(() => {
    if (!isVisible) {
      clearErrors();
      setClientErrors({});
      setPasswordConfirmation("");
      setShowPassword(false);
      setShowConfirmPassword(false);
      return;
    }

    if (user) {
      setData({
        name: user.name || "",
        nip: user.nip || "",
        nik: user.nik || "",
        email: user.email || "",
        position: user.position || "",
        phone: user.phone || "",
        password: "",
        role: user.role || "divisi",
        division_id: user.division_id ? String(user.division_id) : "",
        unit_id: user.unit_id ? String(user.unit_id) : "",
        is_active: user.is_active ?? true,
      });
    } else {
      setData({
        name: "",
        nip: "",
        nik: "",
        email: "",
        position: "",
        phone: "",
        password: "",
        role: "divisi",
        division_id: "",
        unit_id: "",
        is_active: true,
      });
    }
    setPasswordConfirmation("");
    setClientErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    clearErrors();
  }, [isVisible, user]);

  const isDivisiRole = data.role === "divisi";

  const selectableDivisions = useMemo(() => {
    if (isDivisiRole) {
      return divisions.filter(
        (d) =>
          d.group === "Pelayanan_Keperawatan" ||
          REQUESTER_DIVISION_CODES.includes(d.division_code)
      );
    }
    return divisions;
  }, [divisions, isDivisiRole]);

  const selectedDivision = useMemo(
    () => divisions.find((d) => String(d.id) === String(data.division_id)),
    [divisions, data.division_id]
  );

  const availableUnits = useMemo(
    () => selectedDivision?.units || [],
    [selectedDivision]
  );

  const handleRoleChange = (newRole) => {
    let newDivisionId = data.division_id;
    let newUnitId = data.unit_id;

    if (newRole === "perencanaan") {
      const renDiv = divisions.find((d) => d.division_code === "REN");
      newDivisionId = renDiv ? String(renDiv.id) : "";
      newUnitId = renDiv?.units?.[0]?.id ? String(renDiv.units[0].id) : "";
    } else if (newRole === "keuangan") {
      const keuDiv = divisions.find((d) => d.division_code === "KEU");
      newDivisionId = keuDiv ? String(keuDiv.id) : "";
      newUnitId = keuDiv?.units?.[0]?.id ? String(keuDiv.units[0].id) : "";
    } else if (newRole === "admin") {
      const tuDiv = divisions.find((d) => d.division_code === "TU");
      newDivisionId = tuDiv ? String(tuDiv.id) : "";
      newUnitId = tuDiv?.units?.[0]?.id ? String(tuDiv.units[0].id) : "";
    } else if (newRole === "divisi") {
      const isValidRequester =
        selectedDivision &&
        (REQUESTER_DIVISION_CODES.includes(selectedDivision.division_code) ||
          selectedDivision.group === "Pelayanan_Keperawatan");
      if (!isValidRequester) {
        newDivisionId = "";
        newUnitId = "";
      }
    }

    setData((prev) => ({
      ...prev,
      role: newRole,
      division_id: newDivisionId,
      unit_id: newUnitId,
    }));
  };

  const handlePasswordChange = (val) => {
    setData("password", val);
    if (passwordConfirmation && val !== passwordConfirmation) {
      setClientErrors((prev) => ({
        ...prev,
        password_confirmation: "Konfirmasi kata sandi tidak cocok.",
      }));
    } else {
      setClientErrors((prev) => {
        const { password_confirmation: _removed, ...rest } = prev;
        return rest;
      });
    }
  };

  const handleConfirmPasswordChange = (val) => {
    setPasswordConfirmation(val);
    if (data.password && val !== data.password) {
      setClientErrors((prev) => ({
        ...prev,
        password_confirmation: "Konfirmasi kata sandi tidak cocok.",
      }));
    } else {
      setClientErrors((prev) => {
        const { password_confirmation: _removed, ...rest } = prev;
        return rest;
      });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setClientErrors({});

    if (data.password) {
      if (data.password.length < 8) {
        setClientErrors({ password: "Kata sandi minimal 8 karakter." });
        return;
      }
      if (data.password !== passwordConfirmation) {
        setClientErrors({
          password_confirmation: "Konfirmasi kata sandi tidak cocok.",
        });
        return;
      }
    } else if (!isEdit) {
      setClientErrors({ password: "Kata sandi wajib diisi." });
      return;
    }

    if (isEdit) {
      put(route("users.update", user.id), {
        preserveScroll: true,
        onSuccess: () => {
          reset();
          setPasswordConfirmation("");
          onClose();
        },
      });
    } else {
      post(route("users.store"), {
        preserveScroll: true,
        onSuccess: () => {
          reset();
          setPasswordConfirmation("");
          onClose();
        },
      });
    }
  };

  const getUnitPlaceholder = () => {
    if (!data.division_id) {
      return "Pilih bidang terlebih dahulu";
    }
    if (availableUnits.length === 0) {
      return "Tidak ada unit di bidang ini";
    }
    return "Pilih Unit Kerja / Ruangan";
  };

  const getAutoAssignmentLabel = () => {
    if (data.role === "perencanaan") {
      return "Penugasan: Bagian Perencanaan (REN) untuk telaah usulan & RBA.";
    }
    if (data.role === "keuangan") {
      return "Penugasan: Bagian Keuangan (KEU) untuk pagu & kas BLUD.";
    }
    return "Penugasan: Bagian Tata Usaha (TU) untuk administrasi sistem.";
  };

  return (
    <Modal maxWidth="3xl" onClose={onClose} show={isVisible}>
      <div className="flex flex-col overflow-hidden rounded-xl bg-white">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isEdit ? "Ubah Data Pengguna" : "Tambah Pengguna Baru"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEdit
                ? "Perbarui identitas pegawai, peran, atau kredensial akun."
                : "Lengkapi peran akses, profil pegawai, dan kredensial login."}
            </p>
          </div>
          <button
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <form
          className="flex flex-1 flex-col overflow-hidden"
          onSubmit={handleSubmit}
        >
          <div className="max-h-[75vh] space-y-5 overflow-y-auto p-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  Pilih Peran Pengguna <span className="text-rose-600">*</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  Pilih salah satu peran
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {ROLE_OPTIONS.map((r) => {
                  const Icon = r.icon;
                  const isSelected = data.role === r.id;
                  return (
                    <button
                      className={`relative flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                        isSelected
                          ? "border-emerald-600 bg-emerald-50/70 text-emerald-950"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                      key={r.id}
                      onClick={() => handleRoleChange(r.id)}
                      type="button"
                    >
                      <div className="mb-2 flex w-full items-center justify-between">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                            isSelected
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <Icon
                            aria-hidden="true"
                            className="h-4 w-4"
                            strokeWidth={1.75}
                          />
                        </div>
                        {isSelected && (
                          <CheckCircle2
                            aria-hidden="true"
                            className="h-4 w-4 text-emerald-600"
                            strokeWidth={2}
                          />
                        )}
                      </div>
                      <span className="block text-xs font-semibold text-slate-900">
                        {r.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-slate-500">
                        {r.subtext}
                      </span>
                    </button>
                  );
                })}
              </div>
              <InputError className="mt-1" message={errors.role} />

              {isDivisiRole ? (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                      <Building2
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-emerald-700"
                        strokeWidth={1.75}
                      />
                      Penugasan Bidang &amp; Unit Pengusul
                    </span>
                    <Badge tone="emerald">Wajib Diisi</Badge>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        className="mb-1 block text-xs font-medium text-slate-700"
                        htmlFor="user_division_id"
                      >
                        Bidang / Bagian <span className="text-rose-600">*</span>
                      </label>
                      <select
                        className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                        id="user_division_id"
                        onChange={(e) => {
                          const newDivId = e.target.value;
                          setData((prev) => ({
                            ...prev,
                            division_id: newDivId,
                            unit_id: "",
                          }));
                        }}
                        required={isDivisiRole}
                        value={data.division_id}
                      >
                        <option value="">Pilih Bidang / Bagian</option>
                        {selectableDivisions.map((d) => (
                          <option key={d.id} value={d.id}>
                            [{d.division_code}] {d.name}
                          </option>
                        ))}
                      </select>
                      <InputError
                        className="mt-1"
                        message={errors.division_id}
                      />
                    </div>

                    <div>
                      <label
                        className="mb-1 block text-xs font-medium text-slate-700"
                        htmlFor="user_unit_id"
                      >
                        Unit Kerja <span className="text-rose-600">*</span>
                      </label>
                      <select
                        className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                        disabled={!data.division_id}
                        id="user_unit_id"
                        onChange={(e) => setData("unit_id", e.target.value)}
                        required={isDivisiRole}
                        value={data.unit_id}
                      >
                        <option value="">{getUnitPlaceholder()}</option>
                        {availableUnits.map((u) => (
                          <option key={u.id} value={u.id}>
                            [{u.unit_code}] {u.name}
                          </option>
                        ))}
                      </select>
                      <InputError className="mt-1" message={errors.unit_id} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                  <span className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-emerald-600"
                      strokeWidth={1.75}
                    />
                    <span>{getAutoAssignmentLabel()}</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Bidang &amp; Unit otomatis
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 pt-1 md:grid-cols-2">
              <div className="space-y-3.5">
                <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                  <User
                    aria-hidden="true"
                    className="h-4 w-4 text-emerald-600"
                    strokeWidth={1.75}
                  />
                  <span className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
                    1. Profil &amp; Identitas Pegawai
                  </span>
                </div>

                <div>
                  <label
                    className="mb-1 block text-xs font-medium text-slate-700"
                    htmlFor="user_name"
                  >
                    Nama Lengkap &amp; Gelar{" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    autoFocus
                    className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    id="user_name"
                    onChange={(e) => setData("name", e.target.value)}
                    placeholder="Contoh: dr. Hendra, Sp.KJ"
                    required
                    type="text"
                    value={data.name}
                  />
                  <InputError className="mt-1" message={errors.name} />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      className="block text-xs font-medium text-slate-700"
                      htmlFor="user_position"
                    >
                      Jabatan / Penugasan
                    </label>
                    <span className="text-[11px] text-slate-400">Opsional</span>
                  </div>
                  <input
                    className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    id="user_position"
                    onChange={(e) => setData("position", e.target.value)}
                    placeholder="Contoh: Kepala Instalasi / Staf"
                    type="text"
                    value={data.position}
                  />
                  <InputError className="mt-1" message={errors.position} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      className="mb-1 block text-xs font-medium text-slate-700"
                      htmlFor="user_nip"
                    >
                      NIP Pegawai
                    </label>
                    <input
                      className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                      id="user_nip"
                      maxLength={30}
                      onChange={(e) =>
                        setData("nip", e.target.value.replace(/\s+/gu, ""))
                      }
                      placeholder="18 digit NIP"
                      type="text"
                      value={data.nip}
                    />
                    <InputError className="mt-1" message={errors.nip} />
                  </div>

                  <div>
                    <label
                      className="mb-1 block text-xs font-medium text-slate-700"
                      htmlFor="user_nik"
                    >
                      NIK KTP
                    </label>
                    <input
                      className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                      id="user_nik"
                      maxLength={16}
                      onChange={(e) =>
                        setData("nik", e.target.value.replace(/\D/gu, ""))
                      }
                      placeholder="16 digit NIK"
                      type="text"
                      value={data.nik}
                    />
                    <InputError className="mt-1" message={errors.nik} />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      className="block text-xs font-medium text-slate-700"
                      htmlFor="user_phone"
                    >
                      No. WhatsApp / HP
                    </label>
                    <span className="text-[11px] text-slate-400">Opsional</span>
                  </div>
                  <input
                    className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    id="user_phone"
                    onChange={(e) => setData("phone", e.target.value)}
                    placeholder="0812xxxxxxxx"
                    type="text"
                    value={data.phone}
                  />
                  <InputError className="mt-1" message={errors.phone} />
                </div>
              </div>

              <div className="space-y-3.5">
                <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                  <Lock
                    aria-hidden="true"
                    className="h-4 w-4 text-emerald-600"
                    strokeWidth={1.75}
                  />
                  <span className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
                    2. Kredensial Login &amp; Status
                  </span>
                </div>

                <div>
                  <label
                    className="mb-1 block text-xs font-medium text-slate-700"
                    htmlFor="user_email"
                  >
                    Alamat Email (ID Login){" "}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    id="user_email"
                    onChange={(e) => setData("email", e.target.value)}
                    placeholder="nama@rsjtampan.riau.go.id"
                    required
                    type="email"
                    value={data.email}
                  />
                  <InputError className="mt-1" message={errors.email} />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      className="mb-1 block text-xs font-medium text-slate-700"
                      htmlFor="user_password"
                    >
                      {isEdit ? (
                        "Sandi Baru"
                      ) : (
                        <>
                          Kata Sandi <span className="text-rose-600">*</span>
                        </>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        className="block h-10 w-full rounded-lg border border-slate-200 bg-white pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                        id="user_password"
                        onChange={(e) => handlePasswordChange(e.target.value)}
                        placeholder={
                          isEdit ? "Kosongkan jika tetap" : "Min. 8 karakter"
                        }
                        required={!isEdit}
                        type={showPassword ? "text" : "password"}
                        value={data.password}
                      />
                      <button
                        aria-label={
                          showPassword ? "Sembunyikan sandi" : "Lihat sandi"
                        }
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        onClick={() => setShowPassword(!showPassword)}
                        type="button"
                      >
                        {showPassword ? (
                          <EyeOff
                            aria-hidden="true"
                            className="h-4 w-4"
                            strokeWidth={1.75}
                          />
                        ) : (
                          <Eye
                            aria-hidden="true"
                            className="h-4 w-4"
                            strokeWidth={1.75}
                          />
                        )}
                      </button>
                    </div>
                    <InputError
                      className="mt-1"
                      message={errors.password || clientErrors.password}
                    />
                  </div>

                  <div>
                    <label
                      className="mb-1 block text-xs font-medium text-slate-700"
                      htmlFor="user_password_confirm"
                    >
                      {isEdit ? (
                        "Ulangi Sandi"
                      ) : (
                        <>
                          Ulangi Sandi <span className="text-rose-600">*</span>
                        </>
                      )}
                    </label>
                    <div className="relative">
                      <input
                        className={`block h-10 w-full rounded-lg border bg-white pr-9 pl-3 text-sm text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                          clientErrors.password_confirmation
                            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                            : "border-slate-200 focus:border-emerald-600 focus:ring-emerald-600/20"
                        }`}
                        id="user_password_confirm"
                        onChange={(e) =>
                          handleConfirmPasswordChange(e.target.value)
                        }
                        placeholder={
                          isEdit ? "Ulangi jika diubah" : "Ulangi sandi"
                        }
                        required={!isEdit && Boolean(data.password)}
                        type={showConfirmPassword ? "text" : "password"}
                        value={passwordConfirmation}
                      />
                      <button
                        aria-label={
                          showConfirmPassword
                            ? "Sembunyikan konfirmasi sandi"
                            : "Lihat konfirmasi sandi"
                        }
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        onClick={() =>
                          setShowConfirmPassword(!showConfirmPassword)
                        }
                        type="button"
                      >
                        {showConfirmPassword ? (
                          <EyeOff
                            aria-hidden="true"
                            className="h-4 w-4"
                            strokeWidth={1.75}
                          />
                        ) : (
                          <Eye
                            aria-hidden="true"
                            className="h-4 w-4"
                            strokeWidth={1.75}
                          />
                        )}
                      </button>
                    </div>
                    <InputError
                      className="mt-1"
                      message={clientErrors.password_confirmation}
                    />
                  </div>
                </div>

                <label
                  className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 transition-colors hover:bg-slate-100/70"
                  htmlFor="user_is_active"
                >
                  <div>
                    <span className="block text-xs font-semibold text-slate-800">
                      Akun Aktif (Dapat Login)
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      Izinkan akun ini mengakses sistem SI-BLUD.
                    </span>
                  </div>
                  <div className="relative inline-flex items-center">
                    <input
                      checked={data.is_active}
                      className="peer sr-only"
                      id="user_is_active"
                      onChange={(e) => setData("is_active", e.target.checked)}
                      type="checkbox"
                    />
                    <div className="h-6 w-10 rounded-full bg-slate-300 transition-colors peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-600/30 after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-slate-300 after:bg-white after:transition-all after:content-[''] peer-checked:after:translate-x-4 peer-checked:after:border-white" />
                  </div>
                </label>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5">
            <ProcessIndicator
              active={processing}
              phases={["Menyimpan akun pengguna"]}
            />
            <div className="ml-auto flex items-center gap-2">
              <Button
                disabled={processing}
                onClick={onClose}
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
                {isEdit ? "Simpan Perubahan" : "Simpan Pengguna"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
