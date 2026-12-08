import { cn } from "@/lib/utils";

export interface ChartPoint {
  label: string;
  value: number;
}

const palette = {
  navy: { stroke: "#0f172a", fill: "#0f172a" },
  blue: { stroke: "#2563eb", fill: "#3b82f6" },
  green: { stroke: "#047857", fill: "#10b981" },
  gold: { stroke: "#b45309", fill: "#fbbf24" },
  red: { stroke: "#b91c1c", fill: "#f87171" },
  teal: { stroke: "#0f766e", fill: "#14b8a6" },
} as const;

export type ChartTone = keyof typeof palette;

const VIEW_W = 640;
const VIEW_H = 220;
const PAD = { top: 16, right: 12, bottom: 30, left: 54 };

function buildSmoothPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const middle = (previous.x + current.x) / 2;
    path += ` C ${middle} ${previous.y}, ${middle} ${current.y}, ${current.x} ${current.y}`;
  }
  return path;
}

export function AreaChart({
  data,
  tone = "navy",
  className,
  valueFormatter = (value) => value.toLocaleString("id-ID"),
  title = "Grafik tren",
}: {
  data: ChartPoint[];
  tone?: ChartTone;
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
  const points = data.map((point, index) => ({
    ...point,
    x:
      PAD.left +
      (data.length === 1 ? innerW / 2 : (index / (data.length - 1)) * innerW),
    y: PAD.top + innerH - (point.value / max) * innerH,
  }));

  const linePath = buildSmoothPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${PAD.top + innerH} L ${points[0].x} ${PAD.top + innerH} Z`;
  const gradientId = `area-gradient-${tone}`;
  const gridLines = [0, 0.5, 1].map((ratio) => ({
    y: PAD.top + innerH * (1 - ratio),
    value: max * ratio,
  }));
  const labelStep = Math.max(1, Math.ceil(data.length / 6));

  return (
    <div className={cn("w-full", className)}>
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        role="img"
        aria-label={`${title}. Nilai puncak ${valueFormatter(max)}.`}
        className="h-auto w-full"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={palette[tone].fill} stopOpacity="0.28" />
            <stop offset="100%" stopColor={palette[tone].fill} stopOpacity="0.02" />
          </linearGradient>
        </defs>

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

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={palette[tone].stroke}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point, index) => (
          <g key={`${point.label}-${index}`}>
            <circle cx={point.x} cy={point.y} r="9" fill="transparent">
              <title>{`${point.label}: ${valueFormatter(point.value)}`}</title>
            </circle>
            <circle
              cx={point.x}
              cy={point.y}
              r="3.2"
              fill="#ffffff"
              stroke={palette[tone].stroke}
              strokeWidth="2"
            />
            {index % labelStep === 0 && (
              <text
                x={point.x}
                y={VIEW_H - 8}
                textAnchor="middle"
                fontSize="10"
                fill="#64748b"
              >
                {point.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
