import { Head, Link, router, usePage } from "@inertiajs/react";
import { Building2, FileText, Package, RotateCcw, Users } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Pagination from "@/Components/Pagination";
import { Badge, getRoleLabel } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/Components/ui/Card";
import { ChartTooltip } from "@/Components/ui/ChartTooltip";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import { ProgressListCard } from "@/Components/ui/ProgressListCard";
import { StatCard } from "@/Components/ui/StatCard";
import AdminLayout from "@/Layouts/AdminLayout";
import { formatNumber } from "@/lib/formatters";

const DIVISION_PREFIX_REGEX = /^(?:Bidang|Bagian)\s+/iu;

export default function Dashboard({
  system_stats: systemStats = {},
  requisition_stats: requisitionStats = {},
  divisions = [],
  all_users: allUsers = {},
  chart_users: chartUsers = [],
}) {
  const { active_year: activeYear } = usePage().props;

  const getQueryParam = (key) => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get(key) || "";
    }
    return "";
  };

  const [selectedDivision, setSelectedDivision] = useState(
    getQueryParam("division")
  );
  const [selectedUnit, setSelectedUnit] = useState(getQueryParam("unit"));
  const [selectedRole, setSelectedRole] = useState(getQueryParam("role"));
  const [selectedStatus, setSelectedStatus] = useState(getQueryParam("status"));
  const [isFiltering, setIsFiltering] = useState(false);

  const availableUnits = useMemo(() => {
    if (!selectedDivision) {
      return divisions.flatMap((d) => d.units || []);
    }
    const found = divisions.find(
      (d) => String(d.id) === String(selectedDivision)
    );
    return found?.units || [];
  }, [divisions, selectedDivision]);

  const applyFilters = (filters) => {
    router.get(route("admin.dashboard"), filters, {
      preserveState: true,
      preserveScroll: true,
      replace: true,
      onStart: () => setIsFiltering(true),
      onFinish: () => setIsFiltering(false),
    });
  };

  const handleDivisionChange = (e) => {
    const divId = e.target.value;
    setSelectedDivision(divId);
    setSelectedUnit("");
    applyFilters({
      division: divId,
      unit: "",
      role: selectedRole,
      status: selectedStatus,
    });
  };

  const handleUnitChange = (e) => {
    setSelectedUnit(e.target.value);
    applyFilters({
      division: selectedDivision,
      unit: e.target.value,
      role: selectedRole,
      status: selectedStatus,
    });
  };

  const handleRoleChange = (e) => {
    setSelectedRole(e.target.value);
    applyFilters({
      division: selectedDivision,
      unit: selectedUnit,
      role: e.target.value,
      status: selectedStatus,
    });
  };

  const handleStatusChange = (e) => {
    setSelectedStatus(e.target.value);
    applyFilters({
      division: selectedDivision,
      unit: selectedUnit,
      role: selectedRole,
      status: e.target.value,
    });
  };

  const handleResetFilter = () => {
    setSelectedDivision("");
    setSelectedUnit("");
    setSelectedRole("");
    setSelectedStatus("");
    applyFilters({});
  };

  const hasActiveFilter = Boolean(
    selectedDivision || selectedUnit || selectedRole || selectedStatus !== ""
  );

  const barData = useMemo(() => {
    const divCounts = {};
    for (const u of chartUsers) {
      const divName = u.division?.name || "Belum Terdata";
      divCounts[divName] = (divCounts[divName] || 0) + 1;
    }
    return Object.entries(divCounts)
      .map(([name, count]) => {
        const clean = name.replace(DIVISION_PREFIX_REGEX, "").trim();
        return {
          name: clean.length > 12 ? `${clean.slice(0, 12)}...` : clean,
          fullName: name,
          staf: count,
        };
      })
      .sort((a, b) => b.staf - a.staf)
      .slice(0, 8);
  }, [chartUsers]);

  const roleBreakdownItems = useMemo(() => {
    const counts = {};
    for (const u of chartUsers) {
      const roleKey = u.role || "lainnya";
      counts[roleKey] = (counts[roleKey] || 0) + 1;
    }
    const total = chartUsers.length;
    if (total === 0) {
      return [];
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([roleKey, count]) => ({
        key: roleKey,
        label: getRoleLabel(roleKey),
        valueText: `${count} (${((count / total) * 100).toFixed(0)}%)`,
        percent: (count / total) * 100,
      }));
  }, [chartUsers]);

  const totalUsers = systemStats.total_users ?? 0;
  const activeUsers = systemStats.active_users ?? 0;

  return (
    <AdminLayout>
      <Head title="Dashboard Master Data & Staf - SI-BLUD RSJ Tampan" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <>
              <Link
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                href={route("divisions.index")}
              >
                <Building2
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-slate-500"
                  strokeWidth={1.75}
                />
                <span>Bidang & Unit</span>
              </Link>
              <Link
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
                href={route("users.index")}
              >
                <Users
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
                <span>Kelola Pengguna</span>
              </Link>
            </>
          }
          description={`Pusat data master pegawai, struktur Bidang / Bagian dan Unit Kerja, serta rekapitulasi TA ${activeYear}.`}
          title="Dashboard Master Data & Staf"
        />

        {/* 4 KPI Stat Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            badge={`${activeUsers} aktif`}
            badgeTone="emerald"
            hint={`${systemStats.inactive_users ?? 0} akun nonaktif`}
            icon={Users}
            iconTone="emerald"
            label="Total Pegawai"
            value={formatNumber(totalUsers)}
          />
          <StatCard
            badge={`${systemStats.total_units ?? 0} unit`}
            badgeTone="teal"
            hint="Struktur organisasi aktif"
            icon={Building2}
            iconTone="teal"
            label="Bidang / Bagian"
            value={formatNumber(systemStats.total_divisions ?? 0)}
          />
          <StatCard
            badge={`${requisitionStats.pending_perencanaan ?? 0} antre`}
            badgeTone="amber"
            hint={`${requisitionStats.disetujui ?? 0} Disetujui (ACC Final)`}
            icon={FileText}
            iconTone="amber"
            label={`Usulan TA ${activeYear}`}
            value={formatNumber(requisitionStats.total ?? 0)}
          />
          <StatCard
            hint="Standar satuan harga terdaftar"
            icon={Package}
            iconTone="rose"
            label="Katalog SSH"
            value={formatNumber(systemStats.total_items ?? 0)}
          />
        </div>

        {/* Filter Bar */}
        <Card>
          <CardContent className="py-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="filter-division"
                >
                  Bidang / Bagian
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="filter-division"
                  onChange={handleDivisionChange}
                  value={selectedDivision}
                >
                  <option value="">Semua Bidang</option>
                  {divisions.map((div) => (
                    <option key={div.id} value={div.id}>
                      {div.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="filter-unit"
                >
                  Unit Kerja
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="filter-unit"
                  onChange={handleUnitChange}
                  value={selectedUnit}
                >
                  <option value="">Semua Unit Kerja</option>
                  {availableUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="filter-role"
                >
                  Peran Sistem
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="filter-role"
                  onChange={handleRoleChange}
                  value={selectedRole}
                >
                  <option value="">Semua Peran</option>
                  <option value="divisi">Unit Pengusul</option>
                  <option value="perencanaan">Perencanaan</option>
                  <option value="keuangan">Keuangan</option>
                  <option value="admin">Admin</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>

              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="filter-status"
                >
                  Status Akun
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="filter-status"
                  onChange={handleStatusChange}
                  value={selectedStatus}
                >
                  <option value="">Semua Status</option>
                  <option value="1">Aktif</option>
                  <option value="0">Nonaktif</option>
                </select>
              </div>

              <div className="flex items-end gap-2">
                <Button
                  className="w-full"
                  disabled={!(hasActiveFilter || isFiltering)}
                  onClick={handleResetFilter}
                  size="md"
                  variant="secondary"
                >
                  <RotateCcw
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>Reset Filter</span>
                </Button>
              </div>
            </div>

            {(hasActiveFilter || isFiltering) && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  Menampilkan{" "}
                  <strong className="font-semibold text-slate-900">
                    {allUsers.total ?? 0}
                  </strong>{" "}
                  dari{" "}
                  <strong className="font-semibold text-slate-900">
                    {totalUsers}
                  </strong>{" "}
                  pegawai
                </span>
                <ProcessIndicator
                  active={isFiltering}
                  phases={["Memuat data staf"]}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Analytics Row */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader>
              <div>
                <CardTitle>Sebaran Staf per Bidang / Bagian</CardTitle>
                <CardDescription>
                  Jumlah akun pegawai terdaftar berdasarkan filter aktif
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                {barData.length > 0 ? (
                  <ResponsiveContainer height="100%" width="100%">
                    <BarChart
                      data={barData}
                      margin={{
                        top: 8,
                        right: 12,
                        left: -16,
                        bottom: 16,
                      }}
                    >
                      <CartesianGrid
                        stroke="#E2E8F0"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        axisLine={false}
                        dataKey="name"
                        interval={0}
                        tick={{
                          fill: "#64748B",
                          fontSize: 11,
                        }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        axisLine={false}
                        tick={{
                          fill: "#64748B",
                          fontSize: 11,
                        }}
                        tickLine={false}
                      />
                      <Tooltip
                        content={({ active, payload, label }) => (
                          <ChartTooltip
                            active={active}
                            label={payload?.[0]?.payload?.fullName || label}
                            payload={payload}
                            valueFormatter="number"
                          />
                        )}
                        cursor={{ fill: "#F1F5F9" }}
                      />
                      <Bar
                        dataKey="staf"
                        fill="#059669"
                        maxBarSize={44}
                        name="Jumlah Staf"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState
                    icon={Users}
                    title="Tidak ada data yang cocok dengan filter"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-4">
            <ProgressListCard
              description={`Total ${chartUsers.length} akun sesuai filter`}
              emptyText="Tidak ada akun untuk ditampilkan."
              footerHref={route("users.index")}
              footerLabel="Kelola seluruh pengguna"
              items={roleBreakdownItems}
              title="Proporsi Peran Sistem"
            />
          </div>
        </div>

        {/* Users Table */}
        <Card className="overflow-hidden">
          <CardHeader>
            <div>
              <CardTitle>Daftar Pegawai per Bidang & Unit Kerja</CardTitle>
              <CardDescription>
                Seluruh akun pegawai terdaftar di lingkungan RS Jiwa Tampan
              </CardDescription>
            </div>
            <Badge tone="slate">Total: {allUsers.total ?? 0} pegawai</Badge>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3 text-center">Nama Pegawai</th>
                  <th className="px-4 py-3 text-center">Bidang / Bagian</th>
                  <th className="px-4 py-3 text-center">Unit Kerja</th>
                  <th className="px-4 py-3 text-center">Jabatan</th>
                  <th className="px-4 py-3 text-center">Peran</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {allUsers.data && allUsers.data.length > 0 ? (
                  allUsers.data.map((u, index) => (
                    <tr
                      className="even:bg-slate-50/40 hover:bg-slate-100/60"
                      key={u.id}
                    >
                      <td className="px-4 py-3 text-center align-middle text-slate-400 tabular-nums">
                        {(allUsers.current_page - 1) * allUsers.per_page +
                          index +
                          1}
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-semibold text-slate-900">
                        {u.name}
                      </td>
                      <td className="px-4 py-3 text-center align-middle text-slate-700">
                        {u.division?.name || "-"}
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        {u.unit?.name ? (
                          <Badge tone="teal">{u.unit.name}</Badge>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center align-middle text-slate-600">
                        {u.position || "-"}
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <Badge tone="slate">{getRoleLabel(u.role)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <Badge dot tone={u.is_active ? "emerald" : "slate"}>
                          {u.is_active ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        description="Coba ubah atau reset filter yang dipilih."
                        icon={Users}
                        title="Tidak ada pegawai yang cocok"
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={allUsers.current_page}
            itemsPerPage={allUsers.per_page}
            onPageChange={(p) =>
              applyFilters({
                division: selectedDivision,
                unit: selectedUnit,
                role: selectedRole,
                status: selectedStatus,
                page: p,
              })
            }
            totalItems={allUsers.total}
            totalPages={allUsers.last_page}
          />
        </Card>
      </div>
    </AdminLayout>
  );
}
