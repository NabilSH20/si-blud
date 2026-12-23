import { cn } from "@/lib/utils";

const CARD_TONE_CLASSES = {
  emerald: {
    card: "border-[#BCE7CE] bg-gradient-to-br from-[#F5FCF7] via-[#EAF8EF] to-[#DAF2E3]",
    accent: "bg-gradient-to-r from-[#168A47] to-[#40A845]",
    icon: "bg-gradient-to-br from-[#168A47] to-[#0E743D] text-white shadow-sm shadow-emerald-700/25",
    label: "text-emerald-900/75",
  },
  teal: {
    card: "border-[#B6E5DF] bg-gradient-to-br from-[#F3FCFB] via-[#E7F8F6] to-[#D4F1ED]",
    accent: "bg-gradient-to-r from-[#0D9488] to-[#2AA876]",
    icon: "bg-gradient-to-br from-[#0D9488] to-[#0F766E] text-white shadow-sm shadow-teal-700/25",
    label: "text-teal-900/75",
  },
  amber: {
    card: "border-[#F3DC8D] bg-gradient-to-br from-[#FFFDF4] via-[#FEF8DC] to-[#FCEEC0]",
    accent: "bg-gradient-to-r from-[#E09F00] to-[#F0C020]",
    icon: "bg-gradient-to-br from-[#D4920A] to-[#B45309] text-white shadow-sm shadow-amber-700/25",
    label: "text-amber-950/75",
  },
  rose: {
    card: "border-[#F5C0C0] bg-gradient-to-br from-[#FFF7F7] via-[#FDEEEE] to-[#FBDCDC]",
    accent: "bg-gradient-to-r from-[#D03030] to-[#E84545]",
    icon: "bg-gradient-to-br from-[#DC2626] to-[#B91C1C] text-white shadow-sm shadow-red-700/25",
    label: "text-rose-950/75",
  },
  slate: {
    card: "border-slate-300/80 bg-gradient-to-br from-[#FAFBFD] via-[#F2F6FA] to-[#E7EEF5]",
    accent: "bg-gradient-to-r from-slate-500 to-slate-600",
    icon: "bg-gradient-to-br from-slate-600 to-slate-700 text-white shadow-sm shadow-slate-700/25",
    label: "text-slate-600",
  },
};

const PILL_TONE_CLASSES = {
  emerald: "border border-emerald-200/90 bg-white/90 text-emerald-800",
  teal: "border border-teal-200/90 bg-white/90 text-teal-800",
  amber: "border border-amber-300/80 bg-white/90 text-amber-900",
  rose: "border border-rose-200/90 bg-white/90 text-rose-800",
  slate: "border border-slate-200/90 bg-white/90 text-slate-700",
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  iconTone = "emerald",
  badge,
  badgeTone = "emerald",
  className,
}) {
  const tone = CARD_TONE_CLASSES[iconTone] || CARD_TONE_CLASSES.emerald;

  return (
    <div
      className={cn(
        "relative flex flex-col justify-between overflow-hidden rounded-xl border p-5 shadow-[0_6px_16px_-4px_rgba(15,23,42,0.09),0_2px_6px_-2px_rgba(15,23,42,0.05)] transition-all duration-150 [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:shadow-[0_12px_24px_-6px_rgba(15,23,42,0.13),0_4px_10px_-3px_rgba(15,23,42,0.06)]",
        tone.card,
        className
      )}
    >
      <div
        aria-hidden="true"
        className={cn("absolute inset-x-0 top-0 h-1", tone.accent)}
      />

      <div className="flex items-start justify-between gap-2">
        {Icon && (
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              tone.icon
            )}
          >
            <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
          </div>
        )}
        {badge && (
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap tabular-nums",
              PILL_TONE_CLASSES[badgeTone] || PILL_TONE_CLASSES.emerald
            )}
          >
            {badge}
          </span>
        )}
      </div>

      <div className="mt-4">
        <p
          className={cn(
            "text-[11px] font-semibold tracking-wide uppercase",
            tone.label
          )}
        >
          {label}
        </p>
        <p className="mt-1 truncate text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
          {value}
        </p>
        {hint && <p className="mt-1 truncate text-xs text-slate-600">{hint}</p>}
      </div>
    </div>
  );
}
