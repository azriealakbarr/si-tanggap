"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { formatSimClock } from "@/lib/telemetry/format";
import type { ComparisonRun, LandingComparison } from "@/lib/telemetry/snapshots";

/** Day 3, 16:00: inside the Mount Gumitir disruption window. */
const START_INDEX = 64;
const TICK_MS = 110;
const CHART = { width: 1120, height: 260, left: 40, right: 10, top: 16, bottom: 28, rMax: 7 };

function x(t: number, hours: number): number {
  return CHART.left + (t / Math.max(1, hours - 1)) * (CHART.width - CHART.left - CHART.right);
}

function y(r: number): number {
  const clamped = Math.min(Math.max(r, 0), CHART.rMax);
  return CHART.top + (1 - clamped / CHART.rMax) * (CHART.height - CHART.top - CHART.bottom);
}

function linePath(run: ComparisonRun, hours: number): string {
  return run.series.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t, hours).toFixed(1)} ${y(p.r).toFixed(1)}`).join(" ");
}

function describeRun(run: ComparisonRun, label: string): string {
  const crisisHours = run.series.filter((p) => p.status === "CRISIS").length;
  const lowest = run.series.reduce((min, p) => (p.r < min.r ? p : min), run.series[0] ?? { t: 0, r: 0 });
  return `${label}: lowest ${lowest.r.toFixed(2)} on ${formatSimClock(lowest.t)}, ${crisisHours} hours in crisis.`;
}

/** Hour-by-hour ratio of stock to tanker arrival for both runs, with a scrubber. */
export function TwoWeekReplay({ comparison }: { comparison: LandingComparison }) {
  const [index, setIndex] = useState(START_INDEX);
  const [playing, setPlaying] = useState(false);
  const hours = comparison.noSystem.series.length;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % hours), TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing, hours]);

  const { startHour, endHour } = comparison.disruption;
  const { rCrisis } = comparison.thresholds;
  const runs = [
    { label: "Without", run: comparison.noSystem, color: "var(--text-primary)", tone: "", width: 1.75 },
    { label: "With", run: comparison.v2, color: "var(--accent-primary)", tone: "text-accent", width: 3 },
  ];
  const at = comparison.noSystem.series[index]?.t ?? 0;

  return (
    <figure className="mt-16">
      <figcaption className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 border-b-[3px] border-ink pb-3">
        <span>
          <span className="block font-display text-3xl font-extrabold leading-none tracking-tight">
            Stock against the next tanker, hour by hour
          </span>
          <span className="mt-1 block text-sm text-muted">
            Region ratio R = Th / T_ETA. Below {rCrisis.toFixed(2)}, stations run dry before the tanker arrives.
          </span>
        </span>
        <span className="font-mono text-lg font-medium">{formatSimClock(at)}</span>
      </figcaption>

      <dl className="mt-4 flex flex-wrap gap-x-12 gap-y-3">
        {runs.map(({ label, run, tone }) => {
          const point = run.series[index];
          return (
            <div key={label} className={`flex items-baseline gap-3 ${tone}`}>
              <dt className="font-semibold">{label}</dt>
              <dd className="font-display text-4xl font-extrabold leading-none tabular-nums">
                {(point?.r ?? 0).toFixed(2)}
              </dd>
              <dd className="text-sm text-muted">{point?.emptyCount ?? 0} stations empty</dd>
            </div>
          );
        })}
      </dl>

      <svg
        viewBox={`0 0 ${CHART.width} ${CHART.height}`}
        className="mt-4 h-52 w-full md:h-auto"
        preserveAspectRatio="none"
        role="img"
        aria-label={runs.map((r) => describeRun(r.run, r.label)).join(" ")}
      >
        <rect
          x={x(startHour, hours)}
          y={CHART.top}
          width={x(endHour, hours) - x(startHour, hours)}
          height={CHART.height - CHART.top - CHART.bottom}
          fill="var(--bg-subtle)"
        />
        <line
          x1={CHART.left}
          x2={CHART.width - CHART.right}
          y1={y(rCrisis)}
          y2={y(rCrisis)}
          stroke="var(--status-crisis-fg)"
          strokeWidth={1.5}
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
        {runs.map(({ label, run, color, width }) => (
          <path
            key={label}
            d={linePath(run, hours)}
            fill="none"
            stroke={color}
            strokeWidth={width}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <line
          x1={x(at, hours)}
          x2={x(at, hours)}
          y1={CHART.top}
          y2={CHART.height - CHART.bottom}
          stroke="var(--text-primary)"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setPlaying(!playing)}
          aria-label={playing ? "Pause replay" : "Play replay"}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border border-line-strong hover:bg-subtle"
        >
          {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
        </button>
        <input
          type="range"
          aria-label="Simulation hour"
          min={0}
          max={hours - 1}
          value={index}
          onChange={(event) => {
            setPlaying(false);
            setIndex(Number(event.target.value));
          }}
          aria-valuetext={formatSimClock(at)}
          className="h-11 w-full accent-accent"
        />
      </div>
      <p className="mt-1 text-sm text-muted">
        Shaded: Mount Gumitir road closed. Dashed line: crisis below {rCrisis.toFixed(2)}.
      </p>
    </figure>
  );
}
