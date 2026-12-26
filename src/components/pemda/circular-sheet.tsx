"use client";

import NumberFlow, { type Format } from "@number-flow/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { recommendations } from "@/lib/engine/ews";
import { pendingPolicyStatus } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import { formatSimClock, formatSlaClock } from "@/lib/telemetry/format";
import { stationsShortOfTanker } from "@/lib/telemetry/shortfall";
import { displayR, slaSnapshot } from "@/lib/telemetry/snapshots";
import { DirectiveList } from "./directive-list";

const STATUS_WORD = { NORMAL: "Normal", WATCH: "Watch", CRISIS: "Crisis" } as const;
const STATUS_TONE = {
  NORMAL: { text: "text-normal-fg", tag: "bg-normal-bg text-normal-fg" },
  WATCH: { text: "text-watch-fg", tag: "bg-watch-bg text-watch-fg" },
  CRISIS: { text: "text-crisis-fg", tag: "bg-crisis-bg text-crisis-fg" },
} as const;

function headline(short: number, total: number): string {
  if (short === 0) return `All ${total} stations have fuel until their next tanker.`;
  return `${short} of ${total} stations ${short === 1 ? "runs" : "run"} dry before the next tanker.`;
}

const TWO_DECIMALS: Format = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
const ONE_DECIMAL: Format = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

