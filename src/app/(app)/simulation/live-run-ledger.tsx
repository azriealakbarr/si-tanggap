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
  const { sim, revision, scene } = useWorkspace();
  const { exportAuditCsv, mode } = useStore();
  const compliance = slaCompliance(sim);
  const live = metrics(sim);
  const recent = sim.log.slice(-RECENT_ROWS).reverse();

  return (
    <section className="ws-sheet ws-sheet-pad" aria-labelledby="ledger-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="ledger-title" className="ws-sheet-title">
            Live Sandbox Run Ledger
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {scene?.label ?? "Custom sequence"} · revision{" "}
            <span className="font-mono">{revision}</span> ·{" "}
            {mode === "api" ? "GET /api/v1/audit-logs.csv" : "offline ledger export"}
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={() => void exportAuditCsv()}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Export Audit CSV
        </button>
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Sandbox clock</dt>
          <dd className="mt-0.5 font-mono text-sm">{formatSimClock(sim.t)}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Regional status</dt>
          <dd className="mt-0.5">
            <StatusBadge status={sim.region.status} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">SLA compliance</dt>
          <dd className="mt-0.5 font-mono text-sm tabular-nums">
            {compliance.onTime} / {compliance.total} on time · {compliance.pending} pending
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Blocked ANPR transactions</dt>
          <dd className="mt-0.5 font-mono text-sm tabular-nums">{live.rejectedTx}</dd>
        </div>
      </dl>

      <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
        Latest governance events
      </h3>
      {recent.length === 0 ? (
        <div className="mt-2">
          <EmptyState>No governance events recorded in this run.</EmptyState>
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
