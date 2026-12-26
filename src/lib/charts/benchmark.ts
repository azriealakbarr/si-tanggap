import type { BenchmarkVariantId, BenchmarkVariantResult } from "@/lib/engine/benchmark";

/** Operational legend labels for the 14-day benchmark chart. */
export const BENCHMARK_SERIES_LABEL: Record<BenchmarkVariantId, string> = {
  baseline: "Baseline: No System",
  v1: "SI-TANGGAP v1: Crisis Lock",
  v2: "SI-TANGGAP v2: Watch + Crisis Lock",
};

interface BenchmarkDayReading {
  /** Regional SPBU stock at the close of the day (kL). */
  stockKL: number;
  /** Peak number of SPBUs with a dry tank during the day. */
  dryStations: number;
  /** Demand left unserved during the day (kL). */
  unmetKL: number;
  /** Simulation hour of the closing sample. */
  closeAt: number;
}

interface BenchmarkDay {
  day: number;
  readings: Partial<Record<BenchmarkVariantId, BenchmarkDayReading>>;
}

/**
 * Per-day readout for Day 1..N. Day d covers samples with (d - 1) * 24 < t <= d * 24.
 * Unmet demand is the daily increment of the cumulative unserved series.
 */
export function buildBenchmarkDays(variants: readonly BenchmarkVariantResult[], days: number): BenchmarkDay[] {
  return Array.from({ length: days }, (_, index) => {
    const day = index + 1;
    const readings: BenchmarkDay["readings"] = {};
    for (const variant of variants) {
      const window = variant.series.filter((p) => p.t > (day - 1) * 24 && p.t <= day * 24);
      const close = window[window.length - 1];
      if (!close) continue;
      const before = variant.series.filter((p) => p.t <= (day - 1) * 24);
      const opening = before[before.length - 1]?.unservedKL ?? 0;
      readings[variant.id] = {
        stockKL: close.stockKL,
        dryStations: Math.max(...window.map((p) => p.emptyCount)),
        unmetKL: Math.max(0, Number((close.unservedKL - opening).toFixed(1))),
        closeAt: close.t,
      };
    }
    return { day, readings };
  });
}
