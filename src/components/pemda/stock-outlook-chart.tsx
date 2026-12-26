"use client";

import { useState } from "react";
import { ChartLegend } from "@/components/charts/chart-legend";
import { LineChart } from "@/components/charts/line-chart";
import { PointSelector } from "@/components/charts/point-selector";
import { OUTLOOK_HORIZONS, type buildOutlookChart, type OutlookHorizon, type OutlookTier } from "@/lib/charts/outlook";
import type { SimulationState } from "@/lib/engine/types";
import { formatKL, formatSimClock } from "@/lib/telemetry/format";

type Outlook = ReturnType<typeof buildOutlookChart>;

const COLORS = {
  stock: "var(--accent-primary)",
  critical: "var(--status-crisis-fg)",
  bridging: "var(--status-normal-fg)",
} as const;

const TIER_TAG: Record<OutlookTier, string | null> = { above: null, below: "Critical", empty: "Dry" };

/** Short outcome of the projection, shown on the closed tab as well. */
export function outlookVerdict({ emptyIn, criticalIn, hours }: Outlook): { badge: string; tone: string } {
  if (emptyIn !== null) return { badge: `dry in ${emptyIn} h`, tone: "bg-crisis-bg text-crisis-fg" };
  if (criticalIn === null) return { badge: `holds ${hours} h`, tone: "bg-normal-bg text-normal-fg" };
  return {
    badge: `critical in ${criticalIn} h`,
    tone: criticalIn <= 24 ? "bg-crisis-bg text-crisis-fg" : "bg-watch-bg text-watch-fg",
  };
}

export function StockOutlookChart({ sim, data }: { sim: SimulationState; data: Outlook }) {
  const [horizon, setHorizon] = useState<OutlookHorizon>(24);
  const { hours } = data;
  const reading = data.horizons.find((b) => b.h === horizon) ?? data.horizons[0];
  const end = data.points[data.points.length - 1];
  const bridging = (end?.bridgingKL ?? 0) > 0;
  const captionId = "outlook-readout";
  const description = `48-hour regional stock projection from ${formatKL(sim.region.stockKL)} to ${formatKL(end?.stockKL ?? 0)}, critical level ${formatKL(data.criticalKL)}, bridging inflow ${formatKL(end?.bridgingKL ?? 0)}. Stock: ${outlookVerdict(data).badge}.`;

  return (
    <figure className="grid items-start gap-x-9 gap-y-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
      <div className="min-w-0">
        {bridging ? (
          <ChartLegend
            label="Chart lines"
            items={[
              { id: "stock", label: "Stock in Jember", color: COLORS.stock, swatch: "area" },
              { id: "bridging", label: "Arriving from Malang and Surabaya", color: COLORS.bridging, swatch: "dashed", dash: "2 3" },
            ]}
          />
        ) : null}
        <LineChart
          description={description}
          height={210}
          xMax={hours}
          yMax={data.yMax}
          series={[
            { id: "stock", color: COLORS.stock, area: true, points: data.points.map((p) => ({ x: p.h, y: p.stockKL })) },
            ...(bridging
              ? [
                  {
                    id: "bridging",
                    color: COLORS.bridging,
                    dash: "2 3",
                    width: 2,
                    points: data.points.map((p) => ({ x: p.h, y: p.bridgingKL })),
                  },
                ]
              : []),
          ]}
          thresholds={[
            { id: "critical", y: data.criticalKL, color: COLORS.critical, label: `Critical, ${formatKL(data.criticalKL)}` },
          ]}
          xTicks={[]}
          markers={OUTLOOK_HORIZONS.map((h) => ({ value: h, x: h }))}
          selected={horizon}
          onSelect={setHorizon}
        />
        <div className="axis-points md:-mt-4">
          <PointSelector
            label="Hours from now"
            controls={captionId}
            value={horizon}
            onChange={setHorizon}
            options={OUTLOOK_HORIZONS.map((h) => ({
              value: h,
              label: h === 0 ? "Now" : `+${h} h`,
              ariaLabel: h === 0 ? undefined : `In ${h} hours`,
            }))}
          />
        </div>
      </div>
      <figcaption id={captionId} aria-live="polite">
        {reading ? (
          <>
            <p className="text-sm text-muted">
              {reading.h === 0 ? "Now" : `In ${reading.h} h`}, {formatSimClock(sim.t + reading.h)}
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-3">
              <span className="figure text-4xl">{formatKL(reading.stockKL)} left</span>
              {TIER_TAG[reading.tier] ? (
                <span className="tag bg-crisis-bg text-crisis-fg">{TIER_TAG[reading.tier]}</span>
              ) : null}
            </p>
            <dl className="fact-list mt-4 border-b border-line">
              {(
                [
                  ["Main terminal", `+${formatKL(reading.primaryInflowKL)}`],
                  [`Tankers on the road (${sim.trucks.length})`, `+${formatKL(reading.tankerKL)}`],
                  ["Malang and Surabaya", `+${formatKL(reading.bridgingKL)}`],
                  ["Used by the region", `-${formatKL(reading.demandKL)}`],
                ] as const
              ).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2.5 text-sm text-muted">
              Critical means under {sim.cfg.ews.stockCriticalHours} h of demand.
            </p>
          </>
        ) : null}
      </figcaption>
    </figure>
  );
}
