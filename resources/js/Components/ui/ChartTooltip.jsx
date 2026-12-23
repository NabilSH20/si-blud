import { formatNumber, formatRupiah } from "@/lib/formatters";

export function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter = "currency",
}) {
  if (!(active && payload) || payload.length === 0) {
    return null;
  }

  const formatValue = (val) => {
    if (typeof valueFormatter === "function") {
      return valueFormatter(val);
    }
    if (valueFormatter === "currency") {
      return formatRupiah(val);
    }
    return formatNumber(val);
  };

  return (
    <div className="min-w-[160px] rounded-lg border border-slate-800 bg-slate-900 px-3 py-2.5 text-white shadow-lg">
      {label && (
        <p className="mb-1.5 text-[11px] font-medium text-slate-300">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div
            className="flex items-center justify-between gap-4 text-xs"
            key={entry.dataKey || entry.name || idx}
          >
            <span className="flex items-center gap-1.5 text-slate-200">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: entry.color || entry.fill || "#059669",
                }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-white tabular-nums">
              {formatValue(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
