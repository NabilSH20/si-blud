import { Head, useForm } from "@inertiajs/react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Mail,
  MessageSquare,
  RefreshCw,
  User,
  X,
} from "lucide-react";
import { useState } from "react";
import Checkbox from "@/Components/Checkbox";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import { Button } from "@/Components/ui/Button";
import GuestLayout from "@/Layouts/GuestLayout";

export default function Login({
  status,
  captchaSvg,
  fiscalYears = [],
  defaultYear = null,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [currentCaptchaSvg, setCurrentCaptchaSvg] = useState(captchaSvg);
  const [isRefreshingCaptcha, setIsRefreshingCaptcha] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const isForcedLogout =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("forced_logout") === "1";

  const hasFiscalYears = Array.isArray(fiscalYears) && fiscalYears.length > 0;
  const initialFiscalYear = hasFiscalYears
    ? fiscalYears.some((fy) => fy.year === defaultYear)
      ? defaultYear
      : fiscalYears[0].year
    : "";

  const { data, setData, post, processing, errors, reset } = useForm({
    fiscal_year: initialFiscalYear,
    email: "",
    password: "",
    captcha: "",
    remember: false,
  });

  const handleRefreshCaptcha = async () => {
    try {
      setIsRefreshingCaptcha(true);
      const response = await fetch(route("captcha.refresh"));
      const json = await response.json();
      if (json.captchaSvg) {
        setCurrentCaptchaSvg(json.captchaSvg);
        setData("captcha", "");
      }
    } catch (err) {
      console.error("Gagal memperbarui captcha:", err);
    } finally {
      setIsRefreshingCaptcha(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();

    post(route("login"), {
      onFinish: () => reset("password"),
      onError: () => {
        handleRefreshCaptcha();
      },
    });
  };

  return (
    <GuestLayout wide={false}>
      <Head title="Masuk - SI-BLUD RS Jiwa Tampan" />

      <div className="w-full rounded-xl border border-slate-200/80 bg-white p-6 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.1)] sm:p-8 [@media(max-height:500px)]:p-5">
        <div className="mb-6 text-center [@media(max-height:500px)]:mb-4">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Masuk ke SI-BLUD
          </h1>
        </div>

        {isForcedLogout && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              strokeWidth={1.75}
            />
            <span>
              Sesi Anda telah dihentikan oleh Super Admin. Silakan masuk kembali
              untuk melanjutkan.
            </span>
          </div>
        )}

        {status && (
          <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-emerald-600"
              strokeWidth={1.75}
            />
            <span>{status}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={submit}>
          {/* Tahun Anggaran */}
          <div>
            <label
              className="mb-1.5 block text-xs font-semibold text-slate-700"
              htmlFor="fiscal_year"
            >
              Tahun Anggaran Akses
            </label>
            <div className="relative">
              <select
                className={`block h-10 w-full appearance-none rounded-lg border border-slate-200 [background-image:none] bg-none pr-9 pl-3 text-sm font-medium transition-colors ${
                  hasFiscalYears
                    ? "bg-slate-50/70 text-slate-900 focus:border-emerald-600 focus:bg-white focus:ring-1 focus:ring-emerald-600"
                    : "cursor-not-allowed bg-slate-100 text-slate-400"
                }`}
                disabled={!hasFiscalYears}
                id="fiscal_year"
                name="fiscal_year"
                onChange={(e) => setData("fiscal_year", e.target.value)}
                value={data.fiscal_year}
              >
                {hasFiscalYears ? (
                  fiscalYears.map((fy) => (
                    <option key={fy.year} value={fy.year}>
                      {fy.year}
                    </option>
                  ))
                ) : (
                  <option value="">Tidak ada tahun anggaran aktif</option>
                )}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
            </div>
            {!hasFiscalYears && (
              <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                Belum ada Tahun Anggaran aktif di sistem. Hubungi Administrator
                untuk mengonfigurasi.
              </p>
            )}
            <InputError className="mt-1.5" message={errors.fiscal_year} />
          </div>

          {/* NIP / NIK */}
          <div>
            <label
              className="mb-1.5 block text-xs font-semibold text-slate-700"
              htmlFor="email"
            >
              NIP atau NIK Pegawai
            </label>
            <div className="relative">
              <input
                autoComplete="username"
                autoFocus
                className="block h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-10 pl-3 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:ring-1 focus:ring-emerald-600"
                id="email"
                name="email"
                onChange={(e) => setData("email", e.target.value)}
                placeholder="Masukkan NIP (18 digit) atau NIK (16 digit)"
                type="text"
                value={data.email}
              />
              <User
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.75}
              />
            </div>
            <InputError className="mt-1.5" message={errors.email} />
          </div>

          {/* Password */}
          <div>
            <label
              className="mb-1.5 block text-xs font-semibold text-slate-700"
              htmlFor="password"
            >
              Kata sandi
            </label>
            <div className="relative">
              <input
                autoComplete="current-password"
                className="block h-10 w-full rounded-lg border border-slate-200 bg-slate-50/70 pr-10 pl-3 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:ring-1 focus:ring-emerald-600"
                id="password"
                name="password"
                onChange={(e) => setData("password", e.target.value)}
                placeholder="Masukkan kata sandi"
                type={showPassword ? "text" : "password"}
                value={data.password}
              />
              <button
                aria-label={
                  showPassword
                    ? "Sembunyikan kata sandi"
                    : "Tampilkan kata sandi"
                }
                className="absolute top-0 right-0 flex h-10 w-10 items-center justify-center text-slate-400 transition-colors hover:text-slate-700"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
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
            <InputError className="mt-1.5" message={errors.password} />
          </div>

          {/* Captcha */}
          <div>
            <label
              className="mb-1.5 block text-xs font-semibold text-slate-700"
              htmlFor="captcha"
            >
              Captcha
            </label>
            <div className="flex items-center gap-2">
              <input
                className="block h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm font-semibold tracking-wider text-slate-900 uppercase placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 placeholder:normal-case focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                id="captcha"
                maxLength={6}
                name="captcha"
                onChange={(e) =>
                  setData("captcha", e.target.value.toUpperCase())
                }
                placeholder="Kode captcha"
                type="text"
                value={data.captcha}
              />

              <div
                className="flex h-10 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 select-none"
                // biome-ignore lint/security/noDangerouslySetInnerHtml: Server-generated SVG captcha
                dangerouslySetInnerHTML={{
                  __html: currentCaptchaSvg || "",
                }}
              />

              <button
                aria-label="Ganti kode captcha"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-emerald-700 disabled:opacity-50"
                disabled={isRefreshingCaptcha}
                onClick={handleRefreshCaptcha}
                title="Ganti kode captcha"
                type="button"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`h-4 w-4 ${
                    isRefreshingCaptcha ? "animate-spin text-emerald-600" : ""
                  }`}
                  strokeWidth={1.75}
                />
              </button>
            </div>
            <InputError className="mt-1.5" message={errors.captcha} />
          </div>

          {/* Remember & Forgot Hint */}
          <div className="flex flex-col justify-between gap-1.5 pt-0.5 text-xs sm:flex-row sm:items-center">
            <label className="flex cursor-pointer items-center gap-2 text-slate-600 select-none hover:text-slate-900">
              <Checkbox
                checked={data.remember}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                name="remember"
                onChange={(e) => setData("remember", e.target.checked)}
              />
              <span>Ingat saya</span>
            </label>
            <span className="text-[11px] text-slate-500">
              Lupa sandi? Hubungi IT SIM-RS.
            </span>
          </div>

          <div className="pt-1">
            <Button
              className="h-10 w-full font-semibold"
              disabled={processing}
              type="submit"
            >
              {processing ? (
                <>
                  <RefreshCw
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin"
                    strokeWidth={1.75}
                  />
                  <span>Memproses...</span>
                </>
              ) : (
                <span>Masuk</span>
              )}
            </Button>
          </div>

          <div className="pt-2 text-center text-xs text-slate-500">
            <span>Butuh bantuan? </span>
            <button
              className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
              onClick={() => setShowHelpModal(true)}
              type="button"
            >
              Kirim aduan
            </button>
          </div>
        </form>
      </div>

      {/* Help Modal */}
      <Modal
        maxWidth="md"
        onClose={() => setShowHelpModal(false)}
        show={showHelpModal}
      >
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <HelpCircle
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Layanan Bantuan & Aduan
                </h2>
                <p className="text-[11px] text-slate-500">
                  Sistem Informasi BLUD (SI-BLUD) RS Jiwa Tampan
                </p>
              </div>
            </div>
            <button
              aria-label="Tutup dialog bantuan"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setShowHelpModal(false)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="space-y-3 text-xs text-slate-600">
            <p className="leading-relaxed">
              Jika Anda mengalami kendala masuk akun, lupa kata sandi, atau
              membutuhkan akses unit kerja baru, hubungi tim Helpdesk IT RSJ
              Tampan melalui saluran resmi berikut:
            </p>

            <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <MessageSquare
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.75}
                  />
                </div>
                <div>
                  <span className="block font-semibold text-slate-900">
                    WhatsApp Helpdesk IT
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">
                    +62 857-6785-8151 (Jam Kerja)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 border-t border-slate-200 pt-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <Mail
                    aria-hidden="true"
                    className="h-4 w-4"
                    strokeWidth={1.75}
                  />
                </div>
                <div>
                  <span className="block font-semibold text-slate-900">
                    Email Layanan Kedinasan
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">
                    it.rsjtampan@riau.go.id
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3 text-[11px] text-slate-600">
              <strong className="font-semibold text-slate-800">
                Jam Operasional:
              </strong>{" "}
              Senin - Jumat, pukul 08.00 - 16.00 WIB. Sub Bagian Perencanaan &
              IT, Lantai 2 Gedung Administrasi RSJ Tampan.
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <Button
              onClick={() => setShowHelpModal(false)}
              size="sm"
              variant="secondary"
            >
              Tutup
            </Button>
            <a
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
              href="https://wa.me/6285767858151?text=Halo%20Tim%20IT%20RSJ%20Tampan,%20saya%20membutuhkan%20bantuan%20terkait%20akun%20SI-BLUD"
              rel="noopener noreferrer"
              target="_blank"
            >
              <span>Hubungi via WhatsApp</span>
              <ExternalLink
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
            </a>
          </div>
        </div>
      </Modal>
    </GuestLayout>
  );
}
