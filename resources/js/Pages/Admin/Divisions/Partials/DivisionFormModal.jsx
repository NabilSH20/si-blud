import { useForm } from "@inertiajs/react";
import { Info, X } from "lucide-react";
import { useEffect, useState } from "react";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";

const DIVISION_STOPWORDS_REGEX =
  /\b(?:bidang|bagian|divisi|sub|unit|rsj|tampan|dan)\b/giu;
const WHITESPACE_REGEX = /\s+/u;

export default function DivisionFormModal({
  show = false,
  onClose = () => {},
  division = null,
}) {
  const isEdit = Boolean(division?.id);
  const [isCodeCustom, setIsCodeCustom] = useState(false);

  const { data, setData, post, put, processing, errors, reset, clearErrors } =
    useForm({
      division_code: "",
      name: "",
      group: "Pelayanan_Keperawatan",
    });

  const generateCode = (nameStr) => {
    if (!nameStr) {
      return "";
    }
    const cleaned = nameStr.replace(DIVISION_STOPWORDS_REGEX, "").trim();
    const words = cleaned.split(WHITESPACE_REGEX).filter(Boolean);
    if (words.length === 0) {
      return nameStr.trim().substring(0, 8).toUpperCase();
    }
    if (words.length === 1) {
      return words[0].substring(0, 10).toUpperCase();
    }
    const lastWord = words.at(-1);
    if (lastWord.length >= 3 && lastWord.length <= 8) {
      return lastWord.toUpperCase();
    }
    return words
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .substring(0, 8);
  };

  useEffect(() => {
    if (!show) {
      clearErrors();
      return;
    }

    if (division) {
      setData({
        division_code: division.division_code || "",
        name: division.name || "",
        group: division.group || "Pelayanan_Keperawatan",
      });
      setIsCodeCustom(true);
    } else {
      setData({
        division_code: "",
        name: "",
        group: "Pelayanan_Keperawatan",
      });
      setIsCodeCustom(false);
    }
    clearErrors();
  }, [show, division]);

  const handleNameChange = (e) => {
    const val = e.target.value;
    setData((prev) => {
      const next = { ...prev, name: val };
      if (!(isCodeCustom || isEdit)) {
        next.division_code = generateCode(val);
      }
      return next;
    });
  };

  const handleCodeChange = (e) => {
    setIsCodeCustom(true);
    setData("division_code", e.target.value.toUpperCase());
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (isEdit) {
      put(route("divisions.update", division.id), {
        preserveScroll: true,
        onSuccess: () => onClose(),
      });
    } else {
      post(route("divisions.store"), {
        preserveScroll: true,
        onSuccess: () => {
          reset();
          onClose();
        },
      });
    }
  };

  return (
    <Modal maxWidth="lg" onClose={onClose} show={show}>
      <div className="flex flex-col overflow-hidden rounded-xl bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isEdit ? "Ubah Bidang / Bagian" : "Tambah Bidang / Bagian"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Isi nama dan kode singkatan untuk struktur organisasi RSJ Tampan.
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

        <form className="space-y-4 p-6" onSubmit={handleSubmit}>
          <div>
            <label
              className="mb-1.5 block text-xs font-medium text-slate-700"
              htmlFor="division_name"
            >
              Nama Bidang / Bagian <span className="text-rose-600">*</span>
            </label>
            <input
              autoFocus
              className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="division_name"
              onChange={handleNameChange}
              placeholder="Contoh: Bidang Pelayanan Medik"
              required
              type="text"
              value={data.name}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Nama resmi bidang struktural atau bagian di RSJ Tampan.
            </p>
            <InputError className="mt-1.5" message={errors.name} />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                className="block text-xs font-medium text-slate-700"
                htmlFor="division_code"
              >
                Kode Bidang / Singkatan <span className="text-rose-600">*</span>
              </label>
              <span className="font-mono text-[11px] text-slate-400">
                Maks. 15 karakter
              </span>
            </div>
            <input
              className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 font-mono text-sm font-semibold tracking-wide text-emerald-800 uppercase placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="division_code"
              maxLength={15}
              onChange={handleCodeChange}
              placeholder="Contoh: MEDIK, RAWAT, PENUNJANG"
              required
              type="text"
              value={data.division_code}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Singkatan huruf kapital tanpa spasi sebagai prefiks penomoran
              usulan dan identitas berkas.
            </p>
            <InputError className="mt-1.5" message={errors.division_code} />
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-700">
              Kelompok Struktur Organisasi{" "}
              <span className="text-rose-600">*</span>
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  data.group === "Pelayanan_Keperawatan"
                    ? "border-emerald-600 bg-emerald-50/70 text-emerald-950"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
                onClick={() => setData("group", "Pelayanan_Keperawatan")}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full ${
                    data.group === "Pelayanan_Keperawatan"
                      ? "border-4 border-emerald-600 bg-white"
                      : "border border-slate-300 bg-white"
                  }`}
                />
                <div>
                  <span className="block text-xs font-semibold text-slate-900">
                    Pelayanan &amp; Keperawatan
                  </span>
                  <span className="mt-1 block text-[11px] leading-relaxed text-slate-500">
                    Rumpun pengusul pengadaan operasional (Medik, Keperawatan,
                    Penunjang).
                  </span>
                </div>
              </button>

              <button
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  data.group === "Umum_Kepegawaian"
                    ? "border-emerald-600 bg-emerald-50/70 text-emerald-950"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
                onClick={() => setData("group", "Umum_Kepegawaian")}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full ${
                    data.group === "Umum_Kepegawaian"
                      ? "border-4 border-emerald-600 bg-white"
                      : "border border-slate-300 bg-white"
                  }`}
                />
                <div>
                  <span className="block text-xs font-semibold text-slate-900">
                    Umum &amp; Keuangan
                  </span>
                  <span className="mt-1 block text-[11px] leading-relaxed text-slate-500">
                    Tata usaha, kepegawaian, perencanaan, dan pengelolaan
                    keuangan.
                  </span>
                </div>
              </button>
            </div>

            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
              <Info
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                strokeWidth={1.75}
              />
              <p className="text-[11px] leading-relaxed text-slate-600">
                Kelompok{" "}
                <span className="font-semibold text-slate-800">
                  Pelayanan &amp; Keperawatan
                </span>{" "}
                dipakai oleh staf Unit Pengusul, sedangkan{" "}
                <span className="font-semibold text-slate-800">
                  Umum &amp; Keuangan
                </span>{" "}
                dipakai oleh staf tata usaha dan verifikator.
              </p>
            </div>
            <InputError className="mt-1.5" message={errors.group} />
          </div>

          <div className="mt-6 flex items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
            <ProcessIndicator
              active={processing}
              phases={["Menyimpan bidang"]}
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
                {isEdit ? "Simpan Perubahan" : "Simpan Bidang"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
