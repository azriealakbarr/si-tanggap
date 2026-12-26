"use client";

import { CheckCircle2, FileSignature } from "lucide-react";
import { useState } from "react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { canRunCommand, type DemoRole } from "@/components/shell/workspaces";
import { RoleGuardNotice } from "@/components/workspace/role-guard-notice";
import { recommendations } from "@/lib/engine/ews";
import { approvePolicy, pendingPolicyStatus } from "@/lib/engine/sim";
import type { PolicyRecommendation } from "@/lib/engine/types";
import { formatSimClock, formatSlaClock } from "@/lib/telemetry/format";
import { slaSnapshot } from "@/lib/telemetry/snapshots";

const APPROVER_ROLES: readonly DemoRole[] = ["PEMDA"];

function Checklist({
  items,
  checked,
  disabled,
  onToggle,
}: {
  items: readonly PolicyRecommendation[];
  checked: (item: PolicyRecommendation) => boolean;
  disabled: (item: PolicyRecommendation) => boolean;
  onToggle?: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li key={item.id}>
          <label className="flex min-h-11 items-start gap-3 py-2.5">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0 accent-accent"
              checked={checked(item)}
              disabled={disabled(item)}
              onChange={() => onToggle?.(item.id)}
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{item.label}</span>
              <span className="block text-xs text-muted">
                {item.owner}
                {item.auto ? " · enforced by Edge-AI sync" : ""}
              </span>
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

function PendingMatrix({ status }: { status: "WATCH" | "CRISIS" }) {
  const { sim, role, mutate } = useWorkspace();
  const items = recommendations(status, sim.cfg);
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const allowed = canRunCommand(role, APPROVER_ROLES);
  const sla = slaSnapshot(sim);

  function toggle(id: string) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const selectedIds = items.filter((i) => !i.auto && !excluded.has(i.id)).map((i) => i.id);

  return (
    <>
      <div className="ws-sheet-body flex flex-col gap-3">
        <p className="text-sm">
          <span className="font-semibold">{status} recommendations</span>
          <span className="text-muted">
            {" "}
            · SLA {formatSlaClock(sla)} remaining of {sim.cfg.slaHours[status]} h
          </span>
        </p>
        <Checklist
          items={items}
          checked={(item) => item.auto === true || !excluded.has(item.id)}
          disabled={(item) => item.auto === true || !allowed}
          onToggle={toggle}
        />
        {allowed ? null : <RoleGuardNotice allowed={APPROVER_ROLES} />}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3.5">
        <button
          type="button"
          disabled={!allowed}
          onClick={() =>
            mutate((s) => {
              approvePolicy(s, selectedIds);
            })
          }
          className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FileSignature className="h-4 w-4" aria-hidden="true" />
          Approve {status} Circular
        </button>
        <p className="text-xs text-muted">
          {selectedIds.length + items.filter((i) => i.auto).length} of {items.length} directives
        </p>
      </div>
    </>
  );
}

function ClosedMatrix() {
  const { sim } = useWorkspace();
  const sla = sim.sla;
  if (!sla) {
    return (
      <p className="ws-sheet-body text-sm text-muted">
        No open SLA. Recommendations open on WATCH (6 h) or CRISIS (24 h).
      </p>
    );
  }
  const approval = sim.policy[sla.status];
  const items = recommendations(sla.status, sim.cfg);
  const approvedIds = new Set(approval?.items ?? []);
  return (
    <div className="ws-sheet-body flex flex-col gap-3">
      <p className="inline-flex items-start gap-2 text-sm">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-normal-fg" aria-hidden="true" />
        <span>
          <span className="font-semibold">{sla.status} Circular approved</span>
          <span className="text-muted">
            {" "}
            {approval ? formatSimClock(approval.at) : ""} · {formatSlaClock(slaSnapshot(sim))}
          </span>
        </span>
      </p>
      <Checklist items={items} checked={(item) => approvedIds.has(item.id)} disabled={() => true} />
    </div>
  );
}

export function DecisionMatrix() {
  const { sim } = useWorkspace();
  const pending = pendingPolicyStatus(sim);
  return (
    <section aria-labelledby="decision-matrix-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="decision-matrix-title" className="ws-sheet-title">
          Decision Matrix
        </h2>
        <span className="text-xs text-muted">Regent / Pemda sign-off</span>
      </div>
      {pending ? (
        <PendingMatrix key={`${pending}-${sim.sla?.startAt ?? 0}`} status={pending} />
      ) : (
        <ClosedMatrix />
      )}
    </section>
  );
}
