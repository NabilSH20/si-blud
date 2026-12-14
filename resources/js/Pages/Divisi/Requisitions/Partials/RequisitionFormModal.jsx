import Modal from '@/Components/Modal';
import { useForm, usePage } from '@inertiajs/react';
import { useState, useEffect, useMemo, useRef } from 'react';

import { ClipboardList, AlertTriangle, X, Search, Plus, Trash2, ShoppingBag, Lock } from 'lucide-react';

const formatRupiah = (value) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(Number(value || 0));

const COMMON_UNITS = [
    'Pcs',
    'Box',
    'Botol',
    'Unit',
    'Roll',
    'Set',
    'Kit',
    'Kg',
    'Liter',
    'Lembar',
    'Rim',
    'Strip',
    'Vial',
    'Ampul',
    'Pack',
    'Tablet',
    'Kapsul',
    'Bungkus',
    'Kotak',
    'Helai',
    'Pasang',
    'Meter',
    'Jirigen',
    'Dug',
    'Bag',
];

export default function RequisitionFormModal({
    show = false,
    onClose = () => { },
    requisition = null,
    initialJenis = 'Operasi',
    rbaAccounts = [],
    items = [],
    subKegiatanOptions = [],
    userDivision,
    userUnit,
    defaultFiscalYear,
}) {
    const isEdit = Boolean(requisition && requisition.id);
    const { auth, active_year } = usePage().props;
    const authUser = auth?.user;
    const resolvedYear = active_year || defaultFiscalYear || new Date().getFullYear();
    const division = userDivision || authUser?.division;
    const unit = userUnit || authUser?.unit;

    // Sub Kegiatan Cerdas (Smart-Default)
    const smartDefaultSub = useMemo(() => {
        const uName = unit?.name || division?.name || '';
        if (uName) {
            const cleanName = uName.replace(/instalasi|bagian|sub bagian|bidang|unit/gi, '').trim().toUpperCase();
            return `PELAYANAN ${cleanName} ${resolvedYear}`;
        }
        return `PELAYANAN KESEHATAN ${resolvedYear}`;
    }, [unit, division, resolvedYear]);

    // Smart-Default Tolok Ukur Kinerja RBA
    const unitDisplayName = unit?.name || division?.name || 'Unit Pelayanan';
    const smartDefaultOutput = useMemo(() => {
        return `1. Terpenuhinya kebutuhan barang/bahan penunjang pelayanan ${unitDisplayName}\n2. Kelancaran kegiatan administrasi dan pelayanan operasional`;
    }, [unitDisplayName]);

    const smartDefaultOutcome = useMemo(() => {
        return `1. Terlaksananya pelayanan pasien secara bermutu dan tepat waktu sesuai standar SPM\n2. Meningkatnya kepuasan pelanggan terhadap pelayanan RS Jiwa Tampan`;
    }, []);

    // Form State Inertia
    const { data, setData, post, put, processing, reset, transform } = useForm({
        jenis_belanja: 'Operasi',
        rba_account_id: '',
        budget_year: resolvedYear,
        fiscal_year: new Date().getFullYear(),
        program: 'Program Peningkatan Pelayanan Kesehatan Pada BLUD',
        kegiatan: '1. Pelayanan Kesehatan',
        sub_kegiatan: smartDefaultSub,
        tolok_ukur_output: smartDefaultOutput,
        target_output: '100%',
        tolok_ukur_outcome: smartDefaultOutcome,
        target_outcome: '100%',
        nomor_surat_unit: '',
        urgency_reason: '',
        items: [],
    });

    // -------------------------------------------------------------
    // 3. KLASIFIKASI KODE REKENING (100% DINAMIS DARI DATABASE)
    // -------------------------------------------------------------
    const [selectedKategori, setSelectedKategori] = useState(
        initialJenis === 'Modal' ? 'Modal' : 'Operasi'
    );
    const [accountSearchQuery, setAccountSearchQuery] = useState('');
    const [selectedRincianObjekId, setSelectedRincianObjekId] = useState('');

    // Identifikasi akun yang memiliki child (header/induk) vs akun daun (leaf/transaksi)
    const parentCodeSet = useMemo(() => {
        return new Set(rbaAccounts.map((a) => a.parent_code).filter(Boolean));
    }, [rbaAccounts]);

    // Map account_code ke objek akun untuk lookup nama induk (parent) secara cepat
    const accountByCodeMap = useMemo(() => {
        const map = new Map();
        rbaAccounts.forEach((a) => {
            if (a.account_code) map.set(a.account_code, a);
        });
        return map;
    }, [rbaAccounts]);

    // Akun transaksi efektif: akun daun, atau akun detail (level >= 5) yang seluruh sub-akunnya masih Rp 0
    const leafAccounts = useMemo(() => {
        return rbaAccounts.filter((a) => {
            if (!parentCodeSet.has(a.account_code)) return true;
            const children = rbaAccounts.filter((c) => c.parent_code === a.account_code);
            const hasAllocatedChild = children.some((c) => Number(c.total_budget || c.remaining_budget || 0) > 0);
            if (hasAllocatedChild) return false;
            return Number(a.total_budget || a.remaining_budget || 0) > 0 || a.account_code.split('.').length >= 5;
        });
    }, [rbaAccounts, parentCodeSet]);

    // Filter akun transaksi berdasarkan Kategori Belanja ('Operasi' vs 'Modal')
    const categoryLeafAccounts = useMemo(() => {
        return leafAccounts.filter((a) => {
            if (selectedKategori === 'Modal') {
                return a.kategori_belanja === 'Modal' || a.account_code?.startsWith('1.2');
            }
            return a.kategori_belanja !== 'Modal' && !a.account_code?.startsWith('1.2');
        });
    }, [leafAccounts, selectedKategori]);

    // Filter pencarian cepat (Quick Search) berdasarkan nama akun, kode rekening, atau nama induknya
    const filteredLeafAccounts = useMemo(() => {
        if (!accountSearchQuery.trim()) return categoryLeafAccounts;
        const q = accountSearchQuery.toLowerCase();
        return categoryLeafAccounts.filter((a) => {
            const parentAcc = a.parent_code ? accountByCodeMap.get(a.parent_code) : null;
            return (
                a.account_name?.toLowerCase().includes(q) ||
                a.account_code?.toLowerCase().includes(q) ||
                parentAcc?.account_name?.toLowerCase().includes(q)
            );
        });
    }, [categoryLeafAccounts, accountSearchQuery, accountByCodeMap]);

    // Pengelompokan akun per Objek / Induk agar tampilan dropdown rapi dan terstruktur
    const groupedAccounts = useMemo(() => {
        const groups = {};
        filteredLeafAccounts.forEach((acc) => {
            const parent = acc.parent_code ? accountByCodeMap.get(acc.parent_code) : null;
            const groupKey = parent
                ? `${parent.account_code} ${parent.account_name}`
                : (acc.kategori_belanja === 'Modal' ? '1.2 Belanja Modal BLUD' : '1.1 Belanja Operasi BLUD');
            if (!groups[groupKey]) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(acc);
        });
        return groups;
    }, [filteredLeafAccounts, accountByCodeMap]);

    // Otomatis pilih akun pertama pada hasil pencarian aktif jika pilihan saat ini tidak ada di daftar
    useEffect(() => {
        if (filteredLeafAccounts.length > 0) {
            const exists = filteredLeafAccounts.some((ro) => String(ro.id) === String(selectedRincianObjekId));
            if (!exists) {
                setSelectedRincianObjekId(String(filteredLeafAccounts[0].id));
            }
        }
    }, [filteredLeafAccounts, selectedRincianObjekId]);

    // Active Selected RBA Account dari hasil filter aktif
    const activeAccount = useMemo(() => {
        if (filteredLeafAccounts.length === 0) return null;
        return filteredLeafAccounts.find((a) => String(a.id) === String(selectedRincianObjekId)) || filteredLeafAccounts[0] || null;
    }, [filteredLeafAccounts, selectedRincianObjekId]);

    // -------------------------------------------------------------
    // 4. INPUT RINCIAN BARANG STATE
    // -------------------------------------------------------------
    const [inputName, setInputName] = useState('');
    const [inputQty, setInputQty] = useState(1);
    const [inputUnit, setInputUnit] = useState('Pcs');
    const [inputPrice, setInputPrice] = useState('');
    const [inputSpec, setInputSpec] = useState('');
    const [selectedCatalogItem, setSelectedCatalogItem] = useState(null);
    const [isManualMode, setIsManualMode] = useState(false);
    const [isCatalogDropdownOpen, setIsCatalogDropdownOpen] = useState(false);

    const [quickAddError, setQuickAddError] = useState(null);
    const [submitError, setSubmitError] = useState(null);

    const nameInputRef = useRef(null);
    const manualInputRef = useRef(null);
    const qtyInputRef = useRef(null);
    const dropdownRef = useRef(null);

    const resetItemInputRow = (keepManual = false) => {
        setInputName('');
        setSelectedCatalogItem(null);
        setInputQty(1);
        setInputUnit('Pcs');
        setInputPrice('');
        setInputSpec('');
        setIsCatalogDropdownOpen(false);
        setQuickAddError(null);
        setIsManualMode(keepManual);
    };

    // Catalog items matching the currently selected active account
    const activeCatalogItems = useMemo(() => {
        if (!activeAccount) return [];
        return items
            .filter((item) => String(item.rba_account_id) === String(activeAccount.id))
            .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }, [items, activeAccount]);

    // Live search catalog items
    const filteredCatalogItems = useMemo(() => {
        if (!inputName.trim()) return activeCatalogItems.slice(0, 15);
        const q = inputName.toLowerCase();
        return activeCatalogItems
            .filter(
                (it) =>
                    it.name?.toLowerCase().includes(q) ||
                    it.item_code?.toLowerCase().includes(q) ||
                    it.specification?.toLowerCase().includes(q)
            )
            .slice(0, 15);
    }, [activeCatalogItems, inputName]);

    // Close catalog autocomplete when clicking outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsCatalogDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Reset catalog selection when user switches RBA account in catalog mode
    useEffect(() => {
        if (!isManualMode && selectedCatalogItem && String(selectedCatalogItem.rba_account_id) !== String(selectedRincianObjekId)) {
            resetItemInputRow(false);
        }
    }, [selectedRincianObjekId, isManualMode, selectedCatalogItem]);

    // Reset input row & search state cleanly when modal closes
    useEffect(() => {
        if (!show) {
            resetItemInputRow(false);
            setSubmitError(null);
            setAccountSearchQuery('');
        }
    }, [show]);

    const handleSelectCatalogItem = (catItem) => {
        setIsManualMode(false);
        setInputName(catItem.name);
        setInputUnit(catItem.unit_type || 'Pcs');
        setInputPrice(catItem.standard_price || 0);
        setInputSpec(catItem.specification || '');
        setSelectedCatalogItem(catItem);
        setIsCatalogDropdownOpen(false);
        setQuickAddError(null);
        if (qtyInputRef.current) {
            qtyInputRef.current.focus();
        }
    };

    const handleClearCatalogSelection = () => {
        resetItemInputRow(false);
        setTimeout(() => {
            setIsCatalogDropdownOpen(true);
            nameInputRef.current?.focus();
        }, 0);
    };

    const handleSwitchToManualMode = (prefillName = '') => {
        setSelectedCatalogItem(null);
        setIsCatalogDropdownOpen(false);
        setQuickAddError(null);
        setIsManualMode(true);
        if (typeof prefillName === 'string' && prefillName.trim()) {
            setInputName(prefillName);
        } else if (selectedCatalogItem) {
            setInputName('');
            setInputPrice('');
            setInputUnit('Pcs');
            setInputSpec('');
        }
        setTimeout(() => {
            manualInputRef.current?.focus();
        }, 0);
    };

    // Add item to table
    const handleAddItem = () => {
        setQuickAddError(null);

        if (!activeAccount) {
            setQuickAddError('Pilih kode rekening (Rincian Objek) terlebih dahulu.');
            return;
        }

        if (!isManualMode && !selectedCatalogItem) {
            setQuickAddError('Pilih barang dari daftar katalog terlebih dahulu, atau klik tombol "+ Barang Baru" untuk input manual.');
            return;
        }

        const trimmedName = (isManualMode ? inputName : selectedCatalogItem?.name || '').trim();
        if (!trimmedName) {
            setQuickAddError('Nama barang / uraian tidak boleh kosong.');
            return;
        }

        const qtyNum = Number(inputQty);
        if (isNaN(qtyNum) || qtyNum <= 0) {
            setQuickAddError('Volume barang harus minimal 1.');
            return;
        }

        const priceNum = Number(inputPrice);
        if (inputPrice === '' || isNaN(priceNum) || priceNum < 0) {
            setQuickAddError('Harga satuan barang wajib diisi dan tidak boleh negatif.');
            return;
        }

        const isModalAccount =
            selectedKategori === 'Modal' ||
            activeAccount.account_code?.startsWith('1.2') ||
            activeAccount.kategori_belanja === 'Modal';

        const catalogStandardPrice = selectedCatalogItem ? Number(selectedCatalogItem.standard_price || 0) : null;
        const isPriceChanged = !isManualMode && catalogStandardPrice !== null && Math.abs(priceNum - catalogStandardPrice) > 0.001;

        const newItem = {
            id: Date.now() + Math.random(),
            item_id: isManualMode ? null : selectedCatalogItem?.id || null,
            rba_account_id: activeAccount.id,
            account_code: activeAccount.account_code,
            account_name: activeAccount.account_name,
            jenis_belanja: isModalAccount ? 'Modal' : 'Operasi',
            name: trimmedName,
            specification: inputSpec.trim() || (!isManualMode ? selectedCatalogItem?.specification : null) || null,
            unit_type: inputUnit || 'Pcs',
            quantity: qtyNum,
            unit_price: priceNum,
            original_unit_price: catalogStandardPrice,
            is_price_updated: isPriceChanged,
            subtotal: qtyNum * priceNum,
            is_new: Boolean(isManualMode),
        };

        setData('items', [...data.items, newItem]);
        resetItemInputRow(false);
    };

    // Update quantity (+/- stepper or direct input) for an item in Section 5 table
    const handleUpdateItemQuantity = (indexToUpdate, rawQuantity) => {
        const parsedQty = Math.max(1, parseInt(rawQuantity, 10) || 1);
        const updatedItems = data.items.map((item, idx) => {
            if (idx !== indexToUpdate) return item;
            return {
                ...item,
                quantity: parsedQty,
                subtotal: parsedQty * Number(item.unit_price || 0),
            };
        });
        setData('items', updatedItems);
    };

    // Remove item from table
    const handleRemoveItem = (indexToRemove) => {
        setData('items', data.items.filter((_, idx) => idx !== indexToRemove));
    };

    // Grand total and subtotals calculation
    const grandTotal = useMemo(() => {
        return data.items.reduce((sum, it) => sum + (Number(it.quantity || 0) * Number(it.unit_price || 0)), 0);
    }, [data.items]);

    const totalOperasional = useMemo(() => {
        return data.items
            .filter((it) => it.jenis_belanja !== 'Modal')
            .reduce((sum, it) => sum + (Number(it.quantity || 0) * Number(it.unit_price || 0)), 0);
    }, [data.items]);

    const totalModal = useMemo(() => {
        return data.items
            .filter((it) => it.jenis_belanja === 'Modal')
            .reduce((sum, it) => sum + (Number(it.quantity || 0) * Number(it.unit_price || 0)), 0);
    }, [data.items]);

    // Handle Create / Edit state initialization cleanly when modal opens
    useEffect(() => {
        if (!show) return;

        setAccountSearchQuery('');
        setSubmitError(null);

        if (isEdit && requisition) {
            const existingDetails = requisition.requisition_details || requisition.requisitionDetails || [];
            const loadedItems = existingDetails.map((d, index) => {
                const acc = d.rba_account || d.rbaAccount || d.item?.rba_account || d.item?.rbaAccount || requisition.rba_account || {};
                const isItemModal =
                    d.jenis_belanja === 'Modal' ||
                    acc?.kategori_belanja === 'Modal' ||
                    acc?.account_code?.startsWith('1.2') ||
                    (!acc?.kategori_belanja && !acc?.account_code && requisition.jenis_belanja === 'Modal');

                const isItemNew = Boolean(d.is_new_item || d.item?.source === 'USULAN_UNIT' || !d.item_id);
                const basePrice = d.original_unit_price !== null && d.original_unit_price !== undefined
                    ? Number(d.original_unit_price)
                    : (d.item ? Number(d.item.standard_price || 0) : null);
                const isPriceUpdated = Boolean(
                    d.is_price_updated || (!isItemNew && basePrice !== null && Math.abs(Number(d.unit_price || 0) - basePrice) > 0.001)
                );

                return {
                    id: d.id || `exist-${index}`,
                    item_id: d.item_id || null,
                    rba_account_id: d.rba_account_id || d.item?.rba_account_id || acc?.id || requisition.rba_account_id,
                    account_code: acc.account_code || (isItemModal ? '1.2.1.2.1' : '1.1.2.1.1'),
                    account_name: acc.account_name || 'Rekening RBA',
                    name: d.item?.name || d.item_name || d.manual_item_name || 'Barang Usulan',
                    unit_type: d.unit_type || d.item?.unit_type || 'Pcs',
                    quantity: Number(d.quantity_requested || 1),
                    unit_price: Number(d.unit_price || 0),
                    original_unit_price: basePrice,
                    is_price_updated: isPriceUpdated,
                    subtotal: Number(d.subtotal || (Number(d.quantity_requested || 1) * Number(d.unit_price || 0))),
                    jenis_belanja: isItemModal ? 'Modal' : 'Operasi',
                    specification: d.specification || d.item?.specification || '',
                    is_new: isItemNew,
                };
            });

            setData({
                jenis_belanja: requisition.jenis_belanja || 'Campuran',
                rba_account_id: requisition.rba_account_id || '',
                budget_year: requisition.budget_year || requisition.fiscal_year || resolvedYear,
                fiscal_year: requisition.fiscal_year || new Date().getFullYear(),
                program: requisition.program || 'Program Peningkatan Pelayanan Kesehatan Pada BLUD',
                kegiatan: requisition.kegiatan || '1. Pelayanan Kesehatan',
                sub_kegiatan: requisition.sub_kegiatan || smartDefaultSub,
                tolok_ukur_output: requisition.tolok_ukur_output || smartDefaultOutput,
                target_output: requisition.target_output || '100%',
                tolok_ukur_outcome: requisition.tolok_ukur_outcome || smartDefaultOutcome,
                target_outcome: requisition.target_outcome || '100%',
                nomor_surat_unit: requisition.nomor_surat_unit || '',
                urgency_reason: requisition.urgency_reason || '',
                items: loadedItems,
            });

            const initialAccountId = requisition.rba_account_id || loadedItems[0]?.rba_account_id;
            if (initialAccountId) {
                setSelectedRincianObjekId(String(initialAccountId));
                const targetAcc = rbaAccounts.find((a) => String(a.id) === String(initialAccountId));
                if (targetAcc) {
                    const isModal = targetAcc.kategori_belanja === 'Modal' || targetAcc.account_code?.startsWith('1.2');
                    setSelectedKategori(isModal ? 'Modal' : 'Operasi');
                } else {
                    setSelectedKategori(requisition.jenis_belanja === 'Modal' ? 'Modal' : 'Operasi');
                }
            } else {
                setSelectedKategori(requisition.jenis_belanja === 'Modal' ? 'Modal' : 'Operasi');
            }
        } else {
            const createJenis = initialJenis === 'Modal' ? 'Modal' : 'Operasi';
            setSelectedKategori(createJenis);
            setData({
                jenis_belanja: createJenis,
                rba_account_id: '',
                budget_year: resolvedYear,
                fiscal_year: new Date().getFullYear(),
                program: 'Program Peningkatan Pelayanan Kesehatan Pada BLUD',
                kegiatan: '1. Pelayanan Kesehatan',
                sub_kegiatan: smartDefaultSub,
                tolok_ukur_output: smartDefaultOutput,
                target_output: '100%',
                tolok_ukur_outcome: smartDefaultOutcome,
                target_outcome: '100%',
                nomor_surat_unit: '',
                urgency_reason: '',
                items: [],
            });
        }
    }, [show, isEdit, requisition?.id, initialJenis]);

    // Form Submission
    const handleSubmit = (e) => {
        e.preventDefault();
        setSubmitError(null);

        if (!data.program || !data.program.trim()) {
            setSubmitError('Program Rumah Sakit wajib diisi.');
            return;
        }

        if (!data.kegiatan || !data.kegiatan.trim()) {
            setSubmitError('Kegiatan Rumah Sakit wajib diisi.');
            return;
        }

        if (!data.sub_kegiatan || !data.sub_kegiatan.trim()) {
            setSubmitError('Sub Kegiatan Rumah Sakit wajib diisi.');
            return;
        }

        if (data.items.length === 0) {
            setSubmitError('Daftar usulan belanja masih kosong. Tambahkan minimal 1 item barang ke tabel usulan.');
            return;
        }

        let overallJenis = 'Operasi';
        if (totalOperasional > 0 && totalModal > 0) {
            overallJenis = 'Campuran';
        } else if (totalModal > 0) {
            overallJenis = 'Modal';
        }

        const primaryAccountId = data.items[0]?.rba_account_id || activeAccount?.id || null;

        const payload = {
            ...data,
            program: data.program.trim(),
            kegiatan: data.kegiatan.trim(),
            sub_kegiatan: data.sub_kegiatan.trim(),
            tolok_ukur_output: data.tolok_ukur_output ? data.tolok_ukur_output.trim() : null,
            target_output: data.target_output ? data.target_output.trim() : '100%',
            tolok_ukur_outcome: data.tolok_ukur_outcome ? data.tolok_ukur_outcome.trim() : null,
            target_outcome: data.target_outcome ? data.target_outcome.trim() : '100%',
            jenis_belanja: overallJenis,
            rba_account_id: primaryAccountId,
            total_operasional: totalOperasional,
            total_modal: totalModal,
            total_estimated: grandTotal,
            items: data.items.map((it) => {
                const normalizedQty = Math.max(1, parseInt(it.quantity, 10) || 1);
                const unitPrice = Number(it.unit_price || 0);
                return {
                    item_id: it.item_id || null,
                    rba_account_id: it.rba_account_id,
                    jenis_belanja: it.jenis_belanja,
                    name: it.name,
                    specification: it.specification,
                    unit_type: it.unit_type,
                    quantity: normalizedQty,
                    unit_price: unitPrice,
                    subtotal: normalizedQty * unitPrice,
                    is_new: it.is_new,
                };
            }),
        };

        transform(() => payload);

        if (isEdit && requisition) {
            put(route('requisitions.update', requisition.id), {
                onSuccess: () => {
                    reset();
                    onClose();
                },
                onError: (errs) => {
                    const firstMsg = Object.values(errs)[0];
                    setSubmitError(firstMsg || 'Gagal memperbarui usulan belanja. Periksa data kembali.');
                },
            });
        } else {
            post(route('requisitions.store'), {
                onSuccess: () => {
                    reset();
                    onClose();
                },
                onError: (errs) => {
                    const firstMsg = Object.values(errs)[0];
                    setSubmitError(firstMsg || 'Gagal menyimpan usulan belanja. Periksa data kembali.');
                },
            });
        }
    };

    return (
        <Modal show={show} onClose={onClose} maxWidth="6xl">
            <div className="flex flex-col max-h-[92vh] bg-white rounded-2xl shadow-xl overflow-hidden">

                {/* 1. Header Dialog */}
                <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-6 py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs font-bold text-lg">
                            <ClipboardList size={18} className="text-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-base font-bold text-slate-900">
                                    {isEdit ? (requisition?.status === 'Ditolak' ? 'Revisi & Ajukan Ulang Usulan Belanja' : 'Ubah Usulan Belanja E-BLUD') : 'Formulir Usulan Belanja E-BLUD RS Jiwa Tampan'}
                                </h2>
                                <span className="inline-flex items-center rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-bold text-teal-700 border border-teal-200" title="Tahun Anggaran Target Pembebanan RBA">
                                    TA {data.budget_year || resolvedYear} (Target RBA)
                                </span>
                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200" title="Tahun Penginputan Berjalan">
                                    Input {data.fiscal_year || new Date().getFullYear()}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500">
                                Unit: <strong className="text-slate-700">{unit?.name || division?.name || 'Unit Kerja'}</strong> &bull; Sumber Dana: BLUD RSJ Tampan
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
                        title="Tutup formulir"
                    >
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* 2. Body Dialog (Scrollable) */}
                <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 bg-white">

                    {/* Notice for Rejected Requisition */}
                    {isEdit && requisition?.status === 'Ditolak' && requisition?.notes_perencanaan && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 shadow-2xs space-y-1.5 animate-fade-in">
                            <div className="flex items-center gap-2 font-bold text-amber-900">
                                <AlertTriangle size={17} className="text-amber-600 shrink-0" />
                                <span>Catatan Evaluasi Verifikator (Alasan Usulan Ditolak Sebelumnya):</span>
                            </div>
                            <p className="text-amber-900 pl-6">
                                <strong className="text-amber-950">Tim Perencanaan:</strong> {requisition.notes_perencanaan}
                            </p>
                            <p className="text-[11px] text-amber-700 italic pl-6 pt-0.5">
                                * Lakukan revisi pada item atau informasi di bawah ini, lalu klik &quot;Simpan &amp; Ajukan Ulang&quot; untuk mengirim kembali ke Tim Perencanaan.
                            </p>
                        </div>
                    )}

                    {/* Error Notice */}
                    {submitError && (
                        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800 animate-fade-in">
                            <div className="flex items-center gap-2">
                                <span><AlertTriangle size={18} className="inline mr-1 text-amber-500" /></span>
                                <p>{submitError}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSubmitError(null)}
                                className="text-rose-500 hover:text-rose-700 cursor-pointer font-bold px-1"
                            >
                                <X size={16} className="inline mr-1" />
                            </button>
                        </div>
                    )}

                    {/* SECTION 1: Informasi Program & Kegiatan (Format Resmi RBA) */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-2 gap-2">
                            <h3 className="text-sm font-bold text-slate-900 border-b-2 border-emerald-500 pb-0.5 inline-block">
                                1. Informasi Program & Kegiatan (RBA)
                            </h3>
                            <div className="flex items-center gap-1.5 text-xs text-slate-600">
                                <span className="text-slate-400 font-medium">Unit Pengusul:</span>
                                <span className="font-bold text-slate-800 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-200">
                                    {unit?.name || division?.name || 'Unit Kerja'}
                                </span>
                            </div>
                        </div>

                        {/* Baris 1: Program, Kegiatan & Sub Kegiatan */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                            <div className="md:col-span-4">
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Program Rumah Sakit <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={data.program}
                                    onChange={(e) => setData('program', e.target.value)}
                                    title={data.program}
                                    placeholder="Program Peningkatan Pelayanan Kesehatan Pada BLUD"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                />
                            </div>

                            <div className="md:col-span-3">
                                <label className="block text-xs font-bold text-slate-700 mb-1">
                                    Kegiatan Rumah Sakit <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    value={data.kegiatan}
                                    onChange={(e) => setData('kegiatan', e.target.value)}
                                    title={data.kegiatan}
                                    placeholder="Contoh: 1. Pelayanan Kesehatan"
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 focus:bg-white focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                />
                            </div>

                            <div className="md:col-span-5">
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-bold text-slate-700">
                                        Sub Kegiatan Rumah Sakit <span className="text-rose-500">*</span>
                                    </label>
                                    <span className="text-[10px] text-slate-400 font-normal">Pilih saran / ketik manual</span>
                                </div>
                                <input
                                    type="text"
                                    list="subKegiatanOptionsList"
                                    value={data.sub_kegiatan}
                                    onChange={(e) => setData('sub_kegiatan', e.target.value)}
                                    placeholder={`Contoh: PELAYANAN ${unitDisplayName.toUpperCase()} ${resolvedYear}`}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                />
                                <datalist id="subKegiatanOptionsList">
                                    {smartDefaultSub && <option value={smartDefaultSub} />}
                                    {subKegiatanOptions.map((opt, idx) => (
                                        <option key={idx} value={opt} />
                                    ))}
                                </datalist>
                            </div>
                        </div>

                        {/* Baris 2: No. Nota Dinas & Catatan / Alasan Urgensi */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-0.5">
                            <div className="sm:col-span-4">
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    No. Nota Dinas <span className="font-normal text-slate-400">(Opsional)</span>
                                </label>
                                <input
                                    type="text"
                                    value={data.nomor_surat_unit}
                                    onChange={(e) => setData('nomor_surat_unit', e.target.value)}
                                    placeholder={`Contoh: 020/${(unit?.name || 'UNIT').split(' ')[0].toUpperCase()}/${resolvedYear}`}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                />
                            </div>

                            <div className="sm:col-span-8">
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Catatan / Alasan Kebutuhan Belanja <span className="font-normal text-slate-400">(Opsional)</span>
                                </label>
                                <input
                                    type="text"
                                    value={data.urgency_reason}
                                    onChange={(e) => setData('urgency_reason', e.target.value)}
                                    placeholder="Contoh: Kebutuhan operasional dan kelancaran pelayanan pasien..."
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                />
                            </div>
                        </div>
                    </div>

                    {/* SECTION 2: Tolok Ukur Kinerja (Format Resmi RBA Langsung di Form) */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-2 gap-2">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 border-b-2 border-emerald-500 pb-0.5 inline-block">
                                    2. Indikator & Tolok Ukur Kinerja (RBA)
                                </h3>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    Format resmi tolok ukur capaian kegiatan. Bawaan standar telah disediakan, Anda dapat mengubahnya langsung jika diperlukan.
                                </p>
                            </div>
                            <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200">
                                Otomatis Tercetak di Dokumen RBA
                            </span>
                        </div>

                        <div className="overflow-hidden rounded-xl border border-slate-200">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                                        <th className="py-2.5 px-4 w-32 text-center border-r border-slate-200">INDIKATOR</th>
                                        <th className="py-2.5 px-4 border-r border-slate-200">TOLOK UKUR KINERJA</th>
                                        <th className="py-2.5 px-4 w-36 text-center">TARGET KINERJA</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {/* 1. INPUT */}
                                    <tr className="bg-slate-50/40">
                                        <td className="py-3 px-4 font-bold text-slate-700 text-center border-r border-slate-200 bg-slate-50/70 align-middle">
                                            <span className="inline-block px-2.5 py-0.5 rounded-md bg-slate-200/80 text-slate-800 text-[11px] font-bold">
                                                INPUT
                                            </span>
                                            <span className="block text-[10px] font-medium text-slate-500 mt-0.5">(Masukan)</span>
                                        </td>
                                        <td className="py-3 px-4 text-slate-600 border-r border-slate-200">
                                            <span className="font-semibold text-slate-800">Anggaran Biaya Belanja</span>
                                            <p className="text-[11px] text-slate-400 mt-0.5">Total estimasi biaya dihitung otomatis dari rincian belanja di bawah.</p>
                                        </td>
                                        <td className="py-3 px-4 text-center align-middle">
                                            <span className="inline-block px-3 py-1 rounded-lg bg-teal-50 text-teal-800 font-mono font-bold text-xs border border-teal-200 shadow-2xs">
                                                {formatRupiah(grandTotal)}
                                            </span>
                                        </td>
                                    </tr>

                                    {/* 2. OUTPUT */}
                                    <tr>
                                        <td className="py-3 px-4 font-bold text-slate-700 text-center border-r border-slate-200 bg-slate-50/70 align-middle">
                                            <span className="inline-block px-2.5 py-0.5 rounded-md bg-teal-100/70 text-teal-800 text-[11px] font-bold">
                                                OUTPUT
                                            </span>
                                            <span className="block text-[10px] font-medium text-slate-500 mt-0.5">(Keluaran)</span>
                                        </td>
                                        <td className="py-3 px-4 border-r border-slate-200">
                                            <textarea
                                                rows={2}
                                                value={data.tolok_ukur_output}
                                                onChange={(e) => setData('tolok_ukur_output', e.target.value)}
                                                placeholder="Contoh: Tersedianya kebutuhan bahan dan sarana operasional pelayanan..."
                                                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 placeholder-slate-400 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition leading-relaxed resize-none shadow-2xs"
                                            />
                                        </td>
                                        <td className="py-3 px-4 align-middle text-center">
                                            <div className="flex flex-col items-center justify-center gap-1">
                                                <input
                                                    type="text"
                                                    value={data.target_output}
                                                    onChange={(e) => setData('target_output', e.target.value)}
                                                    placeholder="100%"
                                                    className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-center font-bold text-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                                />
                                                <span className="text-[10px] text-slate-400 font-medium">Target Capaian</span>
                                            </div>
                                        </td>
                                    </tr>

                                    {/* 3. OUTCOME */}
                                    <tr>
                                        <td className="py-3 px-4 font-bold text-slate-700 text-center border-r border-slate-200 bg-slate-50/70 align-middle">
                                            <span className="inline-block px-2.5 py-0.5 rounded-md bg-indigo-100/70 text-indigo-800 text-[11px] font-bold">
                                                OUTCOME
                                            </span>
                                            <span className="block text-[10px] font-medium text-slate-500 mt-0.5">(Hasil)</span>
                                        </td>
                                        <td className="py-3 px-4 border-r border-slate-200">
                                            <textarea
                                                rows={2}
                                                value={data.tolok_ukur_outcome}
                                                onChange={(e) => setData('tolok_ukur_outcome', e.target.value)}
                                                placeholder="Contoh: Meningkatnya mutu pelayanan dan kepuasan pasien sesuai standar SPM..."
                                                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-800 placeholder-slate-400 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition leading-relaxed resize-none shadow-2xs"
                                            />
                                        </td>
                                        <td className="py-3 px-4 align-middle text-center">
                                            <div className="flex flex-col items-center justify-center gap-1">
                                                <input
                                                    type="text"
                                                    value={data.target_outcome}
                                                    onChange={(e) => setData('target_outcome', e.target.value)}
                                                    placeholder="100%"
                                                    className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-center font-bold text-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                                />
                                                <span className="text-[10px] text-slate-400 font-medium">Target Capaian</span>
                                            </div>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* SECTION 3: Klasifikasi Kode Rekening BLUD (100% Dinamis dari Database) */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-2.5 gap-2">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 border-b-2 border-emerald-500 pb-0.5 inline-block">
                                    3. Klasifikasi Kode Rekening (RBA BLUD)
                                </h3>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                    Pilih pos rekening belanja yang sesuai dari anggaran RBA BLUD Rumah Sakit.
                                </p>
                            </div>
                            <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                                {categoryLeafAccounts.length} Rekening Aktif
                            </span>
                        </div>

                        {/* Tab Kategori Belanja (Operasi vs Modal) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-slate-100/80 rounded-xl border border-slate-200/80">
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedKategori('Operasi');
                                    setAccountSearchQuery('');
                                }}
                                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${selectedKategori === 'Operasi'
                                    ? 'bg-white text-emerald-700 shadow-xs border border-slate-200/60'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                                    }`}
                            >
                                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                Belanja Operasi (Barang & Jasa BLUD)
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedKategori('Modal');
                                    setAccountSearchQuery('');
                                }}
                                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${selectedKategori === 'Modal'
                                    ? 'bg-white text-teal-700 shadow-xs border border-slate-200/60'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                                    }`}
                            >
                                <span className="w-2 h-2 rounded-full bg-teal-500"></span>
                                Belanja Modal (Peralatan, Mesin & Gedung BLUD)
                            </button>
                        </div>

                        {/* Baris Pilihan Rekening & Pencarian Cepat */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                            {/* Dropdown Rekening Dinamis Berdasarkan Database */}
                            <div className="md:col-span-8">
                                <label className="block text-[11px] font-bold text-slate-700 mb-1 uppercase tracking-wide">
                                    Pos Rekening Belanja Terpilih <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <select
                                        value={selectedRincianObjekId}
                                        onChange={(e) => setSelectedRincianObjekId(e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 cursor-pointer transition-colors shadow-2xs"
                                    >
                                        {filteredLeafAccounts.length === 0 ? (
                                            <option value="">Tidak ada rekening yang cocok dengan pencarian</option>
                                        ) : (
                                            Object.entries(groupedAccounts).map(([groupTitle, accList]) => (
                                                <optgroup key={groupTitle} label={groupTitle} className="font-bold text-slate-600 bg-slate-50">
                                                    {accList.map((acc) => (
                                                        <option key={acc.id} value={acc.id} className="font-normal text-slate-800 bg-white py-1">
                                                            {acc.account_code} - {acc.account_name}
                                                        </option>
                                                    ))}
                                                </optgroup>
                                            ))
                                        )}
                                    </select>
                                </div>
                            </div>

                            {/* Kolom Pencarian Cepat Rekening */}
                            <div className="md:col-span-4">
                                <label className="block text-[11px] font-bold text-slate-700 mb-1 uppercase tracking-wide">
                                    Cari Cepat Rekening
                                </label>
                                <div className="relative">
                                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                                        <Search size={14} />
                                    </div>
                                    <input
                                        type="text"
                                        value={accountSearchQuery}
                                        onChange={(e) => setAccountSearchQuery(e.target.value)}
                                        placeholder="Ketik nama atau kode..."
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-7 py-2 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                    />
                                    {accountSearchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setAccountSearchQuery('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Bar Info Rekening Aktif */}
                        {activeAccount && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-teal-50/60 border border-teal-100 p-2.5 text-xs text-teal-900">
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-teal-700">Pos Rekening Terpilih:</span>
                                    <span className="font-mono font-bold text-teal-900 bg-white px-2 py-0.5 rounded border border-teal-200">
                                        [{activeAccount.account_code}]
                                    </span>
                                    <span className="font-semibold text-slate-800">
                                        {activeAccount.account_name}
                                    </span>
                                </div>
                                <div className="text-[11px] text-teal-700 font-medium">
                                    {activeCatalogItems.length > 0 ? (
                                        <span>{activeCatalogItems.length} item tersedia di katalog</span>
                                    ) : (
                                        <span className="text-amber-700">Belum ada item katalog (bisa input manual)</span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* SECTION 4: Input Rincian Barang */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-2 gap-2">
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-slate-900 border-b-2 border-emerald-500 pb-0.5 inline-block">
                                    4. Input Rincian Barang
                                </h3>
                                {isManualMode && (
                                    <span className="inline-flex items-center rounded-md bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-800">
                                        BARU &bull; Input Manual
                                    </span>
                                )}
                            </div>
                            <span className="text-[11px] text-slate-400">
                                {isManualMode
                                    ? 'Isi nama barang baru, volume, satuan & harga, lalu klik Tambah ke Daftar Usulan'
                                    : 'Pilih barang dari katalog (atau klik + Barang Baru bila tidak tersedia)'}
                            </span>
                        </div>

                        <div className="bg-slate-50/60 p-4 rounded-2xl border border-slate-200/70 space-y-3.5">
                            <div className="flex flex-col lg:flex-row lg:items-start gap-3">
                                {/* Nama Barang / Uraian: Mode Select Katalog (Locked saat terpilih + tombol X) ATAU Mode Input Manual (BARU) */}
                                <div className="lg:flex-1 min-w-0 relative">
                                    <div className="flex items-center justify-between mb-1.5 gap-2">
                                        <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                                            <span>{isManualMode ? 'Nama Barang Baru' : 'Pilih Barang Katalog / Uraian'}</span>
                                            <span className="text-rose-500">*</span>
                                            {isManualMode && (
                                                <span className="inline-flex items-center rounded-md bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-[10px] font-black uppercase tracking-wider text-amber-800">
                                                    BARU
                                                </span>
                                            )}
                                        </label>
                                        {selectedCatalogItem && !isManualMode && (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                                                <Lock size={10} /> Terpilih ({selectedCatalogItem.item_code || 'Katalog'})
                                            </span>
                                        )}
                                    </div>

                                    {!isManualMode ? (
                                        <div className="relative" ref={dropdownRef}>
                                            {selectedCatalogItem ? (
                                                <div className="relative">
                                                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-teal-600">
                                                        <Lock size={14} />
                                                    </div>
                                                    <input
                                                        type="text"
                                                        readOnly
                                                        value={selectedCatalogItem.name}
                                                        title="Uraian barang katalog terkunci. Klik tombol silang (X) untuk mencari barang lain."
                                                        className="w-full rounded-xl border-2 border-teal-400 bg-teal-50/70 pl-8 pr-9 py-2 text-xs font-bold text-slate-900 cursor-default select-none focus:outline-none shadow-2xs"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={handleClearCatalogSelection}
                                                        title="Batalkan pilihan barang & cari barang lain"
                                                        className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-500 hover:text-rose-600 transition cursor-pointer"
                                                    >
                                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white border border-slate-200 hover:border-rose-300 hover:bg-rose-50 shadow-2xs">
                                                            <X size={12} />
                                                        </span>
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="relative">
                                                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                                                        <Search size={14} />
                                                    </div>
                                                    <input
                                                        ref={nameInputRef}
                                                        type="text"
                                                        value={inputName}
                                                        onChange={(e) => {
                                                            setInputName(e.target.value);
                                                            setIsCatalogDropdownOpen(true);
                                                        }}
                                                        onFocus={() => setIsCatalogDropdownOpen(true)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                if (filteredCatalogItems.length === 1) {
                                                                    handleSelectCatalogItem(filteredCatalogItems[0]);
                                                                }
                                                            }
                                                        }}
                                                        placeholder="Cari & pilih barang dari katalog rekening ini..."
                                                        className="w-full rounded-xl border border-slate-300 bg-white pl-8 pr-8 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                                    />
                                                    {inputName && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setInputName('');
                                                                setIsCatalogDropdownOpen(true);
                                                                nameInputRef.current?.focus();
                                                            }}
                                                            title="Bersihkan kata pencarian"
                                                            className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                                                        >
                                                            <X size={14} />
                                                        </button>
                                                    )}

                                                    {/* Floating Autocomplete Dropdown dari Master Katalog */}
                                                    {isCatalogDropdownOpen && (
                                                        <div className="absolute left-0 right-0 top-full mt-2 z-30 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl py-1 text-xs">
                                                            <div className="px-3 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                                                                <span>Katalog Barang Rekening Ini ({filteredCatalogItems.length})</span>
                                                                {activeCatalogItems.length === 0 && (
                                                                    <span className="text-amber-600 normal-case font-semibold">Katalog kosong</span>
                                                                )}
                                                            </div>
                                                            {filteredCatalogItems.length > 0 ? (
                                                                filteredCatalogItems.map((catItem) => (
                                                                    <button
                                                                        key={catItem.id}
                                                                        type="button"
                                                                        onClick={() => handleSelectCatalogItem(catItem)}
                                                                        className="w-full text-left px-3 py-2.5 hover:bg-teal-50 flex items-center justify-between gap-2 border-b border-slate-50 last:border-0 transition cursor-pointer"
                                                                    >
                                                                        <div className="min-w-0">
                                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                                <p className="font-bold text-slate-900">{catItem.name}</p>
                                                                                {catItem.source === 'USULAN_UNIT' && (
                                                                                    <span className="inline-flex items-center rounded bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-[9px] font-black text-amber-800 uppercase">
                                                                                        Usulan Unit
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                            <p className="text-[10px] text-slate-500 truncate">{catItem.specification || 'Standar RS'}</p>
                                                                        </div>
                                                                        <div className="text-right shrink-0">
                                                                            <span className="font-mono font-bold text-teal-700 block">{formatRupiah(catItem.standard_price)}</span>
                                                                            <span className="text-[10px] text-slate-400 uppercase">/{catItem.unit_type || 'Unit'}</span>
                                                                        </div>
                                                                    </button>
                                                                ))
                                                            ) : (
                                                                <div className="p-3 text-center space-y-2">
                                                                    <p className="text-xs text-slate-500">
                                                                        {inputName.trim()
                                                                            ? `Barang "${inputName}" tidak ditemukan di katalog rekening ini.`
                                                                            : 'Belum ada item katalog pada rekening ini.'}
                                                                    </p>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSwitchToManualMode(inputName)}
                                                                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-300 hover:bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 transition cursor-pointer"
                                                                    >
                                                                        <Plus size={13} />
                                                                        <span>Input Manual sebagai Barang Baru</span>
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="space-y-2">
                                            <div className="relative">
                                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[9px] font-black text-amber-900 uppercase">
                                                    BARU
                                                </span>
                                                <input
                                                    ref={manualInputRef}
                                                    type="text"
                                                    value={inputName}
                                                    onChange={(e) => setInputName(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            qtyInputRef.current?.focus();
                                                        }
                                                    }}
                                                    placeholder="Ketik nama barang baru yang diusulkan..."
                                                    className="w-full rounded-xl border-2 border-amber-300 bg-white pl-14 pr-3.5 py-2 text-xs font-semibold text-slate-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition shadow-2xs"
                                                />
                                            </div>
                                            <input
                                                type="text"
                                                value={inputSpec}
                                                onChange={(e) => setInputSpec(e.target.value)}
                                                placeholder="Spesifikasi / merk / ukuran barang baru (opsional)..."
                                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-700 placeholder-slate-400 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition shadow-2xs"
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* Volume, Satuan, Harga Satuan, Total Biaya */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex lg:items-start gap-2.5 shrink-0">
                                    {/* Volume */}
                                    <div className="lg:w-20">
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Volume <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            ref={qtyInputRef}
                                            type="number"
                                            min="1"
                                            value={inputQty}
                                            onChange={(e) => setInputQty(e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value, 10) || 1))}
                                            onBlur={(e) => setInputQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 text-center font-bold shadow-2xs"
                                        />
                                    </div>

                                    {/* Satuan */}
                                    <div className="lg:w-28">
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Satuan <span className="text-rose-500">*</span>
                                        </label>
                                        <select
                                            value={inputUnit}
                                            onChange={(e) => setInputUnit(e.target.value)}
                                            className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-teal-500 focus:ring-1 focus:ring-teal-500 cursor-pointer text-center font-medium shadow-2xs"
                                        >
                                            {COMMON_UNITS.map((u) => (
                                                <option key={u} value={u}>
                                                    {u}
                                                </option>
                                            ))}
                                            {inputUnit && !COMMON_UNITS.includes(inputUnit) && (
                                                <option value={inputUnit}>{inputUnit}</option>
                                            )}
                                        </select>
                                    </div>

                                    {/* Harga Satuan (Rp) */}
                                    <div className="lg:w-36">
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Harga Satuan (Rp) <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            value={inputPrice}
                                            onChange={(e) => setInputPrice(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleAddItem();
                                                }
                                            }}
                                            placeholder="0"
                                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 font-mono text-right font-medium focus:border-teal-500 focus:ring-1 focus:ring-teal-500 shadow-2xs"
                                        />
                                        {!isManualMode &&
                                            selectedCatalogItem &&
                                            inputPrice !== '' &&
                                            Math.abs(Number(inputPrice || 0) - Number(selectedCatalogItem.standard_price || 0)) > 0.001 && (
                                                <p className="mt-1 text-[10px] font-semibold text-sky-700 leading-tight">
                                                    Awal: {formatRupiah(selectedCatalogItem.standard_price)} (Harga Diperbarui)
                                                </p>
                                            )}
                                    </div>

                                    {/* Total Biaya (Rp) */}
                                    <div className="lg:w-36">
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Total Biaya (Rp)
                                        </label>
                                        <div className="rounded-xl border border-teal-200 bg-teal-50/90 px-3 py-2 text-xs font-bold text-teal-900 font-mono text-right flex items-center justify-end h-[34px] shadow-2xs">
                                            <span>{formatRupiah(Number(inputQty || 0) * Number(inputPrice || 0))}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {quickAddError && (
                                <p className="text-xs font-semibold text-rose-600 animate-fade-in flex items-center gap-1">
                                    <AlertTriangle size={15} className="text-rose-500 shrink-0" /> {quickAddError}
                                </p>
                            )}

                            {/* Action Bar Terpadu */}
                            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-2.5 border-t border-slate-200/70 gap-2.5">
                                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                                    <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${isManualMode ? 'bg-amber-500' : 'bg-teal-500'}`}></span>
                                    <span>
                                        {isManualMode
                                            ? 'Mode Barang Baru aktif: isi detail barang baru lalu tambahkan ke daftar.'
                                            : 'Pilih barang dari katalog atau klik "+ Barang Baru" jika barang tidak tersedia.'}
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center justify-end gap-2 self-end sm:self-auto">
                                    {!isManualMode ? (
                                        <button
                                            type="button"
                                            onClick={() => handleSwitchToManualMode(selectedCatalogItem ? '' : inputName)}
                                            title="Barang tidak ada di katalog? Klik untuk input barang baru secara manual"
                                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 active:scale-95 px-4 py-2 text-xs font-bold text-amber-900 shadow-2xs transition cursor-pointer whitespace-nowrap"
                                        >
                                            <Plus className="h-4 w-4" />
                                            <span>Barang Baru</span>
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => resetItemInputRow(false)}
                                            title="Batalkan mode barang baru & kembali ke pilih katalog"
                                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 active:scale-95 px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs transition cursor-pointer whitespace-nowrap"
                                        >
                                            <X className="h-4 w-4" />
                                            <span>Pilih Katalog</span>
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        onClick={handleAddItem}
                                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-600 bg-teal-600 hover:bg-teal-700 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-2xs transition cursor-pointer whitespace-nowrap"
                                    >
                                        <Plus className="h-4 w-4" />
                                        <span>Tambah ke Daftar Usulan</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* SECTION 5: Tabel Daftar Usulan Belanja */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-2 gap-2">
                            <h3 className="text-sm font-bold text-slate-900 border-b-2 border-emerald-500 pb-0.5 inline-block">
                                5. Daftar Barang yang Diusulkan
                            </h3>
                            <span className="text-xs font-semibold text-slate-600">
                                Total: <strong className="text-slate-900 font-bold bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">{data.items.length}</strong> item belanja
                            </span>
                        </div>

                        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                            <table className="min-w-full divide-y divide-slate-200 text-xs">
                                <thead className="bg-slate-50 font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                                    <tr>
                                        <th className="px-4 py-3 text-left w-36">KODE REKENING</th>
                                        <th className="px-4 py-3 text-left">URAIAN BARANG</th>
                                        <th className="px-3 py-3 text-center w-36">VOL</th>
                                        <th className="px-3 py-3 text-center w-20">SATUAN</th>
                                        <th className="px-4 py-3 text-right w-36">HARGA SATUAN</th>
                                        <th className="px-4 py-3 text-right w-36">TOTAL BIAYA</th>
                                        <th className="px-3 py-3 text-center w-16">AKSI</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 bg-white">
                                    {data.items.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-6 py-12 text-center">
                                                <div className="flex flex-col items-center justify-center max-w-sm mx-auto text-center">
                                                    <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3 border border-slate-200">
                                                        <ShoppingBag className="w-6 h-6 text-slate-400" />
                                                    </div>
                                                    <p className="text-xs font-bold text-slate-700">Belum Ada Barang di Daftar Usulan</p>
                                                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                                                        Pilih klasifikasi rekening di atas, lalu masukkan rincian barang untuk menambahkan ke daftar usulan belanja.
                                                    </p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        data.items.map((it, idx) => {
                                            const isPriceEdited =
                                                !it.is_new &&
                                                it.original_unit_price !== null &&
                                                it.original_unit_price !== undefined &&
                                                Math.abs(Number(it.unit_price || 0) - Number(it.original_unit_price || 0)) > 0.001;

                                            return (
                                                <tr key={it.id || idx} className="hover:bg-slate-50/60 transition">
                                                    <td className="px-4 py-3 font-mono font-semibold text-slate-700 whitespace-nowrap">
                                                        {it.account_code || '-'}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <p className="font-bold text-slate-900">{it.name}</p>
                                                            {it.is_new && (
                                                                <span className="inline-flex items-center rounded bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-[10px] font-black text-amber-800 uppercase">
                                                                    BARU
                                                                </span>
                                                            )}
                                                            {isPriceEdited && (
                                                                <span className="inline-flex items-center rounded bg-sky-50 border border-sky-200 px-1.5 py-0.2 text-[10px] font-black text-sky-800 uppercase">
                                                                    Harga Diperbarui
                                                                </span>
                                                            )}
                                                        </div>
                                                        {it.specification && (
                                                            <p className="text-[11px] text-slate-500 mt-0.5">{it.specification}</p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3 text-center">
                                                        <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white p-0.5 shadow-2xs">
                                                            <button
                                                                type="button"
                                                                disabled={(parseInt(it.quantity, 10) || 1) <= 1}
                                                                onClick={() => handleUpdateItemQuantity(idx, (parseInt(it.quantity, 10) || 1) - 1)}
                                                                title="Kurangi volume"
                                                                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition cursor-pointer font-bold"
                                                            >
                                                                &minus;
                                                            </button>
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                value={it.quantity}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    if (val === '') {
                                                                        const tempItems = data.items.map((row, rowIdx) =>
                                                                            rowIdx === idx ? { ...row, quantity: '', subtotal: 0 } : row
                                                                        );
                                                                        setData('items', tempItems);
                                                                        return;
                                                                    }
                                                                    handleUpdateItemQuantity(idx, val);
                                                                }}
                                                                onBlur={(e) => handleUpdateItemQuantity(idx, e.target.value || 1)}
                                                                aria-label={`Volume ${it.name}`}
                                                                className="w-14 border-none bg-transparent px-1 py-1 text-center text-xs font-bold text-slate-900 focus:outline-none focus:ring-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => handleUpdateItemQuantity(idx, (parseInt(it.quantity, 10) || 0) + 1)}
                                                                title="Tambah volume"
                                                                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-teal-50 hover:text-teal-700 active:scale-95 transition cursor-pointer font-bold"
                                                            >
                                                                +
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3 text-center text-slate-600">
                                                        {it.unit_type}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono text-slate-700 whitespace-nowrap">
                                                        <span className={isPriceEdited ? 'font-bold text-sky-800 block' : 'block'}>
                                                            {formatRupiah(it.unit_price)}
                                                        </span>
                                                        {isPriceEdited && (
                                                            <span className="text-[10px] text-slate-400 line-through block">
                                                                {formatRupiah(it.original_unit_price)}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                                                        {formatRupiah(Number(it.quantity || 0) * Number(it.unit_price || 0))}
                                                    </td>
                                                    <td className="px-3 py-3 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemoveItem(idx)}
                                                            title="Hapus barang ini"
                                                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                            <span className="sr-only">Hapus</span>
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Summary Bar di Bawah Tabel */}
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-3 border-t border-slate-100">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold border border-slate-200 text-[11px]">
                                    Total Item: <strong className="text-slate-900">{data.items.length}</strong>
                                </span>
                                {totalOperasional > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 font-medium border border-teal-200 text-[11px]">
                                        Operasi: <strong className="font-mono font-semibold">{formatRupiah(totalOperasional)}</strong>
                                    </span>
                                )}
                                {totalModal > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 font-medium border border-purple-200 text-[11px]">
                                        Modal: <strong className="font-mono font-semibold">{formatRupiah(totalModal)}</strong>
                                    </span>
                                )}
                            </div>

                            <div className="flex items-center gap-2.5 self-end sm:self-auto">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                    TOTAL ESTIMASI USULAN:
                                </span>
                                <span className="text-base sm:text-lg font-black text-teal-900 font-mono bg-teal-50 px-3.5 py-1 rounded-xl border border-teal-200 shadow-2xs">
                                    {formatRupiah(grandTotal)}
                                </span>
                            </div>
                        </div>
                    </div>
                </form>

                {/* 3. Modal Footer */}
                <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50 px-6 py-4">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                    >
                        Batal
                    </button>

                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={processing || data.items.length === 0}
                        className={`rounded-xl px-5 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer active:scale-95 ${processing || data.items.length === 0
                            ? 'bg-slate-300 cursor-not-allowed'
                            : 'bg-teal-600 hover:bg-teal-700'
                            }`}
                    >
                        {processing ? 'Menyimpan...' : isEdit ? (requisition?.status === 'Ditolak' ? 'Simpan & Ajukan Ulang' : 'Simpan Perubahan') : 'Kirim Usulan Belanja'}
                    </button>
                </div>
            </div>
        </Modal>
    );
}

