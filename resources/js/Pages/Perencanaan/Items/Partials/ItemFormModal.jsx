import { useForm } from "@inertiajs/react";
import { Check, ClipboardList, X } from "lucide-react";
import { useEffect, useState } from "react";
import Swal from "sweetalert2";
import InputError from "@/Components/InputError";
import Modal from "@/Components/Modal";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import { formatRupiah } from "@/lib/formatters";

const commonUnits = [
  "Unit",
  "Rim",
  "Box",
  "Pcs",
  "Pak",
  "Set",
  "Botol",
  "Roll",
  "Lembar",
  "Meter",
  "Kg",
  "Liter",
  "Lainnya",
];

export default function ItemFormModal({
  show = false,
  onClose = () => {},
  item = null,
  rbaAccounts = [],
  nextItemCode = "",
}) {
  const isEdit = Boolean(item?.id);
  const [isCustomUnit, setIsCustomUnit] = useState(false);
  const [customUnitValue, setCustomUnitValue] = useState("");

  const { data, setData, post, put, processing, errors, reset, clearErrors } =
    useForm({
      rba_account_id: "",
      item_code: "",
      name: "",
      unit_type: "Unit",
      standard_price: "",
      specification: "",
    });

  useEffect(() => {
    if (!show) {
      clearErrors();
      return;
    }

    if (item) {
      const hasPredefinedUnit = commonUnits
        .filter((u) => u !== "Lainnya")
        .includes(item.unit_type);
      if (hasPredefinedUnit) {
        setIsCustomUnit(false);
        setCustomUnitValue("");
      } else {
        setIsCustomUnit(true);
        setCustomUnitValue(item.unit_type || "");
      }
      setData({
        rba_account_id: item.rba_account_id || "",
        item_code: item.item_code || "",
        name: item.name || "",
        unit_type: item.unit_type || "",
        standard_price: item.standard_price || "",
        specification: item.specification || "",
      });
    } else {
      setIsCustomUnit(false);
      setCustomUnitValue("");
      setData({
        rba_account_id: rbaAccounts[0]?.id ? String(rbaAccounts[0].id) : "",
        item_code: nextItemCode || "",
        name: "",
        unit_type: "Unit",
        standard_price: "",
        specification: "",
      });
    }
    clearErrors();
  }, [show, item, nextItemCode, rbaAccounts]);

  const handleUnitTypeChange = (value) => {
    if (value === "Lainnya") {
      setIsCustomUnit(true);
      setData("unit_type", customUnitValue || "");
    } else {
      setIsCustomUnit(false);
      setData("unit_type", value);
    }
  };

  const handleCustomUnitChange = (value) => {
    setCustomUnitValue(value);
    setData("unit_type", value);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isEdit) {
      put(route("items.update", item.id), {
        preserveScroll: true,
        onSuccess: () => {
          Swal.fire({
            toast: true,
            position: "top-end",
            icon: "success",
            title: "Data barang berhasil diperbarui",
            showConfirmButton: false,
            timer: 2500,
            timerProgressBar: true,
          });
          onClose();
        },
      });
    } else {
      post(route("items.store"), {
        preserveScroll: true,
        onSuccess: () => {
          Swal.fire({
            toast: true,
            position: "top-end",
            icon: "success",
            title: "Barang baru berhasil ditambahkan ke katalog",
            showConfirmButton: false,
            timer: 2500,
            timerProgressBar: true,
          });
          reset();
          onClose();
        },
      });
    }
  };

  return (
    <Modal maxWidth="xl" onClose={onClose} show={show}>
      <div className="flex max-h-[90vh] flex-col overflow-hidden rounded-xl bg-white">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                {isEdit ? "Ubah Data Barang" : "Tambah Barang Katalog"}
              </h2>
              <Badge tone="emerald">
                {isEdit ? "Mode Edit" : "Master Standar"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Lengkapi spesifikasi, satuan ukur, dan harga acuan standar
              pengadaan RSJ Tampan.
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
          className="flex-1 space-y-4 overflow-y-auto p-6"
          onSubmit={handleSubmit}
        >
          {isEdit && item?.source === "USULAN_UNIT" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <ClipboardList
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                strokeWidth={1.75}
              />
              <div className="space-y-0.5">
                <p className="font-semibold text-amber-950">
                  Barang dari Usulan Unit Pengusul (Baru)
                </p>
                <p className="text-[11px] leading-relaxed text-amber-800">
                  Diusulkan oleh:{" "}
                  <strong className="font-semibold">
                    {item.origin_unit?.name || "Unit Kerja"}
                  </strong>
                  . Anda dapat mengesahkan (Sah) atau menolak (Tidak Sah) di
                  tabel Usulan Unit Baru.
                </p>
              </div>
            </div>
          )}

          {isEdit &&
            item?.price_status === "PENDING" &&
            item?.pending_price !== null && (
              <div className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50 p-3.5 text-xs text-teal-900">
                <ClipboardList
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-600"
                  strokeWidth={1.75}
                />
                <div className="space-y-0.5">
                  <p className="font-semibold text-teal-950">
                    Usulan Pembaruan Harga oleh Unit Kerja
                  </p>
                  <p className="text-[11px] leading-relaxed text-teal-800">
                    Unit{" "}
                    <strong>
                      {item.price_origin_unit?.name || "Unit Kerja"}
                    </strong>{" "}
                    mengusulkan perubahan dari{" "}
                    <span className="font-mono line-through">
                      {formatRupiah(item.standard_price)}
                    </span>{" "}
                    menjadi{" "}
                    <strong className="font-mono text-teal-900">
                      {formatRupiah(item.pending_price)}
                    </strong>
                    .
                  </p>
                </div>
              </div>
            )}

          <div>
            <label
              className="mb-1 block text-xs font-medium text-slate-700"
              htmlFor="rba_account_id"
            >
              Pos Rekening Belanja RBA <span className="text-rose-600">*</span>
            </label>
            <select
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="rba_account_id"
              onChange={(e) => setData("rba_account_id", e.target.value)}
              value={data.rba_account_id}
            >
              <option disabled value="">
                Pilih Pos Rekening Belanja RBA
              </option>
              {rbaAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  [{account.account_code}] {account.account_name}
                </option>
              ))}
            </select>
            <InputError className="mt-1" message={errors.rba_account_id} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  className="block text-xs font-medium text-slate-700"
                  htmlFor="item_code"
                >
                  Kode Barang <span className="text-rose-600">*</span>
                </label>
                {!isEdit && <Badge tone="teal">Auto</Badge>}
              </div>
              <input
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-sm font-semibold text-slate-900 uppercase focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                id="item_code"
                onChange={(e) =>
                  setData("item_code", e.target.value.toUpperCase())
                }
                placeholder="ITM-0001"
                type="text"
                value={data.item_code}
              />
              <InputError className="mt-1" message={errors.item_code} />
            </div>

            <div>
              <label
                className="mb-1 block text-xs font-medium text-slate-700"
                htmlFor="unit_type_select"
              >
                Satuan Ukur <span className="text-rose-600">*</span>
              </label>
              <select
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                id="unit_type_select"
                onChange={(e) => handleUnitTypeChange(e.target.value)}
                value={isCustomUnit ? "Lainnya" : data.unit_type}
              >
                {commonUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>

              {isCustomUnit && (
                <input
                  className="mt-2 h-9 w-full rounded-lg border border-emerald-300 bg-emerald-50/40 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => handleCustomUnitChange(e.target.value)}
                  placeholder="Ketik satuan baru (misal: Dus, Galon)..."
                  type="text"
                  value={customUnitValue}
                />
              )}
              <InputError className="mt-1" message={errors.unit_type} />
            </div>
          </div>

          <div>
            <label
              className="mb-1 block text-xs font-medium text-slate-700"
              htmlFor="name"
            >
              Nama Barang <span className="text-rose-600">*</span>
            </label>
            <input
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="name"
              onChange={(e) => setData("name", e.target.value)}
              placeholder="Contoh: Kertas HVS Folio / F4 75gr PaperOne"
              type="text"
              value={data.name}
            />
            <InputError className="mt-1" message={errors.name} />
          </div>

          <div>
            <label
              className="mb-1 block text-xs font-medium text-slate-700"
              htmlFor="standard_price"
            >
              Harga Acuan Standar (SSH) <span className="text-rose-600">*</span>
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs font-semibold text-slate-400">
                Rp
              </span>
              <input
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-4 pl-9 font-mono text-sm font-semibold text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                id="standard_price"
                min="0"
                onChange={(e) => setData("standard_price", e.target.value)}
                placeholder="45000"
                step="0.01"
                type="number"
                value={data.standard_price}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
              <span>Harga standar per {data.unit_type || "unit"}</span>
              {Number(data.standard_price) > 0 && (
                <Badge tone="emerald">
                  {formatRupiah(data.standard_price)}
                </Badge>
              )}
            </div>
            <InputError className="mt-1" message={errors.standard_price} />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                className="block text-xs font-medium text-slate-700"
                htmlFor="specification"
              >
                Spesifikasi Teknis / Catatan
              </label>
              <span className="text-[11px] text-slate-400">Opsional</span>
            </div>
            <textarea
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              id="specification"
              onChange={(e) => setData("specification", e.target.value)}
              placeholder="Rincian merek, ukuran, tipe kemasan, atau catatan spesifikasi..."
              rows={2}
              value={data.specification}
            />
            <InputError className="mt-1" message={errors.specification} />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <ProcessIndicator
              active={processing}
              phases={["Menyimpan barang katalog"]}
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
                {isEdit ? "Simpan Perubahan" : "Simpan Barang"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
