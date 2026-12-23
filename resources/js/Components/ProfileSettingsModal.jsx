import { useForm, usePage } from "@inertiajs/react";
import { Check, Eye, EyeOff, Info, Lock, User, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Swal from "sweetalert2";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import { getRoleLabel } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";

export default function ProfileSettingsModal({
  show = false,
  onClose = () => {},
}) {
  const authUser = usePage().props.auth?.user;
  const [activeTab, setActiveTab] = useState("profile");
  const [avatarPreview, setAvatarPreview] = useState(null);
  const fileInputRef = useRef(null);

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    data: profileData,
    setData: setProfileData,
    post: submitProfile,
    processing: profileProcessing,
    errors: profileErrors,
    clearErrors: clearProfileErrors,
  } = useForm({
    _method: "patch",
    name: "",
    email: "",
    avatar: null,
  });

  const {
    data: passwordData,
    setData: setPasswordData,
    put: submitPassword,
    processing: passwordProcessing,
    errors: passwordErrors,
    reset: resetPassword,
    clearErrors: clearPasswordErrors,
  } = useForm({
    current_password: "",
    password: "",
    password_confirmation: "",
  });

  useEffect(() => {
    if (show && authUser) {
      setProfileData({
        _method: "patch",
        name: authUser.name || "",
        email: authUser.email || "",
        avatar: null,
      });
      setAvatarPreview(
        authUser.avatar_url ||
          (authUser.avatar ? `/storage/${authUser.avatar}` : null)
      );
      resetPassword();
      clearProfileErrors();
      clearPasswordErrors();
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
    }
  }, [show, authUser]);

  const handleAvatarChange = (e) => {
    const [file] = e.target.files ?? [];
    if (file) {
      setProfileData("avatar", file);
      const reader = new FileReader();
      reader.onloadend = () => setAvatarPreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleResetAvatar = () => {
    setProfileData("avatar", null);
    setAvatarPreview(
      authUser.avatar_url ||
        (authUser.avatar ? `/storage/${authUser.avatar}` : null)
    );
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    submitProfile(route("profile.update"), {
      preserveScroll: true,
      forceFormData: true,
      onSuccess: () => {
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: "Profil berhasil disimpan",
          showConfirmButton: false,
          timer: 2500,
          timerProgressBar: true,
        });
        onClose();
      },
    });
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    submitPassword(route("password.update"), {
      preserveScroll: true,
      onSuccess: () => {
        resetPassword();
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: "Kata sandi berhasil diperbarui",
          showConfirmButton: false,
          timer: 2500,
          timerProgressBar: true,
        });
        onClose();
      },
    });
  };

  if (!authUser) {
    return null;
  }

  const roleName = getRoleLabel(authUser.role);
  const unitOrDivisionName = authUser.unit?.name || authUser.division?.name;
  const passwordsMatch =
    passwordData.password &&
    passwordData.password_confirmation &&
    passwordData.password === passwordData.password_confirmation;
  const passwordsMismatch =
    passwordData.password &&
    passwordData.password_confirmation &&
    passwordData.password !== passwordData.password_confirmation;

  return (
    <Modal maxWidth="xl" onClose={onClose} show={show}>
      <div className="flex max-h-[92vh] flex-col overflow-hidden bg-white">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pengaturan Akun & Profil
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Kelola data diri, foto profil, dan kata sandi akun {roleName}
            </p>
          </div>
          <button
            aria-label="Tutup dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex gap-5 border-b border-slate-200 px-6">
          <button
            className={`flex items-center gap-2 border-b-2 py-3 text-xs font-semibold transition-colors sm:text-sm ${
              activeTab === "profile"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
            onClick={() => setActiveTab("profile")}
            type="button"
          >
            <User aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            <span>Informasi Profil</span>
          </button>
          <button
            className={`flex items-center gap-2 border-b-2 py-3 text-xs font-semibold transition-colors sm:text-sm ${
              activeTab === "password"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
            onClick={() => setActiveTab("password")}
            type="button"
          >
            <Lock aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            <span>Keamanan Kata Sandi</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-50/50 p-6">
          {activeTab === "profile" ? (
            <form
              className="space-y-4"
              id="profile-modal-form"
              onSubmit={handleProfileSubmit}
            >
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="mb-2.5 block text-xs font-semibold text-slate-700">
                  Foto Profil Akun
                </span>
                <div className="flex items-center gap-4">
                  {avatarPreview ? (
                    <img
                      alt={authUser.name}
                      className="h-14 w-14 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                      height="56"
                      src={avatarPreview}
                      width="56"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-lg font-bold text-white">
                      {authUser.name?.charAt(0).toUpperCase() || "U"}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <input
                      accept="image/jpeg,image/png,image/jpg,image/webp"
                      className="hidden"
                      onChange={handleAvatarChange}
                      ref={fileInputRef}
                      type="file"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        onClick={() => fileInputRef.current?.click()}
                        size="sm"
                        variant="secondary"
                      >
                        Pilih Foto Baru
                      </Button>
                      {profileData.avatar && (
                        <button
                          className="text-xs font-medium text-rose-600 hover:underline"
                          onClick={handleResetAvatar}
                          type="button"
                        >
                          Batal
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Format JPG, PNG, atau WEBP (maks. 2 MB)
                    </p>
                    <InputError message={profileErrors.avatar} />
                  </div>
                </div>
              </div>

              <div className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4">
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold text-slate-700"
                    htmlFor="profile-name"
                  >
                    Nama Lengkap & Gelar{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                    id="profile-name"
                    onChange={(e) => setProfileData("name", e.target.value)}
                    placeholder="Contoh: dr. Hendra, Sp.KJ"
                    required
                    type="text"
                    value={profileData.name}
                  />
                  <InputError className="mt-1" message={profileErrors.name} />
                </div>

                <div>
                  <label
                    className="mb-1 block text-xs font-semibold text-slate-700"
                    htmlFor="profile-email"
                  >
                    Alamat Email Kedinasan{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                    id="profile-email"
                    onChange={(e) => setProfileData("email", e.target.value)}
                    placeholder="nama@rsjtampan.riau.go.id"
                    required
                    type="email"
                    value={profileData.email}
                  />
                  <InputError className="mt-1" message={profileErrors.email} />
                </div>

                <div className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <span className="block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      NIP
                    </span>
                    <span className="font-mono font-semibold text-slate-800">
                      {authUser.nip || "Belum diisi"}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <span className="block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Jabatan / Unit Kerja
                    </span>
                    <span className="block truncate font-semibold text-slate-800">
                      {authUser.position || unitOrDivisionName || "-"}
                    </span>
                  </div>
                </div>
              </div>
            </form>
          ) : (
            <form
              className="space-y-4"
              id="password-modal-form"
              onSubmit={handlePasswordSubmit}
            >
              <div className="flex items-start gap-2.5 rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
                <Info
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                  strokeWidth={1.75}
                />
                <div>
                  <p className="font-semibold">Panduan Kata Sandi</p>
                  <p className="mt-0.5 text-[11px] text-teal-800">
                    Gunakan minimal 8 karakter. Tekan ikon mata di sisi kanan
                    kolom untuk memeriksa ketikan Anda.
                  </p>
                </div>
              </div>

              <div className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4">
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold text-slate-700"
                    htmlFor="current-password-input"
                  >
                    Kata Sandi Saat Ini <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      autoComplete="current-password"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-10 pl-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                      id="current-password-input"
                      onChange={(e) =>
                        setPasswordData("current_password", e.target.value)
                      }
                      placeholder="Masukkan kata sandi lama"
                      required
                      type={showCurrentPassword ? "text" : "password"}
                      value={passwordData.current_password}
                    />
                    <button
                      aria-label={
                        showCurrentPassword
                          ? "Sembunyikan sandi"
                          : "Lihat sandi"
                      }
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      onClick={() =>
                        setShowCurrentPassword(!showCurrentPassword)
                      }
                      tabIndex={-1}
                      type="button"
                    >
                      {showCurrentPassword ? (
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
                    message={passwordErrors.current_password}
                  />
                </div>

                <div>
                  <label
                    className="mb-1 block text-xs font-semibold text-slate-700"
                    htmlFor="new-password-input"
                  >
                    Kata Sandi Baru <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      autoComplete="new-password"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-10 pl-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                      id="new-password-input"
                      onChange={(e) =>
                        setPasswordData("password", e.target.value)
                      }
                      placeholder="Minimal 8 karakter baru"
                      required
                      type={showNewPassword ? "text" : "password"}
                      value={passwordData.password}
                    />
                    <button
                      aria-label={
                        showNewPassword ? "Sembunyikan sandi" : "Lihat sandi"
                      }
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      tabIndex={-1}
                      type="button"
                    >
                      {showNewPassword ? (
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
                    message={passwordErrors.password}
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      className="block text-xs font-semibold text-slate-700"
                      htmlFor="confirm-password-input"
                    >
                      Ulangi Kata Sandi Baru{" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    {passwordsMatch && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <Check
                          aria-hidden="true"
                          className="h-3 w-3"
                          strokeWidth={2}
                        />
                        Cocok
                      </span>
                    )}
                    {passwordsMismatch && (
                      <span className="text-[11px] font-medium text-amber-700">
                        Belum sama
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      autoComplete="new-password"
                      className={`h-9 w-full rounded-lg border bg-white pr-10 pl-3 text-sm text-slate-900 focus:ring-1 ${
                        passwordsMismatch
                          ? "border-amber-400 focus:border-amber-500 focus:ring-amber-500"
                          : "border-slate-200 focus:border-emerald-600 focus:ring-emerald-600"
                      }`}
                      id="confirm-password-input"
                      onChange={(e) =>
                        setPasswordData("password_confirmation", e.target.value)
                      }
                      placeholder="Ketik ulang kata sandi baru"
                      required
                      type={showConfirmPassword ? "text" : "password"}
                      value={passwordData.password_confirmation}
                    />
                    <button
                      aria-label={
                        showConfirmPassword
                          ? "Sembunyikan sandi"
                          : "Lihat sandi"
                      }
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      tabIndex={-1}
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
                    message={passwordErrors.password_confirmation}
                  />
                </div>
              </div>
            </form>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 bg-white px-6 py-3.5">
          <div className="flex items-center gap-3">
            <Button onClick={onClose} size="sm" variant="secondary">
              Batal
            </Button>
            <ProcessIndicator
              active={profileProcessing || passwordProcessing}
              phases={["Menyimpan perubahan"]}
            />
          </div>

          {activeTab === "profile" ? (
            <Button
              disabled={profileProcessing}
              form="profile-modal-form"
              size="sm"
              type="submit"
            >
              Simpan Profil
            </Button>
          ) : (
            <Button
              disabled={passwordProcessing}
              form="password-modal-form"
              size="sm"
              type="submit"
            >
              Perbarui Kata Sandi
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
