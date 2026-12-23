import { AlertTriangle, Trash2, X } from "lucide-react";
import Modal from "@/Components/Modal";
import { Button } from "@/Components/ui/Button";

export default function DeleteConfirmationModal({
  show = false,
  onClose = () => {},
  onConfirm = () => {},
  title = "Konfirmasi Hapus Data",
  message = "",
  itemName = "",
  itemCode = "",
  details = null,
  confirmText = "Ya, Hapus Data",
  processing = false,
}) {
  return (
    <Modal maxWidth="md" onClose={onClose} show={show}>
      <div className="flex flex-col bg-white">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <Trash2
                aria-hidden="true"
                className="h-4 w-4"
                strokeWidth={1.75}
              />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Tindakan ini permanen dan tidak dapat dibatalkan
              </p>
            </div>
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

        <div className="space-y-4 px-6 py-5">
          <p className="text-sm leading-relaxed text-slate-600">
            {message ||
              "Apakah Anda yakin ingin menghapus data ini dari sistem?"}
          </p>

          {(itemName || itemCode || details) && (
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
              {itemCode && (
                <div className="flex items-center gap-2">
                  <span className="w-24 shrink-0 font-medium text-slate-500">
                    Kode / Nomor:
                  </span>
                  <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono font-semibold text-slate-900">
                    {itemCode}
                  </span>
                </div>
              )}
              {itemName && (
                <div className="flex items-start gap-2">
                  <span className="w-24 shrink-0 font-medium text-slate-500">
                    Nama / Uraian:
                  </span>
                  <span className="font-semibold text-slate-900">
                    {itemName}
                  </span>
                </div>
              )}
              {details}
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertTriangle
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
              strokeWidth={1.75}
            />
            <p>
              Pastikan data tidak memiliki relasi transaksi penting sebelum
              dihapus.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3.5">
          <Button
            disabled={processing}
            onClick={onClose}
            size="sm"
            variant="secondary"
          >
            Batalkan
          </Button>
          <Button
            disabled={processing}
            onClick={onConfirm}
            size="sm"
            variant="danger"
          >
            <Trash2
              aria-hidden="true"
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
            />
            <span>{processing ? "Menghapus..." : confirmText}</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
