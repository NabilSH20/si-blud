import { useForm } from "@inertiajs/react";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";

const UNIT_STOPWORDS_REGEX =
  /\b(?:instalasi|ruang|ruangan|poli|poliklinik|unit|bagian|bidang|seksi|subbag|rsj|tampan|dan)\b/giu;
const WHITESPACE_REGEX = /\s+/u;
const WHITESPACE_GLOBAL_REGEX = /\s+/gu;

export default function UnitFormModal({
  show = false,
  onClose = () => {},
  unit = null,
  divisions = [],
  defaultDivisionId = "",
}) {
  const isEdit = Boolean(unit?.id);
  const [isCodeCustom, setIsCodeCustom] = useState(false);

  const { data, setData, post, put, processing, errors, reset, clearErrors } =
    useForm({
      division_id: defaultDivisionId || "",
      unit_code: "",
      name: "",
      description: "",
    });

  const generateUnitCode = (nameStr) => {
    if (!nameStr) {
      return "";
    }
    const trimmed = nameStr.trim();
    const lower = trimmed.toLowerCase();

    const keywords = [
      ["gawat darurat", "IGD"],
      ["rawat jalan", "RAJAL"],
      ["rawat inap", "RANAP"],
      ["laboratorium", "LAB"],
      ["radiologi", "RADIOLOGI"],
      ["farmasi", "FARMASI"],
      ["rekam med", "REKAMMEDIS"],
      ["intensif", "ICU"],
      ["icu", "ICU"],
      ["gizi", "GIZI"],
      ["rehabilitasi", "REHAB"],
      ["fisioterapi", "FISIO"],
      ["keuangan", "KEU"],
      ["kepegawaian", "KEPEGAWAIAN"],
      ["perencanaan", "REN"],
      ["akuntansi", "AKUNTANSI"],
      ["logistik", "LOGISTIK"],
      ["gudang", "LOGISTIK"],
      ["sanitasi", "KESLING"],
      ["kesling", "KESLING"],
    ];
    for (const [needle, code] of keywords) {
      if (lower.includes(needle)) {
        return code;
      }
    }

    const cleaned = trimmed.replace(UNIT_STOPWORDS_REGEX, "").trim();
    const words = cleaned.split(WHITESPACE_REGEX).filter(Boolean);

    if (words.length === 0) {
      return trimmed
        .replace(WHITESPACE_GLOBAL_REGEX, "")
        .substring(0, 10)
        .toUpperCase();
    }
    const [firstWord] = words;
    if (words.length === 1) {
      return firstWord.substring(0, 10).toUpperCase();
    }
    if (firstWord.length >= 3 && firstWord.length <= 6) {
      return firstWord.toUpperCase();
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

    if (unit) {
      setData({
        division_id: unit.division_id ? String(unit.division_id) : "",
        unit_code: unit.unit_code || "",
        name: unit.name || "",
        description: unit.description || "",
      });
      setIsCodeCustom(true);
    } else {
      let initialDiv = "";
      if (defaultDivisionId) {
        initialDiv = String(defaultDivisionId);
      } else if (divisions[0]?.id) {
        initialDiv = String(divisions[0].id);
      }
      setData({
        division_id: initialDiv,
        unit_code: "",
        name: "",
        description: "",
      });
      setIsCodeCustom(false);
    }
    clearErrors();
  }, [show, unit, defaultDivisionId, divisions]);

  const handleNameChange = (e) => {
    const val = e.target.value;
    setData((prev) => {
      const next = { ...prev, name: val };
      if (!(isCodeCustom || isEdit)) {
        next.unit_code = generateUnitCode(val);
      }
      return next;
    });
  };

  const handleCodeChange = (e) => {
    setIsCodeCustom(true);
    setData("unit_code", e.target.value.toUpperCase());
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (isEdit) {
      put(route("units.update", unit.id), {
        preserveScroll: true,
        onSuccess: () => onClose(),
      });
    } else {
      post(route("units.store"), {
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
              {isEdit ? "Ubah Unit Kerja" : "Tambah Unit Kerja Baru"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih bidang pengampu dan tentukan nama unit kerja atau ruangan.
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
              htmlFor="unit_division_id"
            >
              Bidang / Bagian Induk <span className="text-rose-600">*</span>
            </label>
            <select
              className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="unit_division_id"
              onChange={(e) => setData("division_id", e.target.value)}
              required
              value={data.division_id}
            >
              <option value="">Pilih Bidang / Bagian Induk</option>
              {divisions.map((div) => (
                <option key={div.id} value={div.id}>
                  [{div.division_code}] {div.name}
                </option>
              ))}
            </select>
            <InputError className="mt-1.5" message={errors.division_id} />
          </div>

          <div>
            <label
              className="mb-1.5 block text-xs font-medium text-slate-700"
              htmlFor="unit_name"
            >
              Nama Unit / Instalasi <span className="text-rose-600">*</span>
            </label>
            <input
              autoFocus
              className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="unit_name"
              onChange={handleNameChange}
              placeholder="Contoh: Instalasi Gawat Darurat (IGD)"
              required
              type="text"
              value={data.name}
            />
            <InputError className="mt-1.5" message={errors.name} />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                className="block text-xs font-medium text-slate-700"
                htmlFor="unit_code"
              >
                Kode Unit / Singkatan <span className="text-rose-600">*</span>
              </label>
              <span className="font-mono text-[11px] text-slate-400">
                Maks. 20 karakter
              </span>
            </div>
            <input
              className="block h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 font-mono text-sm font-semibold tracking-wide text-emerald-800 uppercase placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="unit_code"
              maxLength={20}
              onChange={handleCodeChange}
              placeholder="Contoh: INST-IGD, INST-FARMASI"
              required
              type="text"
              value={data.unit_code}
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Kode unik tanpa spasi untuk pengelompokan usulan dan pelaporan
              barang.
            </p>
            <InputError className="mt-1.5" message={errors.unit_code} />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                className="block text-xs font-medium text-slate-700"
                htmlFor="unit_description"
              >
                Deskripsi / Keterangan
              </label>
              <span className="text-[11px] text-slate-400">Opsional</span>
            </div>
            <textarea
              className="block w-full resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="unit_description"
              onChange={(e) => setData("description", e.target.value)}
              placeholder="Catatan fungsi unit atau ruang lingkup layanan..."
              rows={2}
              value={data.description}
            />
            <InputError className="mt-1.5" message={errors.description} />
          </div>

          <div className="mt-6 flex items-center justify-between gap-2.5 border-t border-slate-100 pt-4">
            <ProcessIndicator
              active={processing}
              phases={["Menyimpan unit kerja"]}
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
                {isEdit ? "Simpan Perubahan" : "Simpan Unit Kerja"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
