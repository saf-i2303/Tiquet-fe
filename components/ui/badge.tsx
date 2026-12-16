import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/constants";

/**
 * Single source of truth for badge colours. `glass` is for badges placed
 * directly on a photo or dark gradient surface.
 */
const tones: Record<Tone | "glass", string> = {
  gold: "border-gold-500/40 bg-gold-100 text-gold-600",
  navy: "border-navy-900 bg-navy-900 text-white dark:border-gold-400/40 dark:bg-gold-500/20 dark:text-gold-300",
  blue: "border-info/25 bg-info-soft text-info",
  green: "border-success/25 bg-success-soft text-success",
  red: "border-danger/25 bg-danger-soft text-danger",
  amber: "border-warning/25 bg-warning-soft text-warning",
  slate: "border-line bg-surface text-muted dark:bg-white/10 dark:text-slate-200",
  glass: "border-white/20 bg-navy-950/55 text-white backdrop-blur-sm",
};

export function Badge({
  children,
  tone = "gold",
  className,
}: {
  children: React.ReactNode;
  tone?: Tone | "glass";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.1)] dark:shadow-[0_2px_6px_rgba(0,0,0,0.4)]",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
