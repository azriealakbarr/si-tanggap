"use client";

import { useState } from "react";
import { ChartFigure } from "@/components/charts/chart-figure";
import { ChartLegend, type LegendItem } from "@/components/charts/chart-legend";
import { LineChart } from "@/components/charts/line-chart";
import { PointSelector } from "@/components/charts/point-selector";
import { buildOutlookChart, OUTLOOK_HORIZONS, type OutlookHorizon, type OutlookTier } from "@/lib/charts/outlook";
import type { SimulationState } from "@/lib/engine/types";
import { formatKL, formatSimClock } from "@/lib/telemetry/format";

const COLORS = {
  stock: "var(--accent-primary)",
  critical: "var(--status-crisis-fg)",
  bridging: "var(--status-normal-fg)",
} as const;

const LEGEND: readonly LegendItem[] = [
  { id: "stock", label: "Projected Stock (kL)", color: COLORS.stock, swatch: "area" },
  { id: "critical", label: "Critical Threshold (<6h)", color: COLORS.critical, swatch: "dashed" },
  { id: "bridging", label: "Bridging Inflow", color: COLORS.bridging, swatch: "dashed", dash: "2 3" },
];

const TIER_TEXT: Record<OutlookTier, { label: string; tone: string }> = {
  above: { label: "Above critical threshold", tone: "bg-normal-bg text-normal-fg" },
  below: { label: "Below critical threshold", tone: "bg-crisis-bg text-crisis-fg" },
  empty: { label: "Regional stock dry", tone: "bg-crisis-fg text-surface" },
};

function horizonLabel(h: number): string {
  return h === 0 ? "0h" : `+${h}h`;
}

export function StockOutlookChart({ sim }: { sim: SimulationState }) {
  const [horizon, setHorizon] = useState<OutlookHorizon>(24);
  const data = buildOutlookChart(sim);
  const { criticalIn, emptyIn, hours } = data;
  const breakdown = data.horizons.find((b) => b.h === horizon) ?? data.horizons[0];
  const captionId = "outlook-readout";

  const verdict =
    emptyIn !== null
      ? `Regional stock runs dry in ${emptyIn} h`
      : criticalIn !== null
        ? `Falls below critical threshold in ${criticalIn} h`
        : `Holds above critical threshold for ${hours} h`;
  const verdictTone =
    emptyIn !== null || (criticalIn !== null && criticalIn <= 24)
      ? "bg-crisis-bg text-crisis-fg"
      : criticalIn !== null
        ? "bg-watch-bg text-watch-fg"
        : "bg-normal-bg text-normal-fg";

  const end = data.points[data.points.length - 1];
  const description = `48-hour regional stock projection from ${formatKL(sim.region.stockKL)} to ${formatKL(end?.stockKL ?? 0)}, critical threshold ${formatKL(data.criticalKL)}, cumulative bridging inflow ${formatKL(end?.bridgingKL ?? 0)}. ${verdict}.`;

  return (
    <section aria-labelledby="outlook-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="outlook-title" className="ws-sheet-title">
          48-Hour Regional Stock Outlook
        </h2>
        <span className={`rounded-pill px-2.5 py-1 text-xs font-semibold ${verdictTone}`}>{verdict}</span>
      </div>
      <div className="ws-sheet-body">
        <ChartFigure
          captionId={captionId}
          legend={<ChartLegend label="Outlook chart legend" items={LEGEND} />}
          controls={
            <PointSelector
              label="Outlook horizon"
              controls={captionId}
              value={horizon}
              onChange={setHorizon}
              options={OUTLOOK_HORIZONS.map((h) => ({
                value: h,
                label: horizonLabel(h),
                ariaLabel: h === 0 ? "Now" : `Plus ${h} hours`,
              }))}
            />
          }
          caption={
            breakdown ? (
              <>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">
                    {breakdown.h === 0 ? "Now" : `+${breakdown.h}h`} · {formatSimClock(sim.t + breakdown.h)}
                  </span>
                  <span className={`rounded-pill px-2 py-0.5 text-xs font-semibold ${TIER_TEXT[breakdown.tier].tone}`}>
                    {TIER_TEXT[breakdown.tier].label}
                  </span>
                </span>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-muted">Projected Stock (kL)</dt>
                    <dd className="font-semibold tabular-nums">{formatKL(breakdown.stockKL)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Critical Threshold (&lt;6h)</dt>
                    <dd className="font-semibold tabular-nums">{formatKL(breakdown.criticalKL)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Bridging Inflow</dt>
                    <dd className="font-semibold tabular-nums">+{formatKL(breakdown.bridgingKL)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Primary inflow</dt>
                    <dd className="tabular-nums">+{formatKL(breakdown.primaryInflowKL)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Tanker arrivals</dt>
                    <dd className="tabular-nums">+{formatKL(breakdown.tankerKL)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Served demand</dt>
                    <dd className="tabular-nums">-{formatKL(breakdown.demandKL)}</dd>
                  </div>
                </dl>
              </>
            ) : null
          }
        >
          <LineChart
            description={description}
            xMax={hours}
            yMax={data.yMax}
            series={[
              {
                id: "stock",
                color: COLORS.stock,
                area: true,
                points: data.points.map((p) => ({ x: p.h, y: p.stockKL })),
              },
              {
                id: "bridging",
                color: COLORS.bridging,
                dash: "2 3",
                width: 2,
                points: data.points.map((p) => ({ x: p.h, y: p.bridgingKL })),
              },
            ]}
            thresholds={[
              {
                id: "critical",
                y: data.criticalKL,
                color: COLORS.critical,
                label: `Critical ${formatKL(data.criticalKL)}`,
              },
            ]}
            xTicks={OUTLOOK_HORIZONS.map((h) => ({ x: h, label: horizonLabel(h) }))}
            markers={OUTLOOK_HORIZONS.map((h) => ({ value: h, x: h }))}
            selected={horizon}
            onSelect={setHorizon}
          />
        </ChartFigure>
      </div>
      <p className="ws-sheet-footer">
        From {formatSimClock(sim.t)}: projected demand, {sim.trucks.length} scheduled tanker arrivals and active
        supply sources. Critical threshold = {sim.cfg.ews.stockCriticalHours} h of regional demand. Simulated
        Telemetry Sandbox.
      </p>
    </section>
  );
}
