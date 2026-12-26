"use client";

import { useState } from "react";
import { BENCHMARK_SERIES_LABEL } from "@/lib/charts/benchmark";
import type { BenchmarkResult, BenchmarkVariantId, EdgeAiEconomics } from "@/lib/engine/benchmark";
import type { ImpactMetrics, SimulationMetrics } from "@/lib/engine/types";
import { formatHours, formatIDR, formatNumber, formatSimClock } from "@/lib/ui/format";
import { BenchmarkChart } from "./benchmark-chart";

export interface BenchmarkCase {
  key: string;
  result: BenchmarkResult;
  economics: { v1: EdgeAiEconomics; v2: EdgeAiEconomics };
}

const RUN_NOTE: Record<BenchmarkVariantId, string> = {
  baseline: "The letter comes 120 hours late. No plate limits.",
  v1: "Plate limits start once a crisis is declared.",
  v2: "Plate limits start one level earlier, at Watch.",
};

const ROWS: { label: string; render: (m: SimulationMetrics) => React.ReactNode }[] = [
  { label: "Stations that ran dry, of 41", render: (m) => formatNumber(m.spbuEverEmpty) },
  { label: "Station hours without fuel", render: (m) => formatNumber(m.stockoutHours) },
  { label: "Rightful demand not served", render: (m) => `${formatNumber(m.unservedKL, 1)} kL` },
  {
    label: "Crisis declared",
    render: (m) => (m.crisisAt !== null ? formatSimClock(m.crisisAt) : "Not reached"),
  },
  { label: "Letter signed after", render: (m) => formatHours(m.policyResponseHours) },
  {
    label: "First official news after",
    render: (m) => (m.infoLatencyHours === null ? "Not published" : formatHours(m.infoLatencyHours)),
  },
  { label: "Fuel hoarded", render: (m) => `${formatNumber(m.hoardedKL, 1)} kL` },
  { label: "Fuel refused to hoarders", render: (m) => `${formatNumber(m.blockedKL, 1)} kL` },
  { label: "Purchases refused", render: (m) => formatNumber(m.rejectedTx) },
  { label: "Longest queue", render: (m) => `${formatNumber(m.peakQueueMinutes)} min` },
  { label: "Lowest regional stock", render: (m) => `lasts ${formatNumber(m.minCoverHours, 1)} h` },
];

const billionIDR = (value: number) => `IDR ${formatNumber(value / 1e9, 1)} billion`;

