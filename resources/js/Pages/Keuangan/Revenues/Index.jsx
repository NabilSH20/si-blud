import KeuanganLayout from '@/Layouts/KeuanganLayout';
import Pagination from '@/Components/Pagination';
import RevenueFormModal from './Partials/RevenueFormModal';
import RevenueTargetModal from './Partials/RevenueTargetModal';
import DeleteConfirmationModal from '@/Components/DeleteConfirmationModal';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useMemo, useState, useEffect, useRef } from 'react';
import { Plus, Wallet, TrendingUp, HandCoins, ReceiptText, Search, Trash2, Target, Table, AlertCircle } from 'lucide-react';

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

export default function Index({
    revenues = [],
    stats = {},
    categories = ['Semua', 'Jasa Layanan', 'Hasil Kerja Sama', 'APBD', 'Lain-lain BLUD Sah'],
    grouped_sources = null,
    sources = [],
    targets = [],
    default_date = '',
    active_year = new Date().getFullYear(),
    selected_year = null,
}) {
    const { url, props } = usePage();
    const flashError = props?.flash?.error;
    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const lastHandledCreateRef = useRef('');

    const clearCreateQueryParam = () => {
        if (typeof window === 'undefined') return;
        const parsed = new URL(window.location.href);
        if (parsed.searchParams.has('create')) {
            parsed.searchParams.delete('create');
            const qs = parsed.searchParams.toString();
            const cleanUrl = parsed.pathname + (qs ? `?${qs}` : '') + parsed.hash;
            window.history.replaceState(window.history.state, '', cleanUrl);
        }
    };

    // Sync selectedCategory and create modal from URL
    useEffect(() => {
        const parsed = new URL(url, 'http://dummy.test');
        const currentCategory = parsed.searchParams.get('category') || 'Semua';
        setSelectedCategory(currentCategory);

        const createParam = parsed.searchParams.get('create');
        if ((createParam === 'true' || createParam === '1') && lastHandledCreateRef.current !== url) {
            lastHandledCreateRef.current = url;
            setIsCreateModalOpen(true);
            clearCreateQueryParam();
            setTimeout(clearCreateQueryParam, 150);
        }
    }, [url]);

    const [selectedRevenue, setSelectedRevenue] = useState(null);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    const { delete: destroy, processing } = useForm();

    const filteredRevenues = useMemo(() => {
        return revenues.filter((item) => {
            const matchesCategory = selectedCategory === 'Semua' || (item.category === selectedCategory);
            const query = searchQuery.toLowerCase();
            const matchesSearch = !searchQuery ||
                item.revenue_number?.toLowerCase().includes(query) ||
                item.source?.toLowerCase().includes(query) ||
                item.description?.toLowerCase().includes(query);
            return matchesCategory && matchesSearch;
        });
    }, [revenues, selectedCategory, searchQuery]);

    const totalPages = Math.ceil(filteredRevenues.length / itemsPerPage) || 1;
    useEffect(() => {
        setCurrentPage(1);
    }, [selectedCategory, searchQuery]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const paginatedRevenues = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return filteredRevenues.slice(start, start + itemsPerPage);
    }, [filteredRevenues, currentPage, itemsPerPage]);

    const handleDeleteClick = (revenue) => {
        setSelectedRevenue(revenue);
        setShowDeleteModal(true);
    };

    const confirmDelete = () => {
        if (!selectedRevenue) return;
        destroy(route('revenues.destroy', selectedRevenue.id), {
            preserveScroll: true,
            onSuccess: () => {
                setShowDeleteModal(false);
                setSelectedRevenue(null);
            },
        });
    };

    return (
        <KeuanganLayout>
            <Head title="Pendapatan E-BLUD - RSJ Tampan" />

            {/* Page Header */}
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                        Penerimaan Pendapatan E-BLUD {selectedCategory !== 'Semua' ? `- ${selectedCategory}` : ''}
                    </h1>
                    <p className="mt-1 text-xs font-semibold text-slate-500 sm:text-sm">
                        Pencatatan arus kas masuk dari unit layanan, farmasi, poliklinik, dan penunjang medis
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setIsTargetModalOpen(true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-600 bg-white hover:bg-teal-50 active:scale-95 px-3.5 py-2 text-xs font-bold text-teal-700 shadow-2xs transition-all duration-200 cursor-pointer whitespace-nowrap"
                    >
                        <Target className="h-4 w-4" strokeWidth={2.2} />
                        Atur Target Pendapatan
                    </button>
                    <Link
                        href={route('reports.revenue-monthly-matrix')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2 text-xs font-bold text-slate-700 shadow-2xs transition-all duration-200 cursor-pointer whitespace-nowrap"
                    >
                        <Table className="h-4 w-4" strokeWidth={2.2} />
                        Matriks 12 Bulan
                    </Link>
                    <button
                        type="button"
                        onClick={() => setIsCreateModalOpen(true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 active:scale-95 px-4 py-2 text-xs font-bold text-white shadow-2xs transition-all duration-200 cursor-pointer whitespace-nowrap"
                    >
                        <Plus className="h-4 w-4" strokeWidth={2.5} />
                        Catat Pendapatan Baru
                    </button>
                </div>
            </div>

            {/* Flash Error Banner */}
            {flashError && (
                <div className="mb-5 flex items-center gap-3 rounded-2xl border-2 border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-900 shadow-sm">
                    <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
                    <p className="flex-1">{flashError}</p>
                </div>
            )}

            {/* Baseline Alert for Future Planning Years */}
            {stats.is_future_planning && (
                <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/80 p-4 shadow-2xs flex items-start gap-3.5 text-blue-950">
                    <div className="rounded-xl bg-blue-100 p-2 text-blue-700 shrink-0 mt-0.5">
                        <Wallet className="h-5 w-5" />
                    </div>
                    <div className="flex-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-blue-900">
                                Tahun Perencanaan Anggaran ({selected_year || active_year})
                            </p>
                            <span className="rounded-md bg-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                                Tahun Penginputan {stats.current_input_year}
                            </span>
                        </div>
                        <p className="mt-1 text-blue-800 leading-relaxed font-medium">
                            {Number(stats.total_revenue || 0) > 0 ? (
                                <>
                                    Realisasi kas tahun {selected_year || active_year} tercatat sebesar <strong className="font-black text-blue-950">{formatRupiah(stats.total_revenue)}</strong>. Total realisasi pendapatan kas tahun penginputan berjalan ({stats.current_input_year}) tercatat sebesar <strong className="font-black text-blue-950">{formatRupiah(stats.ongoing_year_realized)}</strong>.
                                </>
                            ) : (
                                <>
                                    Realisasi kas tahun {selected_year || active_year} masih Rp 0 karena periode tahun anggaran belum berjalan. Sebagai acuan dasar kinerja, total realisasi pendapatan kas tahun berjalan ({stats.current_input_year}) saat ini tercatat sebesar <strong className="font-black text-blue-950">{formatRupiah(stats.ongoing_year_realized)}</strong>.
                                </>
                            )}
                        </p>
                    </div>
                </div>
            )}

            {/* Target RBA & Capaian Banner */}
            {stats.target_rba > 0 && (
                <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-teal-50 border border-teal-200 p-3.5 mb-6 text-xs text-teal-950 shadow-2xs">
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-teal-800">Target RBA Definitif ({selected_year || active_year}):</span>
                        <span className="font-black text-slate-900">{formatRupiah(stats.target_rba)}</span>
                    </div>
                    <span className="text-teal-300">•</span>
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-teal-800">Tingkat Capaian:</span>
                        <span className="rounded-md bg-teal-600 px-2 py-0.5 font-black text-white text-[11px]">{stats.achievement_rate}%</span>
                    </div>
                    <span className="text-teal-300">•</span>
                    <span className="text-slate-600 font-medium">
                        Jasa Layanan: <strong>{formatRupiah(stats.jasa_layanan)}</strong> / {formatRupiah(stats.target_jasa_layanan)}
                    </span>
                </div>
            )}

            {/* KPI Cards Grid (High Contrast Style) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
                <div className="bg-white rounded-2xl p-5 border-2 border-emerald-300 shadow-md flex flex-col transition hover:-translate-y-0.5 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-wider text-emerald-600">Total Pendapatan</p>
                        <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                            <Wallet className="h-5 w-5" strokeWidth={2} />
                        </div>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2 truncate">
                        {formatRupiah(stats.total_revenue)}
                    </h3>
                </div>

                <div className="bg-white rounded-2xl p-5 border-2 border-teal-300 shadow-md flex flex-col transition hover:-translate-y-0.5 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-wider text-teal-600">Bulan Ini</p>
                        <div className="rounded-lg bg-teal-50 p-2 text-teal-600">
                            <TrendingUp className="h-5 w-5" strokeWidth={2} />
                        </div>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2 truncate">
                        {formatRupiah(stats.monthly_revenue)}
                    </h3>
                </div>

                <div className="bg-white rounded-2xl p-5 border-2 border-blue-300 shadow-md flex flex-col transition hover:-translate-y-0.5 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-wider text-blue-600">Hari Ini</p>
                        <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                            <HandCoins className="h-5 w-5" strokeWidth={2} />
                        </div>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2 truncate">
                        {formatRupiah(stats.today_revenue)}
                    </h3>
                </div>

                <div className="bg-white rounded-2xl p-5 border-2 border-purple-300 shadow-md flex flex-col transition hover:-translate-y-0.5 hover:shadow-lg">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-wider text-purple-600">Total Transaksi</p>
                        <div className="rounded-lg bg-purple-50 p-2 text-purple-600">
                            <ReceiptText className="h-5 w-5" strokeWidth={2} />
                        </div>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                        {stats.total_transactions}
                    </h3>
                </div>
            </div>

            {/* Filter & Search Bar (Simplified) */}
            <div className="mb-4 bg-white rounded-2xl border border-slate-200 p-3 shadow-sm flex items-center">
                <div className="relative w-full sm:w-96">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                        <Search className="h-4 w-4 text-slate-400" />
                    </div>
                    <input
                        type="text"
                        placeholder="Cari nomor bukti, pos rekening, atau keterangan..."
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setCurrentPage(1);
                        }}
                        className="w-full rounded-xl border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm text-slate-800 placeholder-slate-400 focus:border-teal-500 focus:ring-teal-500 focus:bg-white transition-colors"
                    />
                </div>
            </div>

            {/* Main Table Container */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-700 divide-y divide-slate-200 border-collapse">
                        <thead className="bg-slate-50 font-bold border-b border-slate-200 text-slate-800 text-xs">
                            <tr>
                                <th className="px-4 py-3.5 text-center w-14">No</th>
                                <th className="px-5 py-3.5">Nomor Bukti</th>
                                <th className="px-4 py-3.5 text-center">Tanggal</th>
                                <th className="px-5 py-3.5">Pos Rekening / Unit Layanan</th>
                                <th className="px-5 py-3.5">Uraian / Keterangan</th>
                                <th className="px-5 py-3.5 text-right">Nominal (IDR)</th>
                                <th className="px-4 py-3.5 text-center w-24">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                            {filteredRevenues.length > 0 ? (
                                paginatedRevenues.map((item, index) => (
                                    <tr key={item.id} className="transition-colors duration-150 hover:bg-slate-50/50">
                                        <td className="px-4 py-4 text-center text-xs font-semibold text-slate-500">
                                            {(currentPage - 1) * itemsPerPage + index + 1}
                                        </td>
                                        <td className="px-5 py-4 font-mono text-xs font-bold text-slate-900 whitespace-nowrap">
                                            {item.revenue_number}
                                        </td>
                                        <td className="px-4 py-4 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">
                                            {formatTanggal(item.date)}
                                        </td>
                                        <td className="px-5 py-4 font-bold text-slate-800">
                                            <div className="flex flex-col gap-1 items-start">
                                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-600 border border-slate-200 uppercase tracking-wider">
                                                    {item.category || 'Jasa Layanan'}
                                                </span>
                                                <span className="text-xs font-bold text-slate-900">
                                                    {item.source}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-5 py-4 text-xs text-slate-600">
                                            {item.description || '-'}
                                        </td>
                                        <td className="px-5 py-4 text-right font-black text-emerald-700 whitespace-nowrap">
                                            {formatRupiah(item.amount)}
                                        </td>
                                        <td className="px-4 py-4 text-center whitespace-nowrap">
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteClick(item)}
                                                className="inline-flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                                title="Hapus Catatan"
                                            >
                                                <Trash2 className="h-4 w-4" strokeWidth={2} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center">
                                        <p className="text-slate-500 text-sm font-medium">Tidak ada penerimaan pendapatan yang sesuai dengan pencarian Anda.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Component */}
                <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    totalItems={filteredRevenues.length}
                    itemsPerPage={itemsPerPage}
                    onPageChange={(p) => setCurrentPage(p)}
                />
            </div>

            {/* Delete Confirmation Card Modal Pop-Up */}
            <DeleteConfirmationModal
                show={Boolean(showDeleteModal && selectedRevenue)}
                onClose={() => {
                    setShowDeleteModal(false);
                    setSelectedRevenue(null);
                }}
                onConfirm={confirmDelete}
                processing={processing}
                title="Hapus Bukti Penerimaan Kas?"
                message="Transaksi penerimaan kas ini akan dihapus secara permanen dari pembukuan E-BLUD RS Jiwa Tampan."
                itemName={selectedRevenue ? `${selectedRevenue.source} (${formatRupiah(selectedRevenue.amount)})` : ''}
                itemCode={selectedRevenue?.revenue_number}
                confirmText="Ya, Hapus Catatan"
            />

            {/* Modal Card Catat Pendapatan Baru */}
            <RevenueFormModal
                show={isCreateModalOpen}
                onClose={() => {
                    setIsCreateModalOpen(false);
                    clearCreateQueryParam();
                }}
                grouped_sources={grouped_sources}
                sources={sources}
                default_date={default_date}
            />

            {/* Modal Pengaturan Target Pendapatan Fleksibel */}
            <RevenueTargetModal
                show={isTargetModalOpen}
                onClose={() => setIsTargetModalOpen(false)}
                fiscal_year={selected_year || active_year}
                grouped_sources={grouped_sources}
                existing_targets={targets}
            />
        </KeuanganLayout>
    );
}

