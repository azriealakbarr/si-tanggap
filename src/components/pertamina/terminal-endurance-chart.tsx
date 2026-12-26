"use client";

import { useState } from "react";
import { ChartFigure } from "@/components/charts/chart-figure";
import { ChartLegend, type LegendItem } from "@/components/charts/chart-legend";
import { GroupedBarChart } from "@/components/charts/grouped-bar-chart";
import { StockClassBadge } from "@/components/workspace/stock-class";
import { buildTerminalBars } from "@/lib/charts/terminals";
import type { SimulationState } from "@/lib/engine/types";
import { formatKL } from "@/lib/telemetry/format";

const COLORS = {
  dispatch: "var(--accent-primary)",
  reserve: "var(--status-normal-fg)",
  endurance: "var(--text-muted)",
} as const;

const LEGEND: readonly LegendItem[] = [
  { id: "dispatch", label: "Active Daily Dispatch (kL)", color: COLORS.dispatch, swatch: "bar" },
  { id: "reserve", label: "Available Bridging Reserve (kL)", color: COLORS.reserve, swatch: "bar" },
  { id: "endurance", label: "Endurance (days)", color: COLORS.endurance, swatch: "bar" },
];

export function TerminalEnduranceChart({ sim }: { sim: SimulationState }) {
  const data = buildTerminalBars(sim);
  const [selectedId, setSelectedId] = useState<string>(data.rows[0]?.id ?? "");
  const selected = data.rows.find((r) => r.id === selectedId) ?? data.rows[0];
  const captionId = "terminal-chart-readout";
  const { crisis, low } = sim.cfg.terminalDays;

  return (
    <ChartFigure
      captionId={captionId}
      legend={<ChartLegend label="Terminal chart legend" items={LEGEND} />}
      caption={
        selected ? (
          <>
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{selected.name}</span>
              <StockClassBadge klass={selected.klass} />
            </span>
            <span className="mt-1 block text-sm tabular-nums">
              Dispatching {formatKL(selected.dispatchKLday)}/day to Jember ·{" "}
              {selected.primary
                ? "primary terminal, no bridging allocation"
                : `${formatKL(selected.reserveKLday)}/day bridging reserve uncommitted`}{" "}
              · {selected.enduranceDays.toFixed(2)} days endurance (Critical &lt; {crisis} days, Watch &lt; {low}{" "}
              days)
            </span>
          </>
        ) : null
      }
    >
      <GroupedBarChart
        label="Select a terminal"
        controls={captionId}
        selected={selected?.id ?? ""}
        onSelect={setSelectedId}
        groups={data.rows.map((row) => ({
          id: row.id,
          label: row.name,
          meta: <StockClassBadge klass={row.klass} />,
          bars: [
            {
              seriesId: "dispatch",
              color: COLORS.dispatch,
              value: row.dispatchKLday,
              max: data.maxKL,
              display: `${formatKL(row.dispatchKLday)}/day`,
            },
            {
              seriesId: "reserve",
              color: COLORS.reserve,
              value: row.reserveKLday,
              max: data.maxKL,
              display: row.primary ? "Primary" : `${formatKL(row.reserveKLday)}/day`,
            },
            {
              seriesId: "endurance",
              color: COLORS.endurance,
              value: row.enduranceDays,
              max: data.maxDays,
              display: `${row.enduranceDays.toFixed(2)} days`,
            },
          ],
        }))}
      />
    </ChartFigure>
  );
}
