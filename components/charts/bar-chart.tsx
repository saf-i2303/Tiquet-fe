import { cn } from "@/lib/utils";

export interface BarPoint {
  label: string;
  value: number;
}

const palette = {
  navy: "#0f172a",
  blue: "#2563eb",
  green: "#047857",
  gold: "#fbbf24",
  red: "#b91c1c",
  teal: "#0f766e",
} as const;

export type BarTone = keyof typeof palette;

const VIEW_W = 640;
const VIEW_H = 220;
const PAD = { top: 16, right: 12, bottom: 34, left: 54 };

export function BarChart({
  data,
  tone = "navy",
  className,
  valueFormatter = (value) => value.toLocaleString("id-ID"),
  title = "Grafik batang",
}: {
  data: BarPoint[];
  tone?: BarTone;
  className?: string;
  valueFormatter?: (value: number) => string;
  title?: string;
}) {
  if (data.length === 0) {
    return (
      <div
        className={cn(
          "grid h-44 place-items-center rounded-control border border-dashed border-line bg-canvas text-sm text-muted",
          className,
        )}
      >
        Belum ada data untuk ditampilkan.
      </div>
    );
  }

  const max = Math.max(1, ...data.map((point) => point.value));
  const innerW = VIEW_W - PAD.left - PAD.right;
  const innerH = VIEW_H - PAD.top - PAD.bottom;
  const slot = innerW / data.length;
  const barWidth = Math.min(46, slot * 0.56);
  const gridLines = [0, 0.5, 1].map((ratio) => ({
    y: PAD.top + innerH * (1 - ratio),
    value: max * ratio,
  }));
  const labelStep = Math.max(1, Math.ceil(data.length / 8));

  return (
    <div className={cn("w-full", className)}>
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        role="img"
        aria-label={`${title}. Nilai tertinggi ${valueFormatter(max)}.`}
        className="h-auto w-full"
      >
        {gridLines.map((grid) => (
          <g key={grid.y}>
            <line
              x1={PAD.left}
              x2={VIEW_W - PAD.right}
              y1={grid.y}
              y2={grid.y}
              stroke="#e5e9f0"
              strokeDasharray="4 6"
            />
            <text
              x={PAD.left - 8}
              y={grid.y + 4}
              textAnchor="end"
              fontSize="10"
              fill="#64748b"
            >
              {valueFormatter(grid.value)}
            </text>
          </g>
        ))}

        {data.map((point, index) => {
          const height = Math.max(2, (point.value / max) * innerH);
          const x = PAD.left + slot * index + (slot - barWidth) / 2;
          const y = PAD.top + innerH - height;
          return (
            <g key={`${point.label}-${index}`}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx="5"
                fill={palette[tone]}
                opacity={0.9}
              >
                <title>{`${point.label}: ${valueFormatter(point.value)}`}</title>
              </rect>
              {index % labelStep === 0 && (
                <text
                  x={x + barWidth / 2}
                  y={VIEW_H - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748b"
                >
                  {point.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
