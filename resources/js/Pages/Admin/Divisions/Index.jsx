import { Head, useForm } from "@inertiajs/react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Edit3,
  Eye,
  Hospital,
  Landmark,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import DeleteConfirmationModal from "@/Components/DeleteConfirmationModal";
import Modal from "@/Components/Modal";
import Pagination from "@/Components/Pagination";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { Card } from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { StatCard } from "@/Components/ui/StatCard";
import AdminLayout from "@/Layouts/AdminLayout";
import DivisionFormModal from "./Partials/DivisionFormModal";
import UnitFormModal from "./Partials/UnitFormModal";

export default function Index({
  divisions = [],
  units = [],
  initial_tab = "divisions",
  success,
  error,
}) {
  const getInitialTab = () => {
    if (typeof window !== "undefined") {
      const param = new URLSearchParams(window.location.search).get("tab");
      if (param === "units" || param === "divisions") {
        return param;
      }
    }
    return initial_tab || "divisions";
  };

  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [divisionFilter, setDivisionFilter] = useState("ALL");
  const [isDivisionModalOpen, setIsDivisionModalOpen] = useState(false);
  const [editingDivision, setEditingDivision] = useState(null);
  const [isUnitModalOpen, setIsUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState(null);
  const [defaultDivisionIdForUnit, setDefaultDivisionIdForUnit] = useState("");
  const [detailDivision, setDetailDivision] = useState(null);
  const [detailUnit, setDetailUnit] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(null);
  const itemsPerPage = 10;

  const deleteForm = useForm();

  useEffect(() => {
    if (
      initial_tab &&
      (initial_tab === "units" || initial_tab === "divisions")
    ) {
      setActiveTab(initial_tab);
    }
  }, [initial_tab]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("create")) {
      setEditingDivision(null);
      setIsDivisionModalOpen(true);
    }
    const editId = params.get("edit");
    if (editId && divisions.length > 0) {
      const found = divisions.find((d) => String(d.id) === String(editId));
      if (found) {
        setEditingDivision(found);
        setIsDivisionModalOpen(true);
      }
    }
  }, [divisions]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearch("");
    setDivisionFilter("ALL");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.replaceState({}, "", url.toString());
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [search, activeTab, divisionFilter]);

  const filteredDivisions = useMemo(() => {
    if (!search.trim()) {
      return divisions;
    }
    const q = search.toLowerCase();
    return divisions.filter(
      (d) =>
        d.name?.toLowerCase().includes(q) ||
        d.division_code?.toLowerCase().includes(q) ||
        d.group?.toLowerCase().includes(q)
    );
  }, [divisions, search]);

  const filteredUnits = useMemo(
    () =>
      units.filter((u) => {
        const matchesDivision =
          divisionFilter === "ALL" ||
          String(u.division_id) === String(divisionFilter);
        if (!matchesDivision) {
          return false;
        }
        if (!search.trim()) {
          return true;
        }
        const q = search.toLowerCase();
        return (
          u.name?.toLowerCase().includes(q) ||
          u.unit_code?.toLowerCase().includes(q) ||
          u.division?.name?.toLowerCase().includes(q) ||
          u.division?.division_code?.toLowerCase().includes(q) ||
          u.description?.toLowerCase().includes(q)
        );
      }),
    [units, search, divisionFilter]
  );

  const activeData =
    activeTab === "divisions" ? filteredDivisions : filteredUnits;
  const totalPages = Math.ceil(activeData.length / itemsPerPage) || 1;
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return activeData.slice(start, start + itemsPerPage);
  }, [activeData, currentPage]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const pelayananCount = useMemo(
    () => divisions.filter((d) => d.group === "Pelayanan_Keperawatan").length,
    [divisions]
  );
  const umumCount = divisions.length - pelayananCount;

  const handleOpenCreateDivision = () => {
    setEditingDivision(null);
    setIsDivisionModalOpen(true);
  };

  const handleOpenEditDivision = (division) => {
    setEditingDivision(division);
    setIsDivisionModalOpen(true);
  };

  const handleOpenCreateUnit = (divisionId = "") => {
    setEditingUnit(null);
    setDefaultDivisionIdForUnit(divisionId ? String(divisionId) : "");
    setIsUnitModalOpen(true);
  };

  const handleOpenEditUnit = (unit) => {
    setEditingUnit(unit);
    setDefaultDivisionIdForUnit(
      unit.division_id ? String(unit.division_id) : ""
    );
    setIsUnitModalOpen(true);
  };

  const submitDelete = (e) => {
    if (e?.preventDefault) {
      e.preventDefault();
    }
    if (!confirmingDelete) {
      return;
    }
    if (confirmingDelete.type === "division") {
      deleteForm.delete(route("divisions.destroy", confirmingDelete.item.id), {
        preserveScroll: true,
        onSuccess: () => setConfirmingDelete(null),
      });
    } else if (confirmingDelete.type === "unit") {
      deleteForm.delete(route("units.destroy", confirmingDelete.item.id), {
        preserveScroll: true,
        onSuccess: () => setConfirmingDelete(null),
      });
    }
  };

  return (
    <AdminLayout>
      <Head title="Master Bidang & Unit Kerja - RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            activeTab === "divisions" ? (
              <Button
                onClick={handleOpenCreateDivision}
                size="md"
                variant="primary"
              >
                <Plus
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                Tambah Bidang / Bagian
              </Button>
            ) : (
              <Button
                onClick={() => handleOpenCreateUnit()}
                size="md"
                variant="primary"
              >
                <Plus
                  aria-hidden="true"
                  className="h-4 w-4"
                  strokeWidth={1.75}
                />
                Tambah Unit Kerja
              </Button>
            )
          }
          description="Kelola struktur hierarki Bidang / Bagian dan Unit Kerja atau instalasi di lingkungan RS Jiwa Tampan."
          title="Bidang & Unit Kerja"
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            hint="Struktur induk organisasi"
            icon={Landmark}
            iconTone="emerald"
            label="Total Bidang / Bagian"
            value={divisions.length}
          />
          <StatCard
            hint="Rumpun pengusul belanja"
            icon={Stethoscope}
            iconTone="teal"
            label="Pelayanan & Keperawatan"
            value={pelayananCount}
          />
          <StatCard
            hint="Tata usaha, perencanaan, keuangan"
            icon={Building2}
            iconTone="slate"
            label="Umum & Keuangan"
            value={umumCount}
          />
          <StatCard
            hint="Instalasi, poli, dan ruangan"
            icon={Hospital}
            iconTone="emerald"
            label="Total Unit Kerja"
            value={units.length}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "divisions"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                onClick={() => switchTab("divisions")}
                type="button"
              >
                Bidang / Bagian ({divisions.length})
              </button>
              <button
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "units"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                onClick={() => switchTab("units")}
                type="button"
              >
                Unit Kerja ({units.length})
              </button>
            </div>

            <div className="flex flex-1 flex-wrap items-center gap-2.5 lg:justify-end">
              <div className="relative w-full sm:w-64">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  strokeWidth={1.75}
                />
                <input
                  aria-label="Cari bidang atau unit kerja"
                  className="block h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    activeTab === "divisions"
                      ? "Cari nama, kode bidang, kelompok..."
                      : "Cari nama unit, kode, instalasi..."
                  }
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

              {activeTab === "units" && (
                <select
                  aria-label="Filter Bidang / Bagian Induk"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                  onChange={(e) => setDivisionFilter(e.target.value)}
                  value={divisionFilter}
                >
                  <option value="ALL">Semua Bidang / Bagian</option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}

              <span className="text-xs whitespace-nowrap text-slate-500 tabular-nums">
                <span className="font-semibold text-slate-900">
                  {activeData.length}
                </span>{" "}
                dari{" "}
                {activeTab === "divisions" ? divisions.length : units.length}{" "}
                data
              </span>
            </div>
          </div>

          {activeTab === "divisions" && (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="w-14 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      No
                    </th>
                    <th className="w-40 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Kode Bidang
                    </th>
                    <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Nama Bidang / Bagian
                    </th>
                    <th className="w-56 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Kelompok Struktur
                    </th>
                    <th className="w-36 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Unit Kerja
                    </th>
                    <th className="w-44 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedData.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <EmptyState
                          action={
                            !search && (
                              <Button
                                onClick={handleOpenCreateDivision}
                                size="sm"
                                variant="primary"
                              >
                                <Plus
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                                Tambah Bidang Pertama
                              </Button>
                            )
                          }
                          description={
                            search
                              ? "Coba ubah kata kunci pencarian Anda."
                              : "Mulai daftarkan Bidang atau Bagian baru pada struktur RS Jiwa Tampan."
                          }
                          icon={Landmark}
                          title={
                            search
                              ? "Tidak ada bidang yang cocok"
                              : "Belum ada data Bidang / Bagian"
                          }
                        />
                      </td>
                    </tr>
                  ) : (
                    paginatedData.map((division, idx) => (
                      <tr
                        className="transition-colors even:bg-slate-50/40 hover:bg-slate-100/60"
                        key={division.id}
                      >
                        <td className="px-4 py-3.5 text-center align-middle text-xs whitespace-nowrap text-slate-500 tabular-nums">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle whitespace-nowrap">
                          <Badge
                            className="font-mono font-semibold"
                            tone="emerald"
                          >
                            {division.division_code}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle text-sm font-semibold text-slate-900">
                          {division.name}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle whitespace-nowrap">
                          {division.group === "Pelayanan_Keperawatan" ? (
                            <Badge tone="teal">
                              Pelayanan &amp; Keperawatan
                            </Badge>
                          ) : (
                            <Badge tone="slate">Umum &amp; Keuangan</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          <button
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                            onClick={() => handleOpenCreateUnit(division.id)}
                            title="Tambah Unit Kerja di bawah bidang ini"
                            type="button"
                          >
                            <span className="font-semibold tabular-nums">
                              {division.units_count ??
                                division.units?.length ??
                                0}
                            </span>
                            <span>Unit</span>
                            <Plus
                              aria-hidden="true"
                              className="h-3 w-3 text-emerald-600"
                              strokeWidth={2}
                            />
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <Button
                              onClick={() => setDetailDivision(division)}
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
                            <Button
                              onClick={() => handleOpenEditDivision(division)}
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
                              aria-label={`Hapus bidang ${division.name}`}
                              className="h-8 w-8 border border-rose-200/80 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              onClick={() =>
                                setConfirmingDelete({
                                  type: "division",
                                  item: division,
                                })
                              }
                              size="icon"
                              title="Hapus Bidang"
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
          )}

          {activeTab === "units" && (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="w-14 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      No
                    </th>
                    <th className="w-36 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Kode Unit
                    </th>
                    <th className="px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Nama Unit Kerja / Instalasi
                    </th>
                    <th className="w-60 px-5 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Bidang / Bagian Induk
                    </th>
                    <th className="w-44 px-4 py-3 text-center text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedData.length === 0 ? (
                    <tr>
                      <td colSpan={5}>
                        <EmptyState
                          action={
                            !search && (
                              <Button
                                onClick={() => handleOpenCreateUnit()}
                                size="sm"
                                variant="primary"
                              >
                                <Plus
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5"
                                  strokeWidth={1.75}
                                />
                                Tambah Unit Pertama
                              </Button>
                            )
                          }
                          description={
                            search
                              ? "Coba ubah kata kunci pencarian atau filter bidang."
                              : "Mulai daftarkan instalasi, poli, atau ruangan kerja baru."
                          }
                          icon={Hospital}
                          title={
                            search
                              ? "Tidak ada unit kerja yang cocok"
                              : "Belum ada data Unit Kerja"
                          }
                        />
                      </td>
                    </tr>
                  ) : (
                    paginatedData.map((unit, idx) => (
                      <tr
                        className="transition-colors even:bg-slate-50/40 hover:bg-slate-100/60"
                        key={unit.id}
                      >
                        <td className="px-4 py-3.5 text-center align-middle text-xs whitespace-nowrap text-slate-500 tabular-nums">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle whitespace-nowrap">
                          <Badge
                            className="font-mono font-semibold"
                            tone="teal"
                          >
                            {unit.unit_code}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle text-sm font-semibold text-slate-900">
                          {unit.name}
                        </td>
                        <td className="px-5 py-3.5 text-center align-middle">
                          {unit.division ? (
                            <Badge tone="emerald">
                              {unit.division.name} (
                              {unit.division.division_code})
                            </Badge>
                          ) : (
                            <span className="text-xs text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <Button
                              onClick={() => setDetailUnit(unit)}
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
                            <Button
                              onClick={() => handleOpenEditUnit(unit)}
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
                              aria-label={`Hapus unit ${unit.name}`}
                              className="h-8 w-8 border border-rose-200/80 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              onClick={() =>
                                setConfirmingDelete({
                                  type: "unit",
                                  item: unit,
                                })
                              }
                              size="icon"
                              title="Hapus Unit Kerja"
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
          )}

          <Pagination
            currentPage={currentPage}
            itemsPerPage={itemsPerPage}
            onPageChange={(p) => setCurrentPage(p)}
            totalItems={activeData.length}
            totalPages={totalPages}
          />
        </Card>
      </div>

      <DivisionFormModal
        division={editingDivision}
        onClose={() => {
          setIsDivisionModalOpen(false);
          setEditingDivision(null);
        }}
        show={isDivisionModalOpen}
      />

      <UnitFormModal
        defaultDivisionId={defaultDivisionIdForUnit}
        divisions={divisions}
        onClose={() => {
          setIsUnitModalOpen(false);
          setEditingUnit(null);
        }}
        show={isUnitModalOpen}
        unit={editingUnit}
      />

      <Modal
        maxWidth="md"
        onClose={() => setDetailDivision(null)}
        show={Boolean(detailDivision)}
      >
        <div className="bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Detail Bidang / Bagian
              </h3>
              <p className="text-xs text-slate-500">
                {detailDivision?.name || "-"}
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setDetailDivision(null)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <span className="block text-[11px] text-slate-500">
                  Kode Bidang
                </span>
                <span className="font-mono font-semibold text-emerald-700">
                  {detailDivision?.division_code || "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Kelompok Struktur
                </span>
                <span className="font-semibold text-slate-900">
                  {detailDivision?.group === "Pelayanan_Keperawatan"
                    ? "Pelayanan & Keperawatan"
                    : "Umum & Keuangan"}
                </span>
              </div>
            </div>
            <div>
              <span className="mb-1.5 block font-semibold text-slate-700">
                Unit Kerja ({detailDivision?.units?.length || 0})
              </span>
              {detailDivision?.units && detailDivision.units.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-3">
                  {detailDivision.units.map((u) => (
                    <Badge key={u.id} tone="teal">
                      {u.name}
                    </Badge>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-slate-500">
                  Belum ada unit kerja terdaftar.
                </div>
              )}
            </div>
          </div>
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => setDetailDivision(null)}
              size="sm"
              variant="secondary"
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        maxWidth="md"
        onClose={() => setDetailUnit(null)}
        show={Boolean(detailUnit)}
      >
        <div className="bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Detail Unit Kerja
              </h3>
              <p className="text-xs text-slate-500">
                {detailUnit?.name || "-"}
              </p>
            </div>
            <button
              aria-label="Tutup dialog"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              onClick={() => setDetailUnit(null)}
              type="button"
            >
              <X aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div>
                <span className="block text-[11px] text-slate-500">
                  Kode Unit
                </span>
                <span className="font-mono font-semibold text-teal-700">
                  {detailUnit?.unit_code || "-"}
                </span>
              </div>
              <div>
                <span className="block text-[11px] text-slate-500">
                  Bidang Induk
                </span>
                <span className="font-semibold text-slate-900">
                  {detailUnit?.division?.name || "-"}
                </span>
              </div>
            </div>
            <div>
              <span className="mb-1 block font-semibold text-slate-700">
                Deskripsi
              </span>
              <div className="rounded-lg border border-slate-200 bg-white p-3 leading-relaxed text-slate-700">
                {detailUnit?.description || "Tidak ada catatan tambahan."}
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end border-t border-slate-100 pt-3">
            <Button
              onClick={() => setDetailUnit(null)}
              size="sm"
              variant="secondary"
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

      <DeleteConfirmationModal
        confirmText={
          confirmingDelete?.type === "division"
            ? "Ya, Hapus Bidang"
            : "Ya, Hapus Unit"
        }
        details={
          confirmingDelete?.type === "unit" &&
          confirmingDelete?.item?.division ? (
            <div className="flex items-center gap-2">
              <span className="w-24 shrink-0 font-medium text-slate-500">
                Bidang Induk:
              </span>
              <span className="font-semibold text-slate-900">
                {confirmingDelete.item.division.name}
              </span>
            </div>
          ) : null
        }
        itemCode={
          confirmingDelete?.type === "division"
            ? confirmingDelete?.item?.division_code
            : confirmingDelete?.item?.unit_code
        }
        itemName={confirmingDelete?.item?.name}
        message={
          confirmingDelete?.type === "division"
            ? "Data Bidang / Bagian ini akan dihapus secara permanen dari struktur organisasi RS Jiwa Tampan."
            : "Data Unit Kerja ini akan dihapus secara permanen dari struktur organisasi RS Jiwa Tampan."
        }
        onClose={() => setConfirmingDelete(null)}
        onConfirm={submitDelete}
        processing={deleteForm.processing}
        show={confirmingDelete !== null}
        title={
          confirmingDelete?.type === "division"
            ? "Hapus Bidang / Bagian?"
            : "Hapus Unit Kerja?"
        }
      />
    </AdminLayout>
  );
}
