import type { DemoRole } from "@/lib/access";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { evaluateAnprFrame } from "@/lib/engine/pos";
import { createScene } from "@/lib/engine/scenes";
import {
  addReport,
  approveDiversion,
  approvePolicy,
  pendingPolicyStatus,
  setCrisisQuota,
  setLockOnWatch,
  step,
} from "@/lib/engine/sim";
import type {
  AnprFrameInput,
  BlockReason,
  CitizenReportInput,
  CitizenReportRecord,
  DiversionState,
  PolicyApproval,
  QuotaConfig,
  SimulationState,
  VehicleType,
} from "@/lib/engine/types";

/**
 * Governance ledger shared by the persistent `/api/v1/*` repository and the
 * offline `mock` client store. Every command mutates the ledger in place and
 * writes the same audit entry in both modes, so CSV exports match.
 */
export const SEED_SCENE = "crisis";
const MAX_AUDIT = 5000;
const MAX_ANPR_EVENTS = 500;

type AuditOutcome = "applied" | "denied" | "blocked" | "allowed";

export interface AuditEntry {
  seq: number;
  recordedAt: string;
  simHour: number;
  role: DemoRole;
  action: string;
  outcome: AuditOutcome;
  detail: string;
}

export interface AnprEventRecord {
  id: string;
  simHour: number;
  station: string;
  pump: number;
  vehicleType: VehicleType;
  plateToken: string | null;
  plateMasked: string | null;
  allowed: boolean;
  reason: BlockReason;
  dispenseLiters: number;
  requiresManualReview: boolean;
  mqttTopic: string;
}

export interface Ledger {
  revision: number;
  nextAuditSeq: number;
  sim: SimulationState;
  audit: AuditEntry[];
  anprEvents: AnprEventRecord[];
}

function seedSim(): SimulationState {
  const sim = createScene(SEED_SCENE, structuredClone(DEFAULT_CONFIG));
  if (!sim) throw new Error(`Seed scene "${SEED_SCENE}" is not defined`);
  return sim;
}

export function seedLedger(): Ledger {
  return { revision: 0, nextAuditSeq: 1, sim: seedSim(), audit: [], anprEvents: [] };
}

function cap<T>(items: T[], max: number): void {
  if (items.length > max) items.splice(0, items.length - max);
}

export function capLedger(ledger: Ledger): void {
  cap(ledger.audit, MAX_AUDIT);
  cap(ledger.anprEvents, MAX_ANPR_EVENTS);
}

export function appendAudit(
  ledger: Ledger,
  role: DemoRole,
  action: string,
  outcome: AuditOutcome,
  detail: string,
): void {
  ledger.audit.push({
    seq: ledger.nextAuditSeq++,
    recordedAt: new Date().toISOString(),
    simHour: ledger.sim.t,
    role,
    action,
    outcome,
    detail,
  });
  cap(ledger.audit, MAX_AUDIT);
}

/** Restores the deterministic `crisis` Golden Seed; the audit log restarts with one entry. */
export function resetLedger(previousRevision: number, role: DemoRole): Ledger {
  const ledger = seedLedger();
  ledger.revision = previousRevision + 1;
  appendAudit(ledger, role, "demo.reset", "applied", `Golden seed restored to "${SEED_SCENE}" scene`);
  return ledger;
}

/** "P 6104 RW" -> "P 6*** RW". Raw plates are never persisted (UU PDP No. 27/2022). */
function maskPlate(normalized: string | null): string | null {
  if (!normalized) return null;
  const [prefix, digits = "", suffix = ""] = normalized.split(" ");
  return `${prefix} ${digits.slice(0, 1)}*** ${suffix}`;
}

export function applyLoadScene(
  ledger: Ledger,
  role: DemoRole,
  sceneId: string,
  lockOnWatch: boolean | undefined,
): void {
  const cfg = { ...structuredClone(DEFAULT_CONFIG), lockOnWatch: lockOnWatch ?? DEFAULT_CONFIG.lockOnWatch };
  const sim = createScene(sceneId, cfg);
  if (!sim) throw new Error(`Scene ${sceneId} failed to load`);
  ledger.sim = sim;
  ledger.anprEvents = [];
  appendAudit(ledger, role, "scene.load", "applied", `Scene "${sceneId}" loaded (lockOnWatch=${cfg.lockOnWatch})`);
}

