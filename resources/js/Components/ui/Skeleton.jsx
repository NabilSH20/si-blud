import { cn } from "@/lib/utils";

/**
 * affectUI-aligned Skeleton primitive styled via --aui-* neutral tokens.
 */
export function Skeleton({ className, ...props }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-[var(--aui-radius,8px)] bg-slate-200/70",
        className
      )}
      {...props}
    />
  );
}
