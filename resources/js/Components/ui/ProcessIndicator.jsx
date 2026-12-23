import { ThinkingLoader } from "@/Components/ui/thinking-loader-clean";
import { cn } from "@/lib/utils";

/**
 * RSJ Tampan wrapper around affectUI ThinkingLoader for active async processes
 * (e.g., saving RBA shifts, verifying requisitions, reloading report filters, fiscal year lock).
 */
export function ProcessIndicator({
  active = false,
  phases = ["Memproses data", "Menyimpan perubahan"],
  size = "sm",
  variant = "plain",
  className,
}) {
  if (!active) {
    return null;
  }

  return (
    <ThinkingLoader
      className={cn("font-sans", className)}
      loop={phases.length > 1}
      phases={phases}
      size={size}
      variant={variant}
    />
  );
}