function Readouts({ sim }: { sim: SimulationState }) {
  const { region, cfg } = sim;
  const readouts: { value: ReactNode; label: string; detail: string; alert: boolean }[] = [
    {
      value: Number.isFinite(region.r) ? <NumberFlow value={displayR(region.r)} format={TWO_DECIMALS} suffix="×" /> : "> 9.99×",
      label: "of tanker wait covered",
      detail: `crisis below ${cfg.ews.rCrisis.toFixed(2)}`,
      alert: region.r < cfg.ews.rCrisis,
    },
    {
      value: <NumberFlow value={region.coverHours} format={ONE_DECIMAL} suffix=" h" />,
      label: "of fuel left, region",
      detail: `watch below ${cfg.ews.stockSafeHours} h`,
      alert: false,
    },
    {
      value: <NumberFlow value={region.criticalCount} suffix={` of ${sim.spbu.length}`} />,
      label: "stations critical now",
      detail: `crisis at ${Math.round(cfg.ews.criticalShareCrisis * 100)}% of stations`,
      alert: region.criticalCount / sim.spbu.length >= cfg.ews.criticalShareCrisis,
    },
    {
      value: <NumberFlow value={Math.round(region.queueMinutes)} suffix=" min" />,
      label: "average queue",
      detail: "per station",
      alert: false,
    },
  ];
  return (
    <dl className="mt-7 grid grid-cols-2 gap-y-6 sm:grid-cols-4 sm:divide-x sm:divide-line">
      {readouts.map((item) => (
        <div key={item.label} className="flex flex-col pr-2 text-sm sm:pl-4 sm:first:pl-0">
          <dt className="order-2 mt-1 font-semibold">{item.label}</dt>
          <dd className={`figure order-1 text-4xl ${item.alert ? "text-crisis-fg" : ""}`}>{item.value}</dd>
          <dd className="order-3 text-muted">{item.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Measures the crisis trigger switched on by itself, before any signature. */
function AlreadyOn({ sim }: { sim: SimulationState }) {
  const { active, since } = sim.crisisMode;
  if (!active) return null;
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line py-3.5">
      <span>
        <span className="font-semibold">Already on:</span> plate limits, no jerrycans, public bulletin
      </span>
      {since === null ? null : <span className="text-sm text-muted">since {formatSimClock(since)}</span>}
    </p>
  );
}

function pertaminaState({ diversion }: SimulationState): string {
  if (!diversion) return "No fuel request sent to Pertamina.";
  if (diversion.approvedAt === null) return "Pertamina has your request.";
  return `Pertamina sent tankers ${formatSimClock(diversion.approvedAt)}.`;
}

function PendingDirectives({ status }: { status: "WATCH" | "CRISIS" }) {
  const { sim, commands, pending } = useWorkspace();
  const items = recommendations(status, sim.cfg).filter((i) => !i.auto);
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const busy = pending === "policy.approve";
  const selectedIds = items.filter((i) => !excluded.has(i.id)).map((i) => i.id);

  function toggle(id: string) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <>
      <h3 className="mb-2.5 mt-8 text-lg font-semibold">Your signature starts</h3>
      <DirectiveList
        items={items}
        checked={(item) => !excluded.has(item.id)}
        disabled={() => busy}
        onToggle={toggle}
      />
      <AlreadyOn sim={sim} />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <p className="max-w-80 text-sm text-muted">
          Signed for the Regent of Jember.{status === "CRISIS" ? " Pertamina waits for this signature." : ""}
        </p>
        <button
          type="button"
          id="sign"
          disabled={busy}
          aria-busy={busy}
          onClick={() => void commands.approvePolicy(selectedIds)}
          className="btn-primary min-h-15 px-8 text-lg max-sm:w-full"
        >
          {busy ? "Signing" : "Sign and send 4 copies"}
        </button>
      </div>
    </>
  );
}

function SignedDirectives() {
  const { sim } = useWorkspace();
  if (!sim.sla) {
    return (
      <p className="mt-8 border-t border-line pt-4 text-muted">
        Nothing to sign. A letter opens here on Watch ({sim.cfg.slaHours.WATCH} h to sign) or Crisis (
        {sim.cfg.slaHours.CRISIS} h to sign).
      </p>
    );
  }
  const { status } = sim.sla;
  const approval = sim.policy[status];
  const approvedIds = new Set(approval?.items ?? []);
  return (
    <>
      <h3 className="mb-2.5 mt-8 text-lg font-semibold">Your signature started</h3>
      <DirectiveList
        items={recommendations(status, sim.cfg).filter((i) => !i.auto)}
        checked={(item) => approvedIds.has(item.id)}
        disabled={() => true}
      />
      <AlreadyOn sim={sim} />
      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="figure text-5xl text-accent">Signed</p>
          <p className="mt-2 text-sm text-muted">
            for the Regent of Jember{approval ? `, ${formatSimClock(approval.at)}` : ""}
          </p>
        </div>
        {status === "CRISIS" ? (
          <div className="sm:text-right">
            <p className="font-semibold">{pertaminaState(sim)}</p>
            {sim.diversion?.approvedAt === null ? (
              <Link href="/pertamina#bridging" className="link-btn">
                Open the Pertamina desk
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  );
}

/** The white copy: regional status, what the signature starts, and the signature itself. */
export function CircularSheet({ sim }: { sim: SimulationState }) {
  const { status } = sim.region;
  const pending = pendingPolicyStatus(sim);
  const sla = slaSnapshot(sim);
  const signed = sla === null ? "" : pending ? ", unsigned" : ", signed";
  return (
    <section aria-labelledby="circular-title" className="focal-card">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-5">
        <h2 id="circular-title" className="sheet-headline min-w-[min(18rem,100%)] max-w-lg flex-1">
          {headline(stationsShortOfTanker(sim.spbu).length, sim.spbu.length)}
        </h2>
        <div className="flex flex-col items-start gap-2 sm:items-end" aria-live="polite">
          {sla ? (
            <p className={`figure text-5xl tabular-nums ${pending ? STATUS_TONE[status].text : ""}`}>{formatSlaClock(sla)}</p>
          ) : null}
          {pending ? <p className="text-sm">left of {sim.cfg.slaHours[pending]} h to sign</p> : null}
          <p className={`tag ${STATUS_TONE[status].tag}`}>
            {STATUS_WORD[status]}
            {signed}
          </p>
        </div>
      </div>
      <Readouts sim={sim} />
      {pending ? (
        <PendingDirectives key={`${pending}-${sim.sla?.startAt ?? 0}`} status={pending} />
      ) : (
        <SignedDirectives />
      )}
    </section>
  );
}
