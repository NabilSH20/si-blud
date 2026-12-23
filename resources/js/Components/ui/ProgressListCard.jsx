import { Link } from "@inertiajs/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "./Card";

const BAR_COLORS = [
  "bg-emerald-600",
  "bg-teal-600",
  "bg-emerald-400",
  "bg-slate-400",
  "bg-slate-300",
];

export function ProgressListCard({
  title,
  description,
  items = [],
  emptyText = "Belum ada data untuk ditampilkan.",
  footerHref,
  footerLabel,
  className,
}) {
  return (
    <Card className={cn("flex h-full flex-col", className)}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500">{description}</p>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        {items.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">{emptyText}</p>
        ) : (
          items.map((item, idx) => {
            const pct = Math.min(100, Math.max(0, Number(item.percent || 0)));
            const barColor =
              item.colorClass || BAR_COLORS[idx % BAR_COLORS.length];

            return (
              <div key={item.key || item.label || idx}>
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className="truncate text-sm font-medium text-slate-700"
                    title={item.title || item.label}
                  >
                    {item.label}
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums">
                    {item.valueText}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      barColor
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {item.subtext && (
                  <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    {item.subtext}
                  </p>
                )}
              </div>
            );
          })
        )}
      </CardContent>

      {footerHref && footerLabel && (
        <CardFooter>
          <Link
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-800"
            href={footerHref}
          >
            <span>{footerLabel}</span>
            <ArrowRight
              aria-hidden="true"
              className="h-3.5 w-3.5"
              strokeWidth={1.75}
            />
          </Link>
        </CardFooter>
      )}
    </Card>
  );
}
