import { describe, expect, it } from "vitest";
import { runBenchmark } from "@/lib/engine/benchmark";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { createScene } from "@/lib/engine/scenes";
import { approveDiversion, createSim, step } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import { BENCHMARK_SERIES_LABEL, buildBenchmarkDays } from "../benchmark";
import { buildOutlookChart, OUTLOOK_HORIZONS } from "../outlook";
import { niceCeiling } from "../scale";
import { buildTerminalBars } from "../terminals";

function diversionScene(): SimulationState {
  const sim = createScene("diversion");
  if (!sim) throw new Error("missing diversion scene");
  return sim;
}

function simAt(hours: number): SimulationState {
  const sim = createSim(DEFAULT_CONFIG, { withSystem: true });
  while (sim.t < hours) step(sim);
  return sim;
}

describe("niceCeiling", () => {
  it("rounds up to readable axis maxima", () => {
    expect(niceCeiling(0)).toBe(1);
    expect(niceCeiling(7)).toBe(10);
    expect(niceCeiling(1234)).toBe(2000);
    expect(niceCeiling(2100)).toBe(2500);
    expect(niceCeiling(4800)).toBe(5000);
  });
});

describe("buildOutlookChart", () => {
  it("exposes the 0h, +12h, +24h, +36h, +48h horizon markers with a breakdown", () => {
    const data = buildOutlookChart(simAt(36));
    expect(data.horizons.map((h) => h.h)).toEqual([...OUTLOOK_HORIZONS]);
    expect(data.points).toHaveLength(49);
    expect(data.yMax).toBeGreaterThanOrEqual(Math.max(...data.points.map((p) => p.stockKL)));
    for (const h of data.horizons) {
      expect(h.stockKL).toBe(data.points[h.h]?.stockKL);
      expect(h.demandKL).toBeCloseTo(data.demandKLh * h.h, 6);
      expect(h.criticalKL).toBeCloseTo(data.demandKLh * DEFAULT_CONFIG.ews.stockCriticalHours, 6);
    }
    expect(data.horizons[0]?.demandKL).toBe(0);
    expect(data.horizons[0]?.bridgingKL).toBe(0);
  });

  it("reports cumulative bridging inflow once cross-terminal dispatch is approved", () => {
    const sim = diversionScene();
    const before = buildOutlookChart(sim);
    expect(approveDiversion(sim)).toBe(true);
    const after = buildOutlookChart(sim);
    const end = (d: typeof after) => d.horizons[d.horizons.length - 1]?.bridgingKL ?? 0;
    expect(end(after)).toBeGreaterThan(end(before));
    const series = after.points.map((p) => p.bridgingKL);
    expect([...series].sort((a, b) => a - b)).toEqual(series);
  });

  it("classifies each horizon against the critical threshold", () => {
    const data = buildOutlookChart(simAt(36));
    for (const h of data.horizons) {
      const expected = h.stockKL <= 0 ? "empty" : h.stockKL < h.criticalKL ? "below" : "above";
      expect(h.tier).toBe(expected);
    }
  });
});

describe("buildTerminalBars", () => {
  it("returns the 3 terminals with dispatch, reserve and endurance", () => {
    const data = buildTerminalBars(simAt(12));
    expect(data.rows.map((r) => r.name)).toEqual(["TBBM Tanjungwangi", "TBBM Malang", "TBBM Surabaya Group"]);
    const [tanjungwangi, malang, surabaya] = data.rows;
    expect(tanjungwangi?.primary).toBe(true);
    expect(tanjungwangi?.reserveKLday).toBe(0);
    expect(tanjungwangi?.dispatchKLday).toBeGreaterThan(0);
    expect(malang?.reserveKLday).toBe(180);
    expect(surabaya?.reserveKLday).toBe(300);
    expect(data.maxKL).toBeGreaterThanOrEqual(Math.max(...data.rows.map((r) => Math.max(r.dispatchKLday, r.reserveKLday))));
    expect(data.maxDays).toBeGreaterThanOrEqual(Math.max(...data.rows.map((r) => r.enduranceDays)));
  });

  it("reduces the available bridging reserve after a dispatch is approved", () => {
    const sim = diversionScene();
    expect(approveDiversion(sim)).toBe(true);
    const data = buildTerminalBars(sim);
    const reserve = data.rows.filter((r) => !r.primary).reduce((n, r) => n + r.reserveKLday, 0);
    const dispatch = data.rows.filter((r) => !r.primary).reduce((n, r) => n + r.dispatchKLday, 0);
    expect(reserve).toBeLessThan(480);
    expect(dispatch).toBeGreaterThan(0);
  });
});

describe("buildBenchmarkDays", () => {
  const result = runBenchmark({ reserveShare: 1, panicIncrease: 0.45 });
  const days = buildBenchmarkDays(result.variants, 14);

  it("yields Day 1..14 readings for every variant", () => {
    expect(days.map((d) => d.day)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
    for (const day of days) {
      for (const variant of result.variants) {
        const reading = day.readings[variant.id];
        expect(reading, `day ${day.day} ${variant.id}`).toBeDefined();
        expect(reading?.closeAt).toBeLessThanOrEqual(day.day * 24);
        expect(reading?.closeAt).toBeGreaterThan((day.day - 1) * 24);
      }
    }
  });

  it("daily unmet demand sums to the cumulative unserved total", () => {
    for (const variant of result.variants) {
      const total = days.reduce((n, d) => n + (d.readings[variant.id]?.unmetKL ?? 0), 0);
      const last = variant.series[variant.series.length - 1];
      expect(total).toBeCloseTo(last?.unservedKL ?? 0, 0);
    }
  });

  it("dry SPBU counts match the peak in each day window", () => {
    const baseline = result.variants[0];
    if (!baseline) throw new Error("missing baseline");
    for (const day of days) {
      const window = baseline.series.filter((p) => p.t > (day.day - 1) * 24 && p.t <= day.day * 24);
      expect(day.readings.baseline?.dryStations).toBe(Math.max(...window.map((p) => p.emptyCount)));
    }
  });

  it("uses operational legend labels", () => {
    expect(BENCHMARK_SERIES_LABEL).toEqual({
      baseline: "Baseline: No System",
      v1: "SI-TANGGAP v1: Crisis Lock",
      v2: "SI-TANGGAP v2: Watch + Crisis Lock",
    });
  });
});
