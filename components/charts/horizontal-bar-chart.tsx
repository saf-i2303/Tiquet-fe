import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface HorizontalBarRow {
  id: string;
  label: ReactNode;
  value: number;
  hint?: ReactNode;
}

export function HorizontalBarChart({
  data,
  className,
  formatValue = (value) => value.toLocaleString("id-ID"),
}: {
  data: HorizontalBarRow[];
  className?: string;
  formatValue?: (value: number) => string;
}) {
  if (data.length === 0) {
    return (
      <div
        className={cn(
          "grid h-32 place-items-center rounded-control border border-dashed border-line bg-canvas text-sm text-muted",
          className,
        )}
      >
        Belum ada data untuk ditampilkan.
      </div>
    );
  }

  const max = Math.max(1, ...data.map((row) => row.value));

  return (
    <div className={cn("space-y-4", className)}>
      {data.map((row) => {
        const percent = Math.max(2, Math.round((row.value / max) * 100));
        return (
          <div key={row.id}>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-semibold text-navy-900">{row.label}</span>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-navy-900">
                {formatValue(row.value)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-navy-900/10">
              <div
                className="h-full rounded-full bg-navy-900"
                style={{ width: `${percent}%` }}
                aria-hidden="true"
              />
            </div>
            {row.hint && <div className="mt-1 text-xs text-muted">{row.hint}</div>}
          </div>
        );
      })}
    </div>
  );
}
