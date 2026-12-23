import { useForm } from "@inertiajs/react";
import {
  Calculator,
  Calendar,
  ChevronDown,
  ChevronUp,
  Save,
  Target,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import Modal from "@/Components/Modal";
import { Badge } from "@/Components/ui/Badge";
import { Button } from "@/Components/ui/Button";
import { ProcessIndicator } from "@/Components/ui/ProcessIndicator";
import { formatRupiah } from "@/lib/formatters";

const MONTHS = [
  { key: "target_jan", label: "Jan" },
  { key: "target_feb", label: "Feb" },
  { key: "target_mar", label: "Mar" },
  { key: "target_apr", label: "Apr" },
  { key: "target_mei", label: "Mei" },
  { key: "target_jun", label: "Jun" },
  { key: "target_jul", label: "Jul" },
  { key: "target_agu", label: "Agu" },
  { key: "target_sep", label: "Sep" },
  { key: "target_okt", label: "Okt" },
  { key: "target_nov", label: "Nov" },
  { key: "target_des", label: "Des" },
];

const resolveCanonicalCategory = (groupLabel) => {
  const upper = String(groupLabel || "").toUpperCase();
  if (upper.includes("HASIL KERJA SAMA")) {
    return "Hasil Kerja Sama";
  }
  if (upper.includes("LAIN-LAIN")) {
    return "Lain-lain BLUD Sah";
  }
  return "Jasa Layanan";
};

export default function RevenueTargetModal({
  show = false,
  onClose = () => {},
  fiscal_year = new Date().getFullYear(),
  grouped_sources = {},
  existing_targets = [],
}) {
  const [activeTab, setActiveTab] = useState("Semua");
  const [expandedSources, setExpandedSources] = useState({});
  const categories = Object.keys(grouped_sources || {});

  const buildInitialTargets = () => {
    const targetMap = {};
    for (const t of existing_targets || []) {
      targetMap[t.source_name] = t;
    }

    const list = [];
    for (const [cat, sources] of Object.entries(grouped_sources || {})) {
      for (const sourceName of sources) {
        const ex = targetMap[sourceName];
        const yearly = ex ? Number(ex.target_yearly || 0) : 0;
        const weekly = ex
          ? Number(ex.target_weekly || 0)
          : Math.round(yearly / 52);

        const item = {
          source_name: sourceName,
          group_label: cat,
          category: resolveCanonicalCategory(cat),
          target_yearly: yearly,
          target_weekly: weekly,
        };

        for (const m of MONTHS) {
          item[m.key] = ex ? Number(ex[m.key] || 0) : Math.round(yearly / 12);
        }

        list.push(item);
      }
    }
    return list;
  };

  const { data, setData, post, processing } = useForm({
    fiscal_year,
    targets: [],
  });

  useEffect(() => {
    if (show) {
      setData({
        fiscal_year,
        targets: buildInitialTargets(),
      });
      setActiveTab(categories[0] || "Semua");
      setExpandedSources({});
    }
  }, [show, fiscal_year, existing_targets]);

  const handleYearlyChange = (index, value) => {
    const numVal = Math.max(0, Number(value) || 0);
    const updated = [...data.targets];
    const target = {
      ...updated[index],
      target_yearly: numVal,
      target_weekly: Math.round(numVal / 52),
    };
    const perMonth = Math.floor(numVal / 12);
    const decRemainder = numVal - perMonth * 11;
    for (const m of MONTHS) {
      target[m.key] = m.key === "target_des" ? decRemainder : perMonth;
    }
    updated[index] = target;
    setData("targets", updated);
  };

  const handleWeeklyChange = (index, value) => {
    const numVal = Math.max(0, Number(value) || 0);
    const updated = [...data.targets];
    updated[index] = {
      ...updated[index],
      target_weekly: numVal,
    };
    setData("targets", updated);
  };

  const handleMonthlyChange = (index, monthKey, value) => {
    const numVal = Math.max(0, Number(value) || 0);
    const updated = [...data.targets];
    const target = {
      ...updated[index],
      [monthKey]: numVal,
    };
    const sumMonths = MONTHS.reduce(
      (acc, m) => acc + (Number(target[m.key]) || 0),
      0
    );
    target.target_yearly = sumMonths;
    target.target_weekly = Math.round(sumMonths / 52);
    updated[index] = target;
    setData("targets", updated);
  };

  const distributeEqually = (index) => {
    const updated = [...data.targets];
    const yearly = Number(updated[index].target_yearly || 0);
    const perMonth = Math.floor(yearly / 12);
    const decRemainder = yearly - perMonth * 11;
    const target = { ...updated[index] };
    for (const m of MONTHS) {
      target[m.key] = m.key === "target_des" ? decRemainder : perMonth;
    }
    updated[index] = target;
    setData("targets", updated);
  };

  const toggleExpand = (sourceName) => {
    setExpandedSources((prev) => ({
      ...prev,
      [sourceName]: !prev[sourceName],
    }));
  };

  const totalTargetYearly = useMemo(
    () =>
      (data.targets || []).reduce(
        (acc, curr) => acc + (Number(curr.target_yearly) || 0),
        0
      ),
    [data.targets]
  );

  const totalTargetWeekly = useMemo(
    () =>
      (data.targets || []).reduce(
        (acc, curr) => acc + (Number(curr.target_weekly) || 0),
        0
      ),
    [data.targets]
  );

  const filteredTargets = useMemo(() => {
    if (!activeTab || activeTab === "Semua") {
      return data.targets || [];
    }
    return (data.targets || []).filter(
      (t) => (t.group_label || t.category) === activeTab
    );
  }, [data.targets, activeTab]);

  const handleSubmit = (e) => {
    e.preventDefault();
    Swal.fire({
      title: "Simpan Target Pendapatan?",
      html: `
                <div class="text-left text-xs text-slate-600 space-y-2">
                    <p>Tahun Anggaran: <b class="text-emerald-900">${data.fiscal_year}</b></p>
                    <p>Total Target Tahunan: <b class="text-emerald-700 font-bold">${formatRupiah(totalTargetYearly)}</b></p>
                    <p>Rata-rata Target Mingguan: <b>${formatRupiah(totalTargetWeekly)}</b></p>
                    <p class="text-[11px] text-slate-500 italic mt-2">Target ini digunakan sebagai dasar komparasi realisasi matriks 12 bulan dan dashboard keuangan.</p>
                </div>
            `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, Simpan Target",
      cancelButtonText: "Batal",
      confirmButtonColor: "#059669",
      cancelButtonColor: "#64748b",
    }).then((res) => {
      if (res.isConfirmed) {
        post(route("revenues.targets.store"), {
          preserveScroll: true,
          onSuccess: (page) => {
            if (page?.props?.flash?.error) {
              return;
            }
            onClose();
            Swal.fire({
              icon: "success",
              title: "Target Tersimpan",
              text: "Target pendapatan BLUD berhasil disimpan.",
              timer: 2000,
              showConfirmButton: false,
              willClose: () => {
                const appEl = document.querySelector("#app");
                if (appEl && !document.querySelector('[role="dialog"]')) {
                  appEl.removeAttribute("data-previous-aria-hidden");
                }
              },
              didClose: () => {
                const appEl = document.querySelector("#app");
                if (appEl && !document.querySelector('[role="dialog"]')) {
                  appEl.removeAttribute("aria-hidden");
                  appEl.removeAttribute("inert");
                }
              },
            });
          },
          onError: (err) => {
            const [firstMsg] = Object.values(err || {});
            Swal.fire({
              icon: "error",
              title: "Gagal Menyimpan",
              text: firstMsg || "Periksa kembali data input target.",
              confirmButtonColor: "#059669",
            });
          },
        });
      }
    });
  };

  return (
    <Modal maxWidth="4xl" onClose={onClose} show={show}>
      <div className="flex max-h-[90vh] flex-col bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Target
                aria-hidden="true"
                className="h-5 w-5"
                strokeWidth={1.75}
              />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Pengaturan Target Pendapatan BLUD TA {data.fiscal_year}
              </h3>
              <p className="text-xs text-slate-500">
                Tentukan target penerimaan tahunan, bulanan (Jan-Des), dan
                mingguan per unit layanan.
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

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-100 bg-emerald-50/70 px-6 py-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-slate-600">Total Target Tahunan: </span>
              <span className="font-mono text-sm font-bold text-emerald-800 tabular-nums">
                {formatRupiah(totalTargetYearly)}
              </span>
            </div>
            <span className="hidden text-emerald-300 sm:inline">&bull;</span>
            <div>
              <span className="text-slate-600">Estimasi Mingguan: </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatRupiah(totalTargetWeekly)}
              </span>
            </div>
          </div>
          <Badge tone="emerald">Tahunan, Mingguan &amp; 12 Bulan</Badge>
        </div>

        <div className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-6 pt-2">
          {categories.map((cat) => (
            <button
              className={`border-b-2 px-3 pb-2.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === cat
                  ? "border-emerald-600 text-emerald-700"
                  : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
              }`}
              key={cat}
              onClick={() => setActiveTab(cat)}
              type="button"
            >
              {cat}
            </button>
          ))}
        </div>

        <form
          className="flex-1 space-y-3 overflow-y-auto px-6 py-4"
          id="target-form"
          onSubmit={handleSubmit}
        >
          {filteredTargets.map((item) => {
            const originalIndex = (data.targets || []).findIndex(
              (t) => t.source_name === item.source_name
            );
            const isExpanded = Boolean(expandedSources[item.source_name]);

            return (
              <div
                className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-emerald-200"
                key={item.source_name}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900">
                      {item.source_name}
                    </span>
                    <Badge tone="slate">{item.category}</Badge>
                  </div>

                  <div className="flex flex-wrap items-end gap-2.5">
                    <div className="w-44">
                      <label
                        className="mb-1 block text-[11px] font-medium text-slate-500"
                        htmlFor={`target_yearly_${originalIndex}`}
                      >
                        Target Tahunan (Rp)
                      </label>
                      <input
                        className="h-9 w-full rounded-lg border border-slate-200 px-2.5 font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                        id={`target_yearly_${originalIndex}`}
                        min="0"
                        onChange={(e) =>
                          handleYearlyChange(originalIndex, e.target.value)
                        }
                        type="number"
                        value={item.target_yearly}
                      />
                    </div>

                    <div className="w-36">
                      <label
                        className="mb-1 block text-[11px] font-medium text-slate-500"
                        htmlFor={`target_weekly_${originalIndex}`}
                      >
                        Target Mingguan (Rp)
                      </label>
                      <input
                        className="h-9 w-full rounded-lg border border-slate-200 px-2.5 font-mono text-xs font-medium text-slate-800 tabular-nums focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                        id={`target_weekly_${originalIndex}`}
                        min="0"
                        onChange={(e) =>
                          handleWeeklyChange(originalIndex, e.target.value)
                        }
                        type="number"
                        value={item.target_weekly}
                      />
                    </div>

                    <Button
                      onClick={() => toggleExpand(item.source_name)}
                      size="sm"
                      title="Rincian 12 Bulan"
                      variant="secondary"
                    >
                      <Calendar
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-emerald-600"
                        strokeWidth={1.75}
                      />
                      <span>12 Bulan</span>
                      {isExpanded ? (
                        <ChevronUp
                          aria-hidden="true"
                          className="h-3.5 w-3.5 text-slate-400"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <ChevronDown
                          aria-hidden="true"
                          className="h-3.5 w-3.5 text-slate-400"
                          strokeWidth={1.75}
                        />
                      )}
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-3.5 rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-700">
                        Rincian Target Bulanan (Januari s/d Desember)
                      </span>
                      <button
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
                        onClick={() => distributeEqually(originalIndex)}
                        type="button"
                      >
                        <Calculator
                          aria-hidden="true"
                          className="h-3 w-3"
                          strokeWidth={1.75}
                        />
                        <span>Bagi Rata 12 Bulan</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6">
                      {MONTHS.map((m) => (
                        <div key={m.key}>
                          <label
                            className="mb-0.5 block text-[11px] font-medium text-slate-500"
                            htmlFor={`${m.key}_${originalIndex}`}
                          >
                            {m.label}
                          </label>
                          <input
                            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs text-slate-800 tabular-nums focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 focus:outline-none"
                            id={`${m.key}_${originalIndex}`}
                            min="0"
                            onChange={(e) =>
                              handleMonthlyChange(
                                originalIndex,
                                m.key,
                                e.target.value
                              )
                            }
                            type="number"
                            value={item[m.key]}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </form>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-3.5">
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500">
              {data.targets.length} Pos Layanan BLUD
            </span>
            <ProcessIndicator
              active={processing}
              phases={["Menyimpan target"]}
            />
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={onClose} size="md" variant="secondary">
              Tutup
            </Button>
            <Button
              disabled={processing}
              form="target-form"
              size="md"
              type="submit"
              variant="primary"
            >
              <Save aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
              <span>Simpan Semua Target</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
