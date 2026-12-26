"use client";

import { useWorkspace } from "@/components/shell/workspace-context";
import { formatKL, formatSimClock } from "@/lib/telemetry/format";

export function BridgingInbox() {
  const { sim, commands, pending } = useWorkspace();
  const diversion = sim.diversion;
  const busy = pending === "diversion.approve";
  const waiting = diversion?.approvedAt === null;

  return (
    <section id="bridging" aria-labelledby="bridging-inbox-title" className="ws-sheet ws-sheet-pad">
      <div className="flex items-start justify-between gap-3">
        <h2 id="bridging-inbox-title" className="ws-sheet-title">
          Request for extra fuel
        </h2>
        <span className={`tag ${waiting ? "bg-crisis-bg text-crisis-fg" : "bg-subtle"}`}>
          {waiting ? "1 waiting" : diversion ? "Sent" : "None yet"}
        </span>
      </div>

      {!diversion ? (
        <p className="mt-2 text-muted">A request arrives here once the Regency signs the crisis letter.</p>
      ) : (
        <>
          <p className="mt-2 text-muted">
            From the Regency, {formatSimClock(diversion.requestedAt)}. Jember misses {formatKL(diversion.deficitKLday)} a
            day, {diversion.trucks} tanker trips.
          </p>
          <ul className="mt-4 border-b border-line">
            {diversion.plan.map((item) => {
              const spare = sim.cfg.terminals.find((t) => t.id === item.terminalId)?.spareKLday ?? 0;
              return (
                <li key={item.terminalId} className="flex items-center justify-between gap-4 border-t border-line py-2.5">
                  <span className="min-w-0">
                    <span className="block font-semibold">{item.name}</span>
                    <span className="block text-sm text-muted">
                      {item.leadHours} h away, costs {item.costPct}% more
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold">{formatKL(item.kLday)} a day</span>
                    <span className="block text-sm text-muted">of {formatKL(spare)} spare</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 grid gap-3">
            {diversion.approvedAt === null ? (
              <button
                type="button"
                disabled={busy}
                aria-busy={busy}
                onClick={() => void commands.approveDiversion()}
                className="btn-primary min-h-12"
              >
                {busy ? "Sending tankers" : "Approve and send tankers"}
              </button>
            ) : (
              <p>
                <span className="font-semibold">Tankers sent {formatSimClock(diversion.approvedAt)}</span>
                <span className="text-muted">
                  , {Math.round((diversion.approvedAt - diversion.requestedAt) * 60)} min after the request.
                </span>
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
