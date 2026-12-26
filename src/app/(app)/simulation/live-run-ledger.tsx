"use client";

import { Download } from "lucide-react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { StatusBadge } from "@/components/status/status-badge";
import { EmptyState } from "@/components/workspace/workspace-states";
import { metrics, slaCompliance } from "@/lib/engine/sim";
import { useStore } from "@/lib/store";
import { formatSimClock } from "@/lib/ui/format";

const RECENT_ROWS = 6;

/** Evidence wrap: live sandbox run (shared across tabs) with the RFC-4180 audit export. */
export function LiveRunLedger() {
  const { sim } = useWorkspace();
  const { exportAuditCsv } = useStore();
  const compliance = slaCompliance(sim);
  const live = metrics(sim);
  const recent = sim.log.slice(-RECENT_ROWS).reverse();

  return (
    <section className="ws-sheet ws-sheet-pad" aria-labelledby="ledger-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="ledger-title" className="ws-sheet-title">
            Your run so far
          </h2>
          <p className="mt-1 text-muted">What you clicked in this demo. The file lists every decision with its time.</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => void exportAuditCsv()}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Download the record (CSV)
        </button>
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-sm text-muted">Demo clock</dt>
          <dd className="mt-0.5 font-semibold">{formatSimClock(sim.t)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Status</dt>
          <dd className="mt-0.5">
            <StatusBadge status={sim.region.status} />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Letters signed in time</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">
            {compliance.onTime} of {compliance.total}{compliance.pending > 0 ? `, ${compliance.pending} waiting` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Purchases refused at the pumps</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{live.rejectedTx}</dd>
        </div>
      </dl>

      <h3 className="mt-5 font-semibold">
        Latest events
      </h3>
      {recent.length === 0 ? (
        <div className="mt-2">
          <EmptyState>Nothing has happened yet.</EmptyState>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-[var(--border-subtle)]">
          {recent.map((entry, index) => (
            <li key={`${entry.t}-${index}`} className="flex flex-wrap gap-x-3 py-2 text-sm">
              <span className="font-mono text-[13px] text-[var(--text-muted)]">{formatSimClock(entry.t)}</span>
              <span>{entry.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
