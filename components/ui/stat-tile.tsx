import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StatTone = "navy" | "gold" | "green" | "blue";

const iconTones: Record<StatTone, string> = {
  navy: "bg-navy-900 text-white",
  gold: "bg-gold-100 text-gold-600",
  green: "bg-success-soft text-success",
  blue: "bg-info-soft text-info",
};

export function StatTile({
  label,
  value,
  hint,
  icon,
  tone = "navy",
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: StatTone;
  className?: string;
}) {
  return (
    <div className={cn("card overflow-hidden p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 truncate text-xs font-medium uppercase tracking-wider text-muted">
          {label}
        </div>
        {icon && (
          <span
            className={cn(
              "grid h-8 w-8 shrink-0 place-items-center rounded-control",
              iconTones[tone],
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="mt-2 break-words font-display text-xl font-extrabold leading-tight tracking-tight text-navy-900 tabular-nums sm:text-2xl">
        {value}
      </div>
      {hint && <div className="mt-1.5 text-xs text-muted">{hint}</div>}
    </div>
  );
}
