import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Penanda bahwa sebuah panel memakai data contoh (bukan data backend).
 * Dipakai selama endpoint pendukung belum tersedia agar tampilan bisa dinilai.
 */
export function SampleDataNote({
  children = "Data contoh untuk pratinjau UI.",
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-dashed border-warning/40 bg-warning-soft px-2.5 py-1 text-[11px] font-semibold text-warning",
        className,
      )}
    >
      <Info aria-hidden="true" className="h-3 w-3" />
      {children}
    </span>
  );
}