export function applyStep(ledger: Ledger, role: DemoRole, ticks: number): void {
  const from = ledger.sim.t;
  for (let i = 0; i < ticks; i++) step(ledger.sim);
  appendAudit(ledger, role, "sim.step", "applied", `Advanced ${ticks} tick(s) from H+${from.toFixed(2)}`);
}

/** Returns null when no WATCH/CRISIS circular is pending (API answers 409). */
export function applyApprovePolicy(
  ledger: Ledger,
  role: DemoRole,
  itemIds: string[] | undefined,
): { status: "WATCH" | "CRISIS"; policy: PolicyApproval | null } | null {
  const status = pendingPolicyStatus(ledger.sim);
  if (!status) return null;
  approvePolicy(ledger.sim, itemIds);
  const policy = ledger.sim.policy[status];
  appendAudit(ledger, role, "policy.approve", "applied", `${status} circular approved: ${policy?.items.join(", ") ?? ""}`);
  return { status, policy };
}

export function hasPendingDiversion(sim: SimulationState): boolean {
  return sim.diversion !== null && sim.diversion.approvedAt === null;
}

/** Returns null when no bridging request is pending (API answers 409). */
export function applyApproveDiversion(ledger: Ledger, role: DemoRole): DiversionState | null {
  if (!hasPendingDiversion(ledger.sim)) return null;
  approveDiversion(ledger.sim);
  const diversion = ledger.sim.diversion;
  const plan = diversion?.plan.map((item) => `${item.name} ${item.kLday} kL/day`).join(", ") ?? "";
  appendAudit(ledger, role, "diversion.approve", "applied", `Bridging dispatched: ${plan}; ${diversion?.trucks ?? 0} trucks`);
  return diversion;
}

export function applyQuota(
  ledger: Ledger,
  role: DemoRole,
  quota: QuotaConfig,
  lockOnWatch: boolean | undefined,
): void {
  setCrisisQuota(ledger.sim, quota);
  if (lockOnWatch !== undefined) setLockOnWatch(ledger.sim, lockOnWatch);
  appendAudit(
    ledger,
    role,
    "quota.update",
    "applied",
    `Quota ${quota.motorcycle}/${quota.car}/${quota.commercial} L (motorcycle/car/commercial); lockOnWatch=${ledger.sim.cfg.lockOnWatch}`,
  );
}

export function applyEvaluateFrame(ledger: Ledger, role: DemoRole, frame: AnprFrameInput) {
  const { sim } = ledger;
  const decision = evaluateAnprFrame(frame, { active: sim.crisisMode.active, quota: sim.crisisMode.quota });
  const station = sim.cfg.posStation;
  const event: AnprEventRecord = {
    id: `ANPR-${String(ledger.revision).padStart(5, "0")}`,
    simHour: sim.t,
    station: station.spbuName,
    pump: station.pump,
    vehicleType: frame.vehicleType,
    plateToken: decision.plateToken,
    plateMasked: maskPlate(decision.normalizedPlate),
    allowed: decision.allowed,
    reason: decision.reason,
    dispenseLiters: decision.dispenseLiters,
    requiresManualReview: decision.requiresManualReview,
    mqttTopic: decision.mqttTopic,
  };
  ledger.anprEvents.push(event);
  cap(ledger.anprEvents, MAX_ANPR_EVENTS);

  if (!decision.allowed) {
    const spbu = sim.spbu.find((candidate) => candidate.name === station.spbuName);
    if (spbu) spbu.rejectedToday += 1;
    sim.totals.rejectedTx += 1;
    sim.totals.rejectedToday += 1;
    appendAudit(
      ledger,
      role,
      "pos.violation",
      "blocked",
      `${station.spbuName} Pump ${station.pump}; ${frame.vehicleType}; ${decision.reason}; ${event.plateMasked ?? "unreadable"} (${decision.plateToken ?? "no-token"})`,
    );
  }
  return { decision, event, crisisModeActive: sim.crisisMode.active };
}

export function applySubmitReport(
  ledger: Ledger,
  role: DemoRole,
  input: CitizenReportInput,
): CitizenReportRecord | undefined {
  addReport(ledger.sim, input);
  const created = ledger.sim.reports[ledger.sim.reports.length - 1];
  appendAudit(ledger, role, "report.submit", "applied", `${created?.id ?? "RPT"} ${input.type}: ${input.text}`);
  return created;
}