const IMPACT_ROWS: readonly [string, (impact: ImpactMetrics) => string][] = [
  ["Black-market cost avoided", (i) => billionIDR(i.avoidedBlackMarketCostIDR)],
  ["CO2 from idling queues avoided", (i) => `${formatNumber(i.avoidedIdlingCo2Kg / 1000, 1)} tonnes`],
  ["Stations kept from running dry", (i) => formatNumber(i.avoidedStockoutStations)],
  ["Official news arrives sooner by", (i) => `${formatNumber(i.latencyReductionPct, 1)}%`],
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
}: {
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
        No result for these values.
      </p>
    );
  }

  const { result, economics } = active;
  const [, v1, v2] = result.variants;

  return (
    <div className="grid gap-4">
      <section className="focal-card" aria-labelledby="lab-title">
        <h2 id="lab-title" className="sheet-headline max-w-4xl">
          The road closes for six days. How long do stations sit without fuel?
        </h2>
        <ul className="mt-8 grid gap-6 md:grid-cols-3 md:divide-x md:divide-line">
          {result.variants.map((v) => (
            <li key={v.id} className="md:pl-6 md:first:pl-0">
              <p className={`figure text-7xl ${v.id === "baseline" ? "text-crisis-fg" : "text-accent"}`}>
                {formatNumber(v.metrics.stockoutHours)} h
              </p>
              <h3 className="mt-3 text-lg font-semibold">{BENCHMARK_SERIES_LABEL[v.id]}</h3>
              <p className="mt-1 max-w-72 text-muted">{RUN_NOTE[v.id]}</p>
              <p className="mt-1 text-muted">
                {v.metrics.spbuEverEmpty} of {v.metrics.totalSpbu} stations ran dry at least once.
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap items-end gap-x-8 gap-y-4 border-t border-line pt-5">
          <Segmented
            label="Extra fuel Malang and Surabaya can send, kL a day"
            options={reserveShares}
            value={reserve}
            onChange={setReserve}
            format={(v) => formatNumber(cases.find((c) => c.key === `${v}:${panic}`)?.result.reserveKLday ?? 0)}
          />
          <Segmented
            label="Panic buying adds"
            options={panicSurges}
            value={panic}
            onChange={setPanic}
            format={(v) => `+${Math.round(v * 100)}%`}
          />
          <p className="max-w-80 text-sm text-muted">Hours are added up over all 41 stations. Pick other values to test another crisis. All figures are simulated.</p>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-12">
        <section className="ws-sheet ws-sheet-pad xl:col-span-7" aria-labelledby="chart-title">
          <h2 id="chart-title" className="ws-sheet-title mb-3">
            Fuel and queues, day by day
          </h2>
          <BenchmarkChart variants={result.variants} hours={hours} disruption={disruption} />
        </section>

        <section className="ws-sheet ws-sheet-pad xl:col-span-5" aria-labelledby="compare-title">
          <h2 id="compare-title" className="ws-sheet-title">
            All results
          </h2>
          <table className="data-table mt-3">
            <caption className="sr-only">Two-week results of the three runs</caption>
            <thead>
              <tr>
                <th scope="col">Result</th>
                {result.variants.map((v) => (
                  <th key={v.id} scope="col">
                    {BENCHMARK_SERIES_LABEL[v.id]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="py-2.5 pr-2 text-left text-sm font-medium">
                    {row.label}
                  </th>
                  {result.variants.map((v) => (
                    <td key={v.id} data-label={BENCHMARK_SERIES_LABEL[v.id]} className="tabular-nums">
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
        <h2 id="impact-title" className="ws-sheet-title">
          What it costs, what it saves
        </h2>
        <div className="mt-3 grid gap-6 lg:grid-cols-3">
          <div>
            <h3 className="font-semibold">Plate cameras for {economics.v2.stations} stations</h3>
            <p className="font-display mt-1 text-3xl font-extrabold leading-none">
              USD {formatNumber(economics.v2.capexUSD)}
            </p>
            <p className="font-mono text-sm tabular-nums">{formatIDR(economics.v2.capexIDR)}</p>
            <p className="mt-1 text-sm text-muted">
              USD {economics.v2.capexUSDPerStation} each: night-vision plate camera, mini PC, backup battery and offline
              storage.
            </p>
          </div>
          <table className="data-table lg:col-span-2 [&_:is(th,td):first-child]:pl-0 max-md:[&_td]:pl-0">
            <caption className="sr-only">Savings against the run without SI-TANGGAP</caption>
            <thead>
              <tr>
                <th scope="col">Saved in one crisis</th>
                <th scope="col">{BENCHMARK_SERIES_LABEL.v1}</th>
                <th scope="col">{BENCHMARK_SERIES_LABEL.v2}</th>
              </tr>
            </thead>
            <tbody>
              {IMPACT_ROWS.map(([label, render]) => (
                <tr key={label}>
                  <th scope="row" className="py-2.5 pr-2 text-left text-sm font-medium">
                    {label}
                  </th>
                  <td data-label={BENCHMARK_SERIES_LABEL.v1} className="tabular-nums">
                    {v1?.impact ? render(v1.impact) : "n/a"}
                  </td>
                  <td data-label={BENCHMARK_SERIES_LABEL.v2} className="tabular-nums">
                    {v2?.impact ? render(v2.impact) : "n/a"}
                  </td>
                </tr>
              ))}
              <tr>
                <th scope="row" className="py-2.5 pr-2 text-left text-sm font-medium">
                  Cameras pay for themselves after
                </th>
                {([economics.v1, economics.v2] as const).map((e, idx) => (
                  <td key={idx} data-label={idx === 0 ? BENCHMARK_SERIES_LABEL.v1 : BENCHMARK_SERIES_LABEL.v2} className="tabular-nums">
                    {e.paybackEvents === null
                      ? "No avoided cost"
                      : `${formatNumber(e.paybackEvents * 100)}% of one crisis`}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-[var(--text-muted)]">
          How we count: black-market fuel costs IDR 5,000 a litre more (median IDR 15,000 against IDR 10,000 at the pump), a
          queued vehicle burns 0.65 L an hour, a litre of petrol gives 2.31 kg CO2 (IPCC), USD 1 = IDR 15,900. Simulated
          Telemetry Sandbox.
        </p>
      </section>

      <section className="ws-sheet ws-sheet-pad" aria-labelledby="sdg-title">
        <h2 id="sdg-title" className="ws-sheet-title">
          Two goals it answers to
        </h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">SDG 9, Industry, Innovation and Infrastructure</h3>
            <ul className="mt-1 list-disc pl-5 text-sm text-[var(--text-muted)]">
              <li>Every 15 minutes, checks 41 stations: hours of stock against hours to the next tanker (R = Th / T_ETA)</li>
              <li>Plate cameras keep limits running at every pump, even without internet</li>
              <li>Extra fuel from Malang and Surabaya when the main road fails</li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">SDG 10, Reduced Inequalities</h3>
            <ul className="mt-1 list-disc pl-5 text-sm text-[var(--text-muted)]">
              <li>Daily limits of 5 L, 20 L and 60 L per plate keep fuel for commuters, not resellers</li>
              <li>82.0% of surveyed fuel users bought black-market fuel; 72.7% earn under IDR 1 million a month (n = 128)</li>
              <li>One official page for everyone, and priority lanes for essential workers</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
