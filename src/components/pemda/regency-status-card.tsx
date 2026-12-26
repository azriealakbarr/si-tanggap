import { Lock, Unlock } from "lucide-react";
import { StatusBadge } from "@/components/status/status-badge";
import type { SimulationState } from "@/lib/engine/types";
import { formatSimClock, formatSlaClock } from "@/lib/telemetry/format";
import { displayR, slaSnapshot } from "@/lib/telemetry/snapshots";

function formatR(r: number): string {
  return Number.isFinite(r) ? displayR(r).toFixed(2) : "> 9.99";
}

/** The single inverse focal card of the Regency Command Desk. */
export function RegencyStatusCard({ sim }: { sim: SimulationState }) {
  const { region, cfg, crisisMode } = sim;
  const sla = slaSnapshot(sim);
  const slaOpen = sla !== null && sla.remainingHours !== null;
  const total = sim.spbu.length;

  const readouts = [
    {
      label: "Median ratio R = Th / T_ETA",
      value: formatR(region.r),
      detail: `WATCH < ${cfg.ews.rNormal.toFixed(1)} · CRISIS < ${cfg.ews.rCrisis.toFixed(1)}`,
    },
    {
      label: "Critical SPBUs",
      value: `${region.criticalCount} / ${total}`,
      detail: `${region.emptyCount} empty · CRISIS at ${Math.round(cfg.ews.criticalShareCrisis * 100)}%`,
    },
    {
      label: "Average queue time",
      value: `${Math.round(region.queueMinutes)} min`,
      detail: `${region.coverHours.toFixed(1)} h regional stock cover`,
    },
    {
      label: sla ? `${sla.status} SLA (< ${cfg.slaHours[sla.status]}h)` : "SLA countdown",
      value: formatSlaClock(sla),
      detail:
        sim.sla && slaOpen
          ? `Deadline ${formatSimClock(sim.sla.deadlineAt)}`
          : sim.sla
            ? `Opened ${formatSimClock(sim.sla.startAt)}`
            : "Opens on WATCH or CRISIS",
    },
  ];

  return (
    <section
      aria-labelledby="regency-status-title"
      className="flex flex-col gap-5 rounded-md bg-inverse p-5 text-on-inverse sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-on-inverse-muted">Jember regional status</p>
          <h2
            id="regency-status-title"
            className="mt-1 font-display text-4xl font-semibold leading-none tracking-tight"
          >
            {region.status}
          </h2>
        </div>
        <StatusBadge status={region.status} />
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4">
        {readouts.map((item) => (
          <div key={item.label} className="flex min-w-0 flex-col gap-1">
            <dt className="text-xs font-medium text-on-inverse-muted">{item.label}</dt>
            <dd
              className="font-display text-2xl font-semibold tabular-nums"
              aria-live={item.label.includes("SLA") ? "polite" : undefined}
            >
              {item.value}
            </dd>
            <dd className="text-xs text-on-inverse-muted">{item.detail}</dd>
          </div>
        ))}
      </dl>

      <p className="inline-flex items-center gap-2 border-t border-on-inverse/15 pt-4 text-sm font-medium">
        {crisisMode.active ? (
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <Unlock className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        {crisisMode.active
          ? `Edge-AI ANPR quota lock active since ${formatSimClock(crisisMode.since ?? sim.t)} (${crisisMode.triggerTier} trigger)`
          : "Edge-AI ANPR quota lock on standby"}
      </p>
    </section>
  );
}
