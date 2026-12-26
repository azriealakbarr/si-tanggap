import { regionalDemandKLday } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import { formatKL, formatSimClock } from "@/lib/telemetry/format";

function bridgingState(sim: SimulationState): { headline: string; detail: string } {
  const d = sim.diversion;
  if (!d) {
    return {
      headline: "Bridging on standby",
      detail: "No cross-terminal request from Pemda",
    };
  }
  if (d.approvedAt === null) {
    return {
      headline: "Bridging awaiting dispatch",
      detail: `Pemda request ${formatSimClock(d.requestedAt)} · deficit ${d.deficitKLday} kL/day`,
    };
  }
  const total = d.plan.reduce((acc, item) => acc + item.kLday, 0);
  return {
    headline: "Bridging fleet dispatched",
    detail: `Approved ${formatSimClock(d.approvedAt)} · ${total} kL/day from ${d.plan.map((p) => p.name).join(" + ")}`,
  };
}

/** The single inverse focal card of the Patra Niaga Dispatch Desk. */
export function SupplyFocalCard({ sim }: { sim: SimulationState }) {
  const state = bridgingState(sim);
  const demand = regionalDemandKLday(sim);
  const primary = sim.sources.find((s) => s.primary);
  const primaryKLday = (primary?.rateKLh ?? 0) * 24;
  const bridgingKLday = sim.sources
    .filter((s) => !s.primary && s.active)
    .reduce((acc, s) => acc + s.rateKLh * 24, 0);
  const gap = demand - primaryKLday - bridgingKLday;
  const scaleMax = Math.max(demand, primaryKLday + bridgingKLday, 1);
  const bridgingTrucks = sim.trucks.filter((t) => t.from !== primary?.id).length;

  const bars = [
    { label: "Regional demand (served)", value: demand, segments: [{ kl: demand, className: "bg-on-inverse" }] },
    {
      label: "Inflow: primary + bridging",
      value: primaryKLday + bridgingKLday,
      segments: [
        { kl: primaryKLday, className: "bg-inverse-accent" },
        { kl: bridgingKLday, className: "bg-on-inverse-muted" },
      ],
    },
  ];

  return (
    <section
      aria-labelledby="supply-focal-title"
      className="flex flex-col gap-5 rounded-md bg-inverse p-5 text-on-inverse sm:p-6"
    >
      <div>
        <p className="text-xs font-medium text-on-inverse-muted">Cross-terminal bridging</p>
        <h2 id="supply-focal-title" className="mt-1 font-display text-3xl font-semibold leading-tight tracking-tight">
          {state.headline}
        </h2>
        <p className="mt-1 text-sm text-on-inverse-muted">{state.detail}</p>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4">
        <div className="flex flex-col gap-1">
          <dt className="text-xs font-medium text-on-inverse-muted">Tankers in transit</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">{sim.trucks.length}</dd>
          <dd className="text-xs text-on-inverse-muted">
            {sim.trucks.length - bridgingTrucks} primary · {bridgingTrucks} bridging
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs font-medium text-on-inverse-muted">Regional demand</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">{formatKL(demand)}/day</dd>
          <dd className="text-xs text-on-inverse-muted">Baseline {formatKL(sim.dailyDemandKL)}/day</dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs font-medium text-on-inverse-muted">Primary inflow</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">{formatKL(primaryKLday)}/day</dd>
          <dd className="text-xs text-on-inverse-muted">
            {primary?.name ?? "Primary terminal"} · {primary?.leadHours ?? 0} h lead
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-xs font-medium text-on-inverse-muted">Supply gap</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">
            {gap > 0 ? `${formatKL(gap)}/day` : "Covered"}
          </dd>
          <dd className="text-xs text-on-inverse-muted">Bridging {formatKL(bridgingKLday)}/day</dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 border-t border-on-inverse/15 pt-4" aria-hidden="true">
        {bars.map((bar) => (
          <div key={bar.label} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] items-center gap-3">
            <span className="text-xs text-on-inverse-muted">{bar.label}</span>
            <span className="flex h-2.5 overflow-hidden rounded-pill bg-on-inverse/10">
              {bar.segments.map((segment, i) => (
                <span
                  key={i}
                  className={segment.className}
                  style={{ width: `${(segment.kl / scaleMax) * 100}%` }}
                />
              ))}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
