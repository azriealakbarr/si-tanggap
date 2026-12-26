"use client";

import { CheckCircle2, Inbox, Truck } from "lucide-react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { canRunCommand, type DemoRole } from "@/components/shell/workspaces";
import { RoleGuardNotice } from "@/components/workspace/role-guard-notice";
import { approveDiversion } from "@/lib/engine/sim";
import { formatSimClock } from "@/lib/telemetry/format";

const DISPATCH_ROLES: readonly DemoRole[] = ["PERTAMINA"];

export function BridgingInbox() {
  const { sim, role, mutate } = useWorkspace();
  const diversion = sim.diversion;
  const allowed = canRunCommand(role, DISPATCH_ROLES);

  return (
    <section aria-labelledby="bridging-inbox-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="bridging-inbox-title" className="ws-sheet-title">
          Bridging Dispatch Inbox
        </h2>
        <span className="text-xs text-muted">
          {diversion ? (diversion.approvedAt === null ? "1 pending" : "Dispatched") : "Empty"}
        </span>
      </div>

      {!diversion ? (
        <div className="ws-sheet-body flex items-start gap-3 text-sm text-muted">
          <Inbox className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>No bridging request. Requests arrive with an approved Pemda CRISIS circular.</p>
        </div>
      ) : (
        <>
          <div className="ws-sheet-body flex flex-col gap-1 text-sm">
            <p className="font-semibold">Cross-terminal bridging request · Jember Regency Govt</p>
            <p className="text-muted">
              Received {formatSimClock(diversion.requestedAt)} · deficit {diversion.deficitKLday} kL/day ·{" "}
              {diversion.trucks} tanker rotations
            </p>
          </div>
          <table className="data-table border-t border-line">
            <thead>
              <tr>
                <th scope="col">Terminal</th>
                <th scope="col" className="num">
                  Allocation
                </th>
                <th scope="col" className="num">
                  Reserve
                </th>
                <th scope="col" className="num">
                  Lead time
                </th>
                <th scope="col" className="num">
                  Cost premium
                </th>
              </tr>
            </thead>
            <tbody>
              {diversion.plan.map((item) => {
                const reserve = sim.cfg.terminals.find((t) => t.id === item.terminalId)?.spareKLday ?? 0;
                return (
                  <tr key={item.terminalId}>
                    <th scope="row" data-label="Terminal">
                      {item.name}
                    </th>
                    <td data-label="Allocation" className="num tabular-nums">
                      {item.kLday} kL/day
                    </td>
                    <td data-label="Reserve" className="num tabular-nums">
                      {reserve} kL/day
                    </td>
                    <td data-label="Lead time" className="num tabular-nums">
                      {item.leadHours} h
                    </td>
                    <td data-label="Cost premium" className="num tabular-nums">
                      +{item.costPct}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="flex flex-col gap-3 border-t border-line px-5 py-3.5">
            {diversion.approvedAt === null ? (
              <>
                {allowed ? null : <RoleGuardNotice allowed={DISPATCH_ROLES} />}
                <div>
                  <button
                    type="button"
                    disabled={!allowed}
                    onClick={() =>
                      mutate((s) => {
                        approveDiversion(s);
                      })
                    }
                    className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    Approve & Dispatch Bridging Fleet
                  </button>
                </div>
              </>
            ) : (
              <p className="inline-flex items-start gap-2 text-sm">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-normal-fg" aria-hidden="true" />
                <span>
                  <span className="font-semibold">Fleet dispatched {formatSimClock(diversion.approvedAt)}</span>
                  <span className="text-muted">
                    {" "}
                    · {Math.round((diversion.approvedAt - diversion.requestedAt) * 60)} min after request
                  </span>
                </span>
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
