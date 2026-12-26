"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SandboxPill, StatusBadge } from "@/components/status/status-badge";
import { formatSimClock } from "@/lib/telemetry/format";
import type { ComparisonRun, LandingComparison } from "@/lib/telemetry/snapshots";

type Arm = "noSystem" | "v2";

const ARM_LABEL: Record<Arm, string> = {
  noSystem: "No System",
  v2: "SI-TANGGAP v2",
};

/** Day 3, 16:00: inside the Mount Gumitir disruption window. */
const START_INDEX = 64;
const TICK_MS = 110;

const CHART = { width: 560, height: 190, left: 34, right: 10, top: 12, bottom: 24, rMax: 7 };

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

function x(t: number, hours: number): number {
  return CHART.left + (t / Math.max(1, hours - 1)) * (CHART.width - CHART.left - CHART.right);
}

function y(r: number): number {
  const clamped = Math.min(Math.max(r, 0), CHART.rMax);
  return CHART.top + (1 - clamped / CHART.rMax) * (CHART.height - CHART.top - CHART.bottom);
}

function describeRun(run: ComparisonRun, label: string): string {
  const crisisHours = run.series.filter((p) => p.status === "CRISIS").length;
  const lowest = run.series.reduce((min, p) => (p.r < min.r ? p : min), run.series[0] ?? { t: 0, r: 0 });
  return `Corridor ratio R over 14 days for ${label}: lowest ${lowest.r.toFixed(2)} on ${formatSimClock(lowest.t)}, ${crisisHours} hours in CRISIS.`;
}

const nf = new Intl.NumberFormat("en-US");

