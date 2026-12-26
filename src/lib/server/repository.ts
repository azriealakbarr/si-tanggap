import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { createScene } from "@/lib/engine/scenes";
import type { BlockReason, SimulationState, VehicleType } from "@/lib/engine/types";
import type { DemoRole } from "./roles";
import { decodeState, encodeState } from "./serialize";

export const SEED_SCENE = "crisis";
const SCHEMA_VERSION = 1;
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

export interface StoreState {
  schemaVersion: typeof SCHEMA_VERSION;
  revision: number;
  nextAuditSeq: number;
  sim: SimulationState;
  audit: AuditEntry[];
  anprEvents: AnprEventRecord[];
}

const StoredShapeSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  revision: z.number().int().nonnegative(),
  nextAuditSeq: z.number().int().positive(),
  sim: z
    .object({
      t: z.number(),
      tick: z.number().int(),
      spbu: z.array(z.object({ id: z.number() }).passthrough()).min(1),
      cfg: z.object({ seed: z.number(), tickHours: z.number() }).passthrough(),
      everEmpty: z.instanceof(Set),
    })
    .passthrough(),
  audit: z.array(z.object({ seq: z.number().int(), action: z.string() }).passthrough()),
  anprEvents: z.array(z.object({ id: z.string() }).passthrough()),
});

function seedSim(): SimulationState {
  const sim = createScene(SEED_SCENE, structuredClone(DEFAULT_CONFIG));
  if (!sim) throw new Error(`Seed scene "${SEED_SCENE}" is not defined`);
  return sim;
}

function seedState(): StoreState {
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    nextAuditSeq: 1,
    sim: seedSim(),
    audit: [],
    anprEvents: [],
  };
}

function cap<T>(items: T[], max: number): void {
  if (items.length > max) items.splice(0, items.length - max);
}

interface Repository {
  readonly mode: "memory" | "file";
  /** Current state. Treat as read-only; use `mutate` for changes. */
  read(): StoreState;
  /** Bumps `revision`, applies a change, and persists atomically. */
  mutate<T>(change: (state: StoreState) => T): T;
  audit(state: StoreState, role: DemoRole, action: string, outcome: AuditOutcome, detail: string): void;
  recordDenied(role: DemoRole, action: string, detail: string): void;
  reset(role: DemoRole): StoreState;
}

export function createRepository(options: { mode: "memory" } | { mode: "file"; path: string }): Repository {
  const path = options.mode === "file" ? resolve(options.path) : null;
  let state: StoreState;
  let loadedMtimeMs = -1;

  function mtime(file: string): number {
    try {
      return statSync(file).mtimeMs;
    } catch {
      return -1;
    }
  }

  function persist(): void {
    if (!path) return;
    mkdirSync(dirname(path), { recursive: true });
    const temp = `${path}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(temp, encodeState(state), { encoding: "utf8", mode: 0o600 });
    renameSync(temp, path);
    loadedMtimeMs = mtime(path);
  }

  function load(file: string): void {
    const current = mtime(file);
    if (current === -1) {
      state = seedState();
      persist();
      return;
    }
    try {
      const decoded = decodeState(readFileSync(file, "utf8"));
      if (!StoredShapeSchema.safeParse(decoded).success) throw new Error("Unexpected state shape");
      state = decoded as StoreState;
      loadedMtimeMs = current;
    } catch {
      renameSync(file, `${file}.corrupt`);
      state = seedState();
      persist();
    }
  }

  /** Picks up writes from another server process sharing the same state file. */
  function refresh(): void {
    if (path && mtime(path) !== loadedMtimeMs) load(path);
  }

  if (path) load(path);
  else state = seedState();

  function audit(
    target: StoreState,
    role: DemoRole,
    action: string,
    outcome: AuditOutcome,
    detail: string,
  ): void {
    target.audit.push({
      seq: target.nextAuditSeq++,
      recordedAt: new Date().toISOString(),
      simHour: target.sim.t,
      role,
      action,
      outcome,
      detail,
    });
    cap(target.audit, MAX_AUDIT);
  }

  return {
    mode: options.mode,
    read() {
      refresh();
      return state;
    },
    mutate(change) {
      refresh();
      state.revision += 1;
      const result = change(state);
      cap(state.anprEvents, MAX_ANPR_EVENTS);
      persist();
      return result;
    },
    audit,
    recordDenied(role, action, detail) {
      refresh();
      audit(state, role, action, "denied", detail);
      persist();
    },
    reset(role) {
      refresh();
      const revision = state.revision + 1;
      state = seedState();
      state.revision = revision;
      audit(state, role, "demo.reset", "applied", `Golden seed restored to "${SEED_SCENE}" scene`);
      persist();
      return state;
    },
  };
}

const REPO_KEY = Symbol.for("sitanggap.repository");

/**
 * Process-wide repository. `SITANGGAP_DATA_MODE=memory` (set by Vitest) keeps state
 * in memory only; otherwise state persists to `SITANGGAP_STATE_PATH`.
 */
export function getRepository(): Repository {
  const scope = globalThis as typeof globalThis & { [REPO_KEY]?: Repository };
  scope[REPO_KEY] ??=
    process.env.SITANGGAP_DATA_MODE === "memory"
      ? createRepository({ mode: "memory" })
      : createRepository({
          mode: "file",
          path: process.env.SITANGGAP_STATE_PATH ?? ".sitanggap-state.json",
        });
  return scope[REPO_KEY];
}
