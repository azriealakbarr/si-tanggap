"use client";

import { useState } from "react";
import { Leaf, Wallet } from "lucide-react";
import { RegionStatusBadge } from "@/components/status-badge";
import type { BenchmarkResult, BenchmarkVariantId, EdgeAiEconomics } from "@/lib/engine/benchmark";
import type { ImpactMetrics, SimulationMetrics } from "@/lib/engine/types";
import { formatHours, formatIDR, formatNumber, formatSimClock } from "@/lib/ui/format";
import { BenchmarkChart } from "./benchmark-chart";

export interface BenchmarkCase {
  key: string;
  result: BenchmarkResult;
  economics: { v1: EdgeAiEconomics; v2: EdgeAiEconomics };
}

const ROWS: { label: string; render: (m: SimulationMetrics) => React.ReactNode }[] = [
  { label: "Highest regional status", render: (m) => <RegionStatusBadge status={m.highestStatus} /> },
  {
    label: "CRISIS declared",
    render: (m) => (m.crisisAt !== null ? formatSimClock(m.crisisAt) : "Not reached"),
  },
  { label: "Policy response after CRISIS", render: (m) => formatHours(m.policyResponseHours) },
  {
    label: "Official info latency after shock",
    render: (m) => (m.infoLatencyHours === null ? "Not published" : formatHours(m.infoLatencyHours)),
  },
  { label: "SPBUs ever empty", render: (m) => `${m.spbuEverEmpty} / ${m.totalSpbu}` },
  { label: "Station stockout hours", render: (m) => formatNumber(m.stockoutHours) },
  { label: "Unserved demand (kL)", render: (m) => formatNumber(m.unservedKL, 1) },
  { label: "Hoarded volume (kL)", render: (m) => formatNumber(m.hoardedKL, 1) },
  { label: "Blocked at pump (kL)", render: (m) => formatNumber(m.blockedKL, 1) },
  { label: "Rejected hoarding attempts", render: (m) => formatNumber(m.rejectedTx) },
  { label: "Peak queue (min)", render: (m) => formatNumber(m.peakQueueMinutes) },
  { label: "Minimum regional cover (h)", render: (m) => formatNumber(m.minCoverHours, 1) },
];

const SHORT_LABEL: Record<BenchmarkVariantId, string> = {
  baseline: "No System",
  v1: "v1",
  v2: "v2",
};

const IMPACT_ROWS: readonly [string, (impact: ImpactMetrics) => string][] = [
  ["Avoided black-market cost", (i) => formatIDR(i.avoidedBlackMarketCostIDR)],
  ["Avoided idling CO2", (i) => `${formatNumber(i.avoidedIdlingCo2Kg)} kg`],
  ["SPBUs kept from stockout", (i) => formatNumber(i.avoidedStockoutStations)],
  ["Response latency reduction", (i) => `${formatNumber(i.latencyReductionPct, 1)}%`],
];

