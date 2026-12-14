import AuditTrailTimeline from '@/Components/AuditTrailTimeline';
import ValidationSegmentedToggle from '@/Components/ValidationSegmentedToggle';
import PerencanaanLayout from '@/Layouts/PerencanaanLayout';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';

import { Check, AlertTriangle } from 'lucide-react';

const formatRupiah = (value) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(Number(value || 0));

const formatTanggal = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(date);
};

const getStatusBadge = (status) => {
    switch (status) {
        case 'Pending_Perencanaan':
            return {
                label: 'Menunggu Telaah Perencanaan',
                desc: 'Pengajuan ini memerlukan pemeriksaan spesifikasi barang, kesesuaian SSH, dan ketersediaan pagu rekening belanja RBA.',
                bg: 'bg-amber-50 text-amber-900 border-amber-200',
                dot: 'bg-amber-500',
            };
        case 'Disetujui':
            return {
                label: 'Disetujui (ACC Final)',
                desc: 'Pengajuan telah disahkan oleh Bagian Perencanaan, memotong pagu rekening belanja RBA, dan sah direalisasikan.',
                bg: 'bg-emerald-50 text-emerald-900 border-emerald-200',
                dot: 'bg-emerald-600',
            };
        case 'Ditolak':
            return {
                label: 'Ditolak',
                desc: 'Pengajuan telah ditolak pada tahap verifikasi.',
                bg: 'bg-rose-50 text-rose-900 border-rose-200',
                dot: 'bg-rose-500',
            };
        default:
            return {
                label: status || 'Pending',
                desc: 'Status dalam proses.',
                bg: 'bg-slate-50 text-slate-800 border-slate-200',
                dot: 'bg-slate-500',
            };
    }
};

const getDetailFlags = (d) => {
    const isNewItem = Boolean(d.is_new_item || d.item?.source === 'USULAN_UNIT');
    const basePrice =
        d.original_unit_price !== null && d.original_unit_price !== undefined
            ? Number(d.original_unit_price)
            : (d.item ? Number(d.item.standard_price || 0) : null);
    const isPriceUpdated = Boolean(
        d.is_price_updated ||
            (!isNewItem && basePrice !== null && Math.abs(Number(d.unit_price || 0) - basePrice) > 0.001)
    );
    return { isNewItem, basePrice, isPriceUpdated };
};

const mapDetailToFormItem = (d) => {
    const { isNewItem, isPriceUpdated } = getDetailFlags(d);
    const itemValidation = isNewItem
        ? (d.item_validation_status === 'SAH' || d.item?.source === 'STANDAR'
            ? 'SAH'
            : (d.item_validation_status === 'TIDAK_SAH' || d.item?.source === 'DITOLAK'
                ? 'TIDAK_SAH'
                : 'PENDING'))
        : null;
    const priceValidation = isPriceUpdated
        ? (d.price_validation_status === 'SAH'
            ? 'SAH'
            : (d.price_validation_status === 'TIDAK_SAH'
                ? 'TIDAK_SAH'
                : 'PENDING'))
        : null;

    return {
        id: d.id,
        quantity_approved:
            itemValidation === 'TIDAK_SAH'
                ? 0
                : d.quantity_approved !== null && d.quantity_approved !== undefined
                ? Number(d.quantity_approved)
                : Number(d.quantity_requested || 0),
        item_validation_status: itemValidation,
        price_validation_status: priceValidation,
    };
};

