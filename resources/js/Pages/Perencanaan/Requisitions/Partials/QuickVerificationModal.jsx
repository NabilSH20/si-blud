import { router } from "@inertiajs/react";
import { AlertTriangle, Check, FileText, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import Modal from "@/Components/Modal";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import ValidationSegmentedToggle from "@/Components/ValidationSegmentedToggle";
import { formatDate, formatRupiah } from "@/lib/formatters";

const getDetailFlags = (d) => {
  const isNewItem = Boolean(d.is_new_item || d.item?.source === "USULAN_UNIT");
  const basePrice =
    d.original_unit_price !== null && d.original_unit_price !== undefined
      ? Number(d.original_unit_price)
      : d.item
        ? Number(d.item.standard_price || 0)
        : null;
  const isPriceUpdated = Boolean(
    d.is_price_updated ||
      (!isNewItem &&
        basePrice !== null &&
        Math.abs(Number(d.unit_price || 0) - basePrice) > 0.001)
  );
  return { isNewItem, basePrice, isPriceUpdated };
};

export default function QuickVerificationModal({
  show = false,
  onClose = () => {},
  requisition = null,
  bludCashSummary = null,
}) {
  const [itemsState, setItemsState] = useState([]);
  const [notesPerencanaan, setNotesPerencanaan] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showRejectConfirmation, setShowRejectConfirmation] = useState(false);

  const details =
    requisition?.requisition_details || requisition?.requisitionDetails || [];

  useEffect(() => {
    if (!(show && requisition)) {
      setItemsState([]);
      setNotesPerencanaan("");
      setShowRejectConfirmation(false);
      return;
    }

    const initialItems = details.map((d) => {
      const { isNewItem, isPriceUpdated } = getDetailFlags(d);
      const itemValidation = isNewItem
        ? d.item_validation_status === "SAH" || d.item?.source === "STANDAR"
          ? "SAH"
          : d.item_validation_status === "TIDAK_SAH" ||
              d.item?.source === "DITOLAK"
            ? "TIDAK_SAH"
            : "PENDING"
        : null;
      const priceValidation = isPriceUpdated
        ? d.price_validation_status === "SAH"
          ? "SAH"
          : d.price_validation_status === "TIDAK_SAH"
            ? "TIDAK_SAH"
            : "PENDING"
        : null;

      return {
        id: d.id,
        quantity_approved:
          itemValidation === "TIDAK_SAH"
            ? 0
            : d.quantity_approved !== null && d.quantity_approved !== undefined
              ? Number(d.quantity_approved)
              : Number(d.quantity_requested || 0),
        item_validation_status: itemValidation,
        price_validation_status: priceValidation,
      };
    });

    setItemsState(initialItems);
    setNotesPerencanaan(requisition.notes_perencanaan || "");
    setShowRejectConfirmation(false);
  }, [show, requisition]);

  const updateQuantityApproved = (idx, val) => {
    const parsed = val === "" ? 0 : Math.max(0, Number.parseInt(val, 10) || 0);
    setItemsState((prev) => {
      const next = [...prev];
      if (!next[idx]) {
        return next;
      }
      next[idx] = { ...next[idx], quantity_approved: parsed };
      return next;
    });
  };

  const updateItemValidation = (idx, nextValidation, requestedQty) => {
    setItemsState((prev) => {
      const next = [...prev];
      if (!next[idx]) {
        return next;
      }
      next[idx] = {
        ...next[idx],
        item_validation_status: nextValidation,
        quantity_approved:
          nextValidation === "TIDAK_SAH"
            ? 0
            : next[idx].quantity_approved > 0
              ? next[idx].quantity_approved
              : Number(requestedQty || 1),
      };
      return next;
    });
  };

  const updatePriceValidation = (idx, nextValidation, requestedQty) => {
    setItemsState((prev) => {
      const next = [...prev];
      if (!next[idx]) {
        return next;
      }
      next[idx] = {
        ...next[idx],
        price_validation_status: nextValidation,
        quantity_approved:
          nextValidation === "SAH" &&
          Number(next[idx].quantity_approved || 0) === 0
            ? Number(requestedQty || 1)
            : next[idx].quantity_approved,
      };
      return next;
    });
  };

  // 1-Click: Sah Semua Sesuai Usulan (100%)
  const handleApproveAll = () => {
    setItemsState((prev) =>
      details.map((d, idx) => {
        const { isNewItem, isPriceUpdated } = getDetailFlags(d);
        return {
          ...prev[idx],
          id: d.id,
          item_validation_status: isNewItem ? "SAH" : null,
          price_validation_status: isPriceUpdated ? "SAH" : null,
          quantity_approved: Number(d.quantity_requested || 0),
        };
      })
    );
  };

  // 1-Click: Reset ke 0
  const handleResetAll = () => {
    setItemsState((prev) =>
      details.map((d, idx) => {
        const { isNewItem, isPriceUpdated } = getDetailFlags(d);
        return {
          ...prev[idx],
          id: d.id,
          item_validation_status: isNewItem ? "PENDING" : null,
          price_validation_status: isPriceUpdated ? "PENDING" : null,
          quantity_approved: 0,
        };
      })
    );
  };

  const resolveEffectiveUnitPrice = (d, itemState) => {
    const { basePrice, isPriceUpdated } = getDetailFlags(d);
    if (
      isPriceUpdated &&
      itemState?.price_validation_status === "TIDAK_SAH" &&
      basePrice !== null
    ) {
      return basePrice;
    }
    return Number(d.unit_price || 0);
  };

  // Calculate live totals
  const { totalRequestedQty, totalApprovedQty, totalEstimatedApproved } =
    useMemo(() => {
      let reqQty = 0;
      let appQty = 0;
      let totalVal = 0;

      details.forEach((d, idx) => {
        const state = itemsState[idx];
        const requested = Number(d.quantity_requested || 0);
        const approved =
          state?.item_validation_status === "TIDAK_SAH"
            ? 0
            : Number(state?.quantity_approved || 0);
        const unitPrice = resolveEffectiveUnitPrice(d, state);

        reqQty += requested;
        appQty += approved;
        totalVal += approved * unitPrice;
      });

      return {
        totalRequestedQty: reqQty,
        totalApprovedQty: appQty,
        totalEstimatedApproved: totalVal,
      };
    }, [details, itemsState]);

  const isAnyItemExceedingSSH = useMemo(
    () =>
      details.some((d, idx) => {
        const state = itemsState[idx];
        const approved =
          state?.item_validation_status === "TIDAK_SAH"
            ? 0
            : Number(state?.quantity_approved || 0);
        if (approved <= 0) {
          return false;
        }
        const { basePrice, isPriceUpdated } = getDetailFlags(d);
        if (isPriceUpdated && state?.price_validation_status === "TIDAK_SAH") {
          return false;
        }
        const effectivePrice = resolveEffectiveUnitPrice(d, state);
        const standardRef =
          basePrice === null ? Number(d.item?.standard_price || 0) : basePrice;
        return d.item && effectivePrice > standardRef;
      }),
    [details, itemsState]
  );

  const availableBludCash = bludCashSummary
    ? Number(bludCashSummary.available_blud_cash || 0)
    : null;
  const remainingCashAfter =
    availableBludCash === null
      ? null
      : availableBludCash - totalEstimatedApproved;
  const isExceedingBludCash = Boolean(
    availableBludCash !== null &&
      totalEstimatedApproved > 0 &&
      totalEstimatedApproved > availableBludCash
  );
  const requiresMandatoryNotes = isAnyItemExceedingSSH || isExceedingBludCash;

  // Handle Verification Submission (Frictionless / Direct with Toast)
  const handleSubmitApprove = (e) => {
    e.preventDefault();
    if (!requisition) {
      return;
    }

    const hasUnvalidatedPending = itemsState.some((it) => {
      if (Number(it.quantity_approved || 0) <= 0) {
        return false;
      }
      return (
        it.item_validation_status === "PENDING" ||
        it.price_validation_status === "PENDING"
      );
    });

    if (hasUnvalidatedPending) {
      Swal.fire({
        icon: "warning",
        title: "Validasi Belum Lengkap",
        text: 'Masih ada barang baru atau pembaruan harga yang belum dipilih Sah / Tidak Sah. Pilih per baris atau klik tombol "Sah Semua".',
      });
      return;
    }

    if (requiresMandatoryNotes && !notesPerencanaan.trim()) {
      Swal.fire({
        icon: "warning",
        title: "Catatan Pengesahan Wajib Diisi",
        text: isExceedingBludCash
          ? "Nilai pengesahan melebihi sisa Dana Kas BLUD yang sudah masuk saat ini. Mohon isi catatan alasan pengesahan."
          : "Terdapat pengajuan yang melebihi SSH. Mohon isi catatan pengesahan.",
      });
      return;
    }

    setIsSubmitting(true);
    router.put(
      route("perencanaan.requisitions.update", requisition.id),
      {
        status: "Disetujui",
        notes_perencanaan: notesPerencanaan,
        enforce_cash_note: true,
        items: itemsState,
      },
      {
        preserveScroll: true,
        onSuccess: () => {
          setIsSubmitting(false);
          Swal.fire({
            toast: true,
            position: "top-end",
            icon: "success",
            title: "Usulan belanja berhasil disahkan (ACC Final)",
            showConfirmButton: false,
            timer: 2500,
            timerProgressBar: true,
          });
          onClose();
        },
        onError: (err) => {
          setIsSubmitting(false);
          const msg =
            err?.rba_account_id ||
            err?.notes_perencanaan ||
            err?.status ||
            Object.values(err || {})[0];
          if (msg) {
            Swal.fire({
              icon: "warning",
              title: "Validasi Gagal",
              text: String(msg),
            });
          }
        },
      }
    );
  };

  // Handle Reject Submission
  const handleConfirmReject = () => {
    if (!requisition) {
      return;
    }

    setIsSubmitting(true);
    router.put(
      route("perencanaan.requisitions.update", requisition.id),
      {
        status: "Ditolak",
        notes_perencanaan:
          notesPerencanaan ||
          "Pengajuan dinyatakan tidak sah pada verifikasi Perencanaan.",
        items: itemsState,
      },
      {
        preserveScroll: true,
        onSuccess: () => {
          setIsSubmitting(false);
          Swal.fire({
            toast: true,
            position: "top-end",
            icon: "info",
            title: "Usulan belanja ditolak",
            showConfirmButton: false,
            timer: 2500,
            timerProgressBar: true,
          });
          onClose();
        },
        onError: (err) => {
          setIsSubmitting(false);
          const msg =
            err?.status ||
            err?.notes_perencanaan ||
            Object.values(err || {})[0];
          if (msg) {
            Swal.fire({
              icon: "warning",
              title: "Gagal Menolak Usulan",
              text: String(msg),
            });
          }
        },
      }
    );
  };

  if (!requisition) {
    return null;
  }

  const unitName =
    requisition.unit?.name || requisition.division?.name || "Unit Pengusul";
  const fiscalYear =
    requisition.budget_year ||
    requisition.fiscal_year ||
    new Date().getFullYear();

  return (
    <Modal maxWidth="6xl" onClose={onClose} show={show}>
      <div className="flex max-h-[92vh] flex-col bg-slate-50/50">
        {/* Header Modal (White, Clean) */}
        <div className="flex shrink-0 items-start justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <FileText
                aria-hidden="true"
                className="h-5 w-5"
                strokeWidth={1.75}
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold tracking-tight text-slate-900">
                  Verifikasi Usulan Belanja
                </h2>
                <Badge className="font-mono font-semibold" tone="emerald">
                  {requisition.requisition_number}
                </Badge>
                <Badge tone="slate">TA {fiscalYear}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {unitName} &bull; Sub Kegiatan:{" "}
                {requisition.sub_kegiatan || "Pelayanan BLUD"}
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

        {/* 2. Body Content (Scrollable) */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* SECTION 1: Identitas Dokumen Pengajuan */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 bg-white px-6 py-3.5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">
                  1
                </span>
                <h3 className="text-xs font-bold tracking-widest text-slate-900 uppercase">
                  Identitas Dokumen Pengajuan
                </h3>
              </div>
              <Badge
                tone={
                  requisition.jenis_belanja === "Modal"
                    ? "teal"
                    : requisition.jenis_belanja === "Campuran"
                      ? "slate"
                      : "emerald"
                }
              >
                Belanja {requisition.jenis_belanja || "Operasi"} BLUD
              </Badge>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Pos Rekening Belanja RBA
                </span>
                <p className="text-xs font-bold text-slate-900 sm:text-sm">
                  {requisition.rba_account
                    ? `[${requisition.rba_account.account_code}] ${requisition.rba_account.account_name}`
                    : "Belum Terhubung"}
                </p>
              </div>
              <div className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Unit & Bidang Pengusul
                </span>
                <p className="text-xs font-bold text-slate-900 sm:text-sm">
                  {unitName}
                </p>
                {requisition.division?.name && requisition.unit?.name && (
                  <p className="text-[11px] text-slate-500">
                    {requisition.division.name}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Tanggal & No. Nota Dinas
                </span>
                <p className="text-xs font-bold text-slate-900">
                  {formatDate(
                    requisition.submission_date || requisition.created_at
                  )}
                </p>
                <p className="text-[11px] text-slate-500">
                  Nota:{" "}
                  <strong className="text-slate-700">
                    {requisition.nomor_surat_unit || "-"}
                  </strong>
                </p>
              </div>
              <div className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Sub Kegiatan RS
                </span>
                <p className="text-xs leading-snug font-semibold text-slate-800">
                  {requisition.sub_kegiatan || "Pelayanan BLUD"}
                </p>
              </div>
              {requisition.urgency_reason && (
                <div className="space-y-1 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 sm:col-span-2 lg:col-span-4">
                  <span className="block text-[11px] font-semibold text-slate-500">
                    Catatan / Alasan Kebutuhan Belanja Unit
                  </span>
                  <p className="text-xs leading-relaxed font-medium whitespace-pre-line text-slate-700">
                    {requisition.urgency_reason}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 2: Rincian Barang & Input Kuantitas */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-700">
                  2
                </span>
                <div>
                  <h3 className="text-xs font-bold tracking-widest text-slate-900 uppercase">
                    Rincian Barang Yang Diusulkan
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Sahkan barang baru / pembaruan harga serta sesuaikan volume
                    pengadaan
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-800 shadow-sm transition hover:bg-teal-100 active:scale-95"
                  onClick={handleApproveAll}
                  title="Sahkan seluruh kuantitas dan validasi barang/harga sesuai permintaan unit"
                  type="button"
                >
                  <Check size={15} /> <span>Sah Semua</span>
                </button>
                <button
                  className="inline-flex cursor-pointer items-center rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-95"
                  onClick={handleResetAll}
                  title="Reset seluruh volume disahkan menjadi 0 dan status validasi"
                  type="button"
                >
                  Reset (0)
                </button>
              </div>
            </div>

            <div className="overflow-x-auto bg-white">
              <table className="min-w-full divide-y divide-slate-100 text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                  <tr>
                    <th className="w-10 px-3 py-3 text-center">No</th>
                    <th className="min-w-[180px] px-4 py-3 text-center">
                      Nama Barang & Spesifikasi
                    </th>
                    <th className="w-20 px-3 py-3 text-center">Satuan</th>
                    <th className="w-36 px-3 py-3 text-center">Harga Satuan</th>
                    <th className="w-44 px-3 py-3 text-center">
                      Validasi Usulan
                    </th>
                    <th className="w-20 px-3 py-3 text-center">Diminta</th>
                    <th className="w-36 border-x border-teal-200 bg-teal-50/70 px-3 py-3 text-center text-teal-950">
                      Disahkan *
                    </th>
                    <th className="w-32 px-4 py-3 text-center">
                      Subtotal Disahkan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {details.map((detail, idx) => {
                    const itemState = itemsState[idx];
                    const { isNewItem, basePrice, isPriceUpdated } =
                      getDetailFlags(detail);
                    const itemCode =
                      detail.item?.item_code ||
                      (detail.item_id
                        ? `ITM-${String(detail.item_id).padStart(4, "0")}`
                        : "ITM-BARU");
                    const itemName =
                      detail.item?.name || detail.item_name || "-";
                    const itemSpec =
                      detail.item?.specification || detail.specification;
                    const itemUnit =
                      detail.unit_type || detail.item?.unit_type || "Unit";
                    const effectivePrice = resolveEffectiveUnitPrice(
                      detail,
                      itemState
                    );
                    const isRejectedItem =
                      itemState?.item_validation_status === "TIDAK_SAH";
                    const currentApproved = isRejectedItem
                      ? 0
                      : (itemState?.quantity_approved ??
                        detail.quantity_requested);
                    const subtotalApproved =
                      effectivePrice * Number(currentApproved || 0);
                    const standardRefPrice =
                      basePrice === null
                        ? Number(detail.item?.standard_price || 0)
                        : basePrice;

                    return (
                      <tr
                        className={`transition ${isRejectedItem ? "bg-rose-50/40" : "hover:bg-slate-50/60"}`}
                        key={detail.id || idx}
                      >
                        <td className="px-3 py-3.5 text-center font-semibold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                              {itemCode}
                            </span>
                            <p className="font-bold text-slate-900">
                              {itemName}
                            </p>
                            {isNewItem && <Badge tone="amber">Baru</Badge>}
                            {isPriceUpdated && (
                              <Badge tone="teal">Harga Diperbarui</Badge>
                            )}
                          </div>
                          {itemSpec && (
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                              {itemSpec}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-center font-medium text-slate-600">
                          {itemUnit}
                        </td>
                        <td className="px-3 py-3.5 text-right whitespace-nowrap">
                          <div
                            className={
                              detail.item && effectivePrice > standardRefPrice
                                ? "font-mono font-bold text-rose-600"
                                : "font-mono font-bold text-slate-700"
                            }
                          >
                            {formatRupiah(effectivePrice)}
                          </div>
                          {isPriceUpdated && basePrice !== null ? (
                            <div className="mt-0.5 text-[10px] text-slate-500">
                              Awal:{" "}
                              <span className="font-mono line-through">
                                {formatRupiah(basePrice)}
                              </span>{" "}
                              &rarr; Usulan:{" "}
                              <span className="font-mono font-bold text-sky-700">
                                {formatRupiah(detail.unit_price)}
                              </span>
                            </div>
                          ) : (
                            detail.item && (
                              <div className="mt-0.5 text-[10px] text-slate-400">
                                SSH:{" "}
                                {formatRupiah(detail.item.standard_price || 0)}
                              </div>
                            )
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-center whitespace-nowrap">
                          {isNewItem ? (
                            <div className="flex flex-col items-center gap-1">
                              <ValidationSegmentedToggle
                                onChange={(next) =>
                                  updateItemValidation(
                                    idx,
                                    next,
                                    detail.quantity_requested
                                  )
                                }
                                value={itemState?.item_validation_status}
                              />
                              <span
                                className={`text-[10px] font-semibold ${
                                  itemState?.item_validation_status === "SAH"
                                    ? "text-teal-700"
                                    : itemState?.item_validation_status ===
                                        "TIDAK_SAH"
                                      ? "text-rose-600"
                                      : "text-amber-700"
                                }`}
                              >
                                {itemState?.item_validation_status === "SAH"
                                  ? "Disahkan ke Standar RS"
                                  : itemState?.item_validation_status ===
                                      "TIDAK_SAH"
                                    ? "Ditolak (Tidak Sah)"
                                    : "Pilih Sah / Tidak Sah"}
                              </span>
                            </div>
                          ) : isPriceUpdated ? (
                            <div className="flex flex-col items-center gap-1">
                              <ValidationSegmentedToggle
                                onChange={(next) =>
                                  updatePriceValidation(
                                    idx,
                                    next,
                                    detail.quantity_requested
                                  )
                                }
                                sahLabel="Sah Harga"
                                value={itemState?.price_validation_status}
                              />
                              <span
                                className={`text-[10px] font-semibold ${
                                  itemState?.price_validation_status === "SAH"
                                    ? "text-teal-700"
                                    : itemState?.price_validation_status ===
                                        "TIDAK_SAH"
                                      ? "text-rose-600"
                                      : "text-sky-700"
                                }`}
                              >
                                {itemState?.price_validation_status === "SAH"
                                  ? "Harga Baru Disahkan"
                                  : itemState?.price_validation_status ===
                                      "TIDAK_SAH"
                                    ? "Pakai Harga Awal"
                                    : "Pilih Sah / Tidak Sah"}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-[10px] font-bold text-teal-800">
                              &#10003; Standar RS
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 text-center font-bold text-slate-700">
                          {detail.quantity_requested}
                        </td>
                        <td className="border-x border-teal-200 bg-teal-50/40 px-3 py-2 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-300 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={isRejectedItem}
                              onClick={() =>
                                updateQuantityApproved(
                                  idx,
                                  Math.max(0, currentApproved - 1)
                                )
                              }
                              type="button"
                            >
                              &minus;
                            </button>
                            <input
                              className="w-14 [appearance:textfield] rounded border border-slate-300 bg-white px-1 py-1.5 text-center text-xs font-bold text-slate-900 shadow-inner transition focus:border-teal-500 focus:bg-white focus:ring-teal-500 disabled:bg-slate-100 disabled:text-slate-400 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                              disabled={isRejectedItem}
                              min="0"
                              onChange={(e) =>
                                updateQuantityApproved(idx, e.target.value)
                              }
                              type="number"
                              value={
                                currentApproved === 0 &&
                                itemState?.quantity_approved === 0
                                  ? "0"
                                  : currentApproved || ""
                              }
                            />
                            <button
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-slate-300 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={isRejectedItem}
                              onClick={() =>
                                updateQuantityApproved(idx, currentApproved + 1)
                              }
                              type="button"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold whitespace-nowrap text-teal-800">
                          {formatRupiah(subtotalApproved)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Baris Ringkasan Bawah Tabel */}
            <div className="flex flex-col items-start justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-6 py-4 sm:flex-row sm:items-center">
              <span className="text-xs text-slate-600">
                Total Volume Disahkan:{" "}
                <strong className="font-bold text-slate-900">
                  {totalApprovedQty} Unit
                </strong>{" "}
                <span className="text-slate-400">
                  (dari {totalRequestedQty} diminta)
                </span>
              </span>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">
                  Total Nilai Disahkan:
                </span>
                <span className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1 font-mono text-sm font-bold text-teal-800 sm:text-base">
                  {formatRupiah(totalEstimatedApproved)}
                </span>
              </div>
            </div>
          </div>

          {/* Indikator Ketersediaan Dana Kas BLUD Riil */}
          {bludCashSummary && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                isExceedingBludCash
                  ? "border-amber-300 bg-amber-50/80 text-amber-950"
                  : "border-emerald-200 bg-emerald-50/60 text-emerald-950"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">
                  Ketersediaan Dana Kas BLUD (T.A. {bludCashSummary.fiscal_year}
                  )
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  Sisa Kas: {formatRupiah(availableBludCash)} &rarr; Setelah
                  ACC: {formatRupiah(remainingCashAfter)}
                </span>
              </div>
              {isExceedingBludCash && (
                <p className="mt-1 text-[11px] font-semibold text-amber-900">
                  Perhatian: Nilai pengesahan melampaui kas BLUD terkumpul saat
                  ini. Pengesahan tetap dapat dilanjutkan selama pagu RBA cukup,
                  dengan wajib mencantumkan catatan alasan.
                </p>
              )}
            </div>
          )}

          {/* Catatan / Rekomendasi Perencanaan */}
          <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            {isAnyItemExceedingSSH && (
              <div className="mb-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <div className="shrink-0 text-amber-500">
                  <AlertTriangle
                    className="mr-1 inline text-amber-500"
                    size={18}
                  />
                </div>
                <div className="text-[11px] leading-tight text-amber-900">
                  Terdapat usulan dengan harga melebihi Standar Satuan Harga
                  (SSH). Anda diwajibkan untuk mengisi{" "}
                  <strong>Catatan Pengesahan</strong>.
                </div>
              </div>
            )}

            <label
              className="block text-xs font-semibold text-slate-700"
              htmlFor="modal_notes_perencanaan"
            >
              Catatan / Rekomendasi Telaah Perencanaan{" "}
              {requiresMandatoryNotes ? (
                <span className="font-bold text-rose-500">* (Wajib)</span>
              ) : (
                <span className="font-normal text-slate-400">(Opsional)</span>
              )}
            </label>
            <textarea
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 shadow-sm transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
              id="modal_notes_perencanaan"
              onChange={(e) => setNotesPerencanaan(e.target.value)}
              placeholder="Tuliskan catatan telaah atau arahan teknis untuk unit kerja pengusul..."
              rows={2}
              value={notesPerencanaan}
            />
          </div>

          {/* Konfirmasi Penolakan Inline jika tombol Tolak diklik */}
          {showRejectConfirmation && (
            <div className="animate-fade-in space-y-2 rounded-xl border border-rose-200 bg-rose-50/80 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                <span>
                  <AlertTriangle
                    className="mr-1 inline text-amber-500"
                    size={18}
                  />
                </span>
                <span>Konfirmasi Penolakan Usulan Belanja</span>
              </div>
              <p className="text-xs text-rose-700">
                Berkas usulan belanja ini akan ditutup dengan status{" "}
                <strong>Ditolak</strong>. Pastikan Anda telah menuliskan alasan
                penolakan pada kolom catatan di atas.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  className="cursor-pointer rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-rose-700"
                  disabled={isSubmitting}
                  onClick={handleConfirmReject}
                  type="button"
                >
                  {isSubmitting ? "Menolak..." : "Ya, Tetap Tolak Usulan"}
                </button>
                <button
                  className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  onClick={() => setShowRejectConfirmation(false)}
                  type="button"
                >
                  Batal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 3. Footer Modal Actions */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-6 py-4">
          <Button
            disabled={isSubmitting}
            onClick={() => setShowRejectConfirmation(!showRejectConfirmation)}
            size="md"
            type="button"
            variant="dangerOutline"
          >
            Tolak Pengajuan
          </Button>

          <div className="flex items-center gap-2">
            <ProcessIndicator
              active={isSubmitting}
              phases={["Memproses verifikasi"]}
            />
            <Button
              disabled={isSubmitting}
              onClick={onClose}
              size="md"
              type="button"
              variant="secondary"
            >
              Batal
            </Button>

            <Button
              disabled={isSubmitting}
              onClick={handleSubmitApprove}
              size="md"
              type="button"
              variant="primary"
            >
              <Check
                aria-hidden="true"
                className="h-4 w-4"
                strokeWidth={1.75}
              />
              <span>Sahkan Pengajuan (ACC Final)</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
