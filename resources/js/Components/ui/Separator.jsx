import { cn } from "@/lib/utils";

/**
 * affectUI-aligned Separator primitive styled via --aui-border token.
 */
export function Separator({ orientation = "horizontal", className, ...props }) {
  return (
    <hr
      aria-orientation={orientation}
      className={cn(
        "shrink-0 border-0 bg-[var(--aui-border,#e2e8f0)]",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className
      )}
      {...props}
    />
  );
}
