import type { BenchmarkVariantId, BenchmarkVariantResult } from "@/lib/engine/benchmark";
import { formatNumber } from "@/lib/ui/format";

const VARIANT_STYLE: Record<
  BenchmarkVariantId,
  { color: string; dash?: string; width: number }
> = {
  baseline: { color: "var(--status-crisis-fg)", dash: "6 4", width: 2 },
  v1: { color: "var(--text-muted)", dash: "2 3", width: 2 },
  v2: { color: "var(--accent-primary)", width: 2.5 },
};

const W = 720;
const H = 200;
const M = { top: 14, right: 12, bottom: 26, left: 52 };

function Panel({
  title,
  unit,
  variants,
  pick,
  hours,
  disruption,
}: {
  title: string;
  unit: string;
  variants: BenchmarkVariantResult[];
  pick: (p: BenchmarkVariantResult["series"][number]) => number;
  hours: number;
  disruption: [number, number];
}) {
  const max = Math.max(1, ...variants.flatMap((v) => v.series.map(pick)));
  const niceMax = Math.ceil(max / 50) * 50;
  const x = (t: number) => M.left + (t / hours) * (W - M.left - M.right);
  const y = (v: number) => M.top + (1 - v / niceMax) * (H - M.top - M.bottom);
  const yTicks = [0, 0.5, 1].map((f) => f * niceMax);
  const dayTicks = Array.from({ length: Math.floor(hours / 48) + 1 }, (_, i) => i * 48);

  return (
    <figure>
      <figcaption className="mb-1 text-xs font-semibold text-[var(--text-muted)]">
        {title} ({unit})
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title} over 14 days for ${variants.map((v) => v.label).join(", ")}`}>
        <rect
          x={x(disruption[0])}
          y={M.top}
          width={x(disruption[1]) - x(disruption[0])}
          height={H - M.top - M.bottom}
          fill="var(--bg-subtle)"
        />
        <text x={x(disruption[0]) + 6} y={M.top + 12} fontSize={10} fill="var(--text-muted)">
          Gumitir / Ketapang disruption
        </text>
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke="var(--border-subtle)" />
            <text x={M.left - 6} y={y(v) + 4} fontSize={10} textAnchor="end" fill="var(--text-muted)">
              {formatNumber(v)}
            </text>
          </g>
        ))}
        {dayTicks.map((t) => (
          <text key={t} x={x(t)} y={H - 8} fontSize={10} textAnchor={t === 0 ? "start" : t >= hours ? "end" : "middle"} fill="var(--text-muted)">
            Day {t / 24 + 1}
          </text>
        ))}
        {variants.map((v) => {
          const style = VARIANT_STYLE[v.id];
          const d = v.series
            .map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)} ${y(pick(p)).toFixed(1)}`)
            .join(" ");
          return (
            <path
              key={v.id}
              d={d}
              fill="none"
              stroke={style.color}
              strokeWidth={style.width}
              strokeDasharray={style.dash}
              strokeLinejoin="round"
            />
          );
        })}
      </svg>
    </figure>
  );
}

export function BenchmarkChart({
  variants,
  hours,
  disruption,
}: {
  variants: BenchmarkVariantResult[];
  hours: number;
  disruption: [number, number];
}) {
  return (
    <div className="grid gap-4">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs" aria-label="Chart legend">
        {variants.map((v) => {
          const style = VARIANT_STYLE[v.id];
          return (
            <li key={v.id} className="inline-flex items-center gap-2">
              <svg viewBox="0 0 28 8" className="h-2 w-7" aria-hidden="true">
                <line
                  x1={0}
                  x2={28}
                  y1={4}
                  y2={4}
                  stroke={style.color}
                  strokeWidth={style.width}
                  strokeDasharray={style.dash}
                />
              </svg>
              {v.label}
            </li>
          );
        })}
      </ul>
      <Panel
        title="Regional SPBU stock"
        unit="kL"
        variants={variants}
        pick={(p) => p.stockKL}
        hours={hours}
        disruption={disruption}
      />
      <Panel
        title="Regional queue estimate"
        unit="min"
        variants={variants}
        pick={(p) => p.queueMinutes}
        hours={hours}
        disruption={disruption}
      />
    </div>
  );
}