export default function Show({ requisition, rbaList = [], bludCashSummary = null }) {
    const statusInfo = getStatusBadge(requisition.status);
    const details = requisition.requisition_details || requisition.requisitionDetails || [];
    const isPending = requisition.status === 'Pending_Perencanaan';
    const [showRejectConfirmation, setShowRejectConfirmation] = useState(false);

    // Filter akun efektif (rekening daun, atau rekening detail level >= 5 yang sub-anaknya berpagu 0)
    const leafAccounts = useMemo(() => {
        return rbaList.filter((acc) => {
            const children = rbaList.filter(
                (other) => other.account_code !== acc.account_code && other.parent_code === acc.account_code
            );
            const hasDescendant = rbaList.some(
                (other) => other.account_code !== acc.account_code && other.account_code.startsWith(acc.account_code + '.')
            );
            if (!hasDescendant) return true;
            const hasAllocatedChild = children.some((c) => Number(c.total_budget || c.available_budget || c.remaining_budget || 0) > 0);
            if (hasAllocatedChild) return false;
            return Number(acc.total_budget || acc.available_budget || acc.remaining_budget || 0) > 0 || acc.account_code.split('.').length >= 5;
        });
    }, [rbaList]);

    // Initialize form state
    const { data, setData, put, processing, errors, transform } = useForm({
        status: 'Disetujui',
        rba_account_id: requisition.rba_account_id || '',
        notes_perencanaan: requisition.notes_perencanaan || '',
        enforce_cash_note: true,
        items: details.map(mapDetailToFormItem),
    });

    // Sync if requisition updates
    useEffect(() => {
        if (requisition) {
            setData((prev) => ({
                ...prev,
                rba_account_id: requisition.rba_account_id || (leafAccounts[0]?.id ? String(leafAccounts[0].id) : ''),
                notes_perencanaan: requisition.notes_perencanaan || '',
                items: details.map(mapDetailToFormItem),
            }));
        }
    }, [requisition]);

    const updateApprovedQty = (index, value) => {
        const parsed = value === '' ? 0 : Math.max(0, parseInt(value, 10) || 0);
        const newItems = [...data.items];
        if (!newItems[index]) return;
        newItems[index] = {
            ...newItems[index],
            quantity_approved: parsed,
        };
        setData('items', newItems);
    };

    const updateItemValidation = (index, nextStatus, requestedQty) => {
        const newItems = [...data.items];
        if (!newItems[index]) return;
        newItems[index] = {
            ...newItems[index],
            item_validation_status: nextStatus,
            quantity_approved:
                nextStatus === 'TIDAK_SAH'
                    ? 0
                    : (newItems[index].quantity_approved > 0 ? newItems[index].quantity_approved : Number(requestedQty || 1)),
        };
        setData('items', newItems);
    };

    const updatePriceValidation = (index, nextStatus, requestedQty) => {
        const newItems = [...data.items];
        if (!newItems[index]) return;
        newItems[index] = {
            ...newItems[index],
            price_validation_status: nextStatus,
            quantity_approved:
                nextStatus === 'SAH' && Number(newItems[index].quantity_approved || 0) === 0
                    ? Number(requestedQty || 1)
                    : newItems[index].quantity_approved,
        };
        setData('items', newItems);
    };

    // 1-Click: Sah Semua Sesuai Usulan
    const handleApproveAll = () => {
        setData(
            'items',
            details.map((d, idx) => {
                const { isNewItem, isPriceUpdated } = getDetailFlags(d);
                return {
                    ...data.items[idx],
                    id: d.id,
                    item_validation_status: isNewItem ? 'SAH' : null,
                    price_validation_status: isPriceUpdated ? 'SAH' : null,
                    quantity_approved: Number(d.quantity_requested || 0),
                };
            })
        );
    };

    // 1-Click: Reset ke 0
    const handleResetAll = () => {
        setData(
            'items',
            details.map((d, idx) => {
                const { isNewItem, isPriceUpdated } = getDetailFlags(d);
                return {
                    ...data.items[idx],
                    id: d.id,
                    item_validation_status: isNewItem ? 'PENDING' : null,
                    price_validation_status: isPriceUpdated ? 'PENDING' : null,
                    quantity_approved: 0,
                };
            })
        );
    };

    const resolveEffectiveUnitPrice = (d, formItem) => {
        const { basePrice, isPriceUpdated } = getDetailFlags(d);
        if (isPending && isPriceUpdated && formItem?.price_validation_status === 'TIDAK_SAH' && basePrice !== null) {
            return basePrice;
        }
        return Number(d.unit_price || 0);
    };

    // Live Totals calculation
    const { totalRequestedQty, totalApprovedQty, totalEstimatedApproved } = useMemo(() => {
        let reqQty = 0;
        let appQty = 0;
        let totalVal = 0;

        details.forEach((d, idx) => {
            const formItem = data.items[idx];
            const requested = Number(d.quantity_requested || 0);
            const approved = isPending
                ? (formItem?.item_validation_status === 'TIDAK_SAH' ? 0 : Number(formItem?.quantity_approved || 0))
                : Number(d.quantity_approved ?? d.quantity_requested ?? 0);
            const unitPrice = resolveEffectiveUnitPrice(d, formItem);

            reqQty += requested;
            appQty += approved;
            totalVal += approved * unitPrice;
        });

        return {
            totalRequestedQty: reqQty,
            totalApprovedQty: appQty,
            totalEstimatedApproved: totalVal,
        };
    }, [details, data.items, isPending]);

    const isAnyItemExceedingSSH = useMemo(() => {
        return details.some((d, idx) => {
            const formItem = data.items[idx];
            const approved = formItem?.item_validation_status === 'TIDAK_SAH' ? 0 : Number(formItem?.quantity_approved || 0);
            if (approved <= 0) return false;
            const { basePrice, isPriceUpdated } = getDetailFlags(d);
            if (isPriceUpdated && formItem?.price_validation_status === 'TIDAK_SAH') {
                return false;
            }
            const effectivePrice = resolveEffectiveUnitPrice(d, formItem);
            const standardRef = basePrice !== null ? basePrice : Number(d.item?.standard_price || 0);
            return d.item && effectivePrice > standardRef;
        });
    }, [details, data.items, isPending]);

    const availableBludCash = bludCashSummary ? Number(bludCashSummary.available_blud_cash || 0) : null;
    const remainingCashAfter = availableBludCash !== null ? availableBludCash - totalEstimatedApproved : null;
    const isExceedingBludCash = Boolean(
        availableBludCash !== null && totalEstimatedApproved > 0 && totalEstimatedApproved > availableBludCash
    );
    const requiresMandatoryNotes = isAnyItemExceedingSSH || isExceedingBludCash;

    // Handle Verification Submission (Frictionless Submission with Toast)
    const handleApprove = (e) => {
        e.preventDefault();

        const hasUnvalidatedPending = data.items.some((it) => {
            if (Number(it.quantity_approved || 0) <= 0) return false;
            return it.item_validation_status === 'PENDING' || it.price_validation_status === 'PENDING';
        });

        if (hasUnvalidatedPending) {
            Swal.fire({
                icon: 'warning',
                title: 'Validasi Belum Lengkap',
                text: 'Masih ada barang baru atau pembaruan harga yang belum dipilih Sah / Tidak Sah. Pilih per baris atau klik tombol "Sah Semua".',
            });
            return;
        }

        if (requiresMandatoryNotes && !data.notes_perencanaan.trim()) {
            Swal.fire({
                icon: 'warning',
                title: 'Catatan Pengesahan Wajib Diisi',
                text: isExceedingBludCash
                    ? 'Nilai pengesahan melebihi sisa Dana Kas BLUD yang sudah masuk saat ini. Mohon isi Catatan Pengesahan sebagai justifikasi.'
                    : 'Terdapat harga pengajuan yang melebihi Standar Satuan Harga (SSH). Mohon isi Catatan Pengesahan sebagai justifikasi.',
            });
            return;
        }

        transform((current) => ({
            ...current,
            status: 'Disetujui',
            notes_perencanaan: current.notes_perencanaan,
            enforce_cash_note: true,
            items: current.items,
            rba_account_id: current.rba_account_id || null,
        }));

        put(route('perencanaan.requisitions.update', requisition.id), {
            preserveScroll: true,
            onSuccess: () => {
                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: 'success',
                    title: 'Usulan belanja berhasil disahkan (ACC Final)',
                    showConfirmButton: false,
                    timer: 2500,
                    timerProgressBar: true,
                });
            },
            onError: (err) => {
                const msg =
                    err?.rba_account_id ||
                    err?.notes_perencanaan ||
                    err?.status ||
                    Object.values(err || {})[0];
                if (msg) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Validasi Gagal',
                        text: String(msg),
                    });
                }
            },
        });
    };

    // Handle Reject
    const handleConfirmReject = () => {
        transform((current) => ({
            ...current,
            status: 'Ditolak',
            notes_perencanaan:
                current.notes_perencanaan || 'Pengajuan dinyatakan tidak sah pada verifikasi Perencanaan.',
            items: current.items,
            rba_account_id: current.rba_account_id || null,
        }));

        put(route('perencanaan.requisitions.update', requisition.id), {
            preserveScroll: true,
            onSuccess: () => {
                setShowRejectConfirmation(false);
                Swal.fire({
                    toast: true,
                    position: 'top-end',
                    icon: 'info',
                    title: 'Usulan belanja ditolak',
                    showConfirmButton: false,
                    timer: 2500,
                    timerProgressBar: true,
                });
            },
            onError: (err) => {
                const msg = err?.status || err?.notes_perencanaan || Object.values(err || {})[0];
                if (msg) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Gagal Menolak Usulan',
                        text: String(msg),
                    });
                }
            },
        });
    };

    const unitName = requisition.unit?.name || requisition.division?.name || 'Unit Pengusul';
    const fiscalYear = requisition.budget_year || requisition.fiscal_year || new Date().getFullYear();
    const activeRbaAccount = rbaList.find((a) => String(a.id) === String(data.rba_account_id)) || requisition.rba_account;

    return (
        <PerencanaanLayout>
            <Head title={`Telaah Pengajuan ${requisition.requisition_number} - E-BLUD RSJ Tampan`} />

            <div className="mx-auto max-w-6xl space-y-6">
                {/* Header Back & Info */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <Link
                            href={route('perencanaan.requisitions.index')}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 transition mb-2"
                        >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                            </svg>
                            Kembali ke Daftar Verifikasi
                        </Link>
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                                {requisition.requisition_number}
                            </h2>
                            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold border ${statusInfo.bg}`}>
                                <span className={`h-2 w-2 rounded-full ${statusInfo.dot}`} />
                                {statusInfo.label}
                            </span>
                            <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                                TA {fiscalYear}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        {!isPending && (
                            <a
                                href={route('perencanaan.requisitions.print', requisition.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition cursor-pointer"
                            >
                                <svg className="h-4 w-4 text-slate-500" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.72 13.829c-.24-1.077-.32-2.14-.32-3.193 0-5.18 4.02-9.386 8.974-9.386 4.954 0 8.973 4.207 8.973 9.386 0 1.053-.08 2.116-.32 3.193M12 18v-4.5m0 0l-2.25 2.25M12 13.5l2.25 2.25M3.75 19.5h16.5" />
                                </svg>
                                Cetak Nota Dinas
                            </a>
                        )}
                    </div>
                </div>

                {/* Status Notice Card */}
                <div className={`rounded-xl border p-4 shadow-2xs ${statusInfo.bg}`}>
                    <div className="flex items-start gap-3">
                        <span className={`mt-0.5 h-2.5 w-2.5 rounded-full shrink-0 ${statusInfo.dot}`} />
                        <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider">{statusInfo.label}</h4>
                            <p className="mt-0.5 text-xs font-medium opacity-90 leading-relaxed">
                                {statusInfo.desc}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Banner Berkas Hasil Revisi & Pengajuan Ulang Unit */}
                {requisition.status === 'Pending_Perencanaan' && requisition.notes_perencanaan && (
                    <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 shadow-xs">
                        <div className="flex items-start gap-3">
                            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white text-xs font-black">
                                !
                            </span>
                            <div className="space-y-1.5 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-950">
                                        Berkas Hasil Revisi & Pengajuan Ulang Unit (Resubmitted)
                                    </h4>
                                    <span className="rounded-md bg-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-300">
                                        Perbaikan Unit
                                    </span>
                                </div>
                                <p className="text-xs text-amber-900 leading-relaxed">
                                    Dokumen usulan ini sebelumnya sempat ditolak/dikembalikan untuk perbaikan. Unit pengusul telah memperbarui rincian usulan belanja dan mengajukannya kembali untuk ditelaah ulang.
                                </p>
                                <div className="mt-2 rounded-xl bg-white/95 border border-amber-200 p-3 text-xs shadow-2xs">
                                    <span className="font-bold text-slate-800">Catatan Evaluasi / Arahan Penolakan Sebelumnya:</span>
                                    <p className="mt-1 italic text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-100">
                                        "{requisition.notes_perencanaan}"
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. Informasi Berkas Usulan (Divisi Style) */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                            Identitas Dokumen Usulan Belanja
                        </h3>
                        <span className="inline-flex items-center rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-800 border border-teal-200">
                            Dana BLUD RSJ Tampan
                        </span>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                        <div className="space-y-1">
                            <span className="text-slate-500 font-medium">Unit Kerja Pemohon</span>
                            <p className="font-bold text-slate-900 text-sm">
                                {unitName}
                            </p>
                            {requisition.division?.name && requisition.unit?.name && (
                                <p className="text-[11px] text-slate-500">
                                    Bidang: <span className="font-semibold text-slate-700">{requisition.division.name}</span>
                                </p>
                            )}
                        </div>

                        <div className="space-y-1">
                            <span className="text-slate-500 font-medium">Tanggal Pengajuan</span>
                            <p className="font-bold text-slate-900">
                                {formatTanggal(requisition.submission_date || requisition.created_at)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                                Tahun Anggaran: <span className="font-semibold text-teal-800">TA {fiscalYear}</span>
                            </p>
                        </div>

                        <div className="space-y-1">
                            <span className="text-slate-500 font-medium">PIC / Pengusul</span>
                            <p className="font-bold text-slate-900">
                                {requisition.user?.name || '-'}
                            </p>
                            <p className="text-[11px] text-slate-500">
                                NIP: {requisition.user?.nip || '-'}
                            </p>
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                            <span className="text-slate-500 font-medium">Klasifikasi Belanja</span>
                            <p className="font-semibold text-slate-900">
                                <span className="inline-flex items-center gap-1 font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 text-[11px]">
                                    Belanja {requisition.jenis_belanja || 'Operasi'} &bull; 100% BLUD
                                </span>
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                                Sumber: Pendapatan BLUD
                            </p>
                        </div>

                        <div className="space-y-1 sm:col-span-1">
                            <span className="text-slate-500 font-medium">Sub Kegiatan Rumah Sakit</span>
                            <p className="font-semibold text-slate-800 leading-snug">
                                {requisition.sub_kegiatan || 'Pelayanan dan Penunjang Pelayanan BLUD RS Jiwa Tampan'}
                            </p>
                        </div>
                    </div>

                    {/* Catatan Alasan Kebutuhan Belanja Unit */}
                    {requisition.urgency_reason && (
                        <div className="mt-4 pt-3 border-t border-slate-100 text-xs">
                            <span className="font-bold text-slate-700">Latar Belakang / Urgensi Kebutuhan:</span>
                            <p className="mt-1 text-slate-600 whitespace-pre-line leading-relaxed">
                                {requisition.urgency_reason}
                            </p>
                        </div>
                    )}
                </div>

                {/* 3. Form Telaah Perencanaan */}
                <form onSubmit={handleApprove} className="space-y-6">
                    {/* Pemetaan Rekening Anggaran RBA (Sederhana & Tanpa Dropdown Bertingkat Rumit) */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
                            <div>
                                <h2 className="text-xs sm:text-sm font-bold text-slate-900">
                                    Pemetaan Rekening Belanja RBA BLUD
                                </h2>
                                <p className="text-[11px] text-slate-500">
                                    {isPending
                                        ? 'Periksa atau sesuaikan rekening belanja definitif pembebanan anggaran ini.'
                                        : 'Kode rekening belanja RBA BLUD yang dibebankan pada usulan ini.'}
                                </p>
                            </div>

                            {activeRbaAccount && (
                                <div className="flex flex-col gap-2 items-start sm:items-end">
                                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-teal-800 bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200 self-start sm:self-auto">
                                        <span className="h-1.5 w-1.5 rounded-full bg-teal-600" />
                                        [{activeRbaAccount.account_code}] {activeRbaAccount.account_name}
                                    </span>
                                    {activeRbaAccount.remaining_budget !== null && activeRbaAccount.remaining_budget !== undefined && (
                                        <div className="flex flex-col sm:flex-row flex-wrap gap-2 mt-1 w-full sm:w-auto">
                                            <div className="text-[11px] bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center justify-between gap-4">
                                                <span className="text-slate-500 font-medium">Sisa Pagu Rekening:</span>
                                                <span className="font-mono font-bold text-slate-800">{formatRupiah(activeRbaAccount.remaining_budget)}</span>
                                            </div>
                                            {activeRbaAccount.committed_budget > 0 && (
                                                <div className="text-[11px] bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg flex items-center justify-between gap-4">
                                                    <span className="text-amber-700 font-medium">Komitmen (Diproses):</span>
                                                    <span className="font-mono font-bold text-amber-800">{formatRupiah(activeRbaAccount.committed_budget)}</span>
                                                </div>
                                            )}
                                            <div className={`text-[11px] border px-3 py-1.5 rounded-lg flex items-center justify-between gap-4 ${
                                                (activeRbaAccount.available_budget ?? activeRbaAccount.remaining_budget) - totalEstimatedApproved < 0 
                                                ? 'bg-rose-50 border-rose-300' 
                                                : 'bg-emerald-50 border-emerald-200'
                                            }`}>
                                                <span className={`${(activeRbaAccount.available_budget ?? activeRbaAccount.remaining_budget) - totalEstimatedApproved < 0 ? 'text-rose-700' : 'text-emerald-700'} font-medium`}>
                                                    Sisa Tersedia:
                                                </span>
                                                <span className={`font-mono font-bold ${(activeRbaAccount.available_budget ?? activeRbaAccount.remaining_budget) - totalEstimatedApproved < 0 ? 'text-rose-700' : 'text-emerald-800'}`}>
                                                    {formatRupiah((activeRbaAccount.available_budget ?? activeRbaAccount.remaining_budget) - totalEstimatedApproved)}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {isPending ? (
                            <div className="space-y-1">
                                <label
                                    className="block text-xs font-bold text-slate-700 mb-1"
                                >
                                    Pilih Rekening Definitif
                                </label>
                                <select
                                    value={data.rba_account_id}
                                    onChange={(e) => setData('rba_account_id', e.target.value)}
                                    className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 shadow-sm transition focus:border-teal-500 focus:ring-teal-500 focus:outline-none cursor-pointer"
                                >
                                    <option value="" disabled>-- Pilih Pos Rekening Belanja RBA --</option>
                                    {leafAccounts.map((acc) => (
                                        <option key={acc.id} value={acc.id}>
                                            [{acc.account_code}] {acc.account_name} &bull; Sisa Tersedia: {formatRupiah(acc.available_budget ?? acc.remaining_budget)}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-[11px] text-slate-400 mt-1.5 ml-1">
                                    Sistem secara otomatis menyaring hanya rekening definitif yang dapat dibebani alokasi anggaran RBA.
                                </p>
                                {errors.rba_account_id && (
                                    <p className="text-xs font-medium text-rose-600 mt-1">{errors.rba_account_id}</p>
                                )}
                            </div>
                        ) : (
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
                                Rekening belanja telah dikunci pada tahap verifikasi: <strong>[{activeRbaAccount?.account_code}] {activeRbaAccount?.account_name}</strong>
                            </div>
                        )}
                    </div>

                    {/* Tabel Rincian Barang & Kuantitas Disetujui */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
                        <div className="border-b border-slate-100 bg-slate-50/60 px-6 py-4 flex items-center justify-between">
                            <div>
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                                    Verifikasi Spesifikasi & Kuantitas Barang
                                </h3>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    Total Diminta: <strong className="text-slate-700">{totalRequestedQty} Unit</strong> &bull; Sesuaikan volume yang disahkan
                                </p>
                            </div>

                            {isPending && (
                                <div className="flex items-center gap-2 flex-wrap">
                                    <button
                                        type="button"
                                        onClick={handleApproveAll}
                                        className="inline-flex items-center gap-1 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 px-3.5 py-1.5 text-xs font-bold transition cursor-pointer active:scale-95 shadow-2xs"
                                        title="Sahkan seluruh kuantitas dan validasi barang/harga sesuai permintaan unit"
                                    >
                                        <Check size={15} /> <span>Sah Semua</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleResetAll}
                                        className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3.5 py-1.5 text-xs font-bold transition cursor-pointer active:scale-95 shadow-2xs"
                                        title="Reset seluruh volume disahkan menjadi 0 dan status validasi"
                                    >
                                        Reset (0)
                                    </button>
                                </div>
                            )}
                        </div>

                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-100">
                                <thead className="bg-slate-50/80 text-slate-600 uppercase tracking-wider text-[11px] font-bold">
                                    <tr>
                                        <th className="w-10 px-3 py-3 text-center">No</th>
                                        <th className="px-4 py-3 text-left min-w-[180px]">Nama Barang / Jasa</th>
                                        <th className="w-20 px-3 py-3 text-center">Satuan</th>
                                        <th className="w-36 px-3 py-3 text-right">Harga Satuan</th>
                                        <th className="w-44 px-3 py-3 text-center">Validasi Usulan</th>
                                        <th className="w-20 px-3 py-3 text-center">Diminta</th>
                                        <th className="w-36 px-3 py-3 text-center bg-teal-50/70 text-teal-950 border-x border-teal-200">
                                            Disahkan *
                                        </th>
                                        <th className="w-36 px-4 py-3 text-right">Subtotal Disahkan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 bg-white text-xs">
                                    {details.map((detail, idx) => {
                                        const formItem = data.items[idx];
                                        const { isNewItem, basePrice, isPriceUpdated } = getDetailFlags(detail);
                                        const isRejectedItem = isPending && formItem?.item_validation_status === 'TIDAK_SAH';
                                        const currentApproved = isPending
                                            ? (isRejectedItem ? 0 : formItem?.quantity_approved ?? detail.quantity_requested)
                                            : detail.quantity_approved ?? detail.quantity_requested;
                                        const effectivePrice = resolveEffectiveUnitPrice(detail, formItem);
                                        const subtotal = effectivePrice * Number(currentApproved || 0);
                                        const itemCode = detail.item?.item_code || (detail.item_id ? `ITM-${String(detail.item_id).padStart(4, '0')}` : 'ITM-BARU');
                                        const standardRefPrice = basePrice !== null ? basePrice : Number(detail.item?.standard_price || 0);

                                        return (
                                            <tr key={detail.id || idx} className={`transition ${isRejectedItem || (currentApproved === 0 && !isPending) ? 'bg-rose-50/50 opacity-80' : 'hover:bg-slate-50/50'}`}>
                                                <td className="whitespace-nowrap px-3 py-3 text-center text-slate-400 font-semibold">
                                                    #{idx + 1}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="font-mono text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                                            {itemCode}
                                                        </span>
                                                        <span className="font-semibold text-slate-900">
                                                            {detail.item?.name || detail.item_name || '-'}
                                                        </span>
                                                        {isNewItem && (
                                                            <span className="inline-flex items-center rounded bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-[10px] font-black text-amber-800 uppercase">
                                                                BARU
                                                            </span>
                                                        )}
                                                        {isPriceUpdated && (
                                                            <span className="inline-flex items-center rounded bg-sky-50 border border-sky-200 px-1.5 py-0.2 text-[10px] font-black text-sky-800 uppercase">
                                                                Harga Diperbarui
                                                            </span>
                                                        )}
                                                    </div>
                                                    {(detail.item?.specification || detail.specification) && (
                                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                                            {detail.item?.specification || detail.specification}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3 text-center text-slate-600">
                                                    {detail.unit_type || detail.item?.unit_type || 'Unit'}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3 text-right font-mono">
                                                    <div className={detail.item && effectivePrice > standardRefPrice ? 'text-rose-600 font-bold' : 'text-slate-700 font-semibold'}>
                                                        {formatRupiah(effectivePrice)}
                                                    </div>
                                                    {isPriceUpdated && basePrice !== null ? (
                                                        <div className="text-[10px] text-slate-500 mt-0.5 font-sans">
                                                            Awal: <span className="line-through font-mono">{formatRupiah(basePrice)}</span> &rarr; Usulan: <span className="font-mono font-bold text-sky-700">{formatRupiah(detail.unit_price)}</span>
                                                        </div>
                                                    ) : (
                                                        detail.item && (
                                                            <div className="text-[10px] text-slate-400 mt-0.5 font-sans">
                                                                SSH: {formatRupiah(detail.item.standard_price || 0)}
                                                            </div>
                                                        )
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3 text-center">
                                                    {isPending ? (
                                                        isNewItem ? (
                                                            <div className="flex flex-col items-center gap-1">
                                                                <ValidationSegmentedToggle
                                                                    value={formItem?.item_validation_status}
                                                                    onChange={(next) => updateItemValidation(idx, next, detail.quantity_requested)}
                                                                />
                                                                <span className={`text-[10px] font-semibold ${
                                                                    formItem?.item_validation_status === 'SAH'
                                                                        ? 'text-teal-700'
                                                                        : formItem?.item_validation_status === 'TIDAK_SAH'
                                                                        ? 'text-rose-600'
                                                                        : 'text-amber-700'
                                                                }`}>
                                                                    {formItem?.item_validation_status === 'SAH'
                                                                        ? 'Disahkan ke Standar RS'
                                                                        : formItem?.item_validation_status === 'TIDAK_SAH'
                                                                        ? 'Ditolak (Tidak Sah)'
                                                                        : 'Pilih Sah / Tidak Sah'}
                                                                </span>
                                                            </div>
                                                        ) : isPriceUpdated ? (
                                                            <div className="flex flex-col items-center gap-1">
                                                                <ValidationSegmentedToggle
                                                                    value={formItem?.price_validation_status}
                                                                    onChange={(next) => updatePriceValidation(idx, next, detail.quantity_requested)}
                                                                    sahLabel="Sah Harga"
                                                                />
                                                                <span className={`text-[10px] font-semibold ${
                                                                    formItem?.price_validation_status === 'SAH'
                                                                        ? 'text-teal-700'
                                                                        : formItem?.price_validation_status === 'TIDAK_SAH'
                                                                        ? 'text-rose-600'
                                                                        : 'text-sky-700'
                                                                }`}>
                                                                    {formItem?.price_validation_status === 'SAH'
                                                                        ? 'Harga Baru Disahkan'
                                                                        : formItem?.price_validation_status === 'TIDAK_SAH'
                                                                        ? 'Pakai Harga Awal'
                                                                        : 'Pilih Sah / Tidak Sah'}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-[10px] font-bold text-teal-800 border border-teal-200">
                                                                &#10003; Standar RS
                                                            </span>
                                                        )
                                                    ) : (
                                                        <div className="flex flex-col items-center gap-1">
                                                            {detail.item_validation_status === 'SAH' && (
                                                                <span className="inline-flex rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                                                    Barang Baru Sah
                                                                </span>
                                                            )}
                                                            {detail.item_validation_status === 'TIDAK_SAH' && (
                                                                <span className="inline-flex rounded bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                                                    Barang Tidak Sah
                                                                </span>
                                                            )}
                                                            {detail.price_validation_status === 'SAH' && (
                                                                <span className="inline-flex rounded bg-teal-50 border border-teal-200 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                                                                    Harga Baru Sah
                                                                </span>
                                                            )}
                                                            {detail.price_validation_status === 'TIDAK_SAH' && (
                                                                <span className="inline-flex rounded bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                                                    Pakai Harga Awal
                                                                </span>
                                                            )}
                                                            {!detail.item_validation_status && (!detail.price_validation_status || detail.price_validation_status === 'NONE') && (
                                                                <span className="text-[10px] text-slate-500 font-medium">Standar RS</span>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3 text-center font-bold text-slate-700">
                                                    {detail.quantity_requested}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-2 text-center bg-teal-50/40 border-x border-teal-200">
                                                    {isPending ? (
                                                        <div className="inline-flex items-center rounded-xl bg-white p-1 shadow-sm border border-teal-200/60 focus-within:ring-4 focus-within:ring-teal-500/10 focus-within:border-teal-500 transition-all">
                                                            <button
                                                                type="button"
                                                                disabled={isRejectedItem}
                                                                onClick={() => updateApprovedQty(idx, Math.max(0, Number(currentApproved) - 1))}
                                                                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer font-bold"
                                                            >
                                                                &minus;
                                                            </button>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                disabled={isRejectedItem}
                                                                value={isRejectedItem ? 0 : formItem?.quantity_approved ?? ''}
                                                                onChange={(e) => updateApprovedQty(idx, e.target.value)}
                                                                className="w-12 border-none bg-transparent px-1 py-1 text-center text-xs font-black text-teal-900 focus:outline-none focus:ring-0 disabled:text-slate-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                            />
                                                            <button
                                                                type="button"
                                                                disabled={isRejectedItem}
                                                                onClick={() => updateApprovedQty(idx, Number(currentApproved) + 1)}
                                                                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer font-bold"
                                                            >
                                                                +
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="font-bold text-xs text-teal-800">
                                                            {detail.quantity_approved ?? detail.quantity_requested}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-slate-900">
                                                    {formatRupiah(subtotal)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot className="border-t border-slate-200 bg-slate-50/70 font-bold text-xs">
                                    <tr>
                                        <td colSpan="5" className="px-5 py-3.5 text-right uppercase tracking-wider text-slate-600">
                                            Total Nilai Disahkan:
                                        </td>
                                        <td className="px-4 py-3.5 text-center text-slate-800">
                                            {totalRequestedQty}
                                        </td>
                                        <td className="px-4 py-3.5 text-center text-teal-800 bg-teal-50/70 border-x border-teal-200">
                                            {totalApprovedQty}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3.5 text-right text-sm font-bold text-teal-700">
                                            <div className="flex flex-col items-end gap-1">
                                                <span>{formatRupiah(totalEstimatedApproved)}</span>
                                                {activeRbaAccount && activeRbaAccount.remaining_budget !== null && (activeRbaAccount.remaining_budget - totalEstimatedApproved < 0) && (
                                                    <span className="text-[10px] font-bold text-rose-600 animate-pulse bg-rose-50 px-1.5 py-0.5 rounded">
                                                        <AlertTriangle size={18} className="inline mr-1 text-amber-500" /> Melebihi sisa pagu rekening!
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        {/* Catatan / Rekomendasi Tim Perencanaan */}
                        <div className="px-6 pb-6 pt-2">
                            <div className="border-t border-slate-100 pt-4 space-y-2.5">
                                {bludCashSummary && isPending && (
                                    <div className={`rounded-xl border p-3.5 text-xs ${
                                        isExceedingBludCash
                                            ? 'border-amber-300 bg-amber-50 text-amber-950'
                                            : 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                                    }`}>
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="font-bold">
                                                Ketersediaan Dana Kas BLUD (T.A. {bludCashSummary.fiscal_year})
                                            </span>
                                            <span className="font-mono font-black">
                                                Sisa Kas: {formatRupiah(availableBludCash)} &rarr; Setelah ACC: {formatRupiah(remainingCashAfter)}
                                            </span>
                                        </div>
                                        {isExceedingBludCash && (
                                            <p className="mt-1 text-[11px] font-semibold text-amber-900">
                                                Perhatian: Total ACC melampaui kas BLUD terkumpul saat ini. Pengesahan tetap dapat dilanjutkan selama pagu RBA mencukupi, dengan wajib mencantumkan catatan alasan di bawah.
                                            </p>
                                        )}
                                    </div>
                                )}
                                {isAnyItemExceedingSSH && (
                                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 mb-4 flex items-start gap-3">
                                        <div className="text-amber-500 mt-0.5 shrink-0">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                            </svg>
                                        </div>
                                        <div className="text-xs text-amber-900">
                                            <strong>Perhatian:</strong> Terdapat harga pengajuan yang melebihi Standar Satuan Harga (SSH). Anda diwajibkan untuk mengisi Catatan Pengesahan sebagai justifikasi.
                                        </div>
                                    </div>
                                )}
                                <label
                                    htmlFor="notes_perencanaan"
                                    className="block text-xs font-bold text-slate-700 mb-1"
                                >
                                    Catatan / Rekomendasi Tim Perencanaan {requiresMandatoryNotes ? <span className="text-rose-500 font-bold">* (Wajib)</span> : <span className="text-slate-400 font-normal">(Opsional)</span>}
                                </label>
                                {isPending ? (
                                    <textarea
                                        id="notes_perencanaan"
                                        rows={3}
                                        value={data.notes_perencanaan}
                                        onChange={(e) => setData('notes_perencanaan', e.target.value)}
                                        placeholder="Tuliskan catatan arahan teknis atau justifikasi pengesahan..."
                                        className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:ring-teal-500 focus:outline-none transition shadow-sm"
                                    />
                                ) : (
                                    <p className="text-xs font-medium text-slate-700 bg-slate-50 p-3 rounded-md border border-slate-200 leading-relaxed">
                                        {requisition.notes_perencanaan || 'Tidak ada catatan khusus dari Tim Perencanaan.'}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Konfirmasi Penolakan Inline jika tombol Tolak diklik */}
                    {showRejectConfirmation && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 space-y-2 animate-fade-in">
                            <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                                <span><AlertTriangle size={18} className="inline mr-1 text-amber-500" /></span>
                                <span>Konfirmasi Penolakan Usulan Belanja</span>
                            </div>
                            <p className="text-xs text-rose-700">
                                Berkas usulan belanja ini akan ditutup dengan status <strong>Ditolak</strong>. Pastikan Anda telah menuliskan alasan penolakan pada kolom catatan di atas.
                            </p>
                            <div className="flex items-center gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={handleConfirmReject}
                                    disabled={processing}
                                    className="rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                                >
                                    {processing ? 'Menolak...' : 'Ya, Tetap Tolak Usulan'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowRejectConfirmation(false)}
                                    className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                                >
                                    Batal
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Action Buttons Bar */}
                    <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-6 border-t border-slate-200 bg-white/90 backdrop-blur-md px-6 py-4 shadow-[0_-8px_20px_-10px_rgba(0,0,0,0.1)]">
                        {isPending ? (
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowRejectConfirmation(!showRejectConfirmation)}
                                    disabled={processing}
                                    className="w-full sm:w-auto rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 active:scale-95 px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                                >
                                    Tolak Pengajuan
                                </button>

                                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                                    <Link
                                        href={route('perencanaan.requisitions.index')}
                                        className="w-full sm:w-auto text-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                                    >
                                        Batal
                                    </Link>

                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="w-full sm:w-auto inline-flex justify-center items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-2xs transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                    >
                                        {processing ? (
                                            <>
                                                <svg className="h-4 w-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                </svg>
                                                <span>Memproses...</span>
                                            </>
                                        ) : (
                                            <>
                                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2.2} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                                                </svg>
                                                <span>Sahkan Pengajuan (ACC Final)</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center justify-end">
                                <Link
                                    href={route('perencanaan.requisitions.index')}
                                    className="rounded-xl border border-slate-300 bg-white px-5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                                >
                                    &larr; Kembali ke Daftar Verifikasi
                                </Link>
                            </div>
                        )}
                    </div>
                </form>

                {/* 4. Jejak Audit Alur Berkas Timeline */}
                <AuditTrailTimeline requisition={requisition} />
            </div>
        </PerencanaanLayout>
    );
}
