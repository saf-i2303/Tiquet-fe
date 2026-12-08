import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Penanda tren kecil untuk angka penting (pendapatan, GMV, tiket).
 * `value` adalah persentase perubahan; `null` berarti belum ada pembanding.
 */
export function TrendPill({
  value,
  suffix,
  className,
}: {
  value: number | null;
  suffix?: string;
  className?: string;
}) {
  const neutral = value === null || value === 0;
  const up = value !== null && value > 0;
  const Icon = neutral ? Minus : up ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold",
        neutral
          ? "border-line bg-navy-900/5 text-muted"
          : up
            ? "border-success/20 bg-success-soft text-success"
            : "border-danger/20 bg-danger-soft text-danger",
        className,
      )}
    >
      <Icon className="h-3 w-3" />
      {value === null ? "—" : `${value > 0 ? "+" : ""}${value}%`}
      {suffix && <span className="font-normal text-muted">{suffix}</span>}
    </span>
  );
}
