import { stockOutlook } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import { formatKL, formatSimClock } from "@/lib/telemetry/format";

const HOURS = 48;
const CHART = { width: 640, height: 240, left: 56, right: 14, top: 16, bottom: 28 };

function niceCeiling(value: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(value, 1)));
  return Math.ceil(value / step) * step;
}

export function StockOutlookChart({ sim }: { sim: SimulationState }) {
  const outlook = stockOutlook(sim, HOURS);
  const peak = Math.max(outlook.critical * 1.5, ...outlook.points.map((p) => p.stockKL));
  const yMax = niceCeiling(peak);
  const plotW = CHART.width - CHART.left - CHART.right;
  const plotH = CHART.height - CHART.top - CHART.bottom;
  const x = (h: number) => CHART.left + (h / HOURS) * plotW;
  const y = (kl: number) => CHART.top + (1 - Math.min(kl, yMax) / yMax) * plotH;

  const line = outlook.points
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(p.h).toFixed(1)} ${y(p.stockKL).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${x(HOURS)} ${y(0)} L${x(0)} ${y(0)} Z`;
  const yTicks = [0, yMax / 2, yMax];
  const crossing = outlook.criticalIn;
  const crossingPoint = crossing === null ? undefined : outlook.points[crossing];

  const verdict =
    outlook.emptyIn !== null
      ? `Regional stock runs dry in ${outlook.emptyIn} h`
      : crossing !== null
        ? `Falls below critical threshold in ${crossing} h`
        : `Holds above critical threshold for ${HOURS} h`;
  const verdictTone =
    outlook.emptyIn !== null || (crossing !== null && crossing <= 24)
      ? "bg-crisis-bg text-crisis-fg"
      : crossing !== null
        ? "bg-watch-bg text-watch-fg"
        : "bg-normal-bg text-normal-fg";

  const end = outlook.points[outlook.points.length - 1];
  const description = `48-hour regional stock projection from ${formatKL(sim.region.stockKL)} to ${formatKL(end?.stockKL ?? 0)}, critical threshold ${formatKL(outlook.critical)}. ${verdict}.`;

  return (
    <section aria-labelledby="outlook-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="outlook-title" className="ws-sheet-title">
          48-Hour Regional Stock Outlook
        </h2>
        <span className={`rounded-pill px-2.5 py-1 text-xs font-semibold ${verdictTone}`}>{verdict}</span>
      </div>
      <div className="ws-sheet-body">
        <svg viewBox={`0 0 ${CHART.width} ${CHART.height}`} className="h-auto w-full" role="img" aria-label={description}>
          {yTicks.map((tick) => (
            <g key={tick}>
              <line
                x1={CHART.left}
                x2={CHART.width - CHART.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--border-subtle)"
                strokeWidth={1}
              />
              <text x={CHART.left - 8} y={y(tick) + 4} fontSize={12} textAnchor="end" fill="var(--text-muted)">
                {Math.round(tick).toLocaleString("en-US")}
              </text>
            </g>
          ))}
          {[0, 12, 24, 36, 48].map((h) => (
            <text
              key={h}
              x={x(h)}
              y={CHART.height - 8}
              fontSize={12}
              textAnchor={h === 0 ? "start" : h === HOURS ? "end" : "middle"}
              fill="var(--text-muted)"
            >
              {h === 0 ? "Now" : `+${h}h`}
            </text>
          ))}
          <text x={8} y={CHART.top + 4} fontSize={12} fill="var(--text-muted)">
            kL
          </text>

          <path d={area} fill="var(--accent-soft)" />
          <path d={line} fill="none" stroke="var(--accent-primary)" strokeWidth={2.25} strokeLinejoin="round" />

          <line
            x1={CHART.left}
            x2={CHART.width - CHART.right}
            y1={y(outlook.critical)}
            y2={y(outlook.critical)}
            stroke="var(--status-crisis-fg)"
            strokeWidth={1.75}
            strokeDasharray="6 4"
          />
          <text
            x={CHART.width - CHART.right}
            y={y(outlook.critical) - 6}
            fontSize={12}
            fontWeight={600}
            textAnchor="end"
            fill="var(--status-crisis-fg)"
          >
            Critical threshold {formatKL(outlook.critical)}
          </text>

          {crossingPoint ? (
            <g>
              <line
                x1={x(crossingPoint.h)}
                x2={x(crossingPoint.h)}
                y1={CHART.top}
                y2={y(0)}
                stroke="var(--status-crisis-fg)"
                strokeWidth={1}
              />
              <circle cx={x(crossingPoint.h)} cy={y(crossingPoint.stockKL)} r={4.5} fill="var(--status-crisis-fg)" />
            </g>
          ) : null}
        </svg>
      </div>
      <p className="ws-sheet-footer">
        From {formatSimClock(sim.t)}: projected demand, {sim.trucks.length} scheduled tanker arrivals and active
        supply sources. Critical threshold = {sim.cfg.ews.stockCriticalHours} h of regional demand.
      </p>
    </section>
  );
}
