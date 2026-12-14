import Modal from '@/Components/Modal';
import Pagination from '@/Components/Pagination';
import SuperAdminLayout from '@/Layouts/SuperAdminLayout';
import { Head, router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    Code,
    Filter,
    LogOut,
    Monitor,
    RefreshCw,
    RotateCcw,
    Search,
    Users,
    X,
} from 'lucide-react';

const ROLE_LABELS = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    perencanaan: 'Perencanaan',
    keuangan: 'Keuangan',
    divisi: 'Unit / Divisi',
};

const getRoleBadge = (role) => {
    switch (role) {
        case 'super_admin':
            return 'bg-purple-50 text-purple-700 border-purple-200';
        case 'admin':
            return 'bg-indigo-50 text-indigo-700 border-indigo-200';
        case 'perencanaan':
            return 'bg-teal-50 text-teal-800 border-teal-200';
        case 'keuangan':
            return 'bg-emerald-50 text-emerald-800 border-emerald-200';
        case 'divisi':
            return 'bg-sky-50 text-sky-800 border-sky-200';
        default:
            return 'bg-slate-100 text-slate-700 border-slate-200';
    }
};

const summarizeUserAgent = (ua) => {
    if (!ua) return 'Perangkat tidak diketahui';
    let browser = 'Browser';
    if (ua.includes('Edg')) browser = 'Edge';
    else if (ua.includes('Chrome')) browser = 'Chrome';
    else if (ua.includes('Firefox')) browser = 'Firefox';
    else if (ua.includes('Safari')) browser = 'Safari';

    let os = '';
    if (ua.includes('Windows')) os = 'Windows';
    else if (ua.includes('Mac OS')) os = 'macOS';
    else if (ua.includes('Android')) os = 'Android';
    else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
    else if (ua.includes('Linux')) os = 'Linux';

    return os ? `${browser} • ${os}` : browser;
};

