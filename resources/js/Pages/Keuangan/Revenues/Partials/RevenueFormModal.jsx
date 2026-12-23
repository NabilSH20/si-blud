import { useForm } from "@inertiajs/react";
import { Check, Wallet, X } from "lucide-react";
import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import { formatRupiah } from "@/lib/formatters";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;")
    .replace(/'/gu, "&#39;");

export default function RevenueFormModal({
  show = false,
  onClose = () => {},
  grouped_sources = null,
  sources = [],
  default_date = "",
}) {
  const [selectedCategory, setSelectedCategory] = useState("");

  const { data, setData, post, processing, errors, reset, clearErrors } =
    useForm({
      source: "",
      amount: "",
      date: default_date || new Date().toISOString().split("T")[0],
      description: "",
    });

  useEffect(() => {
    if (show) {
      clearErrors();
      reset();
      setSelectedCategory("");
      setData({
        source: "",
        amount: "",
        date: default_date || new Date().toISOString().split("T")[0],
        description: "",
      });
    }
  }, [show, default_date]);

  useEffect(() => {
    if (selectedCategory && grouped_sources?.[selectedCategory]) {
      setData("source", grouped_sources[selectedCategory][0] || "");
    } else {
      setData("source", "");
    }
  }, [selectedCategory]);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!selectedCategory) {
      Swal.fire({
        icon: "warning",
        title: "Pilih Kategori Pendapatan",
        text: "Harap pilih kategori pendapatan terlebih dahulu.",
        confirmButtonColor: "#059669",
      });
      return;
    }

    if (!data.source) {
      Swal.fire({
        icon: "warning",
        title: "Pilih Sumber Pendapatan",
        text: "Harap pilih Pos Rekening / Sumber Layanan penerimaan kas.",
        confirmButtonColor: "#059669",
      });
      return;
    }

    if (!data.amount || Number(data.amount) <= 0) {
      Swal.fire({
        icon: "warning",
        title: "Nominal Tidak Valid",
        text: "Nominal penerimaan harus lebih dari 0 rupiah.",
        confirmButtonColor: "#059669",
      });
      return;
    }

    Swal.fire({
      title: "Catat Penerimaan Kas?",
      html: `
                <div class="text-left text-xs text-slate-600 space-y-1.5">
                    <p>Kategori: <b>${escapeHtml(selectedCategory)}</b></p>
                    <p>Pos Penerimaan: <b>${escapeHtml(data.source)}</b></p>
                    <p>Tanggal Transaksi: <b>${escapeHtml(data.date)}</b></p>
                    <p>Nominal Diterima: <b class="text-emerald-700 font-bold">${formatRupiah(data.amount)}</b></p>
                    ${data.description ? `<p class="italic text-slate-500">Ket: ${escapeHtml(data.description)}</p>` : ""}
                </div>
            `,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#059669",
      cancelButtonColor: "#64748b",
      confirmButtonText: "Ya, Catat Kas Masuk",
      cancelButtonText: "Batal",
    }).then((result) => {
      if (result.isConfirmed) {
        post(route("revenues.store"), {
          preserveScroll: true,
          onSuccess: (page) => {
            if (page?.props?.flash?.error) {
              return;
            }
            onClose();
            Swal.fire({
              icon: "success",
              title: "Penerimaan Berhasil Dicatat",
              text: `Kas masuk sebesar ${formatRupiah(data.amount)} telah dibukukan.`,
              timer: 2000,
              showConfirmButton: false,
              willClose: () => {
                const appEl = document.querySelector("#app");
                if (appEl && !document.querySelector('[role="dialog"]')) {
                  appEl.removeAttribute("data-previous-aria-hidden");
                }
              },
              didClose: () => {
                const appEl = document.querySelector("#app");
                if (appEl && !document.querySelector('[role="dialog"]')) {
                  appEl.removeAttribute("aria-hidden");
                  appEl.removeAttribute("inert");
                }
              },
            });
          },
        });
      }
    });
  };

  const availableSources =
    selectedCategory && grouped_sources
      ? grouped_sources[selectedCategory]
      : [];
  const totalSourcesCount = grouped_sources
    ? Object.values(grouped_sources).flat().length
    : sources?.length || 21;

  return (
    <Modal maxWidth="2xl" onClose={onClose} show={show}>
      <div className="flex flex-col bg-white">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Wallet
                aria-hidden="true"
                className="h-5 w-5"
                strokeWidth={1.75}
              />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pencatatan Penerimaan Pendapatan BLUD
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Penerimaan kas masuk dari {totalSourcesCount} pos layanan resmi
                RSJ Tampan.
              </p>
            </div>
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

        <form className="space-y-4 bg-slate-50/40 p-6" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1 block text-xs font-medium text-slate-700"
                htmlFor="revenue_category"
              >
                Kategori Pendapatan <span className="text-rose-600">*</span>
              </label>
              <select
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                id="revenue_category"
                onChange={(e) => setSelectedCategory(e.target.value)}
                required
                value={selectedCategory}
              >
                <option disabled value="">
                  Pilih Kategori...
                </option>
                {grouped_sources &&
                  Object.keys(grouped_sources).map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label
                className="mb-1 block text-xs font-medium text-slate-700"
                htmlFor="revenue_source"
              >
                Pos Rekening / Unit Layanan{" "}
                <span className="text-rose-600">*</span>
              </label>
              <select
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                disabled={!selectedCategory || availableSources.length === 0}
                id="revenue_source"
                onChange={(e) => setData("source", e.target.value)}
                required
                value={data.source}
              >
                <option disabled value="">
                  Pilih Unit Layanan...
                </option>
                {availableSources.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
              <InputError className="mt-1" message={errors.source} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1 block text-xs font-medium text-slate-700"
                htmlFor="revenue_date"
              >
                Tanggal Penerimaan Kas <span className="text-rose-600">*</span>
              </label>
              <input
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                id="revenue_date"
                onChange={(e) => setData("date", e.target.value)}
                required
                type="date"
                value={data.date}
              />
              <InputError className="mt-1" message={errors.date} />
            </div>

            <div>
              <label
                className="mb-1 block text-xs font-medium text-slate-700"
                htmlFor="revenue_amount"
              >
                Nominal Penerimaan (Rp) <span className="text-rose-600">*</span>
              </label>
              <input
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                id="revenue_amount"
                min="1"
                onChange={(e) => setData("amount", e.target.value)}
                placeholder="contoh: 5000000"
                required
                step="1"
                type="number"
                value={data.amount}
              />
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Format Rupiah:</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatRupiah(data.amount)}
                </span>
              </div>
              <InputError className="mt-1" message={errors.amount} />
            </div>
          </div>

          <div>
            <label
              className="mb-1 block text-xs font-medium text-slate-700"
              htmlFor="revenue_description"
            >
              Uraian / Keterangan Transaksi (Opsional)
            </label>
            <textarea
              className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="revenue_description"
              onChange={(e) => setData("description", e.target.value)}
              placeholder="Contoh: Penerimaan layanan rawat jalan poli jiwa shift pagi..."
              rows={2}
              value={data.description}
            />
            <InputError className="mt-1" message={errors.description} />
          </div>

          <div className="flex items-center justify-between gap-2.5 border-t border-slate-200 pt-3">
            <ProcessIndicator
              active={processing}
              phases={["Menyimpan penerimaan kas"]}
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
                <Check
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                Catat Kas Masuk
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
