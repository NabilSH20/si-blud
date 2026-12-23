import { Head, router, useForm } from "@inertiajs/react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import DeleteConfirmationModal from "@/Components/DeleteConfirmationModal";
import Modal from "@/Components/Modal";
import Pagination from "@/Components/Pagination";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import PerencanaanLayout from "@/Layouts/PerencanaanLayout";
import { formatRupiah } from "@/lib/formatters";
import ItemFormModal from "./Partials/ItemFormModal";

export default function Index({
  items = [],
  rbaAccounts = [],
  nextItemCode = "",
  success,
  error,
  sourceFilter = "ALL",
}) {
  const [search, setSearch] = useState("");
  const [selectedSource, setSelectedSource] = useState(sourceFilter);
  const [selectedUnit, setSelectedUnit] = useState("ALL");
  const [selectedRba, setSelectedRba] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [detailItem, setDetailItem] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(null);
  const itemsPerPage = 15;

  useEffect(() => {
    setSelectedSource(sourceFilter);
  }, [sourceFilter]);

  const deleteForm = useForm();

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("create")) {
      setEditingItem(null);
      setIsFormModalOpen(true);
    }
    const editId = params.get("edit");
    if (editId && items.length > 0) {
      const found = items.find((i) => String(i.id) === String(editId));
      if (found) {
        setEditingItem(found);
        setIsFormModalOpen(true);
      }
    }
  }, [items]);

  const sourceCounts = useMemo(() => {
    const standar = items.filter(
      (i) => (i.source || "STANDAR") === "STANDAR"
    ).length;
    const usulan = items.filter(
      (i) => i.source === "USULAN_UNIT" || i.price_status === "PENDING"
    ).length;
    const pendingPrice = items.filter(
      (i) => i.price_status === "PENDING"
    ).length;
    return { all: items.length, standar, usulan, pendingPrice };
  }, [items]);

  const unitTypes = useMemo(() => {
    const set = new Set(items.map((i) => i.unit_type).filter(Boolean));
    return ["ALL", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [items]);

  const filteredItems = useMemo(() => {
    const result = items.filter((item) => {
      const itemSource = item.source || "STANDAR";
      let matchesSource = true;
      if (selectedSource === "USULAN_UNIT") {
        matchesSource =
          itemSource === "USULAN_UNIT" || item.price_status === "PENDING";
      } else if (selectedSource !== "ALL") {
        matchesSource = itemSource === selectedSource;
      }

      const matchesUnit =
        selectedUnit === "ALL" || item.unit_type === selectedUnit;
      const matchesRba =
        selectedRba === "ALL" ||
        String(item.rba_account_id) === String(selectedRba);

      if (!(matchesSource && matchesUnit && matchesRba)) {
        return false;
      }

      if (!search.trim()) {
        return true;
      }

      const q = search.toLowerCase();
      return (
        item.name?.toLowerCase().includes(q) ||
        item.item_code?.toLowerCase().includes(q) ||
        item.specification?.toLowerCase().includes(q) ||
        item.rba_account?.account_code?.toLowerCase().includes(q) ||
        item.rba_account?.account_name?.toLowerCase().includes(q) ||
        item.origin_unit?.name?.toLowerCase().includes(q) ||
        item.origin_unit?.unit_code?.toLowerCase().includes(q) ||
        item.price_origin_unit?.name?.toLowerCase().includes(q)
      );
    });

    if (selectedSource === "USULAN_UNIT") {
      return [...result].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    }

    return result;
  }, [items, search, selectedUnit, selectedRba, selectedSource]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedUnit, selectedRba, selectedSource]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage) || 1;
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, currentPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const openCreateModal = () => {
    setEditingItem(null);
    setIsFormModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setIsFormModalOpen(true);
  };

  const submitDelete = (e) => {
    if (e?.preventDefault) {
      e.preventDefault();
    }
    if (!confirmingDelete) {
      return;
    }
    deleteForm.delete(route("items.destroy", confirmingDelete.id), {
      preserveScroll: true,
      onSuccess: (page) => {
        setConfirmingDelete(null);
        const errMsg = page?.props?.error || page?.props?.flash?.error;
        if (errMsg) {
          Swal.fire({
            toast: true,
            position: "top-end",
            icon: "error",
            title: errMsg,
            showConfirmButton: false,
            timer: 3500,
            timerProgressBar: true,
          });
          return;
        }
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: "Barang berhasil dihapus",
          showConfirmButton: false,
          timer: 2500,
          timerProgressBar: true,
        });
      },
    });
  };

  const confirmAndRunItemAction = ({
    title,
    text,
    confirmButtonColor = "#059669",
    confirmButtonText,
    routeName,
    itemId,
    toastIcon = "success",
    toastTitle,
  }) => {
    Swal.fire({
      title,
      text,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor,
      cancelButtonColor: "#64748b",
      confirmButtonText,
      cancelButtonText: "Batal",
    }).then((result) => {
      if (result.isConfirmed) {
        router.patch(
          route(routeName, itemId),
          {},
          {
            preserveScroll: true,
            onSuccess: (page) => {
              const errMsg = page?.props?.error || page?.props?.flash?.error;
              if (errMsg) {
                Swal.fire({
                  toast: true,
                  position: "top-end",
                  icon: "error",
                  title: errMsg,
                  showConfirmButton: false,
                  timer: 3500,
                  timerProgressBar: true,
                });
                return;
              }
              Swal.fire({
                toast: true,
                position: "top-end",
                icon: toastIcon,
                title: toastTitle,
                showConfirmButton: false,
                timer: 2500,
                timerProgressBar: true,
              });
            },
          }
        );
      }
    });
  };

  const handleVerifyStandard = (item) =>
    confirmAndRunItemAction({
      title: "Sahkan Jadi Standar Baku?",
      text: `Barang baru "${item.name}" (${item.item_code}) akan disahkan menjadi standar pengadaan resmi RS Jiwa Tampan.`,
      confirmButtonColor: "#059669",
      confirmButtonText: "Ya, Sah",
      routeName: "items.verify-standard",
      itemId: item.id,
      toastTitle: `Barang "${item.name}" disahkan jadi Standar Baku RS`,
    });

  const handleRejectStandard = (item) =>
    confirmAndRunItemAction({
      title: "Tandai Barang Tidak Sah?",
      text: `Barang usulan baru "${item.name}" (${item.item_code}) akan ditandai Tidak Sah dan ditolak dari pengajuan menunggu telaah terkait.`,
      confirmButtonColor: "#e11d48",
      confirmButtonText: "Ya, Tidak Sah",
      routeName: "items.reject-standard",
      itemId: item.id,
      toastIcon: "info",
      toastTitle: `Barang "${item.name}" ditandai Tidak Sah`,
    });

  const handleVerifyPrice = (item) =>
    confirmAndRunItemAction({
      title: "Sahkan Pembaruan Harga?",
      text: `Harga standar "${item.name}" akan diperbarui dari ${formatRupiah(item.standard_price)} menjadi ${formatRupiah(item.pending_price)}.`,
      confirmButtonColor: "#059669",
      confirmButtonText: "Ya, Sahkan Harga",
      routeName: "items.verify-price",
      itemId: item.id,
      toastTitle: `Harga baru "${item.name}" disahkan`,
    });

  const handleRejectPrice = (item) =>
    confirmAndRunItemAction({
      title: "Tolak Pembaruan Harga?",
      text: `Usulan harga ${formatRupiah(item.pending_price)} untuk "${item.name}" akan ditolak (Tidak Sah). Katalog tetap memakai harga awal ${formatRupiah(item.standard_price)}.`,
      confirmButtonColor: "#e11d48",
      confirmButtonText: "Ya, Tidak Sah",
      routeName: "items.reject-price",
      itemId: item.id,
      toastIcon: "info",
      toastTitle: `Pembaruan harga "${item.name}" ditolak`,
    });

  return (
    <PerencanaanLayout>
      <Head title="Katalog SSH - SI-BLUD RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <Button onClick={openCreateModal} size="md" variant="primary">
              <Plus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              Tambah Barang
            </Button>
          }
          description={
            sourceFilter === "USULAN_UNIT"
              ? "Daftar barang baru yang diusulkan oleh Unit Pengusul dan menunggu proses pengesahan."
              : "Daftar barang acuan standar pengadaan (Katalog SSH) beserta pos rekening RBA dan harga standar."
          }
          title={
            sourceFilter === "USULAN_UNIT" ? "Usulan Unit Baru" : "Katalog SSH"
          }
        />

        {success && (
          <div
            className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
            role="status"
          >
            <CheckCircle2
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-emerald-600"
              strokeWidth={1.75}
            />
            <p className="flex-1">{success}</p>
          </div>
        )}

        {error && (
          <div
            className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            role="alert"
          >
            <AlertCircle
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-rose-600"
              strokeWidth={1.75}
            />
            <p className="flex-1">{error}</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            hint="Total item dalam Katalog SSH"
            icon={Package}
            iconTone="emerald"
            label="Total Barang"
            value={sourceCounts.all}
          />
          <StatCard
            hint="Acuan resmi RS Jiwa Tampan"
            icon={CheckCircle2}
            iconTone="teal"
            label="Standar Baku RS"
            value={sourceCounts.standar}
          />
          <StatCard
            hint={`${sourceCounts.pendingPrice} usulan perubahan harga`}
            icon={Clock}
            iconTone="amber"
            label="Menunggu Pengesahan"
            value={sourceCounts.usulan}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  aria-label="Cari barang katalog"
                  className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, kode, rekening..."
                  type="text"
                  value={search}
                />
                {search && (
                  <button
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    onClick={() => setSearch("")}
                    type="button"
                  >
                    <X
                      aria-hidden="true"
                      className="h-3.5 w-3.5"
                      strokeWidth={1.75}
                    />
                  </button>
                )}
              </div>

              {rbaAccounts.length > 0 && (
                <select
                  aria-label="Filter Pos Rekening RBA"
                  className="h-9 max-w-[260px] truncate rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSelectedRba(e.target.value)}
                  value={selectedRba}
                >
                  <option value="ALL">Semua Rekening RBA</option>
                  {rbaAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      [{acc.account_code}] {acc.account_name}
                    </option>
                  ))}
                </select>
              )}

              {unitTypes.length > 2 && (
                <select
                  aria-label="Filter Satuan Barang"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSelectedUnit(e.target.value)}
                  value={selectedUnit}
                >
                  <option value="ALL">Semua Satuan</option>
                  {unitTypes
                    .filter((u) => u !== "ALL")
                    .map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                </select>
              )}
            </div>

            <span className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
              <span className="font-semibold text-slate-900">
                {filteredItems.length}
              </span>{" "}
              dari {items.length} barang
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="w-12 px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    No
                  </th>
                  <th className="w-28 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Kode
                  </th>
                  <th className="min-w-[220px] px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Nama Barang
                  </th>
                  <th className="w-40 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Pos Rekening RBA
                  </th>
                  <th className="w-24 px-3 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Satuan
                  </th>
                  <th className="w-36 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Harga Standar
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        action={
                          !(
                            search ||
                            selectedUnit !== "ALL" ||
                            selectedRba !== "ALL" ||
                            selectedSource !== "ALL"
                          ) && (
                            <Button
                              onClick={openCreateModal}
                              size="sm"
                              variant="primary"
                            >
                              <Plus
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                              />
                              Tambah Barang
                            </Button>
                          )
                        }
                        description={
                          search ||
                          selectedUnit !== "ALL" ||
                          selectedRba !== "ALL" ||
                          selectedSource !== "ALL"
                            ? "Coba ganti kata kunci atau setel ulang filter pencarian."
                            : "Klik Tambah Barang untuk memasukkan acuan standar pengadaan baru."
                        }
                        icon={Package}
                        title="Tidak ada data barang katalog"
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item, idx) => (
                    <tr
                      className={`transition-colors ${
                        item.source === "USULAN_UNIT"
                          ? "bg-amber-50/40 hover:bg-amber-50/80"
                          : "bg-white even:bg-slate-50/40 hover:bg-slate-100/60"
                      }`}
                      key={item.id}
                    >
                      <td className="px-3 py-3 text-center align-middle text-slate-500 tabular-nums">
                        {(currentPage - 1) * itemsPerPage + idx + 1}
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <Badge className="font-mono font-semibold" tone="teal">
                          {item.item_code}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <span className="font-semibold text-slate-900">
                            {item.name}
                          </span>
                          {(item.source || "STANDAR") === "STANDAR" ? (
                            <Badge dot tone="emerald">
                              Standar RS
                            </Badge>
                          ) : item.source === "DITOLAK" ? (
                            <Badge dot tone="rose">
                              Tidak Sah
                            </Badge>
                          ) : (
                            <>
                              <Badge tone="amber">Baru</Badge>
                              <Badge tone="slate">
                                {item.origin_unit?.name || "Unit Pengusul"}
                              </Badge>
                            </>
                          )}
                          {item.price_status === "PENDING" && (
                            <Badge tone="teal">
                              Harga Diperbarui
                              {item.price_origin_unit?.name
                                ? ` (${item.price_origin_unit.name})`
                                : ""}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        {item.rba_account ? (
                          <span className="font-mono text-[11px] font-semibold text-emerald-700">
                            {item.rba_account.account_code}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Belum Ditautkan
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center align-middle">
                        <Badge tone="slate">{item.unit_type}</Badge>
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-mono font-semibold text-slate-900 tabular-nums">
                        {item.price_status === "PENDING" &&
                        item.pending_price !== null ? (
                          <div className="space-y-0.5">
                            <span className="block text-[11px] font-normal text-slate-400 line-through">
                              {formatRupiah(item.standard_price)}
                            </span>
                            <span className="block text-teal-700">
                              {formatRupiah(item.pending_price)}
                            </span>
                          </div>
                        ) : (
                          formatRupiah(item.standard_price)
                        )}
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <Button
                            onClick={() => setDetailItem(item)}
                            size="sm"
                            variant="secondary"
                          >
                            <Eye
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            Detail
                          </Button>
                          {item.source === "USULAN_UNIT" && (
                            <>
                              <Button
                                onClick={() => handleVerifyStandard(item)}
                                size="sm"
                                title="Sahkan menjadi Standar Baku RS"
                                variant="primary"
                              >
                                <Check
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2}
                                />
                                Sah
                              </Button>
                              <Button
                                onClick={() => handleRejectStandard(item)}
                                size="sm"
                                title="Tandai Barang Baru Tidak Sah"
                                variant="dangerOutline"
                              >
                                <X
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2}
                                />
                                Tidak Sah
                              </Button>
                            </>
                          )}
                          {item.price_status === "PENDING" && (
                            <>
                              <Button
                                onClick={() => handleVerifyPrice(item)}
                                size="sm"
                                title="Sahkan perubahan harga"
                                variant="primary"
                              >
                                <Check
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2}
                                />
                                Sah Harga
                              </Button>
                              <Button
                                onClick={() => handleRejectPrice(item)}
                                size="sm"
                                title="Tolak perubahan harga"
                                variant="dangerOutline"
                              >
                                <X
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={2}
                                />
                                Tidak Sah
                              </Button>
                            </>
                          )}
                          <Button
                            onClick={() => openEditModal(item)}
                            size="sm"
                            variant="secondary"
                          >
                            <Edit3
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            Edit
                          </Button>
                          <Button
                            aria-label={`Hapus barang ${item.name}`}
                            className="h-8 w-8 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            onClick={() => setConfirmingDelete(item)}
                            size="icon"
                            title="Hapus Barang"
                            variant="ghost"
                          >
                            <Trash2
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={currentPage}
            itemsPerPage={itemsPerPage}
            onPageChange={(p) => setCurrentPage(p)}
            totalItems={filteredItems.length}
            totalPages={totalPages}
          />
        </Card>
      </div>

      <Modal
        maxWidth="md"
        onClose={() => setDetailItem(null)}
        show={Boolean(detailItem)}
      >
        <div className="bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Detail Barang SSH
              </h3>
              <p className="font-mono text-xs text-teal-700">
                {detailItem?.item_code || "-"}
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setDetailItem(null)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="col-span-2">
                <span className="block text-[11px] text-slate-500">
                  Nama Barang
                </span>
                <span className="font-semibold text-slate-900">
                  {detailItem?.name || "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">Satuan</span>
                <span className="font-medium text-slate-900">
                  {detailItem?.unit_type || "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Harga Standar
                </span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {formatRupiah(detailItem?.standard_price || 0)}
                </span>
              </div>
              {detailItem?.price_status === "PENDING" &&
                detailItem?.pending_price !== null && (
                  <div className="col-span-2">
                    <span className="block text-[11px] text-slate-500">
                      Usulan Harga Baru
                    </span>
                    <span className="font-mono font-semibold text-teal-700 tabular-nums">
                      {formatRupiah(detailItem.pending_price)}
                    </span>
                  </div>
                )}
              <div className="col-span-2">
                <span className="block text-[11px] text-slate-500">
                  Rekening RBA
                </span>
                <span className="font-medium text-slate-900">
                  {detailItem?.rba_account
                    ? `[${detailItem.rba_account.account_code}] ${detailItem.rba_account.account_name}`
                    : "Belum Ditautkan"}
                </span>
              </div>
            </div>
            <div>
              <span className="mb-1 block font-semibold text-slate-700">
                Spesifikasi
              </span>
              <div className="rounded-lg border border-slate-200 bg-white p-3 leading-relaxed text-slate-700">
                {detailItem?.specification || "Tidak ada catatan spesifikasi."}
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => setDetailItem(null)}
              size="sm"
              variant="secondary"
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

      <ItemFormModal
        item={editingItem}
        nextItemCode={nextItemCode}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingItem(null);
        }}
        rbaAccounts={rbaAccounts}
        show={isFormModalOpen}
      />

      <DeleteConfirmationModal
        confirmText="Ya, Hapus Barang"
        details={
          confirmingDelete?.rba_account ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="w-24 shrink-0 font-medium text-slate-500">
                Rekening RBA:
              </span>
              <span className="font-medium text-slate-800">
                [{confirmingDelete.rba_account.account_code}]{" "}
                {confirmingDelete.rba_account.account_name}
              </span>
            </div>
          ) : null
        }
        itemCode={confirmingDelete?.item_code}
        itemName={confirmingDelete?.name}
        message="Barang ini akan dihapus secara permanen dari katalog master acuan standar RS Jiwa Tampan."
        onClose={() => setConfirmingDelete(null)}
        onConfirm={submitDelete}
        processing={deleteForm.processing}
        show={confirmingDelete !== null}
        title="Hapus Barang dari Katalog?"
      />
    </PerencanaanLayout>
  );
}
