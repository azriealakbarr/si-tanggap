import type { Metadata } from "next";
import {
  edgeAiEconomics,
  PANIC_SURGES,
  RESERVE_SHARES,
  runBenchmark,
} from "@/lib/engine/benchmark";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import type { ImpactMetrics } from "@/lib/engine/types";
import { BenchmarkLab, type BenchmarkCase } from "./benchmark-lab";
import { LiveRunLedger } from "./live-run-ledger";

export const metadata: Metadata = {
  title: "Simulation Lab | SI-TANGGAP",
};

const NO_IMPACT: ImpactMetrics = {
  avoidedBlackMarketCostIDR: 0,
  avoidedIdlingCo2Kg: 0,
  avoidedStockoutStations: 0,
  latencyReductionPct: 0,
};

export default function SimulationPage() {
  const cases: BenchmarkCase[] = RESERVE_SHARES.flatMap((reserveShare) =>
    PANIC_SURGES.map((panicIncrease) => {
      const result = runBenchmark({ reserveShare, panicIncrease });
      const [, v1, v2] = result.variants;
      return {
        key: `${reserveShare}:${panicIncrease}`,
        result,
        economics: {
          v1: edgeAiEconomics(v1?.impact ?? NO_IMPACT),
          v2: edgeAiEconomics(v2?.impact ?? NO_IMPACT),
        },
      };
    }),
  );
  const { scenario } = DEFAULT_CONFIG;

  return (
    <div className="mx-auto grid max-w-7xl gap-4">
      <BenchmarkLab
        seed={DEFAULT_CONFIG.seed}
        cases={cases}
        reserveShares={RESERVE_SHARES}
        panicSurges={PANIC_SURGES}
        hours={scenario.days * 24}
        disruption={[scenario.disruptionStartHour, scenario.disruptionEndHour]}
      />
      <LiveRunLedger />
    </div>
  );
}
