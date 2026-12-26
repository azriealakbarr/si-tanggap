"use client";

import { useState } from "react";
import { ChartFigure } from "@/components/charts/chart-figure";
import { ChartLegend, type LegendItem } from "@/components/charts/chart-legend";
import { LineChart, type LineSeries } from "@/components/charts/line-chart";
import { PointSelector } from "@/components/charts/point-selector";
import { BENCHMARK_SERIES_LABEL, buildBenchmarkDays } from "@/lib/charts/benchmark";
import { niceCeiling } from "@/lib/charts/scale";
import type { BenchmarkVariantId, BenchmarkVariantResult } from "@/lib/engine/benchmark";
import { formatNumber } from "@/lib/ui/format";

const VARIANT_STYLE: Record<BenchmarkVariantId, { color: string; dash?: string; width: number }> = {
  baseline: { color: "var(--status-crisis-fg)", dash: "6 4", width: 2 },
  v1: { color: "var(--text-muted)", dash: "2 3", width: 2 },
  v2: { color: "var(--accent-primary)", width: 2.5 },
};

type Metric = "stockKL" | "queueMinutes";

const PANELS: readonly { metric: Metric; title: string; unit: string }[] = [
  { metric: "stockKL", title: "Regional SPBU stock", unit: "kL" },
  { metric: "queueMinutes", title: "Regional queue estimate", unit: "min" },
];

export function BenchmarkChart({
  variants,
  hours,
  disruption,
}: {
  variants: BenchmarkVariantResult[];
  hours: number;
  disruption: [number, number];
}) {
  const days = Math.round(hours / 24);
  const [visible, setVisible] = useState<ReadonlySet<string>>(() => new Set(variants.map((v) => v.id)));
  const [day, setDay] = useState(Math.min(days, Math.max(1, Math.ceil(disruption[0] / 24) + 1)));
  const dayData = buildBenchmarkDays(variants, days);
  const selectedDay = dayData.find((d) => d.day === day);
  const shown = variants.filter((v) => visible.has(v.id));
  const chartIds = PANELS.map((p) => `benchmark-${p.metric}`).join(" ");
  const captionId = "benchmark-readout";

  const legend: LegendItem[] = variants.map((v) => ({
    id: v.id,
    label: BENCHMARK_SERIES_LABEL[v.id],
    color: VARIANT_STYLE[v.id].color,
    swatch: VARIANT_STYLE[v.id].dash ? "dashed" : "line",
    dash: VARIANT_STYLE[v.id].dash,
  }));

  function toggle(id: string) {
    setVisible((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        if (next.size > 1) next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  const dayTicks = Array.from({ length: Math.floor(days / 2) + 1 }, (_, i) => i * 48).map((t) => ({
    x: t,
    label: `Day ${t / 24 + 1}`,
  }));
  const markers = dayData.map((d) => ({ value: d.day, x: d.day * 24 }));

  return (
    <ChartFigure
      captionId={captionId}
      legend={
        <ChartLegend
          label="Benchmark series"
          items={legend}
          toggles={{ visible, onToggle: toggle, controls: `${chartIds} ${captionId}` }}
        />
      }
      controls={
        <PointSelector
          label="Benchmark day"
          controls={captionId}
          value={day}
          onChange={setDay}
          options={dayData.map((d) => ({ value: d.day, label: String(d.day), ariaLabel: `Day ${d.day}` }))}
        />
      }
      caption={
        <>
          <span className="font-semibold">Day {day} close</span>
          <table className="readout-table mt-2">
            <thead>
              <tr>
                <th scope="col">Series</th>
                <th scope="col" className="num">
                  Stock (kL)
                </th>
                <th scope="col" className="num">
                  Dry SPBUs
                </th>
                <th scope="col" className="num">
                  Unmet Demand (kL)
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((v) => {
                const reading = selectedDay?.readings[v.id];
                return (
                  <tr key={v.id}>
                    <th scope="row">
                      <span className="inline-flex items-center gap-2">
                        <svg viewBox="0 0 20 8" className="h-2 w-5 shrink-0" aria-hidden="true">
                          <line
                            x1={0}
                            x2={20}
                            y1={4}
                            y2={4}
                            stroke={VARIANT_STYLE[v.id].color}
                            strokeWidth={2.5}
                            strokeDasharray={VARIANT_STYLE[v.id].dash}
                          />
                        </svg>
                        {BENCHMARK_SERIES_LABEL[v.id]}
                      </span>
                    </th>
                    <td className="num">{reading ? formatNumber(reading.stockKL) : "n/a"}</td>
                    <td className="num">{reading ? `${reading.dryStations} / ${v.metrics.totalSpbu}` : "n/a"}</td>
                    <td className="num">{reading ? formatNumber(reading.unmetKL, 1) : "n/a"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      }
    >
      <div className="grid gap-4">
        {PANELS.map((panel) => {
          const series: LineSeries[] = shown.map((v) => ({
            id: v.id,
            color: VARIANT_STYLE[v.id].color,
            dash: VARIANT_STYLE[v.id].dash,
            width: VARIANT_STYLE[v.id].width,
            points: v.series.map((p) => ({ x: p.t, y: p[panel.metric] })),
          }));
          const peak = Math.max(1, ...shown.flatMap((v) => v.series.map((p) => p[panel.metric])));
          return (
            <div key={panel.metric}>
              <p className="mb-1 text-xs font-semibold text-muted">
                {panel.title} ({panel.unit})
              </p>
              <LineChart
                id={`benchmark-${panel.metric}`}
                description={`${panel.title} over ${days} days for ${shown.map((v) => BENCHMARK_SERIES_LABEL[v.id]).join(", ")}. Day ${day} selected.`}
                height={200}
                xMax={hours}
                yMax={niceCeiling(peak)}
                series={series}
                bands={[{ x0: disruption[0], x1: disruption[1], label: "Gumitir / Ketapang disruption" }]}
                xTicks={dayTicks}
                markers={markers}
                selected={day}
                onSelect={setDay}
              />
            </div>
          );
        })}
      </div>
    </ChartFigure>
  );
}
