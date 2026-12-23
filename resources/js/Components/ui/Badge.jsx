import { cn } from "@/lib/utils";

const TONE_CLASSES = {
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  rose: "bg-rose-50 text-rose-700 border-rose-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
};

const DOT_CLASSES = {
  emerald: "bg-emerald-600",
  teal: "bg-teal-600",
  amber: "bg-amber-600",
  rose: "bg-rose-600",
  slate: "bg-slate-500",
};

export function Badge({
  className,
  tone = "slate",
  dot = false,
  children,
  ...props
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap",
        TONE_CLASSES[tone] || TONE_CLASSES.slate,
        className
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            DOT_CLASSES[tone] || DOT_CLASSES.slate
          )}
        />
      )}
      {children}
    </span>
  );
}

/**
 * Canonical status mapping aligned with GLOSSARY.md.
 */
export function getRequisitionStatusMeta(status) {
  switch (status) {
    case "Pending_Perencanaan":
    case "Diajukan":
      return {
        label: "Menunggu Telaah",
        tone: "amber",
      };
    case "Disetujui":
      return {
        label: "Disetujui (ACC Final)",
        tone: "emerald",
      };
    case "Ditolak":
    case "Ditolak_Perencanaan":
      return {
        label: "Perlu Revisi",
        tone: "rose",
      };
    default:
      return {
        label: status || "Menunggu Telaah",
        tone: "slate",
      };
  }
}

export function StatusBadge({ status, dot = true, className }) {
  const meta = getRequisitionStatusMeta(status);
  return (
    <Badge className={className} dot={dot} tone={meta.tone}>
      {meta.label}
    </Badge>
  );
}

export function getRoleLabel(role) {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "admin":
      return "Admin";
    case "perencanaan":
      return "Perencanaan";
    case "keuangan":
      return "Keuangan";
    case "divisi":
      return "Unit Pengusul";
    default:
      return role || "Pengguna";
  }
}
