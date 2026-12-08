import { cn } from "@/lib/utils";

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

const RADIUS = 54;
const STROKE = 18;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = 80;

export function DonutChart({
  data,
  centerLabel,
  centerValue,
  className,
  valueFormatter = (value) => value.toLocaleString("id-ID"),
}: {
  data: DonutSlice[];
  centerLabel?: string;
  centerValue?: string;
  className?: string;
  valueFormatter?: (value: number) => string;
}) {
  const total = data.reduce((sum, slice) => sum + slice.value, 0);

  if (total <= 0) {
    return (
      <div
        className={cn(
          "grid h-40 place-items-center rounded-control border border-dashed border-line bg-canvas text-sm text-muted",
          className,
        )}
      >
        Belum ada data untuk ditampilkan.
      </div>
    );
  }

  const segments = data.map((slice, index) => {
    const length = (slice.value / total) * CIRCUMFERENCE;
    const dashOffset = -data
      .slice(0, index)
      .reduce((sum, item) => sum + (item.value / total) * CIRCUMFERENCE, 0);
    return { slice, length, dashOffset };
  });

  return (
    <div className={cn("flex flex-col items-center gap-4 sm:flex-row sm:items-center", className)}>
      <div className="relative shrink-0">
        <svg
          viewBox="0 0 160 160"
          role="img"
          aria-label={`Komposisi data. Total ${valueFormatter(total)}.`}
          className="h-40 w-40"
        >
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke="#e5e9f0"
            strokeWidth={STROKE}
          />
          {segments.map(({ slice, length, dashOffset }) => {
            return (
              <circle
                key={slice.label}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={slice.color}
                strokeWidth={STROKE}
                strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
                strokeLinecap="butt"
              >
                <title>{`${slice.label}: ${valueFormatter(slice.value)}`}</title>
              </circle>
            );
          })}          <text
            x={CENTER}
            y={CENTER - 4}
            textAnchor="middle"
            fontSize="13"
            fontWeight="700"
            fill="#0f172a"
          >
            {centerValue ?? valueFormatter(total)}
          </text>
          {centerLabel && (
            <text
              x={CENTER}
              y={CENTER + 14}
              textAnchor="middle"
              fontSize="9"
              fill="#64748b"
            >
              {centerLabel}
            </text>
          )}
        </svg>
      </div>

      <ul className="w-full space-y-2">
        {data.map((slice) => {
          const percent = Math.round((slice.value / total) * 100);
          return (
            <li key={slice.label} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate text-navy-900">{slice.label}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted">
                {valueFormatter(slice.value)} · {percent}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
