import { DEFAULT_CONFIG, IMPACT_CONSTANTS } from "./config";
import { computeImpactMetrics, metrics, runScenario } from "./sim";
import type { ImpactMetrics, SimConfig, SimulationMetrics } from "./types";

export type BenchmarkVariantId = "baseline" | "v1" | "v2";

export const BENCHMARK_VARIANTS: readonly { id: BenchmarkVariantId; label: string }[] = [
  { id: "baseline", label: "No System (Baseline)" },
  { id: "v1", label: "SI-TANGGAP v1 (Crisis Lock)" },
  { id: "v2", label: "SI-TANGGAP v2 (Watch + Crisis Pre-emptive Lock)" },
];

export const RESERVE_SHARES = [1, 0.5, 0.25] as const;
export const PANIC_SURGES = [0.25, 0.45] as const;

export interface SensitivityOptions {
  /** Share of the 480 kL/day cross-terminal bridging reserve that is available. */
  reserveShare: number;
  /** Peak panic-buying demand surge (0.45 = +45%). */
  panicIncrease: number;
}

interface BenchmarkPoint {
  t: number;
  stockKL: number;
  queueMinutes: number;
  /** SPBUs with a dry tank at this sample. */
  emptyCount: number;
  /** Cumulative unserved demand since t = 0 (kL). */
  unservedKL: number;
}

export interface BenchmarkVariantResult {
  id: BenchmarkVariantId;
  label: string;
  metrics: SimulationMetrics;
  /** Impact versus the No System baseline; null for the baseline itself. */
  impact: ImpactMetrics | null;
  series: BenchmarkPoint[];
}

export interface BenchmarkResult {
  options: SensitivityOptions;
  reserveKLday: number;
  variants: BenchmarkVariantResult[];
}

/** Apply sensitivity toggles to a base configuration without mutating it. */
export function sensitivityConfig(
  options: SensitivityOptions,
  base: SimConfig = DEFAULT_CONFIG,
): SimConfig {
  return {
    ...base,
    model: { ...base.model, panicIncrease: options.panicIncrease },
    terminals: base.terminals.map((terminal) =>
      terminal.spareKLday === undefined
        ? { ...terminal }
        : { ...terminal, spareKLday: terminal.spareKLday * options.reserveShare },
    ),
  };
}

/** Run the deterministic 14-day No System vs v1 vs v2 benchmark for one sensitivity case. */
export function runBenchmark(
  options: SensitivityOptions,
  base: SimConfig = DEFAULT_CONFIG,
  sampleEveryHours = 2,
): BenchmarkResult {
  const cfg = sensitivityConfig(options, base);
  const runs: Record<BenchmarkVariantId, ReturnType<typeof runScenario>> = {
    baseline: runScenario({ ...cfg, lockOnWatch: false }, { withSystem: false }),
    v1: runScenario({ ...cfg, lockOnWatch: false }, { withSystem: true }),
    v2: runScenario({ ...cfg, lockOnWatch: true }, { withSystem: true }),
  };
  const baselineMetrics = metrics(runs.baseline);

  const variants = BENCHMARK_VARIANTS.map(({ id, label }) => {
    const sim = runs[id];
    const variantMetrics = id === "baseline" ? baselineMetrics : metrics(sim);
    return {
      id,
      label,
      metrics: variantMetrics,
      impact: id === "baseline" ? null : computeImpactMetrics(baselineMetrics, variantMetrics),
      series: sim.series
        .filter((point) => point.t % sampleEveryHours === 0)
        .map((point) => ({
          t: point.t,
          stockKL: Number(point.stockKL.toFixed(1)),
          queueMinutes: Number(point.queueMinutes.toFixed(1)),
          emptyCount: point.emptyCount,
          unservedKL: Number(point.unservedKL.toFixed(1)),
        })),
    };
  });

  return {
    options,
    reserveKLday: cfg.terminals.reduce((total, t) => total + (t.spareKLday ?? 0), 0),
    variants,
  };
}

export interface EdgeAiEconomics {
  stations: number;
  capexUSDPerStation: number;
  capexUSD: number;
  capexIDR: number;
  /** Crisis events of the simulated profile needed to recover CAPEX from avoided black-market cost. */
  paybackEvents: number | null;
}

/** 41-SPBU Edge-AI BOM CAPEX (IR ANPR camera + edge mini-PC + UPS + MQTT/Redis) and payback. */
export function edgeAiEconomics(
  impact: ImpactMetrics,
  stations: number = DEFAULT_CONFIG.districts.reduce((total, d) => total + d.count, 0),
): EdgeAiEconomics {
  const capexUSD = stations * IMPACT_CONSTANTS.edgeNodeCapexUSDPerSpbu;
  const capexIDR = capexUSD * IMPACT_CONSTANTS.usdToIdrRate;
  return {
    stations,
    capexUSDPerStation: IMPACT_CONSTANTS.edgeNodeCapexUSDPerSpbu,
    capexUSD,
    capexIDR,
    paybackEvents:
      impact.avoidedBlackMarketCostIDR > 0
        ? capexIDR / impact.avoidedBlackMarketCostIDR
        : null,
  };
}
