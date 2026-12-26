import { slaCompliance } from "@/lib/engine/sim";
import type { SlaRecord } from "@/lib/engine/types";
import type { Ledger } from "./ledger";

const CRLF = "\r\n";
const HEADER = [
  "record_type",
  "ref",
  "sim_hour",
  "role",
  "action",
  "outcome",
  "detail",
  "recorded_at",
] as const;

type Row = Record<(typeof HEADER)[number], string>;

/**
 * RFC-4180 field encoding. Fields that a spreadsheet would treat as formulas
 * (leading `=`, `+`, `-`, `@`, tab, CR) are prefixed with `'` to block CSV injection.
 */
export function csvField(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function hour(value: number | null | undefined): string {
  return value === null || value === undefined || !Number.isFinite(value) ? "" : value.toFixed(2);
}

function slaOutcome(sla: SlaRecord & { closedAt?: number | null }, now: number): string {
  if (sla.doneAt !== null) return sla.doneAt <= sla.deadlineAt ? "on-time" : "late";
  if (sla.closedAt !== null && sla.closedAt !== undefined) {
    return sla.closedAt > sla.deadlineAt ? "breached" : "superseded";
  }
  return now > sla.deadlineAt ? "breached" : "pending";
}

/** Governance audit + SLA compliance ledger as RFC-4180 CSV (CRLF), identical in api and mock mode. */
export function auditCsv(state: Pick<Ledger, "sim" | "audit">): string {
  const { sim } = state;
  const rows: Row[] = state.audit.map((entry) => ({
    record_type: "audit",
    ref: `AUD-${String(entry.seq).padStart(5, "0")}`,
    sim_hour: hour(entry.simHour),
    role: entry.role,
    action: entry.action,
    outcome: entry.outcome,
    detail: entry.detail,
    recorded_at: entry.recordedAt,
  }));

  const slas = sim.sla ? [...sim.slaHistory, { ...sim.sla, closedAt: null }] : sim.slaHistory;
  slas.forEach((sla, index) => {
    rows.push({
      record_type: "sla",
      ref: `SLA-${String(index + 1).padStart(3, "0")}`,
      sim_hour: hour(sla.startAt),
      role: "PEMDA",
      action: `sla.${sla.status}`,
      outcome: slaOutcome(sla, sim.t),
      detail: `deadline_hour=${hour(sla.deadlineAt)}; done_hour=${hour(sla.doneAt)}`,
      recorded_at: "",
    });
  });

  const compliance = slaCompliance(sim);
  rows.push({
    record_type: "sla_summary",
    ref: "SLA-TOTAL",
    sim_hour: hour(sim.t),
    role: "PEMDA",
    action: "sla.compliance",
    outcome: `${compliance.onTime}/${compliance.total} on-time`,
    detail: `pending=${compliance.pending}`,
    recorded_at: "",
  });

  const lines = [HEADER.join(","), ...rows.map((row) => HEADER.map((key) => csvField(row[key])).join(","))];
  return lines.join(CRLF) + CRLF;
}
