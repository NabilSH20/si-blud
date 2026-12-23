import { Head, router } from "@inertiajs/react";
import {
  Activity,
  AlertTriangle,
  Filter,
  LogOut,
  Monitor,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import Modal from "@/Components/Modal";
import Pagination from "@/Components/Pagination";
import { Badge, getRoleLabel } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/Components/ui/Card";
import { EmptyState } from "@/Components/ui/EmptyState";
import { PageHeader } from "@/Components/ui/PageHeader";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import SuperAdminLayout from "@/Layouts/SuperAdminLayout";
import { formatDateTime } from "@/lib/formatters";

const summarizeUserAgent = (ua) => {
  if (!ua) {
    return "Perangkat tidak diketahui";
  }
  let browser = "Browser";
  if (ua.includes("Edg")) {
    browser = "Edge";
  } else if (ua.includes("Chrome")) {
    browser = "Chrome";
  } else if (ua.includes("Firefox")) {
    browser = "Firefox";
  } else if (ua.includes("Safari")) {
    browser = "Safari";
  }

  let os = "";
  if (ua.includes("Windows")) {
    os = "Windows";
  } else if (ua.includes("Mac OS")) {
    os = "macOS";
  } else if (ua.includes("Android")) {
    os = "Android";
  } else if (ua.includes("iPhone") || ua.includes("iPad")) {
    os = "iOS";
  } else if (ua.includes("Linux")) {
    os = "Linux";
  }

  return os ? `${browser} · ${os}` : browser;
};

const getActionTone = (action = "") => {
  if (
    action === "FORCE_LOGOUT" ||
    action === "LOGOUT" ||
    action === "LOCK_YEAR" ||
    action.startsWith("DELETE_")
  ) {
    return "rose";
  }
  if (
    action === "LOGIN_FAILED" ||
    action === "IMPERSONATE_START" ||
    action.startsWith("REJECT_")
  ) {
    return "amber";
  }
  if (
    action === "LOGIN" ||
    action === "IMPERSONATE_STOP" ||
    action === "UNLOCK_YEAR" ||
    action.startsWith("APPROVE_") ||
    action.startsWith("VERIFY_") ||
    action.startsWith("ACTIVATE_")
  ) {
    return "emerald";
  }
  return "teal";
};

export default function Index({
  logs = {},
  filters = {},
  available_modules: availableModules = [],
  available_actions: availableActions = [],
  available_roles: availableRoles = [],
  users = [],
  active_sessions: activeSessions = [],
}) {
  const [searchFilter, setSearchFilter] = useState(filters.q || "");
  const [roleFilter, setRoleFilter] = useState(filters.role || "ALL");
  const [moduleFilter, setModuleFilter] = useState(filters.module || "ALL");
  const [actionFilter, setActionFilter] = useState(filters.action || "ALL");
  const [userFilter, setUserFilter] = useState(filters.user_id || "ALL");
  const [dateFrom, setDateFrom] = useState(filters.date_from || "");
  const [dateTo, setDateTo] = useState(filters.date_to || "");

  const [forceLogoutTarget, setForceLogoutTarget] = useState(null);
  const [isForcingLogout, setIsForcingLogout] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const syncSessionsAndLogs = () => {
      if (
        (typeof document !== "undefined" && document.hidden) ||
        forceLogoutTarget ||
        isForcingLogout
      ) {
        return;
      }
      router.reload({
        only: ["active_sessions", "logs"],
        preserveState: true,
        preserveScroll: true,
      });
    };

    const intervalId = window.setInterval(syncSessionsAndLogs, 5000);
    const handleFocus = () => syncSessionsAndLogs();
    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        syncSessionsAndLogs();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [forceLogoutTarget, isForcingLogout]);

  const applyFilters = () => {
    router.get(
      route("superadmin.audit-logs.index"),
      {
        q: searchFilter,
        role: roleFilter,
        module: moduleFilter,
        action: actionFilter,
        user_id: userFilter,
        date_from: dateFrom,
        date_to: dateTo,
      },
      { preserveState: true, preserveScroll: true }
    );
  };

  const resetFilters = () => {
    setSearchFilter("");
    setRoleFilter("ALL");
    setModuleFilter("ALL");
    setActionFilter("ALL");
    setUserFilter("ALL");
    setDateFrom("");
    setDateTo("");
    router.get(
      route("superadmin.audit-logs.index"),
      {},
      { preserveState: true, preserveScroll: true }
    );
  };

  const handleConfirmForceLogout = () => {
    if (!forceLogoutTarget || isForcingLogout) {
      return;
    }
    setIsForcingLogout(true);
    router.post(
      route("superadmin.audit-logs.force-logout", forceLogoutTarget.user_id),
      {},
      {
        preserveScroll: true,
        onSuccess: () => setForceLogoutTarget(null),
        onFinish: () => setIsForcingLogout(false),
      }
    );
  };

  return (
    <SuperAdminLayout>
      <Head title="Audit Log Sistem - Super Admin SI-BLUD" />

      <div className="space-y-6">
        <PageHeader
          actions={
            <div className="flex items-center gap-2">
              <ProcessIndicator
                active={isRefreshing}
                phases={["Menyegarkan sesi"]}
              />
              <Button
                onClick={() =>
                  router.reload({
                    only: ["active_sessions", "logs"],
                    onStart: () => setIsRefreshing(true),
                    onFinish: () => setIsRefreshing(false),
                  })
                }
                size="sm"
                variant="secondary"
              >
                <RefreshCw
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  strokeWidth={1.75}
                />
                <span>Segarkan Sesi</span>
              </Button>
            </div>
          }
          description="Rekam jejak aktivitas seluruh peran, mutasi data, dan kontrol pemutusan sesi aktif."
          title="Audit Log Sistem & Sesi Aktif"
        />

        {/* Active Sessions */}
        <Card className="overflow-hidden">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <Users
                aria-hidden="true"
                className="h-4 w-4 text-emerald-600"
                strokeWidth={1.75}
              />
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>Sesi Aktif Saat Ini</CardTitle>
                  <Badge tone="emerald">{activeSessions.length} aktif</Badge>
                </div>
                <CardDescription>
                  Sinkronisasi otomatis setiap 5 detik.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3 text-center">Pengguna</th>
                  <th className="px-4 py-3 text-center">Peran</th>
                  <th className="px-4 py-3 text-center">Status Sesi</th>
                  <th className="px-4 py-3 text-center">IP & Perangkat</th>
                  <th className="px-4 py-3 text-center">Aktivitas Terakhir</th>
                  <th className="px-5 py-3 text-center">Kontrol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {activeSessions.length === 0 ? (
                  <tr>
                    <td
                      className="px-6 py-8 text-center text-slate-500"
                      colSpan={6}
                    >
                      Belum ada sesi aktif yang tercatat.
                    </td>
                  </tr>
                ) : (
                  activeSessions.map((sessionItem) => (
                    <tr
                      className="even:bg-slate-50/40 hover:bg-slate-100/60"
                      key={sessionItem.user_id}
                    >
                      <td className="px-5 py-3 text-center align-middle">
                        <div className="inline-flex items-center justify-center gap-2 font-semibold text-slate-900">
                          <span>{sessionItem.user_name}</span>
                          {sessionItem.is_current_session && (
                            <Badge tone="teal">Anda</Badge>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                          NIP/NIK: {sessionItem.user_nip || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <Badge tone="slate">
                          {getRoleLabel(sessionItem.user_role)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <Badge
                          dot
                          tone={
                            sessionItem.is_recent_online ? "emerald" : "slate"
                          }
                        >
                          {sessionItem.is_recent_online ? "Online" : "Idle"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <div className="inline-flex items-center justify-center gap-1.5 text-slate-700">
                          <Monitor
                            aria-hidden="true"
                            className="h-3.5 w-3.5 shrink-0 text-slate-400"
                            strokeWidth={1.75}
                          />
                          <span title={sessionItem.user_agent || ""}>
                            {summarizeUserAgent(sessionItem.user_agent)}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {sessionItem.ip_address || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-mono text-[11px] whitespace-nowrap text-slate-600 tabular-nums">
                        {formatDateTime(sessionItem.last_activity_at)}
                      </td>
                      <td className="px-5 py-3 text-center align-middle whitespace-nowrap">
                        {sessionItem.is_current_session ? (
                          <span className="text-[11px] text-slate-400">
                            Sesi aktif Anda
                          </span>
                        ) : (
                          <Button
                            onClick={() => setForceLogoutTarget(sessionItem)}
                            size="sm"
                            variant="dangerOutline"
                          >
                            <LogOut
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                            />
                            <span>Keluarkan Paksa</span>
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Audit Logs Table + Filter */}
        <Card className="overflow-hidden">
          <div className="space-y-3 border-b border-slate-100 p-4">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-8">
              <div className="lg:col-span-2">
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="audit-q"
                >
                  Pencarian
                </label>
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    strokeWidth={1.75}
                  />
                  <input
                    className="h-9 w-full rounded-lg border border-slate-200 pr-3 pl-8 text-xs focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                    id="audit-q"
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Nama, NIP, deskripsi, IP..."
                    type="text"
                    value={searchFilter}
                  />
                </div>
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="audit-role"
                >
                  Peran
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="audit-role"
                  onChange={(e) => setRoleFilter(e.target.value)}
                  value={roleFilter}
                >
                  <option value="ALL">Semua</option>
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {getRoleLabel(r)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="audit-user"
                >
                  Pengguna
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="audit-user"
                  onChange={(e) => setUserFilter(e.target.value)}
                  value={userFilter}
                >
                  <option value="ALL">Semua</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="audit-module"
                >
                  Modul
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="audit-module"
                  onChange={(e) => setModuleFilter(e.target.value)}
                  value={moduleFilter}
                >
                  <option value="ALL">Semua</option>
                  {availableModules.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="audit-action"
                >
                  Aksi
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-slate-200 px-2 text-xs text-slate-700 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="audit-action"
                  onChange={(e) => setActionFilter(e.target.value)}
                  value={actionFilter}
                >
                  <option value="ALL">Semua</option>
                  {availableActions.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="audit-from"
                >
                  Dari
                </label>
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 px-2 font-mono text-xs focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="audit-from"
                  onChange={(e) => setDateFrom(e.target.value)}
                  type="date"
                  value={dateFrom}
                />
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
                  htmlFor="audit-to"
                >
                  Sampai
                </label>
                <input
                  className="h-9 w-full rounded-lg border border-slate-200 px-2 font-mono text-xs focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  id="audit-to"
                  onChange={(e) => setDateTo(e.target.value)}
                  type="date"
                  value={dateTo}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-slate-500 tabular-nums">
                Total:{" "}
                <strong className="font-semibold text-slate-900">
                  {logs.total || 0}
                </strong>{" "}
                entri log
              </span>
              <div className="flex items-center gap-2">
                <Button onClick={resetFilters} size="sm" variant="secondary">
                  <RotateCcw
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>Reset</span>
                </Button>
                <Button onClick={applyFilters} size="sm">
                  <Filter
                    aria-hidden="true"
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                  />
                  <span>Terapkan Filter</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50/80 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3 text-center">Waktu (WIB)</th>
                  <th className="px-4 py-3 text-center">Pengguna</th>
                  <th className="px-4 py-3 text-center">Modul</th>
                  <th className="px-4 py-3 text-center">Aksi</th>
                  <th className="px-4 py-3 text-center">Deskripsi</th>
                  <th className="px-4 py-3 text-center">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {!logs.data || logs.data.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        description="Reset filter atau pilih rentang tanggal yang berbeda."
                        icon={Activity}
                        title="Tidak ada riwayat aktivitas"
                      />
                    </td>
                  </tr>
                ) : (
                  logs.data.map((log, idx) => (
                    <tr
                      className="even:bg-slate-50/40 hover:bg-slate-100/60"
                      key={log.id}
                    >
                      <td className="px-4 py-3 text-center align-middle text-slate-400 tabular-nums">
                        {(logs.current_page - 1) * logs.per_page + idx + 1}
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-mono text-[11px] whitespace-nowrap text-slate-600 tabular-nums">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3 text-center align-middle">
                        <div className="font-semibold text-slate-900">
                          {log.user?.name || "Sistem"}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center justify-center gap-1">
                          {log.user?.role && (
                            <Badge tone="slate">
                              {getRoleLabel(log.user.role)}
                            </Badge>
                          )}
                          {log.impersonator && (
                            <span className="text-[11px] text-amber-700">
                              (via {log.impersonator.name})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                          {log.module}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center align-middle whitespace-nowrap">
                        <Badge tone={getActionTone(log.action)}>
                          {log.action}
                        </Badge>
                      </td>
                      <td className="max-w-md px-4 py-3 text-left align-middle text-slate-700">
                        {log.description}
                      </td>
                      <td className="px-4 py-3 text-center align-middle font-mono text-[11px] whitespace-nowrap text-slate-500">
                        {log.ip_address || "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={logs.current_page || 1}
            itemsPerPage={logs.per_page || 20}
            onPageChange={(page) =>
              router.get(
                route("superadmin.audit-logs.index"),
                { ...filters, page },
                { preserveState: true, preserveScroll: true }
              )
            }
            totalItems={logs.total || 0}
            totalPages={logs.last_page || 1}
          />
        </Card>
      </div>

      {/* Force Logout Modal */}
      <Modal
        maxWidth="sm"
        onClose={() => !isForcingLogout && setForceLogoutTarget(null)}
        show={Boolean(forceLogoutTarget)}
      >
        <div className="p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <AlertTriangle
                aria-hidden="true"
                className="h-4 w-4"
                strokeWidth={1.75}
              />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Keluarkan Paksa Pengguna?
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Seluruh sesi aktif milik{" "}
                <strong className="font-semibold text-slate-900">
                  {forceLogoutTarget?.user_name}
                </strong>{" "}
                ({getRoleLabel(forceLogoutTarget?.user_role)}) akan langsung
                dihentikan.
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              disabled={isForcingLogout}
              onClick={() => setForceLogoutTarget(null)}
              size="sm"
              variant="secondary"
            >
              Batal
            </Button>
            <Button
              disabled={isForcingLogout}
              onClick={handleConfirmForceLogout}
              size="sm"
              variant="danger"
            >
              <LogOut
                aria-hidden="true"
                className="h-3.5 w-3.5"
                strokeWidth={1.75}
              />
              <span>
                {isForcingLogout ? "Menghentikan..." : "Ya, Keluarkan Paksa"}
              </span>
            </Button>
          </div>
        </div>
      </Modal>
    </SuperAdminLayout>
  );
}
