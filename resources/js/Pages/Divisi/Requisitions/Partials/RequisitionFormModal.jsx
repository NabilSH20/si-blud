import { useForm, usePage } from "@inertiajs/react";
import {
  AlertTriangle,
  ClipboardList,
  Lock,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import Modal from "@/Components/Modal";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import { formatRupiah } from "@/lib/formatters";

const COMMON_UNITS = [
  "Pcs",
  "Box",
  "Botol",
  "Unit",
  "Roll",
  "Set",
  "Kit",
  "Kg",
  "Liter",
  "Lembar",
  "Rim",
  "Strip",
  "Vial",
  "Ampul",
  "Pack",
  "Tablet",
  "Kapsul",
  "Bungkus",
  "Kotak",
  "Helai",
  "Pasang",
  "Meter",
  "Jirigen",
  "Dug",
  "Bag",
];

export default function RequisitionFormModal({
  show = false,
  onClose = () => {},
  requisition = null,
  initialJenis = "Operasi",
  rbaAccounts = [],
  items = [],
  subKegiatanOptions = [],
  userDivision,
  userUnit,
  defaultFiscalYear,
}) {
  const isEdit = Boolean(requisition?.id);
  const { auth, active_year } = usePage().props;
  const authUser = auth?.user;
  const resolvedYear =
    active_year || defaultFiscalYear || new Date().getFullYear();
  const division = userDivision || authUser?.division;
  const unit = userUnit || authUser?.unit;

  // Sub Kegiatan Cerdas (Smart-Default)
  const smartDefaultSub = useMemo(() => {
    const uName = unit?.name || division?.name || "";
    if (uName) {
      const cleanName = uName
        .replace(/instalasi|bagian|sub bagian|bidang|unit/giu, "")
        .trim()
        .toUpperCase();
      return `PELAYANAN ${cleanName} ${resolvedYear}`;
    }
    return `PELAYANAN KESEHATAN ${resolvedYear}`;
  }, [unit, division, resolvedYear]);

  // Smart-Default Tolok Ukur Kinerja RBA
  const unitDisplayName = unit?.name || division?.name || "Unit Pelayanan";
  const smartDefaultOutput = useMemo(
    () =>
      `1. Terpenuhinya kebutuhan barang/bahan penunjang pelayanan ${unitDisplayName}\n2. Kelancaran kegiatan administrasi dan pelayanan operasional`,
    [unitDisplayName]
  );

  const smartDefaultOutcome = useMemo(
    () =>
      "1. Terlaksananya pelayanan pasien secara bermutu dan tepat waktu sesuai standar SPM\n2. Meningkatnya kepuasan pelanggan terhadap pelayanan RS Jiwa Tampan",
    []
  );

  // Form State Inertia
  const { data, setData, post, put, processing, reset, transform } = useForm({
    jenis_belanja: "Operasi",
    rba_account_id: "",
    budget_year: resolvedYear,
    fiscal_year: new Date().getFullYear(),
    program: "Program Peningkatan Pelayanan Kesehatan Pada BLUD",
    kegiatan: "1. Pelayanan Kesehatan",
    sub_kegiatan: smartDefaultSub,
    tolok_ukur_output: smartDefaultOutput,
    target_output: "100%",
    tolok_ukur_outcome: smartDefaultOutcome,
    target_outcome: "100%",
    nomor_surat_unit: "",
    urgency_reason: "",
    items: [],
  });

  // -------------------------------------------------------------
  // 3. KLASIFIKASI KODE REKENING (100% DINAMIS DARI DATABASE)
  // -------------------------------------------------------------
  const [selectedKategori, setSelectedKategori] = useState(
    initialJenis === "Modal" ? "Modal" : "Operasi"
  );
  const [accountSearchQuery, setAccountSearchQuery] = useState("");
  const [selectedRincianObjekId, setSelectedRincianObjekId] = useState("");

  // Identifikasi akun yang memiliki child (header/induk) vs akun daun (leaf/transaksi)
  const parentCodeSet = useMemo(
    () => new Set(rbaAccounts.map((a) => a.parent_code).filter(Boolean)),
    [rbaAccounts]
  );

  // Map account_code ke objek akun untuk lookup nama induk (parent) secara cepat
  const accountByCodeMap = useMemo(() => {
    const map = new Map();
    for (const a of rbaAccounts) {
      if (a.account_code) {
        map.set(a.account_code, a);
      }
    }
    return map;
  }, [rbaAccounts]);

  // Akun transaksi efektif: akun daun, atau akun detail (level >= 5) yang seluruh sub-akunnya masih Rp 0
  const leafAccounts = useMemo(
    () =>
      rbaAccounts.filter((a) => {
        if (!parentCodeSet.has(a.account_code)) {
          return true;
        }
        const children = rbaAccounts.filter(
          (c) => c.parent_code === a.account_code
        );
        const hasAllocatedChild = children.some(
          (c) => Number(c.total_budget || c.remaining_budget || 0) > 0
        );
        if (hasAllocatedChild) {
          return false;
        }
        return (
          Number(a.total_budget || a.remaining_budget || 0) > 0 ||
          a.account_code.split(".").length >= 5
        );
      }),
    [rbaAccounts, parentCodeSet]
  );

  // Filter akun transaksi berdasarkan Kategori Belanja ('Operasi' vs 'Modal')
  const categoryLeafAccounts = useMemo(
    () =>
      leafAccounts.filter((a) => {
        if (selectedKategori === "Modal") {
          return (
            a.kategori_belanja === "Modal" || a.account_code?.startsWith("1.2")
          );
        }
        return (
          a.kategori_belanja !== "Modal" && !a.account_code?.startsWith("1.2")
        );
      }),
    [leafAccounts, selectedKategori]
  );

  // Filter pencarian cepat (Quick Search) berdasarkan nama akun, kode rekening, atau nama induknya
  const filteredLeafAccounts = useMemo(() => {
    if (!accountSearchQuery.trim()) {
      return categoryLeafAccounts;
    }
    const q = accountSearchQuery.toLowerCase();
    return categoryLeafAccounts.filter((a) => {
      const parentAcc = a.parent_code
        ? accountByCodeMap.get(a.parent_code)
        : null;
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
    for (const acc of filteredLeafAccounts) {
      const parent = acc.parent_code
        ? accountByCodeMap.get(acc.parent_code)
        : null;
      const groupKey = parent
        ? `${parent.account_code} ${parent.account_name}`
        : acc.kategori_belanja === "Modal"
          ? "1.2 Belanja Modal BLUD"
          : "1.1 Belanja Operasi BLUD";
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(acc);
    }
    return groups;
  }, [filteredLeafAccounts, accountByCodeMap]);

  // Otomatis pilih akun pertama pada hasil pencarian aktif jika pilihan saat ini tidak ada di daftar
  useEffect(() => {
    if (filteredLeafAccounts.length > 0) {
      const exists = filteredLeafAccounts.some(
        (ro) => String(ro.id) === String(selectedRincianObjekId)
      );
      if (!exists) {
        setSelectedRincianObjekId(String(filteredLeafAccounts[0].id));
      }
    }
  }, [filteredLeafAccounts, selectedRincianObjekId]);

  // Active Selected RBA Account dari hasil filter aktif
  const activeAccount = useMemo(() => {
    if (filteredLeafAccounts.length === 0) {
      return null;
    }
    return (
      filteredLeafAccounts.find(
        (a) => String(a.id) === String(selectedRincianObjekId)
      ) ||
      filteredLeafAccounts[0] ||
      null
    );
  }, [filteredLeafAccounts, selectedRincianObjekId]);

  // -------------------------------------------------------------
  // 4. INPUT RINCIAN BARANG STATE
  // -------------------------------------------------------------
  const [inputName, setInputName] = useState("");
  const [inputQty, setInputQty] = useState(1);
  const [inputUnit, setInputUnit] = useState("Pcs");
  const [inputPrice, setInputPrice] = useState("");
  const [inputSpec, setInputSpec] = useState("");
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
    setInputName("");
    setSelectedCatalogItem(null);
    setInputQty(1);
    setInputUnit("Pcs");
    setInputPrice("");
    setInputSpec("");
    setIsCatalogDropdownOpen(false);
    setQuickAddError(null);
    setIsManualMode(keepManual);
  };

  // Catalog items matching the currently selected active account
  const activeCatalogItems = useMemo(() => {
    if (!activeAccount) {
      return [];
    }
    return items
      .filter(
        (item) => String(item.rba_account_id) === String(activeAccount.id)
      )
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  }, [items, activeAccount]);

  // Live search catalog items
  const filteredCatalogItems = useMemo(() => {
    if (!inputName.trim()) {
      return activeCatalogItems.slice(0, 15);
    }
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
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Reset catalog selection when user switches RBA account in catalog mode
  useEffect(() => {
    if (
      !isManualMode &&
      selectedCatalogItem &&
      String(selectedCatalogItem.rba_account_id) !==
        String(selectedRincianObjekId)
    ) {
      resetItemInputRow(false);
    }
  }, [selectedRincianObjekId, isManualMode, selectedCatalogItem]);

  // Reset input row & search state cleanly when modal closes
  useEffect(() => {
    if (!show) {
      resetItemInputRow(false);
      setSubmitError(null);
      setAccountSearchQuery("");
    }
  }, [show]);

  const handleSelectCatalogItem = (catItem) => {
    setIsManualMode(false);
    setInputName(catItem.name);
    setInputUnit(catItem.unit_type || "Pcs");
    setInputPrice(catItem.standard_price || 0);
    setInputSpec(catItem.specification || "");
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

  const handleSwitchToManualMode = (prefillName = "") => {
    setSelectedCatalogItem(null);
    setIsCatalogDropdownOpen(false);
    setQuickAddError(null);
    setIsManualMode(true);
    if (typeof prefillName === "string" && prefillName.trim()) {
      setInputName(prefillName);
    } else if (selectedCatalogItem) {
      setInputName("");
      setInputPrice("");
      setInputUnit("Pcs");
      setInputSpec("");
    }
    setTimeout(() => {
      manualInputRef.current?.focus();
    }, 0);
  };

  // Add item to table
  const handleAddItem = () => {
    setQuickAddError(null);

    if (!activeAccount) {
      setQuickAddError("Pilih kode rekening (Rincian Objek) terlebih dahulu.");
      return;
    }

    if (!(isManualMode || selectedCatalogItem)) {
      setQuickAddError(
        'Pilih barang dari daftar katalog terlebih dahulu, atau klik tombol "+ Barang Baru" untuk input manual.'
      );
      return;
    }

    const trimmedName = (
      isManualMode ? inputName : selectedCatalogItem?.name || ""
    ).trim();
    if (!trimmedName) {
      setQuickAddError("Nama barang / uraian tidak boleh kosong.");
      return;
    }

    const qtyNum = Number(inputQty);
    if (Number.isNaN(qtyNum) || qtyNum <= 0) {
      setQuickAddError("Volume barang harus minimal 1.");
      return;
    }

    const priceNum = Number(inputPrice);
    if (inputPrice === "" || Number.isNaN(priceNum) || priceNum < 0) {
      setQuickAddError(
        "Harga satuan barang wajib diisi dan tidak boleh negatif."
      );
      return;
    }

    const isModalAccount =
      selectedKategori === "Modal" ||
      activeAccount.account_code?.startsWith("1.2") ||
      activeAccount.kategori_belanja === "Modal";

    const catalogStandardPrice = selectedCatalogItem
      ? Number(selectedCatalogItem.standard_price || 0)
      : null;
    const isPriceChanged =
      !isManualMode &&
      catalogStandardPrice !== null &&
      Math.abs(priceNum - catalogStandardPrice) > 0.001;

    const newItem = {
      id: Date.now() + Math.random(),
      item_id: isManualMode ? null : selectedCatalogItem?.id || null,
      rba_account_id: activeAccount.id,
      account_code: activeAccount.account_code,
      account_name: activeAccount.account_name,
      jenis_belanja: isModalAccount ? "Modal" : "Operasi",
      name: trimmedName,
      specification:
        inputSpec.trim() ||
        (isManualMode ? null : selectedCatalogItem?.specification) ||
        null,
      unit_type: inputUnit || "Pcs",
      quantity: qtyNum,
      unit_price: priceNum,
      original_unit_price: catalogStandardPrice,
      is_price_updated: isPriceChanged,
      subtotal: qtyNum * priceNum,
      is_new: Boolean(isManualMode),
    };

    setData("items", [...data.items, newItem]);
    resetItemInputRow(false);
  };

  // Update quantity (+/- stepper or direct input) for an item in Section 5 table
  const handleUpdateItemQuantity = (indexToUpdate, rawQuantity) => {
    const parsedQty = Math.max(1, Number.parseInt(rawQuantity, 10) || 1);
    const updatedItems = data.items.map((item, idx) => {
      if (idx !== indexToUpdate) {
        return item;
      }
      return {
        ...item,
        quantity: parsedQty,
        subtotal: parsedQty * Number(item.unit_price || 0),
      };
    });
    setData("items", updatedItems);
  };

  // Remove item from table
  const handleRemoveItem = (indexToRemove) => {
    setData(
      "items",
      data.items.filter((_, idx) => idx !== indexToRemove)
    );
  };

  // Grand total and subtotals calculation
  const grandTotal = useMemo(
    () =>
      data.items.reduce(
        (sum, it) =>
          sum + Number(it.quantity || 0) * Number(it.unit_price || 0),
        0
      ),
    [data.items]
  );

  const totalOperasional = useMemo(
    () =>
      data.items
        .filter((it) => it.jenis_belanja !== "Modal")
        .reduce(
          (sum, it) =>
            sum + Number(it.quantity || 0) * Number(it.unit_price || 0),
          0
        ),
    [data.items]
  );

  const totalModal = useMemo(
    () =>
      data.items
        .filter((it) => it.jenis_belanja === "Modal")
        .reduce(
          (sum, it) =>
            sum + Number(it.quantity || 0) * Number(it.unit_price || 0),
          0
        ),
    [data.items]
  );

  // Handle Create / Edit state initialization cleanly when modal opens
  useEffect(() => {
    if (!show) {
      return;
    }

    setAccountSearchQuery("");
    setSubmitError(null);

    if (isEdit && requisition) {
      const existingDetails =
        requisition.requisition_details || requisition.requisitionDetails || [];
      const loadedItems = existingDetails.map((d, index) => {
        const acc =
          d.rba_account ||
          d.rbaAccount ||
          d.item?.rba_account ||
          d.item?.rbaAccount ||
          requisition.rba_account ||
          {};
        const isItemModal =
          d.jenis_belanja === "Modal" ||
          acc?.kategori_belanja === "Modal" ||
          acc?.account_code?.startsWith("1.2") ||
          (!(acc?.kategori_belanja || acc?.account_code) &&
            requisition.jenis_belanja === "Modal");

        const isItemNew = Boolean(
          d.is_new_item || d.item?.source === "USULAN_UNIT" || !d.item_id
        );
        const basePrice =
          d.original_unit_price !== null && d.original_unit_price !== undefined
            ? Number(d.original_unit_price)
            : d.item
              ? Number(d.item.standard_price || 0)
              : null;
        const isPriceUpdated = Boolean(
          d.is_price_updated ||
            (!isItemNew &&
              basePrice !== null &&
              Math.abs(Number(d.unit_price || 0) - basePrice) > 0.001)
        );

        return {
          id: d.id || `exist-${index}`,
          item_id: d.item_id || null,
          rba_account_id:
            d.rba_account_id ||
            d.item?.rba_account_id ||
            acc?.id ||
            requisition.rba_account_id,
          account_code:
            acc.account_code || (isItemModal ? "1.2.1.2.1" : "1.1.2.1.1"),
          account_name: acc.account_name || "Rekening RBA",
          name:
            d.item?.name ||
            d.item_name ||
            d.manual_item_name ||
            "Barang Usulan",
          unit_type: d.unit_type || d.item?.unit_type || "Pcs",
          quantity: Number(d.quantity_requested || 1),
          unit_price: Number(d.unit_price || 0),
          original_unit_price: basePrice,
          is_price_updated: isPriceUpdated,
          subtotal: Number(
            d.subtotal ||
              Number(d.quantity_requested || 1) * Number(d.unit_price || 0)
          ),
          jenis_belanja: isItemModal ? "Modal" : "Operasi",
          specification: d.specification || d.item?.specification || "",
          is_new: isItemNew,
        };
      });

      setData({
        jenis_belanja: requisition.jenis_belanja || "Campuran",
        rba_account_id: requisition.rba_account_id || "",
        budget_year:
          requisition.budget_year || requisition.fiscal_year || resolvedYear,
        fiscal_year: requisition.fiscal_year || new Date().getFullYear(),
        program:
          requisition.program ||
          "Program Peningkatan Pelayanan Kesehatan Pada BLUD",
        kegiatan: requisition.kegiatan || "1. Pelayanan Kesehatan",
        sub_kegiatan: requisition.sub_kegiatan || smartDefaultSub,
        tolok_ukur_output: requisition.tolok_ukur_output || smartDefaultOutput,
        target_output: requisition.target_output || "100%",
        tolok_ukur_outcome:
          requisition.tolok_ukur_outcome || smartDefaultOutcome,
        target_outcome: requisition.target_outcome || "100%",
        nomor_surat_unit: requisition.nomor_surat_unit || "",
        urgency_reason: requisition.urgency_reason || "",
        items: loadedItems,
      });

      const initialAccountId =
        requisition.rba_account_id || loadedItems[0]?.rba_account_id;
      if (initialAccountId) {
        setSelectedRincianObjekId(String(initialAccountId));
        const targetAcc = rbaAccounts.find(
          (a) => String(a.id) === String(initialAccountId)
        );
        if (targetAcc) {
          const isModal =
            targetAcc.kategori_belanja === "Modal" ||
            targetAcc.account_code?.startsWith("1.2");
          setSelectedKategori(isModal ? "Modal" : "Operasi");
        } else {
          setSelectedKategori(
            requisition.jenis_belanja === "Modal" ? "Modal" : "Operasi"
          );
        }
      } else {
        setSelectedKategori(
          requisition.jenis_belanja === "Modal" ? "Modal" : "Operasi"
        );
      }
    } else {
      const createJenis = initialJenis === "Modal" ? "Modal" : "Operasi";
      setSelectedKategori(createJenis);
      setData({
        jenis_belanja: createJenis,
        rba_account_id: "",
        budget_year: resolvedYear,
        fiscal_year: new Date().getFullYear(),
        program: "Program Peningkatan Pelayanan Kesehatan Pada BLUD",
        kegiatan: "1. Pelayanan Kesehatan",
        sub_kegiatan: smartDefaultSub,
        tolok_ukur_output: smartDefaultOutput,
        target_output: "100%",
        tolok_ukur_outcome: smartDefaultOutcome,
        target_outcome: "100%",
        nomor_surat_unit: "",
        urgency_reason: "",
        items: [],
      });
    }
  }, [show, isEdit, requisition?.id, initialJenis]);

  // Form Submission
  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (!data.program?.trim()) {
      setSubmitError("Program Rumah Sakit wajib diisi.");
      return;
    }

    if (!data.kegiatan?.trim()) {
      setSubmitError("Kegiatan Rumah Sakit wajib diisi.");
      return;
    }

    if (!data.sub_kegiatan?.trim()) {
      setSubmitError("Sub Kegiatan Rumah Sakit wajib diisi.");
      return;
    }

    if (data.items.length === 0) {
      setSubmitError(
        "Daftar usulan belanja masih kosong. Tambahkan minimal 1 item barang ke tabel usulan."
      );
      return;
    }

    let overallJenis = "Operasi";
    if (totalOperasional > 0 && totalModal > 0) {
      overallJenis = "Campuran";
    } else if (totalModal > 0) {
      overallJenis = "Modal";
    }

    const primaryAccountId =
      data.items[0]?.rba_account_id || activeAccount?.id || null;

    const payload = {
      ...data,
      program: data.program.trim(),
      kegiatan: data.kegiatan.trim(),
      sub_kegiatan: data.sub_kegiatan.trim(),
      tolok_ukur_output: data.tolok_ukur_output
        ? data.tolok_ukur_output.trim()
        : null,
      target_output: data.target_output ? data.target_output.trim() : "100%",
      tolok_ukur_outcome: data.tolok_ukur_outcome
        ? data.tolok_ukur_outcome.trim()
        : null,
      target_outcome: data.target_outcome ? data.target_outcome.trim() : "100%",
      jenis_belanja: overallJenis,
      rba_account_id: primaryAccountId,
      total_operasional: totalOperasional,
      total_modal: totalModal,
      total_estimated: grandTotal,
      items: data.items.map((it) => {
        const normalizedQty = Math.max(
          1,
          Number.parseInt(it.quantity, 10) || 1
        );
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
      put(route("requisitions.update", requisition.id), {
        onSuccess: () => {
          reset();
          onClose();
        },
        onError: (errs) => {
          const [firstMsg] = Object.values(errs);
          setSubmitError(
            firstMsg ||
              "Gagal memperbarui usulan belanja. Periksa data kembali."
          );
        },
      });
    } else {
      post(route("requisitions.store"), {
        onSuccess: () => {
          reset();
          onClose();
        },
        onError: (errs) => {
          const [firstMsg] = Object.values(errs);
          setSubmitError(
            firstMsg || "Gagal menyimpan usulan belanja. Periksa data kembali."
          );
        },
      });
    }
  };

  return (
    <Modal maxWidth="6xl" onClose={onClose} show={show}>
      <div className="flex max-h-[92vh] flex-col overflow-hidden rounded-xl bg-white">
        {/* 1. Header Dialog */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <ClipboardList size={18} strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {isEdit
                    ? requisition?.status === "Ditolak"
                      ? "Revisi & Ajukan Ulang Usulan Belanja"
                      : "Ubah Usulan Belanja SI-BLUD"
                    : "Formulir Usulan Belanja SI-BLUD RS Jiwa Tampan"}
                </h2>
                <Badge tone="emerald">
                  TA {data.budget_year || resolvedYear} (Target RBA)
                </Badge>
                <Badge tone="slate">
                  Input {data.fiscal_year || new Date().getFullYear()}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                Unit:{" "}
                <strong className="font-medium text-slate-700">
                  {unit?.name || division?.name || "Unit Kerja"}
                </strong>{" "}
                &bull; Sumber Dana: BLUD RSJ Tampan
              </p>
            </div>
          </div>

          <button
            aria-label="Tutup formulir"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            title="Tutup formulir"
            type="button"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* 2. Body Dialog (Scrollable) */}
        <form
          className="flex-1 space-y-5 overflow-y-auto bg-white p-6"
          onSubmit={handleSubmit}
        >
          {/* Notice for Rejected Requisition */}
          {isEdit &&
            requisition?.status === "Ditolak" &&
            requisition?.notes_perencanaan && (
              <div className="animate-fade-in space-y-1.5 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 shadow-sm">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <AlertTriangle
                    className="shrink-0 text-amber-600"
                    size={17}
                  />
                  <span>
                    Catatan Evaluasi Verifikator (Alasan Usulan Ditolak
                    Sebelumnya):
                  </span>
                </div>
                <p className="pl-6 text-amber-900">
                  <strong className="text-amber-950">Tim Perencanaan:</strong>{" "}
                  {requisition.notes_perencanaan}
                </p>
                <p className="pt-0.5 pl-6 text-[11px] text-amber-700 italic">
                  * Lakukan revisi pada item atau informasi di bawah ini, lalu
                  klik &quot;Simpan &amp; Ajukan Ulang&quot; untuk mengirim
                  kembali ke Tim Perencanaan.
                </p>
              </div>
            )}

          {/* Error Notice */}
          {submitError && (
            <div className="animate-fade-in flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
              <div className="flex items-center gap-2">
                <span>
                  <AlertTriangle
                    className="mr-1 inline text-amber-500"
                    size={18}
                  />
                </span>
                <p>{submitError}</p>
              </div>
              <button
                className="cursor-pointer px-1 font-bold text-rose-500 hover:text-rose-700"
                onClick={() => setSubmitError(null)}
                type="button"
              >
                <X className="mr-1 inline" size={16} />
              </button>
            </div>
          )}

          {/* SECTION 1: Informasi Program & Kegiatan (Format Resmi RBA) */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <h3 className="inline-block border-b-2 border-emerald-500 pb-0.5 text-sm font-bold text-slate-900">
                1. Informasi Program & Kegiatan (RBA)
              </h3>
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="font-medium text-slate-400">
                  Unit Pengusul:
                </span>
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-bold text-slate-800">
                  {unit?.name || division?.name || "Unit Kerja"}
                </span>
              </div>
            </div>

            {/* Baris 1: Program, Kegiatan & Sub Kegiatan */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-4">
                <label
                  className="mb-1 block text-xs font-bold text-slate-700"
                  htmlFor="req_program"
                >
                  Program Rumah Sakit <span className="text-rose-500">*</span>
                </label>
                <input
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 shadow-sm transition focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500"
                  id="req_program"
                  onChange={(e) => setData("program", e.target.value)}
                  placeholder="Program Peningkatan Pelayanan Kesehatan Pada BLUD"
                  title={data.program}
                  type="text"
                  value={data.program}
                />
              </div>

              <div className="md:col-span-3">
                <label
                  className="mb-1 block text-xs font-bold text-slate-700"
                  htmlFor="req_kegiatan"
                >
                  Kegiatan Rumah Sakit <span className="text-rose-500">*</span>
                </label>
                <input
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-800 shadow-sm transition focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500"
                  id="req_kegiatan"
                  onChange={(e) => setData("kegiatan", e.target.value)}
                  placeholder="Contoh: 1. Pelayanan Kesehatan"
                  title={data.kegiatan}
                  type="text"
                  value={data.kegiatan}
                />
              </div>

              <div className="md:col-span-5">
                <div className="mb-1 flex items-center justify-between">
                  <label
                    className="block text-xs font-bold text-slate-700"
                    htmlFor="req_sub_kegiatan"
                  >
                    Sub Kegiatan Rumah Sakit{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] font-normal text-slate-400">
                    Pilih saran / ketik manual
                  </span>
                </div>
                <input
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                  id="req_sub_kegiatan"
                  list="subKegiatanOptionsList"
                  onChange={(e) => setData("sub_kegiatan", e.target.value)}
                  placeholder={`Contoh: PELAYANAN ${unitDisplayName.toUpperCase()} ${resolvedYear}`}
                  type="text"
                  value={data.sub_kegiatan}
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
            <div className="grid grid-cols-1 gap-3 pt-0.5 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label
                  className="mb-1 block text-xs font-semibold text-slate-600"
                  htmlFor="req_nomor_surat_unit"
                >
                  No. Nota Dinas{" "}
                  <span className="font-normal text-slate-400">(Opsional)</span>
                </label>
                <input
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                  id="req_nomor_surat_unit"
                  onChange={(e) => setData("nomor_surat_unit", e.target.value)}
                  placeholder={`Contoh: 020/${(unit?.name || "UNIT").split(" ")[0].toUpperCase()}/${resolvedYear}`}
                  type="text"
                  value={data.nomor_surat_unit}
                />
              </div>

              <div className="sm:col-span-8">
                <label
                  className="mb-1 block text-xs font-semibold text-slate-600"
                  htmlFor="req_urgency_reason"
                >
                  Catatan / Alasan Kebutuhan Belanja{" "}
                  <span className="font-normal text-slate-400">(Opsional)</span>
                </label>
                <input
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                  id="req_urgency_reason"
                  onChange={(e) => setData("urgency_reason", e.target.value)}
                  placeholder="Contoh: Kebutuhan operasional dan kelancaran pelayanan pasien..."
                  type="text"
                  value={data.urgency_reason}
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: Tolok Ukur Kinerja (Format Resmi RBA Langsung di Form) */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <h3 className="inline-block border-b-2 border-emerald-500 pb-0.5 text-sm font-bold text-slate-900">
                  2. Indikator & Tolok Ukur Kinerja (RBA)
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Format resmi tolok ukur capaian kegiatan. Bawaan standar telah
                  disediakan, Anda dapat mengubahnya langsung jika diperlukan.
                </p>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                Otomatis Tercetak di Dokumen RBA
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                    <th className="w-32 border-r border-slate-200 px-4 py-2.5 text-center">
                      INDIKATOR
                    </th>
                    <th className="border-r border-slate-200 px-4 py-2.5 text-center">
                      TOLOK UKUR KINERJA
                    </th>
                    <th className="w-36 px-4 py-2.5 text-center">
                      TARGET KINERJA
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {/* 1. INPUT */}
                  <tr className="bg-slate-50/40">
                    <td className="border-r border-slate-200 bg-slate-50/70 px-4 py-3 text-center align-middle font-bold text-slate-700">
                      <span className="inline-block rounded-md bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                        INPUT
                      </span>
                      <span className="mt-0.5 block text-[10px] font-medium text-slate-500">
                        (Masukan)
                      </span>
                    </td>
                    <td className="border-r border-slate-200 px-4 py-3 text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Anggaran Biaya Belanja
                      </span>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Total estimasi biaya dihitung otomatis dari rincian
                        belanja di bawah.
                      </p>
                    </td>
                    <td className="px-4 py-3 text-center align-middle">
                      <span className="inline-block rounded-lg border border-teal-200 bg-teal-50 px-3 py-1 font-mono text-xs font-bold text-teal-800 shadow-sm">
                        {formatRupiah(grandTotal)}
                      </span>
                    </td>
                  </tr>

                  {/* 2. OUTPUT */}
                  <tr>
                    <td className="border-r border-slate-200 bg-slate-50/70 px-4 py-3 text-center align-middle font-bold text-slate-700">
                      <span className="inline-block rounded-md bg-teal-100/70 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
                        OUTPUT
                      </span>
                      <span className="mt-0.5 block text-[10px] font-medium text-slate-500">
                        (Keluaran)
                      </span>
                    </td>
                    <td className="border-r border-slate-200 px-4 py-3">
                      <textarea
                        className="w-full resize-none rounded-xl border border-slate-200 bg-white p-2.5 text-xs leading-relaxed text-slate-800 placeholder-slate-400 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                        onChange={(e) =>
                          setData("tolok_ukur_output", e.target.value)
                        }
                        placeholder="Contoh: Tersedianya kebutuhan bahan dan sarana operasional pelayanan..."
                        rows={2}
                        value={data.tolok_ukur_output}
                      />
                    </td>
                    <td className="px-4 py-3 text-center align-middle">
                      <div className="flex flex-col items-center justify-center gap-1">
                        <input
                          className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-bold text-slate-800 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                          onChange={(e) =>
                            setData("target_output", e.target.value)
                          }
                          placeholder="100%"
                          type="text"
                          value={data.target_output}
                        />
                        <span className="text-[10px] font-medium text-slate-400">
                          Target Capaian
                        </span>
                      </div>
                    </td>
                  </tr>

                  {/* 3. OUTCOME */}
                  <tr>
                    <td className="border-r border-slate-200 bg-slate-50/70 px-4 py-3 text-center align-middle font-bold text-slate-700">
                      <span className="inline-block rounded-md border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700">
                        OUTCOME
                      </span>
                      <span className="mt-0.5 block text-[10px] font-medium text-slate-500">
                        (Hasil)
                      </span>
                    </td>
                    <td className="border-r border-slate-200 px-4 py-3">
                      <textarea
                        className="w-full resize-none rounded-xl border border-slate-200 bg-white p-2.5 text-xs leading-relaxed text-slate-800 placeholder-slate-400 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                        onChange={(e) =>
                          setData("tolok_ukur_outcome", e.target.value)
                        }
                        placeholder="Contoh: Meningkatnya mutu pelayanan dan kepuasan pasien sesuai standar SPM..."
                        rows={2}
                        value={data.tolok_ukur_outcome}
                      />
                    </td>
                    <td className="px-4 py-3 text-center align-middle">
                      <div className="flex flex-col items-center justify-center gap-1">
                        <input
                          className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center text-xs font-bold text-slate-800 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                          onChange={(e) =>
                            setData("target_outcome", e.target.value)
                          }
                          placeholder="100%"
                          type="text"
                          value={data.target_outcome}
                        />
                        <span className="text-[10px] font-medium text-slate-400">
                          Target Capaian
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* SECTION 3: Klasifikasi Kode Rekening BLUD (100% Dinamis dari Database) */}
          <div className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="inline-block border-b-2 border-emerald-500 pb-0.5 text-sm font-bold text-slate-900">
                  3. Klasifikasi Kode Rekening (RBA BLUD)
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Pilih pos rekening belanja yang sesuai dari anggaran RBA BLUD
                  Rumah Sakit.
                </p>
              </div>
              <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                {categoryLeafAccounts.length} Rekening Aktif
              </span>
            </div>

            {/* Tab Kategori Belanja (Operasi vs Modal) */}
            <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 sm:grid-cols-2">
              <button
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                  selectedKategori === "Operasi"
                    ? "border border-slate-200/60 bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600 hover:bg-slate-200/50 hover:text-slate-900"
                }`}
                onClick={() => {
                  setSelectedKategori("Operasi");
                  setAccountSearchQuery("");
                }}
                type="button"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Belanja Operasi (Barang & Jasa BLUD)
              </button>
              <button
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-all ${
                  selectedKategori === "Modal"
                    ? "border border-slate-200/60 bg-white text-teal-700 shadow-sm"
                    : "text-slate-600 hover:bg-slate-200/50 hover:text-slate-900"
                }`}
                onClick={() => {
                  setSelectedKategori("Modal");
                  setAccountSearchQuery("");
                }}
                type="button"
              >
                <span className="h-2 w-2 rounded-full bg-teal-500" />
                Belanja Modal (Peralatan, Mesin & Gedung BLUD)
              </button>
            </div>

            {/* Baris Pilihan Rekening & Pencarian Cepat */}
            <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
              {/* Dropdown Rekening Dinamis Berdasarkan Database */}
              <div className="md:col-span-8">
                <label
                  className="mb-1 block text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                  htmlFor="req_rba_account_select"
                >
                  Pos Rekening Belanja Terpilih{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm transition-colors focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                    id="req_rba_account_select"
                    onChange={(e) => setSelectedRincianObjekId(e.target.value)}
                    value={selectedRincianObjekId}
                  >
                    {filteredLeafAccounts.length === 0 ? (
                      <option value="">
                        Tidak ada rekening yang cocok dengan pencarian
                      </option>
                    ) : (
                      Object.entries(groupedAccounts).map(
                        ([groupTitle, accList]) => (
                          <optgroup
                            className="bg-slate-50 font-bold text-slate-600"
                            key={groupTitle}
                            label={groupTitle}
                          >
                            {accList.map((acc) => (
                              <option
                                className="bg-white py-1 font-normal text-slate-800"
                                key={acc.id}
                                value={acc.id}
                              >
                                {acc.account_code} - {acc.account_name}
                              </option>
                            ))}
                          </optgroup>
                        )
                      )
                    )}
                  </select>
                </div>
              </div>

              {/* Kolom Pencarian Cepat Rekening */}
              <div className="md:col-span-4">
                <label
                  className="mb-1 block text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                  htmlFor="req_account_search"
                >
                  Cari Cepat Rekening
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Search size={14} />
                  </div>
                  <input
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pr-7 pl-8 text-xs text-slate-800 placeholder-slate-400 shadow-sm transition focus:border-teal-500 focus:bg-white focus:ring-1 focus:ring-teal-500"
                    id="req_account_search"
                    onChange={(e) => setAccountSearchQuery(e.target.value)}
                    placeholder="Ketik nama atau kode..."
                    type="text"
                    value={accountSearchQuery}
                  />
                  {accountSearchQuery && (
                    <button
                      aria-label="Hapus pencarian rekening"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      onClick={() => setAccountSearchQuery("")}
                      type="button"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Bar Info Rekening Aktif */}
            {activeAccount && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-100 bg-teal-50/60 p-2.5 text-xs text-teal-900">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-teal-700">
                    Pos Rekening Terpilih:
                  </span>
                  <span className="rounded border border-teal-200 bg-white px-2 py-0.5 font-mono font-bold text-teal-900">
                    [{activeAccount.account_code}]
                  </span>
                  <span className="font-semibold text-slate-800">
                    {activeAccount.account_name}
                  </span>
                </div>
                <div className="text-[11px] font-medium text-teal-700">
                  {activeCatalogItems.length > 0 ? (
                    <span>
                      {activeCatalogItems.length} item tersedia di katalog
                    </span>
                  ) : (
                    <span className="text-amber-700">
                      Belum ada item katalog (bisa input manual)
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* SECTION 4: Input Rincian Barang */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <h3 className="inline-block border-b-2 border-emerald-500 pb-0.5 text-sm font-bold text-slate-900">
                  4. Input Rincian Barang
                </h3>
                {isManualMode && (
                  <span className="inline-flex items-center rounded-md border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-amber-800 uppercase">
                    BARU &bull; Input Manual
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-400">
                {isManualMode
                  ? "Isi nama barang baru, volume, satuan & harga, lalu klik Tambah ke Daftar Usulan"
                  : "Pilih barang dari katalog (atau klik + Barang Baru bila tidak tersedia)"}
              </span>
            </div>

            <div className="space-y-3.5 rounded-2xl border border-slate-200/70 bg-slate-50/60 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                {/* Nama Barang / Uraian: Mode Select Katalog (Locked saat terpilih + tombol X) ATAU Mode Input Manual (BARU) */}
                <div className="relative min-w-0 lg:flex-1">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700"
                      htmlFor="req_item_name"
                    >
                      <span>
                        {isManualMode
                          ? "Nama Barang Baru"
                          : "Pilih Barang Katalog / Uraian"}
                      </span>
                      <span className="text-rose-500">*</span>
                      {isManualMode && (
                        <span className="py-0.2 inline-flex items-center rounded-md border border-amber-300 bg-amber-100 px-1.5 text-[10px] font-semibold tracking-wider text-amber-800 uppercase">
                          BARU
                        </span>
                      )}
                    </label>
                    {selectedCatalogItem && !isManualMode && (
                      <span className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
                        <Lock size={10} /> Terpilih (
                        {selectedCatalogItem.item_code || "Katalog"})
                      </span>
                    )}
                  </div>

                  {isManualMode ? (
                    <div className="space-y-2">
                      <div className="relative">
                        <span className="absolute top-1/2 left-2.5 -translate-y-1/2 rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold text-amber-900 uppercase">
                          BARU
                        </span>
                        <input
                          className="w-full rounded-lg border border-amber-400 bg-white py-2 pr-3.5 pl-14 text-xs font-medium text-slate-900 transition focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
                          id="req_item_name"
                          onChange={(e) => setInputName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              qtyInputRef.current?.focus();
                            }
                          }}
                          placeholder="Ketik nama barang baru yang diusulkan..."
                          ref={manualInputRef}
                          type="text"
                          value={inputName}
                        />
                      </div>
                      <input
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-700 placeholder-slate-400 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                        onChange={(e) => setInputSpec(e.target.value)}
                        placeholder="Spesifikasi / merk / ukuran barang baru (opsional)..."
                        type="text"
                        value={inputSpec}
                      />
                    </div>
                  ) : (
                    <div className="relative" ref={dropdownRef}>
                      {selectedCatalogItem ? (
                        <div className="relative">
                          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-teal-600">
                            <Lock size={14} />
                          </div>
                          <input
                            className="w-full cursor-default rounded-lg border border-emerald-500 bg-emerald-50/70 py-2 pr-9 pl-8 text-xs font-semibold text-slate-900 select-none focus:outline-none"
                            id="req_item_name"
                            readOnly
                            title="Uraian barang katalog terkunci. Klik tombol silang (X) untuk mencari barang lain."
                            type="text"
                            value={selectedCatalogItem.name}
                          />
                          <button
                            className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-2.5 text-slate-500 transition hover:text-rose-600"
                            onClick={handleClearCatalogSelection}
                            title="Batalkan pilihan barang & cari barang lain"
                            type="button"
                          >
                            <span className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 bg-white shadow-sm hover:border-rose-300 hover:bg-rose-50">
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
                            className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-8 pl-8 text-xs text-slate-900 placeholder-slate-400 shadow-sm transition focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                            id="req_item_name"
                            onChange={(e) => {
                              setInputName(e.target.value);
                              setIsCatalogDropdownOpen(true);
                            }}
                            onFocus={() => setIsCatalogDropdownOpen(true)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                if (filteredCatalogItems.length === 1) {
                                  handleSelectCatalogItem(
                                    filteredCatalogItems[0]
                                  );
                                }
                              }
                            }}
                            placeholder="Cari & pilih barang dari katalog rekening ini..."
                            ref={nameInputRef}
                            type="text"
                            value={inputName}
                          />
                          {inputName && (
                            <button
                              className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-2.5 text-slate-400 hover:text-slate-600"
                              onClick={() => {
                                setInputName("");
                                setIsCatalogDropdownOpen(true);
                                nameInputRef.current?.focus();
                              }}
                              title="Bersihkan kata pencarian"
                              type="button"
                            >
                              <X size={14} />
                            </button>
                          )}

                          {/* Floating Autocomplete Dropdown dari Master Katalog */}
                          {isCatalogDropdownOpen && (
                            <div className="absolute top-full right-0 left-0 z-30 mt-2 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 text-xs shadow-xl">
                              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                <span>
                                  Katalog Barang Rekening Ini (
                                  {filteredCatalogItems.length})
                                </span>
                                {activeCatalogItems.length === 0 && (
                                  <span className="font-semibold text-amber-600 normal-case">
                                    Katalog kosong
                                  </span>
                                )}
                              </div>
                              {filteredCatalogItems.length > 0 ? (
                                filteredCatalogItems.map((catItem) => (
                                  <button
                                    className="flex w-full cursor-pointer items-center justify-between gap-2 border-b border-slate-50 px-3 py-2.5 text-left transition last:border-0 hover:bg-teal-50"
                                    key={catItem.id}
                                    onClick={() =>
                                      handleSelectCatalogItem(catItem)
                                    }
                                    type="button"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <p className="font-bold text-slate-900">
                                          {catItem.name}
                                        </p>
                                        {catItem.source === "USULAN_UNIT" && (
                                          <span className="py-0.2 inline-flex items-center rounded border border-amber-300 bg-amber-100 px-1.5 text-[9px] font-semibold text-amber-800 uppercase">
                                            Usulan Unit
                                          </span>
                                        )}
                                      </div>
                                      <p className="truncate text-[10px] text-slate-500">
                                        {catItem.specification || "Standar RS"}
                                      </p>
                                    </div>
                                    <div className="shrink-0 text-right">
                                      <span className="block font-mono font-bold text-teal-700">
                                        {formatRupiah(catItem.standard_price)}
                                      </span>
                                      <span className="text-[10px] text-slate-400 uppercase">
                                        /{catItem.unit_type || "Unit"}
                                      </span>
                                    </div>
                                  </button>
                                ))
                              ) : (
                                <div className="space-y-2 p-3 text-center">
                                  <p className="text-xs text-slate-500">
                                    {inputName.trim()
                                      ? `Barang "${inputName}" tidak ditemukan di katalog rekening ini.`
                                      : "Belum ada item katalog pada rekening ini."}
                                  </p>
                                  <button
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                                    onClick={() =>
                                      handleSwitchToManualMode(inputName)
                                    }
                                    type="button"
                                  >
                                    <Plus size={13} />
                                    <span>
                                      Input Manual sebagai Barang Baru
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Volume, Satuan, Harga Satuan, Total Biaya */}
                <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4 lg:flex lg:items-start">
                  {/* Volume */}
                  <div className="lg:w-20">
                    <label
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                      htmlFor="req_item_qty"
                    >
                      Volume <span className="text-rose-500">*</span>
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-center text-xs font-bold text-slate-900 shadow-sm focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                      id="req_item_qty"
                      min="1"
                      onBlur={(e) =>
                        setInputQty(
                          Math.max(1, Number.parseInt(e.target.value, 10) || 1)
                        )
                      }
                      onChange={(e) =>
                        setInputQty(
                          e.target.value === ""
                            ? ""
                            : Math.max(
                                1,
                                Number.parseInt(e.target.value, 10) || 1
                              )
                        )
                      }
                      ref={qtyInputRef}
                      type="number"
                      value={inputQty}
                    />
                  </div>

                  {/* Satuan */}
                  <div className="lg:w-28">
                    <label
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                      htmlFor="req_item_unit"
                    >
                      Satuan <span className="text-rose-500">*</span>
                    </label>
                    <select
                      className="w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-center text-xs font-medium text-slate-900 shadow-sm focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                      id="req_item_unit"
                      onChange={(e) => setInputUnit(e.target.value)}
                      value={inputUnit}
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
                    <label
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                      htmlFor="req_item_price"
                    >
                      Harga Satuan (Rp) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-right font-mono text-xs font-medium text-slate-900 shadow-sm focus:border-teal-500 focus:ring-1 focus:ring-teal-500"
                      id="req_item_price"
                      min="0"
                      onChange={(e) => setInputPrice(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddItem();
                        }
                      }}
                      placeholder="0"
                      type="number"
                      value={inputPrice}
                    />
                    {!isManualMode &&
                      selectedCatalogItem &&
                      inputPrice !== "" &&
                      Math.abs(
                        Number(inputPrice || 0) -
                          Number(selectedCatalogItem.standard_price || 0)
                      ) > 0.001 && (
                        <p className="mt-1 text-[10px] leading-tight font-semibold text-sky-700">
                          Awal:{" "}
                          {formatRupiah(selectedCatalogItem.standard_price)}{" "}
                          (Harga Diperbarui)
                        </p>
                      )}
                  </div>

                  {/* Total Biaya (Rp) */}
                  <div className="lg:w-36">
                    <span className="mb-1.5 block text-xs font-bold text-slate-700">
                      Total Biaya (Rp)
                    </span>
                    <div className="flex h-[34px] items-center justify-end rounded-xl border border-teal-200 bg-teal-50/90 px-3 py-2 text-right font-mono text-xs font-bold text-teal-900 shadow-sm">
                      <span>
                        {formatRupiah(
                          Number(inputQty || 0) * Number(inputPrice || 0)
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {quickAddError && (
                <p className="animate-fade-in flex items-center gap-1 text-xs font-semibold text-rose-600">
                  <AlertTriangle className="shrink-0 text-rose-500" size={15} />{" "}
                  {quickAddError}
                </p>
              )}

              {/* Action Bar Terpadu */}
              <div className="flex flex-col items-start justify-between gap-2.5 border-t border-slate-200/70 pt-2.5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span
                    className={`inline-block h-2 w-2 shrink-0 rounded-full ${isManualMode ? "bg-amber-500" : "bg-teal-500"}`}
                  />
                  <span>
                    {isManualMode
                      ? "Mode Barang Baru aktif: isi detail barang baru lalu tambahkan ke daftar."
                      : 'Pilih barang dari katalog atau klik "+ Barang Baru" jika barang tidak tersedia.'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 self-end sm:self-auto">
                  {isManualMode ? (
                    <button
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold whitespace-nowrap text-slate-700 shadow-sm transition hover:bg-slate-100 active:scale-95"
                      onClick={() => resetItemInputRow(false)}
                      title="Batalkan mode barang baru & kembali ke pilih katalog"
                      type="button"
                    >
                      <X className="h-4 w-4" />
                      <span>Pilih Katalog</span>
                    </button>
                  ) : (
                    <button
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-bold whitespace-nowrap text-amber-900 shadow-sm transition hover:bg-amber-100 active:scale-95"
                      onClick={() =>
                        handleSwitchToManualMode(
                          selectedCatalogItem ? "" : inputName
                        )
                      }
                      title="Barang tidak ada di katalog? Klik untuk input barang baru secara manual"
                      type="button"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Barang Baru</span>
                    </button>
                  )}

                  <button
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-teal-600 bg-teal-600 px-4 py-2 text-xs font-bold whitespace-nowrap text-white shadow-sm transition hover:bg-teal-700 active:scale-95"
                    onClick={handleAddItem}
                    type="button"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah ke Daftar Usulan</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 5: Tabel Daftar Usulan Belanja */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <h3 className="inline-block border-b-2 border-emerald-500 pb-0.5 text-sm font-bold text-slate-900">
                5. Daftar Barang yang Diusulkan
              </h3>
              <span className="text-xs font-semibold text-slate-600">
                Total:{" "}
                <strong className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-bold text-slate-900">
                  {data.items.length}
                </strong>{" "}
                item belanja
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                  <tr>
                    <th className="w-36 px-4 py-3 text-center">
                      KODE REKENING
                    </th>
                    <th className="px-4 py-3 text-center">URAIAN BARANG</th>
                    <th className="w-36 px-3 py-3 text-center">VOL</th>
                    <th className="w-20 px-3 py-3 text-center">SATUAN</th>
                    <th className="w-36 px-4 py-3 text-center">HARGA SATUAN</th>
                    <th className="w-36 px-4 py-3 text-center">TOTAL BIAYA</th>
                    <th className="w-16 px-3 py-3 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.items.length === 0 ? (
                    <tr>
                      <td className="px-6 py-12 text-center" colSpan={7}>
                        <div className="mx-auto flex max-w-sm flex-col items-center justify-center text-center">
                          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-slate-400">
                            <ShoppingBag className="h-6 w-6 text-slate-400" />
                          </div>
                          <p className="text-xs font-bold text-slate-700">
                            Belum Ada Barang di Daftar Usulan
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                            Pilih klasifikasi rekening di atas, lalu masukkan
                            rincian barang untuk menambahkan ke daftar usulan
                            belanja.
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
                        Math.abs(
                          Number(it.unit_price || 0) -
                            Number(it.original_unit_price || 0)
                        ) > 0.001;

                      return (
                        <tr
                          className="transition hover:bg-slate-50/60"
                          key={it.id || idx}
                        >
                          <td className="px-4 py-3 font-mono font-semibold whitespace-nowrap text-slate-700">
                            {it.account_code || "-"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-slate-900">
                                {it.name}
                              </p>
                              {it.is_new && <Badge tone="amber">Baru</Badge>}
                              {isPriceEdited && (
                                <Badge tone="teal">Harga Diperbarui</Badge>
                              )}
                            </div>
                            {it.specification && (
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {it.specification}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white p-0.5 shadow-sm">
                              <button
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg font-bold text-slate-600 transition hover:bg-teal-50 hover:text-teal-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                                disabled={
                                  (Number.parseInt(it.quantity, 10) || 1) <= 1
                                }
                                onClick={() =>
                                  handleUpdateItemQuantity(
                                    idx,
                                    (Number.parseInt(it.quantity, 10) || 1) - 1
                                  )
                                }
                                title="Kurangi volume"
                                type="button"
                              >
                                &minus;
                              </button>
                              <input
                                aria-label={`Volume ${it.name}`}
                                className="w-14 [appearance:textfield] border-none bg-transparent px-1 py-1 text-center text-xs font-bold text-slate-900 focus:ring-0 focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                min="1"
                                onBlur={(e) =>
                                  handleUpdateItemQuantity(
                                    idx,
                                    e.target.value || 1
                                  )
                                }
                                onChange={(e) => {
                                  const val = e.target.value;
                                  if (val === "") {
                                    const tempItems = data.items.map(
                                      (row, rowIdx) =>
                                        rowIdx === idx
                                          ? {
                                              ...row,
                                              quantity: "",
                                              subtotal: 0,
                                            }
                                          : row
                                    );
                                    setData("items", tempItems);
                                    return;
                                  }
                                  handleUpdateItemQuantity(idx, val);
                                }}
                                type="number"
                                value={it.quantity}
                              />
                              <button
                                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg font-bold text-slate-600 transition hover:bg-teal-50 hover:text-teal-700 active:scale-95"
                                onClick={() =>
                                  handleUpdateItemQuantity(
                                    idx,
                                    (Number.parseInt(it.quantity, 10) || 0) + 1
                                  )
                                }
                                title="Tambah volume"
                                type="button"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center text-slate-600">
                            {it.unit_type}
                          </td>
                          <td className="px-4 py-3 text-right font-mono whitespace-nowrap text-slate-700">
                            <span
                              className={
                                isPriceEdited
                                  ? "block font-bold text-sky-800"
                                  : "block"
                              }
                            >
                              {formatRupiah(it.unit_price)}
                            </span>
                            {isPriceEdited && (
                              <span className="block text-[10px] text-slate-400 line-through">
                                {formatRupiah(it.original_unit_price)}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold whitespace-nowrap text-slate-900">
                            {formatRupiah(
                              Number(it.quantity || 0) *
                                Number(it.unit_price || 0)
                            )}
                          </td>
                          <td className="px-3 py-3 text-center">
                            <button
                              className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
                              onClick={() => handleRemoveItem(idx)}
                              title="Hapus barang ini"
                              type="button"
                            >
                              <Trash2 className="h-4 w-4" />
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
            <div className="flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                  Total Item:{" "}
                  <strong className="text-slate-900">
                    {data.items.length}
                  </strong>
                </span>
                {totalOperasional > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-800">
                    Operasi:{" "}
                    <strong className="font-mono font-semibold">
                      {formatRupiah(totalOperasional)}
                    </strong>
                  </span>
                )}
                {totalModal > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 tabular-nums">
                    Modal:{" "}
                    <strong className="font-mono font-semibold">
                      {formatRupiah(totalModal)}
                    </strong>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 self-end sm:self-auto">
                <span className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                  TOTAL ESTIMASI USULAN:
                </span>
                <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-1 font-mono text-base font-bold text-emerald-800 tabular-nums sm:text-lg">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>
          </div>
        </form>

        {/* 3. Modal Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
          <ProcessIndicator
            active={processing}
            phases={["Menyimpan usulan belanja"]}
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
              disabled={processing || data.items.length === 0}
              onClick={handleSubmit}
              size="md"
              variant="primary"
            >
              {isEdit
                ? requisition?.status === "Ditolak"
                  ? "Simpan & Ajukan Ulang"
                  : "Simpan Perubahan"
                : "Kirim Usulan Belanja"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
