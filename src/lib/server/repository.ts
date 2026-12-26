import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { z } from "zod";
import type { DemoRole } from "@/lib/access";
import { appendAudit, capLedger, resetLedger, seedLedger, type Ledger } from "@/lib/ledger";
import { decodeState, encodeState } from "@/lib/state-codec";

const SCHEMA_VERSION = 1;

export interface StoreState extends Ledger {
  schemaVersion: typeof SCHEMA_VERSION;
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

function seedState(): StoreState {
  return { schemaVersion: SCHEMA_VERSION, ...seedLedger() };
}

type AuditOutcome = Parameters<typeof appendAudit>[3];

interface Repository {
  /** `file` degrades to `memory` when the state file cannot be written (read-only host). */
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

  let writable = path !== null;

  function persist(): void {
    if (!path || !writable) return;
    try {
      mkdirSync(dirname(path), { recursive: true });
      const temp = `${path}.${process.pid}.${Date.now()}.tmp`;
      writeFileSync(temp, encodeState(state), { encoding: "utf8", mode: 0o600 });
      renameSync(temp, path);
      loadedMtimeMs = mtime(path);
    } catch {
      // Read-only filesystem (EROFS/EACCES): keep serving from memory instead of failing requests.
      writable = false;
    }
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
      try {
        renameSync(file, `${file}.corrupt`);
      } catch {
        writable = false;
      }
      state = seedState();
      persist();
    }
  }

  /** Picks up writes from another server process sharing the same state file. */
  function refresh(): void {
    if (path && writable && mtime(path) !== loadedMtimeMs) load(path);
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
    appendAudit(target, role, action, outcome, detail);
  }

  return {
    get mode() {
      return writable ? "file" : "memory";
    },
    read() {
      refresh();
      return state;
    },
    mutate(change) {
      refresh();
      state.revision += 1;
      const result = change(state);
      capLedger(state);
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
      state = { schemaVersion: SCHEMA_VERSION, ...resetLedger(state.revision, role) };
      persist();
      return state;
    },
  };
}

const REPO_KEY = Symbol.for("sitanggap.repository");

/**
 * Default state file. Serverless hosts (Vercel sets `VERCEL=1`) only allow writes
 * under the OS temp directory, so the file goes there instead of the project root.
 */
function defaultStatePath(): string {
  return process.env.VERCEL ? join(tmpdir(), "sitanggap-state.json") : ".sitanggap-state.json";
}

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
          path: process.env.SITANGGAP_STATE_PATH ?? defaultStatePath(),
        });
  return scope[REPO_KEY];
}
