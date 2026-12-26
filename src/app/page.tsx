import { ShieldAlert } from "lucide-react";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { computeImpactMetrics, metrics, runScenario } from "@/lib/engine/sim";

export default function HomePage() {
  const baseline = metrics(runScenario(DEFAULT_CONFIG, { withSystem: false }));
  const v2 = metrics(
    runScenario({ ...DEFAULT_CONFIG, lockOnWatch: true }, { withSystem: true }),
  );
  const impact = computeImpactMetrics(baseline, v2);

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[var(--status-watch-bg)] px-3 py-1 text-xs font-semibold text-[var(--status-watch-fg)]">
        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
        Simulated Telemetry Sandbox · Jember 41 SPBUs
      </div>
      <h1
        className="text-4xl font-bold tracking-tight"
        style={{ fontFamily: "var(--font-display)" }}
      >
        SI-TANGGAP v2
      </h1>
      <p className="mt-3 max-w-2xl text-base text-[var(--text-muted)]">
        Three-tier digital fuel crisis governance for Jember Regency: 15-minute
        stock-to-arrival early warning, Edge-AI ANPR anti-hoarding lock, and
        under-24h inter-agency SLA dispatch.
      </p>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Stations prevented from stockout
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {impact.avoidedStockoutStations} / {v2.totalSpbu}
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Unserved legitimate demand
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {v2.unservedKL.toFixed(1)} kL vs {baseline.unservedKL.toFixed(1)} kL
          </p>
        </div>
        <div className="rounded-xl bg-[var(--bg-surface)] p-5">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Avoided idling CO2
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {impact.avoidedIdlingCo2Kg.toLocaleString("en-US")} kg
          </p>
        </div>
      </section>
    </main>
  );
}
