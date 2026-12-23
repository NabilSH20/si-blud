import { Check, X } from "lucide-react";

/**
 * Compact Sah / Tidak Sah segmented toggle for unit item and price validation.
 */
export default function ValidationSegmentedToggle({
  value,
  onChange,
  sahLabel = "Sah",
  tidakSahLabel = "Tidak Sah",
}) {
  const isSahSelected = value === "SAH";
  const isTidakSahSelected = value === "TIDAK_SAH";

  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
      <button
        aria-pressed={isSahSelected}
        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
          isSahSelected
            ? "bg-emerald-600 text-white"
            : "text-slate-600 hover:bg-white hover:text-emerald-700"
        }`}
        onClick={() => onChange("SAH")}
        type="button"
      >
        <Check
          aria-hidden="true"
          className="h-3 w-3 shrink-0"
          strokeWidth={2.2}
        />
        <span>{sahLabel}</span>
      </button>
      <button
        aria-pressed={isTidakSahSelected}
        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
          isTidakSahSelected
            ? "bg-rose-600 text-white"
            : "text-slate-600 hover:bg-white hover:text-rose-700"
        }`}
        onClick={() => onChange("TIDAK_SAH")}
        type="button"
      >
        <X aria-hidden="true" className="h-3 w-3 shrink-0" strokeWidth={2.2} />
        <span>{tidakSahLabel}</span>
      </button>
    </div>
  );
}