function Segmented<T extends number>({
  label,
  options,
  value,
  onChange,
  format,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  format: (v: T) => string;
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1 text-xs font-medium text-[var(--text-muted)]">{label}</p>
      <div className="seg">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            className="seg-btn tabular-nums"
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {format(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BenchmarkLab({
  cases,
  reserveShares,
  panicSurges,
  hours,
  disruption,
  seed,
}: {
  seed: number;
  cases: BenchmarkCase[];
  reserveShares: readonly number[];
  panicSurges: readonly number[];
  hours: number;
  disruption: [number, number];
}) {
  const [reserve, setReserve] = useState(reserveShares[0] ?? 1);
  const [panic, setPanic] = useState(panicSurges[panicSurges.length - 1] ?? 0.45);
  const active = cases.find((c) => c.key === `${reserve}:${panic}`);

  if (!active) {
    return (
      <p className="ws-sheet ws-sheet-pad text-sm text-[var(--status-crisis-fg)]" role="alert">
        Benchmark case unavailable for the selected sensitivity inputs.
      </p>
    );
  }

  const { result, economics } = active;
  const [, v1, v2] = result.variants;

  return (
    <div className="grid gap-4">
      <section className="focal-card" aria-labelledby="lab-title">
        <p className="focal-muted text-xs font-medium uppercase tracking-wide">
          Deterministic 14-day benchmark · seed {seed} · 15-minute ticks
        </p>
        <h2 id="lab-title" className="font-display mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
          v2 avoids {formatIDR(v2?.impact?.avoidedBlackMarketCostIDR ?? 0)} in black-market cost
        </h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-4">
          <div>
            <dt className="focal-muted text-xs">Bridging reserve</dt>
            <dd className="font-mono text-sm tabular-nums">{formatNumber(result.reserveKLday)} kL/day</dd>
          </div>
          <div>
            <dt className="focal-muted text-xs">Panic surge</dt>
            <dd className="font-mono text-sm tabular-nums">+{Math.round(panic * 100)}%</dd>
          </div>
          <div>
            <dt className="focal-muted text-xs">Policy response (v2 vs baseline)</dt>
            <dd className="font-mono text-sm tabular-nums">
              {formatHours(v2?.metrics.policyResponseHours ?? null)} vs{" "}
              {formatHours(result.variants[0]?.metrics.policyResponseHours ?? null)}
            </dd>
          </div>
          <div>
            <dt className="focal-muted text-xs">Avoided idling CO2 (v2)</dt>
            <dd className="font-mono text-sm tabular-nums">
              {formatNumber(v2?.impact?.avoidedIdlingCo2Kg ?? 0)} kg
            </dd>
          </div>
        </dl>
      </section>

      <section className="ws-sheet ws-sheet-pad flex flex-wrap gap-6" aria-label="Sensitivity inputs">
        <Segmented
          label="Bridging reserve available"
          options={reserveShares}
          value={reserve}
          onChange={setReserve}
          format={(v) => `${Math.round(v * 100)}%`}
        />
        <Segmented
          label="Panic demand surge"
          options={panicSurges}
          value={panic}
          onChange={setPanic}
          format={(v) => `+${Math.round(v * 100)}%`}
        />
      </section>

      <div className="grid gap-4 xl:grid-cols-12">
        <section className="ws-sheet ws-sheet-pad xl:col-span-7" aria-labelledby="chart-title">
          <h2 id="chart-title" className="ws-sheet-title mb-3">
            Stock & Queue Trajectory
          </h2>
          <BenchmarkChart variants={result.variants} hours={hours} disruption={disruption} />
        </section>

        <section className="ws-sheet ws-sheet-pad xl:col-span-5" aria-labelledby="compare-title">
          <h2 id="compare-title" className="ws-sheet-title">
            Side-by-Side Comparison
          </h2>
          <table className="data-table mt-3">
            <caption className="sr-only">14-day outcomes by governance variant</caption>
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col">No System</th>
                <th scope="col">v1</th>
                <th scope="col">v2</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="py-2.5 pr-2 text-left text-sm font-medium">
                    {row.label}
                  </th>
                  {result.variants.map((v) => (
                    <td key={v.id} data-label={SHORT_LABEL[v.id]} className="tabular-nums">
                      {row.render(v.metrics)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="ws-sheet ws-sheet-pad" aria-labelledby="impact-title">
        <h2 id="impact-title" className="ws-sheet-title inline-flex items-center gap-2">
          <Wallet className="h-4 w-4" aria-hidden="true" />
          Techno-Economic & Environmental Impact
        </h2>
        <div className="mt-3 grid gap-6 lg:grid-cols-3">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Edge-AI BOM CAPEX
            </h3>
            <p className="font-display mt-1 text-2xl font-bold tabular-nums">
              USD {formatNumber(economics.v2.capexUSD)}
            </p>
            <p className="font-mono text-sm tabular-nums">{formatIDR(economics.v2.capexIDR)}</p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {economics.v2.stations} SPBUs × USD {economics.v2.capexUSDPerStation} (IR ANPR camera,
              edge mini-PC, UPS, MQTT/Redis node)
            </p>
          </div>
          <table className="data-table lg:col-span-2">
            <caption className="sr-only">Impact versus No System baseline</caption>
            <thead>
              <tr>
                <th scope="col">Versus No System</th>
                <th scope="col">v1 (Crisis Lock)</th>
                <th scope="col">v2 (Watch + Crisis Lock)</th>
              </tr>
            </thead>
            <tbody>
              {IMPACT_ROWS.map(([label, render]) => (
                <tr key={label}>
                  <th scope="row" className="py-2.5 pr-2 text-left text-sm font-medium">
                    {label}
                  </th>
                  <td data-label="v1" className="tabular-nums">
                    {v1?.impact ? render(v1.impact) : "n/a"}
                  </td>
                  <td data-label="v2" className="tabular-nums">
                    {v2?.impact ? render(v2.impact) : "n/a"}
                  </td>
                </tr>
              ))}
              <tr>
                <th scope="row" className="py-2.5 pr-2 text-left text-sm font-medium">
                  CAPEX payback
                </th>
                {([economics.v1, economics.v2] as const).map((e, idx) => (
                  <td key={idx} data-label={idx === 0 ? "v1" : "v2"} className="tabular-nums">
                    {e.paybackEvents === null
                      ? "No avoided cost"
                      : `${formatNumber(e.paybackEvents, 2)} crisis events`}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[var(--text-muted)]">
          Model constants: IDR 5,000/L black-market premium (median IDR 15,000 vs IDR 10,000
          retail), 0.65 L/h idling per queued vehicle, 2.31 kg CO2/L gasoline (IPCC), USD 1 = IDR
          15,900. Simulated Telemetry Sandbox.
        </p>
      </section>

      <section className="ws-sheet ws-sheet-pad" aria-labelledby="sdg-title">
        <h2 id="sdg-title" className="ws-sheet-title inline-flex items-center gap-2">
          <Leaf className="h-4 w-4" aria-hidden="true" />
          SDG Mapping
        </h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">SDG 9 · Industry, Innovation & Infrastructure</h3>
            <ul className="mt-1 list-disc pl-5 text-sm text-[var(--text-muted)]">
              <li>15-minute EWS ratio R = Th / T_ETA across 41 SPBUs from ATG, POS and GPS telemetry</li>
              <li>Edge-AI ANPR lock with offline-first Redis queue and MQTT sync at every pump</li>
              <li>Cross-terminal bridging from TBBM Malang and TBBM Surabaya Group</li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">SDG 10 · Reduced Inequalities</h3>
            <ul className="mt-1 list-disc pl-5 text-sm text-[var(--text-muted)]">
              <li>Daily plate quotas 5L / 20L / 60L protect commuters from scalper depletion</li>
              <li>82.0% of surveyed consumers bought black-market fuel; 72.7% earn under IDR 1M/month (n = 128)</li>
              <li>Single-source public portal and essential worker priority lanes</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
