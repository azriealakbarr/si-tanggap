import { formatNumber } from "@/lib/ui/format";

export interface ChartPoint {
  x: number;
  y: number;
}

export interface LineSeries {
  id: string;
  color: string;
  points: readonly ChartPoint[];
  width?: number;
  dash?: string;
  /** Fill the area under the line with --accent-soft. */
  area?: boolean;
}

interface ChartThreshold {
  id: string;
  y: number;
  color: string;
  label: string;
  dash?: string;
}

interface ChartBand {
  x0: number;
  x1: number;
  label: string;
}

interface ChartMarker<T extends string | number> {
  value: T;
  x: number;
}

const BOX = { width: 720, left: 56, right: 14, top: 16, bottom: 28 };

function nearest(points: readonly ChartPoint[], x: number): ChartPoint | undefined {
  let best: ChartPoint | undefined;
  for (const p of points) {
    if (!best || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
  }
  return best;
}

/**
 * Zero-dependency SVG line chart with thresholds, shaded bands and clickable data
 * markers. Keyboard access to markers is provided by the paired `PointSelector`,
 * so marker hit areas are pointer-only and hidden from assistive technology.
 */
export function LineChart<T extends string | number>({
  id,
  description,
  height = 240,
  xMax,
  yMax,
  series,
  thresholds = [],
  bands = [],
  xTicks,
  markers = [],
  selected,
  onSelect,
}: {
  id?: string;
  description: string;
  height?: number;
  xMax: number;
  yMax: number;
  series: readonly LineSeries[];
  thresholds?: readonly ChartThreshold[];
  bands?: readonly ChartBand[];
  xTicks: readonly { x: number; label: string }[];
  markers?: readonly ChartMarker<T>[];
  selected?: T;
  onSelect?: (value: T) => void;
}) {
  const plotW = BOX.width - BOX.left - BOX.right;
  const plotH = height - BOX.top - BOX.bottom;
  const sx = (x: number) => BOX.left + (Math.min(Math.max(x, 0), xMax) / xMax) * plotW;
  const sy = (y: number) => BOX.top + (1 - Math.min(Math.max(y, 0), yMax) / yMax) * plotH;
  const yTicks = [0, yMax / 2, yMax];
  const selectedMarker = markers.find((m) => m.value === selected);
  const columnW = markers.length > 1 ? plotW / (markers.length - 1) : plotW;

  return (
    <svg
      id={id}
      viewBox={`0 0 ${BOX.width} ${height}`}
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label={description}
    >
      {bands.map((band) => (
        <g key={band.label}>
          <rect x={sx(band.x0)} y={BOX.top} width={sx(band.x1) - sx(band.x0)} height={plotH} fill="var(--bg-subtle)" />
          <text x={sx(band.x0) + 6} y={BOX.top + 13} className="chart-text" fill="var(--text-muted)">
            {band.label}
          </text>
        </g>
      ))}

      {yTicks.map((tick) => (
        <g key={tick}>
          <line x1={BOX.left} x2={BOX.width - BOX.right} y1={sy(tick)} y2={sy(tick)} stroke="var(--border-subtle)" />
          <text x={BOX.left - 8} y={sy(tick) + 4} className="chart-text" textAnchor="end" fill="var(--text-muted)">
            {formatNumber(tick)}
          </text>
        </g>
      ))}
      {xTicks.map((tick) => (
        <text
          key={tick.x}
          x={sx(tick.x)}
          y={height - 8}
          className="chart-text"
          textAnchor={tick.x <= 0 ? "start" : tick.x >= xMax ? "end" : "middle"}
          fill="var(--text-muted)"
        >
          {tick.label}
        </text>
      ))}

      {series.map((s) => {
        const d = s.points.map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`).join(" ");
        const first = s.points[0];
        const last = s.points[s.points.length - 1];
        return (
          <g key={s.id}>
            {s.area && first && last ? (
              <path d={`${d} L${sx(last.x)} ${sy(0)} L${sx(first.x)} ${sy(0)} Z`} fill="var(--accent-soft)" />
            ) : null}
            <path
              d={d}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 2.25}
              strokeDasharray={s.dash}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {thresholds.map((t) => (
        <g key={t.id}>
          <line
            x1={BOX.left}
            x2={BOX.width - BOX.right}
            y1={sy(t.y)}
            y2={sy(t.y)}
            stroke={t.color}
            strokeWidth={1.75}
            strokeDasharray={t.dash ?? "6 4"}
          />
          <text
            x={BOX.width - BOX.right}
            y={sy(t.y) - 6}
            className="chart-text"
            fontWeight={600}
            textAnchor="end"
            fill={t.color}
            stroke="var(--bg-surface)"
            strokeWidth={4}
            paintOrder="stroke"
          >
            {t.label}
          </text>
        </g>
      ))}

      {selectedMarker ? (
        <line
          x1={sx(selectedMarker.x)}
          x2={sx(selectedMarker.x)}
          y1={BOX.top}
          y2={sy(0)}
          stroke="var(--text-primary)"
          strokeWidth={1}
          strokeDasharray="3 3"
        />
      ) : null}

      <g aria-hidden="true">
        {markers.map((marker) => {
          const isSelected = marker.value === selected;
          return (
            <g key={String(marker.value)} className="chart-marker" onClick={onSelect ? () => onSelect(marker.value) : undefined}>
              <rect
                x={sx(marker.x) - columnW / 2}
                y={BOX.top}
                width={columnW}
                height={plotH}
                fill="transparent"
              />
              {series.map((s) => {
                const p = nearest(s.points, marker.x);
                if (!p) return null;
                return (
                  <circle
                    key={s.id}
                    cx={sx(p.x)}
                    cy={sy(p.y)}
                    r={isSelected ? 6 : 3.5}
                    fill={isSelected ? s.color : "var(--bg-surface)"}
                    stroke={s.color}
                    strokeWidth={2}
                  />
                );
              })}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