export default function Index({
    logs = {},
    filters = {},
    available_modules = [],
    available_actions = [],
    available_roles = [],
    users = [],
    active_sessions = [],
}) {
    const [searchFilter, setSearchFilter] = useState(filters.q || '');
    const [roleFilter, setRoleFilter] = useState(filters.role || 'ALL');
    const [moduleFilter, setModuleFilter] = useState(filters.module || 'ALL');
    const [actionFilter, setActionFilter] = useState(filters.action || 'ALL');
    const [userFilter, setUserFilter] = useState(filters.user_id || 'ALL');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');

    // Payload viewer modal & force-logout confirmation modal
    const [inspectingLog, setInspectingLog] = useState(null);
    const [forceLogoutTarget, setForceLogoutTarget] = useState(null);
    const [isForcingLogout, setIsForcingLogout] = useState(false);

    useEffect(() => {
        const syncSessionsAndLogs = () => {
            if (
                (typeof document !== 'undefined' && document.hidden) ||
                inspectingLog ||
                forceLogoutTarget ||
                isForcingLogout
            ) {
                return;
            }

            router.reload({
                only: ['active_sessions', 'logs'],
                preserveState: true,
                preserveScroll: true,
            });
        };

        const intervalId = window.setInterval(syncSessionsAndLogs, 5000);
        const handleFocus = () => syncSessionsAndLogs();
        const handleVisibilityChange = () => {
            if (typeof document !== 'undefined' && !document.hidden) {
                syncSessionsAndLogs();
            }
        };

        window.addEventListener('focus', handleFocus);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            window.clearInterval(intervalId);
            window.removeEventListener('focus', handleFocus);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [inspectingLog, forceLogoutTarget, isForcingLogout]);

    const applyFilters = () => {
        router.get(
            route('superadmin.audit-logs.index'),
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
        setSearchFilter('');
        setRoleFilter('ALL');
        setModuleFilter('ALL');
        setActionFilter('ALL');
        setUserFilter('ALL');
        setDateFrom('');
        setDateTo('');
        router.get(
            route('superadmin.audit-logs.index'),
            {},
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleConfirmForceLogout = () => {
        if (!forceLogoutTarget || isForcingLogout) return;

        setIsForcingLogout(true);
        router.post(
            route('superadmin.audit-logs.force-logout', forceLogoutTarget.user_id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setForceLogoutTarget(null);
                },
                onFinish: () => {
                    setIsForcingLogout(false);
                },
            }
        );
    };

    const getActionBadge = (action = '') => {
        if (action === 'FORCE_LOGOUT') {
            return {
                bg: 'bg-rose-100 text-rose-900 border-rose-300',
                dot: 'bg-rose-600',
            };
        }
        if (action === 'LOGIN_FAILED' || action === 'IMPERSONATE_START' || action.startsWith('REJECT_')) {
            return {
                bg: 'bg-amber-50 text-amber-800 border-amber-200',
                dot: 'bg-amber-500',
            };
        }
        if (
            action === 'LOGIN' ||
            action === 'IMPERSONATE_STOP' ||
            action.startsWith('APPROVE_') ||
            action.startsWith('VERIFY_') ||
            action.startsWith('ACTIVATE_')
        ) {
            return {
                bg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
                dot: 'bg-emerald-500',
            };
        }
        if (action === 'LOGOUT' || action === 'LOCK_YEAR' || action.startsWith('DELETE_')) {
            return {
                bg: 'bg-rose-50 text-rose-700 border-rose-200',
                dot: 'bg-rose-500',
            };
        }
        if (action === 'UNLOCK_YEAR') {
            return {
                bg: 'bg-purple-50 text-purple-700 border-purple-200',
                dot: 'bg-purple-500',
            };
        }
        if (
            action === 'SETTING_UPDATE' ||
            action === 'RESET_PASSWORD' ||
            action === 'TOGGLE_STATUS' ||
            action.startsWith('UPDATE_') ||
            action.startsWith('SAVE_')
        ) {
            return {
                bg: 'bg-blue-50 text-blue-800 border-blue-200',
                dot: 'bg-blue-500',
            };
        }

        return {
            bg: 'bg-teal-50 text-teal-800 border-teal-200',
            dot: 'bg-teal-500',
        };
    };

    return (
        <SuperAdminLayout>
            <Head title="System Audit Logs - Super Admin SIM-RS" />

            <div className="space-y-6">
                {/* 1. Header Halaman (Minimalis Seragam Role Lain) */}
                <div>
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                        Log Aktivitas Sistem Terpadu
                    </h1>
                    <p className="mt-1 text-xs sm:text-sm text-slate-500 font-medium">
                        Rekam jejak komprehensif aktivitas seluruh role, waktu login/logout, mutasi data operasional, pengesahan anggaran, serta kontrol pemutusan sesi aktif SIM-RS.
                    </p>
                </div>

                {/* 2. Panel Pemantauan Sesi Aktif & Force Logout */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 bg-slate-50/60">
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-200">
                                <Users className="h-4.5 w-4.5" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-sm font-bold text-slate-900">
                                        Pemantauan Sesi Aktif (Sedang Login)
                                    </h2>
                                    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                                        {active_sessions.length} akun aktif
                                    </span>
                                </div>
                                <p className="text-xs text-slate-500 font-medium">
                                    Pantau pengguna dari seluruh role yang memiliki sesi aktif dan hentikan akses secara paksa bila diperlukan. Sinkronisasi otomatis setiap 5 detik.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => router.reload({ only: ['active_sessions', 'logs'] })}
                            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition cursor-pointer"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Segarkan Sesi</span>
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-100">
                            <thead className="bg-slate-50/80 text-slate-600 uppercase tracking-wider text-[11px] font-bold border-b border-slate-200">
                                <tr>
                                    <th className="px-5 py-3 text-left">Pengguna</th>
                                    <th className="px-4 py-3 text-center">Role</th>
                                    <th className="px-4 py-3 text-center">Status Sesi</th>
                                    <th className="px-4 py-3 text-left">IP &amp; Perangkat</th>
                                    <th className="px-4 py-3 text-left whitespace-nowrap">Aktivitas Terakhir</th>
                                    <th className="px-5 py-3 text-right">Kontrol Akses</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white text-xs">
                                {active_sessions.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-6 py-8 text-center text-slate-500 font-medium">
                                            Belum ada sesi database aktif yang tercatat saat ini.
                                        </td>
                                    </tr>
                                ) : (
                                    active_sessions.map((sessionItem) => (
                                        <tr key={sessionItem.user_id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-5 py-3.5">
                                                <div className="font-bold text-slate-900 flex items-center gap-2">
                                                    <span>{sessionItem.user_name}</span>
                                                    {sessionItem.is_current_session && (
                                                        <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-700 border border-teal-200">
                                                            Sesi Anda
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                                    NIP/NIK: {sessionItem.user_nip || '-'}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${getRoleBadge(sessionItem.user_role)}`}
                                                >
                                                    {ROLE_LABELS[sessionItem.user_role] || sessionItem.user_role}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                                                {sessionItem.is_recent_online ? (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                        Aktif Online
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 border border-slate-200">
                                                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                                        Idle
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                                                    <Monitor className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                                    <span title={sessionItem.user_agent || ''}>
                                                        {summarizeUserAgent(sessionItem.user_agent)}
                                                    </span>
                                                </div>
                                                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                                    {sessionItem.ip_address || '-'}
                                                    {sessionItem.session_count > 1 && ` • ${sessionItem.session_count} sesi`}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 whitespace-nowrap font-mono text-slate-600">
                                                {new Date(sessionItem.last_activity_at).toLocaleString('id-ID', {
                                                    day: '2-digit',
                                                    month: 'short',
                                                    year: 'numeric',
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                    second: '2-digit',
                                                })}
                                            </td>
                                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                {sessionItem.is_current_session ? (
                                                    <span className="text-[11px] font-semibold text-slate-400">
                                                        Sesi Aktif Anda
                                                    </span>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        onClick={() => setForceLogoutTarget(sessionItem)}
                                                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white hover:border-rose-600 text-rose-700 px-3 py-1.5 text-xs font-bold shadow-2xs transition cursor-pointer active:scale-95"
                                                    >
                                                        <LogOut className="h-3.5 w-3.5" />
                                                        <span>Keluarkan Paksa</span>
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* 3. Kontainer Utama & Filter */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                    {/* Toolbar Filter */}
                    <div className="border-b border-slate-100 p-4 bg-white space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
                            {/* Search Query */}
                            <div className="lg:col-span-2">
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Pencarian Teks / IP
                                </label>
                                <div className="relative">
                                    <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchFilter}
                                        onChange={(e) => setSearchFilter(e.target.value)}
                                        placeholder="Cari nama, NIP, deskripsi, IP..."
                                        className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-medium text-slate-800 placeholder-slate-400 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 shadow-2xs"
                                    />
                                </div>
                            </div>

                            {/* Role */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Role Pengguna
                                </label>
                                <select
                                    value={roleFilter}
                                    onChange={(e) => setRoleFilter(e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 shadow-2xs cursor-pointer"
                                >
                                    <option value="ALL">Semua Role</option>
                                    {available_roles.map((r) => (
                                        <option key={r} value={r}>
                                            {ROLE_LABELS[r] || r}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Pengguna */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Pengguna
                                </label>
                                <select
                                    value={userFilter}
                                    onChange={(e) => setUserFilter(e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 shadow-2xs cursor-pointer"
                                >
                                    <option value="ALL">Semua Pengguna</option>
                                    {users.map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {u.name} ({ROLE_LABELS[u.role] || u.role})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Modul */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Modul Sistem
                                </label>
                                <select
                                    value={moduleFilter}
                                    onChange={(e) => setModuleFilter(e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 shadow-2xs cursor-pointer"
                                >
                                    <option value="ALL">Semua Modul</option>
                                    {available_modules.map((m) => (
                                        <option key={m} value={m}>
                                            {m}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Aksi */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Jenis Aksi
                                </label>
                                <select
                                    value={actionFilter}
                                    onChange={(e) => setActionFilter(e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 shadow-2xs cursor-pointer"
                                >
                                    <option value="ALL">Semua Aksi</option>
                                    {available_actions.map((a) => (
                                        <option key={a} value={a}>
                                            {a}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Tanggal Dari */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Dari Tanggal
                                </label>
                                <input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-medium text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 shadow-2xs"
                                />
                            </div>

                            {/* Tanggal Sampai */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Sampai Tanggal
                                </label>
                                <input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono font-medium text-slate-800 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 shadow-2xs"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                            <span className="text-xs text-slate-500 font-medium">
                                Total log tercatat: <strong className="text-slate-900">{logs.total || 0} entri</strong>
                            </span>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-95 px-4 py-2 text-xs font-bold text-slate-700 shadow-2xs transition cursor-pointer"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reset</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={applyFilters}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-2xs transition cursor-pointer"
                                >
                                    <Filter className="h-3.5 w-3.5" />
                                    <span>Terapkan Filter</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Table View */}
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-100">
                            <thead className="bg-slate-50 font-bold border-b border-slate-200 text-slate-700 uppercase tracking-wider text-xs">
                                <tr>
                                    <th className="w-14 px-4 py-3.5 text-center">No</th>
                                    <th className="px-5 py-3.5 text-left whitespace-nowrap">Waktu (WIB)</th>
                                    <th className="px-5 py-3.5 text-left">Pengguna &amp; Sesi</th>
                                    <th className="px-4 py-3.5 text-center">Modul</th>
                                    <th className="px-4 py-3.5 text-center">Aksi</th>
                                    <th className="px-5 py-3.5 text-left">Deskripsi Aktivitas</th>
                                    <th className="px-4 py-3.5 text-center">IP Address</th>
                                    <th className="px-4 py-3.5 text-center">Payload</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                                {logs.data?.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" className="px-6 py-16 text-center bg-white">
                                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                                <Activity className="h-6 w-6" />
                                            </div>
                                            <p className="mt-3 text-sm font-bold text-slate-800">
                                                Tidak ada riwayat aktivitas yang sesuai filter
                                            </p>
                                            <p className="mt-1 text-xs text-slate-500 font-medium">
                                                Cobalah mereset filter atau memilih rentang tanggal yang berbeda.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    logs.data?.map((log, idx) => {
                                        const badge = getActionBadge(log.action);
                                        return (
                                            <tr key={log.id} className="hover:bg-slate-50/80 transition-colors duration-150">
                                                <td className="px-4 py-4 text-center text-slate-400 font-semibold text-xs">
                                                    #{(logs.current_page - 1) * logs.per_page + idx + 1}
                                                </td>
                                                <td className="px-5 py-4 whitespace-nowrap font-mono text-xs text-slate-600">
                                                    {new Date(log.created_at).toLocaleString('id-ID', {
                                                        day: '2-digit',
                                                        month: 'short',
                                                        year: 'numeric',
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                        second: '2-digit',
                                                    })}
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="text-xs font-bold text-slate-900 leading-snug">
                                                        {log.user?.name || 'Sistem / Anonim'}
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                        {log.user?.role ? (
                                                            <span
                                                                className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold border ${getRoleBadge(log.user.role)}`}
                                                            >
                                                                {ROLE_LABELS[log.user.role] || log.user.role}
                                                            </span>
                                                        ) : (
                                                            <span className="text-[11px] text-slate-400 font-medium">-</span>
                                                        )}
                                                        {log.impersonator && (
                                                            <span className="text-[11px] text-amber-700 font-bold">
                                                                (via {log.impersonator.name})
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <span className="font-mono text-[10px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                                                        {log.module}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    <span
                                                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border ${badge.bg}`}
                                                    >
                                                        <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                                                        {log.action}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 text-xs text-slate-800 font-medium leading-relaxed">
                                                    {log.description}
                                                </td>
                                                <td className="px-4 py-4 text-center whitespace-nowrap font-mono text-[11px] text-slate-500">
                                                    {log.ip_address || '-'}
                                                </td>
                                                <td className="px-4 py-4 text-center whitespace-nowrap">
                                                    {log.payload_before || log.payload_after ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setInspectingLog(log)}
                                                            className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 hover:text-teal-900 text-teal-800 px-2.5 py-1.5 text-xs font-bold shadow-2xs transition cursor-pointer active:scale-95"
                                                        >
                                                            <Code className="h-3.5 w-3.5" />
                                                            JSON
                                                        </button>
                                                    ) : (
                                                        <span className="text-slate-300">-</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    <Pagination
                        currentPage={logs.current_page || 1}
                        totalPages={logs.last_page || 1}
                        totalItems={logs.total || 0}
                        itemsPerPage={logs.per_page || 20}
                        onPageChange={(page) => {
                            router.get(
                                route('superadmin.audit-logs.index'),
                                { ...filters, page },
                                { preserveState: true, preserveScroll: true }
                            );
                        }}
                    />
                </div>
            </div>

            {/* Modal Konfirmasi Keluarkan Paksa (Force Logout) */}
            <Modal show={Boolean(forceLogoutTarget)} onClose={() => !isForcingLogout && setForceLogoutTarget(null)} maxWidth="sm">
                <div className="p-6">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700 border border-rose-200">
                            <AlertTriangle className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-900">
                                Keluarkan Paksa Pengguna?
                            </h3>
                            <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                                Seluruh sesi login aktif milik{' '}
                                <strong className="text-slate-900">{forceLogoutTarget?.user_name}</strong>{' '}
                                ({ROLE_LABELS[forceLogoutTarget?.user_role] || forceLogoutTarget?.user_role}) akan langsung dihentikan.
                                Pengguna akan otomatis keluar dan diarahkan ke halaman login pada aktivitas berikutnya.
                            </p>
                        </div>
                    </div>

                    <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                        <button
                            type="button"
                            disabled={isForcingLogout}
                            onClick={() => setForceLogoutTarget(null)}
                            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 transition cursor-pointer disabled:opacity-50"
                        >
                            Batal
                        </button>
                        <button
                            type="button"
                            disabled={isForcingLogout}
                            onClick={handleConfirmForceLogout}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-60"
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            <span>{isForcingLogout ? 'Menghentikan...' : 'Ya, Keluarkan Paksa'}</span>
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Inspect Payload Modal */}
            <Modal show={Boolean(inspectingLog)} onClose={() => setInspectingLog(null)} maxWidth="2xl">
                <div className="p-6">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-5">
                        <div className="flex items-center gap-2.5">
                            <div className="rounded-xl bg-teal-50 p-2 text-teal-700 border border-teal-200">
                                <Code className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Detail Payload Audit Trail #{inspectingLog?.id}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {inspectingLog?.action} • {inspectingLog?.module}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setInspectingLog(null)}
                            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        {/* Payload Before */}
                        <div>
                            <span className="block font-bold text-rose-700 mb-1.5 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                <span className="h-2 w-2 rounded-full bg-rose-500" />
                                Data Sebelum (Before)
                            </span>
                            <pre className="max-h-80 overflow-y-auto rounded-xl bg-slate-900 p-3.5 text-[11px] font-mono text-emerald-400 border border-slate-800 shadow-inner">
                                {inspectingLog?.payload_before
                                    ? JSON.stringify(inspectingLog.payload_before, null, 2)
                                    : '// Tidak ada snapshot data sebelum'}
                            </pre>
                        </div>

                        {/* Payload After */}
                        <div>
                            <span className="block font-bold text-emerald-700 mb-1.5 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                Data Sesudah (After)
                            </span>
                            <pre className="max-h-80 overflow-y-auto rounded-xl bg-slate-900 p-3.5 text-[11px] font-mono text-emerald-400 border border-slate-800 shadow-inner">
                                {inspectingLog?.payload_after
                                    ? JSON.stringify(inspectingLog.payload_after, null, 2)
                                    : '// Tidak ada snapshot data sesudah'}
                            </pre>
                        </div>
                    </div>

                    <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
                        <button
                            type="button"
                            onClick={() => setInspectingLog(null)}
                            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-95 px-4 py-2 text-xs font-bold text-slate-700 transition cursor-pointer shadow-2xs"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            </Modal>
        </SuperAdminLayout>
    );
}
