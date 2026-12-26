import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { computeImpactMetrics, metrics, runScenario } from "@/lib/engine/sim";
import { toJson } from "./serialize";

let cached: ReturnType<typeof toJson> | null = null;

/**
 * Deterministic 14-day comparison: No System vs v1 (lock at CRISIS) vs v2 (lock at WATCH).
 * Pure function of `DEFAULT_CONFIG`, so the result is computed once per process.
 */
export function compareScenarios() {
  if (cached) return cached;
  const baseline = runScenario(structuredClone(DEFAULT_CONFIG), { withSystem: false });
  const v1 = runScenario({ ...structuredClone(DEFAULT_CONFIG), lockOnWatch: false }, { withSystem: true });
  const v2 = runScenario({ ...structuredClone(DEFAULT_CONFIG), lockOnWatch: true }, { withSystem: true });
  const baselineMetrics = metrics(baseline);
  const v1Metrics = metrics(v1);
  const v2Metrics = metrics(v2);

  cached = toJson({
    dataLabel: "Simulated Telemetry Sandbox",
    days: DEFAULT_CONFIG.scenario.days,
    seed: DEFAULT_CONFIG.seed,
    scenarios: {
      baseline: { label: "No System", metrics: baselineMetrics, series: baseline.series },
      v1CrisisLock: { label: "v1 CRISIS lock", metrics: v1Metrics, series: v1.series },
      v2WatchLock: { label: "v2 WATCH lock", metrics: v2Metrics, series: v2.series },
    },
    impactMetrics: computeImpactMetrics(baselineMetrics, v2Metrics),
    impactMetricsV1: computeImpactMetrics(baselineMetrics, v1Metrics),
  });
  return cached;
}