export function HeroTelemetry({ comparison }: { comparison: LandingComparison }) {
  const reducedMotion = useReducedMotion();
  const [arm, setArm] = useState<Arm>("v2");
  const [index, setIndex] = useState(START_INDEX);
  const [playChoice, setPlayChoice] = useState<boolean | null>(null);
  const playing = playChoice ?? !reducedMotion;

  const run = comparison[arm];
  const other = comparison[arm === "v2" ? "noSystem" : "v2"];
  const hours = run.series.length;
  const point = run.series[Math.min(index, hours - 1)];

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % hours), TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing, hours]);

  const path = run.series
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t, hours).toFixed(1)} ${y(p.r).toFixed(1)}`)
    .join(" ");
  const { startHour, endHour } = comparison.disruption;
  const { rNormal, rCrisis } = comparison.thresholds;
  const total = comparison.totalSpbu;

  const kpis = [
    {
      label: "Stations that ran dry",
      value: `${run.spbuEverEmpty} / ${total}`,
      compare: `${other.spbuEverEmpty} / ${total}`,
    },
    {
      label: "Unserved legitimate demand",
      value: `${nf.format(run.unservedKL)} kL`,
      compare: `${nf.format(other.unservedKL)} kL`,
    },
    {
      label: "Circular issued after CRISIS",
      value: run.policyResponseHours === null ? "Not issued" : `${run.policyResponseHours} h`,
      compare: other.policyResponseHours === null ? "not issued" : `${other.policyResponseHours} h`,
    },
    {
      label: "Station stockout hours",
      value: nf.format(run.stockoutHours),
      compare: nf.format(other.stockoutHours),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <section
        id="telemetry"
        aria-labelledby="telemetry-title"
        className="rounded-md bg-inverse p-5 text-on-inverse sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="telemetry-title" className="font-display text-sm font-semibold tracking-wide">
              Corridor Ratio R
            </h2>
            <p className="font-mono text-xs text-on-inverse-muted">R = Th / T_ETA · 41 SPBUs</p>
          </div>
          <SandboxPill />
        </div>

        <fieldset className="mt-5">
          <legend className="sr-only">Compare scenario arm</legend>
          <div className="inline-flex rounded-sm bg-on-inverse/10 p-1">
            {(Object.keys(ARM_LABEL) as Arm[]).map((key) => (
              <label
                key={key}
                className="relative inline-flex min-h-11 items-center rounded-[7px] px-3.5 text-sm font-medium text-on-inverse-muted has-[:checked]:bg-on-inverse has-[:checked]:text-inverse has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-inverse-accent md:min-h-9"
              >
                <input
                  type="radio"
                  name="impact-arm"
                  value={key}
                  checked={arm === key}
                  onChange={() => setArm(key)}
                  className="sr-only"
                />
                {ARM_LABEL[key]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-display text-5xl font-semibold tabular-nums leading-none">
              {point ? point.r.toFixed(2) : "0.00"}
            </p>
            <p className="mt-2 font-mono text-xs text-on-inverse-muted">
              {point ? formatSimClock(point.t) : ""}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2 text-right">
            {point ? <StatusBadge status={point.status} /> : null}
            <p className="text-xs text-on-inverse-muted">
              {point ? `${point.criticalCount} critical · ${point.emptyCount} empty` : ""}
            </p>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${CHART.width} ${CHART.height}`}
          className="mt-4 h-auto w-full"
          role="img"
          aria-label={describeRun(run, ARM_LABEL[arm])}
        >
          <rect
            x={x(startHour, hours)}
            y={CHART.top}
            width={x(endHour, hours) - x(startHour, hours)}
            height={CHART.height - CHART.top - CHART.bottom}
            fill="var(--inverse-band)"
          />
          <text
            x={x(startHour, hours) + 6}
            y={CHART.top + 14}
            fontSize="12"
            fill="var(--text-on-inverse-muted)"
          >
            Gumitir corridor disruption
          </text>
          {[rNormal, rCrisis].map((r) => (
            <g key={r}>
              <line
                x1={CHART.left}
                x2={CHART.width - CHART.right}
                y1={y(r)}
                y2={y(r)}
                stroke={r === rCrisis ? "var(--inverse-crisis)" : "var(--inverse-watch)"}
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x={CHART.left - 6}
                y={r === rCrisis ? y(r) + 12 : y(r) - 3}
                fontSize="12"
                textAnchor="end"
                fill="var(--text-on-inverse-muted)"
                className="font-mono"
              >
                {r.toFixed(1)}
              </text>
            </g>
          ))}
          {[0, 2, 4, 6, 8, 10, 12].map((day) => (
            <text
              key={day}
              x={x(day * 24, hours)}
              y={CHART.height - 6}
              fontSize="12"
              fill="var(--text-on-inverse-muted)"
              className="font-mono"
            >
              D{day + 1}
            </text>
          ))}
          <path d={path} fill="none" stroke="var(--inverse-accent)" strokeWidth="2" strokeLinejoin="round" />
          {point ? (
            <g>
              <line
                x1={x(point.t, hours)}
                x2={x(point.t, hours)}
                y1={CHART.top}
                y2={CHART.height - CHART.bottom}
                stroke="var(--text-on-inverse-muted)"
                strokeWidth="1"
              />
              <circle cx={x(point.t, hours)} cy={y(point.r)} r="4.5" fill="var(--inverse-accent)" />
            </g>
          ) : null}
        </svg>

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPlayChoice(!playing)}
            aria-label={playing ? "Pause telemetry replay" : "Play telemetry replay"}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-on-inverse/10 text-on-inverse hover:bg-on-inverse/20 md:h-9 md:w-9"
          >
            {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          </button>
          <label className="flex flex-1 items-center gap-3 text-xs text-on-inverse-muted">
            <span className="sr-only">Scenario hour</span>
            <input
              type="range"
              min={0}
              max={hours - 1}
              value={Math.min(index, hours - 1)}
              onChange={(event) => {
                setPlayChoice(false);
                setIndex(Number(event.target.value));
              }}
              aria-valuetext={point ? formatSimClock(point.t) : undefined}
              className="h-11 w-full accent-inverse-accent md:h-9"
            />
          </label>
        </div>
      </section>

      <section aria-label={`${ARM_LABEL[arm]} 14-day outcome`} className="rounded-md bg-surface">
        <dl className="grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
          {kpis.map((kpi) => (
            <div key={kpi.label} className="flex flex-col gap-1 border-line p-4 max-md:odd:border-r max-md:[&:nth-child(-n+2)]:border-b">
              <dt className="text-xs font-medium text-muted">{kpi.label}</dt>
              <dd className="font-display text-2xl font-semibold tabular-nums">{kpi.value}</dd>
              <dd className="text-xs text-muted">
                vs {kpi.compare} {arm === "v2" ? "with no system" : "with SI-TANGGAP v2"}
              </dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-line px-4 py-2.5 text-xs text-muted">
          Deterministic 14-day run of the calibrated Jember engine. Simulated Telemetry Sandbox.
        </p>
      </section>
    </div>
  );
}
