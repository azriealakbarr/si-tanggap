import { regionalDemandKLday } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import { formatKL, formatSimClock } from "@/lib/telemetry/format";

function bridgingState({ diversion: d }: SimulationState): string {
  if (!d) return "Extra fuel is on standby. No request from the Regency yet.";
  if (d.approvedAt === null) {
    return `The Regency asked for ${formatKL(d.deficitKLday)} a day, ${formatSimClock(d.requestedAt)}. Waiting for your dispatch.`;
  }
  const total = d.plan.reduce((acc, item) => acc + item.kLday, 0);
  return `Extra fuel sent ${formatSimClock(d.approvedAt)}: ${formatKL(total)} a day from ${d.plan.map((p) => p.name).join(" and ")}.`;
}

/** The pink copy: what Jember uses against what arrives, as one bar. */
export function SupplyFocalCard({ sim }: { sim: SimulationState }) {
  const demand = regionalDemandKLday(sim);
  const primary = sim.sources.find((s) => s.primary);
  const primaryKLday = (primary?.rateKLh ?? 0) * 24;
  const bridging = sim.sources.filter((s) => !s.primary && s.active);
  const bridgingKLday = bridging.reduce((acc, s) => acc + s.rateKLh * 24, 0);
  const gap = Math.max(0, demand - primaryKLday - bridgingKLday);
  const short = Math.round(gap) > 0;
  const bridgingTrucks = sim.trucks.filter((t) => t.from !== primary?.id).length;

  const blocks = [
    {
      id: "primary",
      kl: primaryKLday,
      title: `${formatKL(primaryKLday)} a day arriving`,
      detail: `${primary?.name ?? "Primary terminal"}, ${primary?.leadHours ?? 0} h away`,
      className: "bg-on-sheet text-sheet",
    },
    {
      id: "bridging",
      kl: bridgingKLday,
      title: `${formatKL(bridgingKLday)} a day extra`,
      detail: bridging.map((s) => s.name).join(" and "),
      className: "bg-sheet-accent text-sheet",
    },
    {
      id: "missing",
      kl: gap,
      title: `${formatKL(gap)} a day missing`,
      detail: `Extra fuel now ${formatKL(bridgingKLday)} a day`,
      className: "border-2 border-ply-crisis text-ply-crisis",
    },
  ].filter((block) => Math.round(block.kl) > 0);

  return (
    <section aria-labelledby="supply-focal-title" className="focal-card">
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-6">
        <div>
          <h2 id="supply-focal-title" className="sheet-headline">
            {short ? `Jember is ${formatKL(gap)} a day short.` : "Supply covers what Jember uses."}
          </h2>
          <p className="mt-4 text-lg">{bridgingState(sim)}</p>
        </div>
        <dl className="flex flex-col sm:items-end sm:text-right">
          <dt className="order-2 mt-2 text-sm">tankers on the road</dt>
          <dd className="figure order-1 text-5xl">{sim.trucks.length}</dd>
          <dd className="order-3 text-sm">
            {sim.trucks.length - bridgingTrucks} regular, {bridgingTrucks} extra
          </dd>
        </dl>
      </div>
      <ul className="mt-8 flex flex-col gap-2 md:flex-row">
        {blocks.map((block) => (
          <li
            key={block.id}
            className={`flex min-h-16 min-w-0 flex-col justify-center rounded-sm px-5 py-2 md:min-w-52 ${block.className}`}
            style={{ flex: `${block.kl} 1 0` }}
          >
            <span className="font-semibold">{block.title}</span>
            <span className="text-sm">{block.detail}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap justify-between gap-x-6 text-sm">
        <span>
          Jember uses <span className="font-semibold">{formatKL(demand)} a day</span>
        </span>
        <span>Usual use {formatKL(sim.dailyDemandKL)} a day</span>
      </p>
    </section>
  );
}
