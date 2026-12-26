"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { z } from "zod";
import {
  canRun,
  DEMO_ROLES,
  forbiddenMessage,
  permittedRoles,
  type CommandAction,
  type DemoRole,
} from "@/lib/access";
import { auditCsv } from "@/lib/audit-csv";
import { toFrameVerdict, type FrameVerdict } from "@/lib/engine/anpr-presets";
import type {
  AnprFrameInput,
  BlockReason,
  CitizenReportInput,
  CitizenReportRecord,
  QuotaConfig,
  SimulationState,
} from "@/lib/engine/types";
import {
  appendAudit,
  applyApproveDiversion,
  applyApprovePolicy,
  applyEvaluateFrame,
  applyLoadScene,
  applyQuota,
  applyStep,
  applySubmitReport,
  capLedger,
  resetLedger,
  seedLedger,
  type AnprEventRecord,
  type Ledger,
} from "@/lib/ledger";
import { decodeState, encodeState } from "@/lib/state-codec";

/**
 * Unified client store for the five Area Application workspaces.
 *
 * - `api` (default): reads `GET /api/v1/state?encoding=tagged`, sends commands to
 *   `/api/v1/*` with the per-tab `X-Demo-Role` header, and listens to
 *   `EventSource("/api/v1/events")` so every open tab refetches on each revision.
 * - `mock` (`NEXT_PUBLIC_DATA_MODE=mock`, or the offline fallback after an API
 *   error): runs the same ledger commands in the browser, persists to
 *   `localStorage`, and syncs other tabs through the `storage` event.
 */

type DataMode = "api" | "mock";

const CONFIGURED_MODE: DataMode = process.env.NEXT_PUBLIC_DATA_MODE === "mock" ? "mock" : "api";

const ROLE_STORAGE_KEY = "sitanggap.role";
const MOCK_STORAGE_KEY = "sitanggap.mock-ledger.v2";
const AUDIT_CSV_PATH = "/api/v1/audit-logs.csv";
const AUDIT_CSV_FILENAME = "sitanggap-audit-log.csv";
const SSE_EVENT_TYPES = [
  "sim.updated",
  "policy.approved",
  "diversion.approved",
  "pos.evaluated",
  "report.submitted",
  "demo.reset",
] as const;

type StoreStatus = "loading" | "ready" | "error";
/** `local` means mock mode: no server stream, tabs sync through localStorage. */
type LiveLink = "connecting" | "live" | "reconnecting" | "local";
type StoreAction = CommandAction | "demo.reset";

interface LiveSnapshot {
  revision: number;
  sim: SimulationState;
  anprEvents: AnprEventRecord[];
}

type CommandResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; message: string };

interface StoreNotice {
  id: number;
  kind: "forbidden" | "error";
  /** Command that failed; null for refresh or export failures. */
  action: StoreAction | null;
  role: DemoRole;
  message: string;
  /** Roles that may run the action (forbidden notices only). */
  permitted: DemoRole[];
}

interface SyncEvent {
  /** SSE event type (`policy.approved`, ...) or `storage.sync` in mock mode. */
  type: string;
  revision: number;
  at: number;
}

interface StoreCommands {
  loadScene: (sceneId: string) => Promise<CommandResult<unknown>>;
  step: (ticks: number) => Promise<CommandResult<unknown>>;
  approvePolicy: (itemIds: string[]) => Promise<CommandResult<unknown>>;
  approveDiversion: () => Promise<CommandResult<unknown>>;
  updateQuota: (quota: QuotaConfig, lockOnWatch?: boolean) => Promise<CommandResult<unknown>>;
  evaluateFrame: (frame: AnprFrameInput) => Promise<CommandResult<FrameVerdict>>;
  submitReport: (input: CitizenReportInput) => Promise<CommandResult<CitizenReportRecord>>;
  reset: () => Promise<CommandResult<unknown>>;
}

interface StoreValue {
  configuredMode: DataMode;
  /** Effective mode; `api` drops to `mock` only when the operator picks the offline fallback. */
  mode: DataMode;
  status: StoreStatus;
  error: string | null;
  link: LiveLink;
  snapshot: LiveSnapshot | null;
  role: DemoRole;
  setRole: (role: DemoRole) => void;
  pending: StoreAction | null;
  lastSync: SyncEvent | null;
  notice: StoreNotice | null;
  dismissNotice: () => void;
  /** One-click role switch from a 403 notice; re-runs the denied command with the new role. */
  switchRoleAndRetry: (role: DemoRole) => void;
  commands: StoreCommands;
  exportAuditCsv: () => Promise<void>;
  retry: () => void;
  switchToOfflineSandbox: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside <StoreProvider>");
  return value;
}

/* ---------- transport parsing ---------- */

const SimulationStateSchema = z.custom<SimulationState>(
  (value) =>
    typeof value === "object" &&
    value !== null &&
    "spbu" in value &&
    Array.isArray(value.spbu) &&
    "everEmpty" in value &&
    value.everEmpty instanceof Set,
  { message: "Malformed engine snapshot" },
);

const AnprEventsSchema = z.custom<AnprEventRecord[]>((value) => Array.isArray(value));

const TaggedStateSchema = z.object({
  success: z.literal(true),
  data: z.object({
    revision: z.number().int(),
    snapshot: SimulationStateSchema,
    anprEvents: AnprEventsSchema,
  }),
});

const MockLedgerSchema = z.object({
  revision: z.number().int(),
  nextAuditSeq: z.number().int(),
  sim: SimulationStateSchema,
  audit: z.custom<Ledger["audit"]>((value) => Array.isArray(value)),
  anprEvents: AnprEventsSchema,
});

const ErrorEnvelopeSchema = z.object({
  success: z.literal(false),
  error: z.object({ code: z.string(), message: z.string() }),
});

const SuccessEnvelopeSchema = z.object({ success: z.literal(true), data: z.unknown() });

const BLOCK_REASONS = [
  "ok",
  "exemption-approved",
  "jerrycan-detected",
  "modified-tank-detected",
  "daily-quota-exhausted",
  "invalid-plate",
  "unknown-vehicle",
] as const satisfies readonly BlockReason[];

const FrameVerdictSchema = z.object({
  allowed: z.boolean(),
  reason: z.enum(BLOCK_REASONS),
  maxLiters: z.number().nullable(),
  dispenseLiters: z.number().nullable().transform((value) => value ?? 0),
  normalizedPlate: z.string().nullable(),
  plateToken: z.string().nullable(),
  requiresManualReview: z.boolean(),
  mqttTopic: z.string(),
});

const EvaluateResponseSchema = z.object({ decision: FrameVerdictSchema });

const ReportResponseSchema = z.object({
  report: z.object({
    id: z.string(),
    t: z.number(),
    type: z.enum(["hoarding", "hoax"]),
    text: z.string(),
    clarifiedAt: z.number().nullable(),
  }),
});

const RevisionSchema = z.object({ revision: z.number().int() });

function decodeMockLedger(text: string | null): Ledger | null {
  if (!text) return null;
  try {
    const parsed = MockLedgerSchema.safeParse(decodeState(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function toSnapshot(ledger: Pick<Ledger, "revision" | "sim" | "anprEvents">): LiveSnapshot {
  return { revision: ledger.revision, sim: ledger.sim, anprEvents: ledger.anprEvents };
}

function isDemoRole(value: unknown): value is DemoRole {
  return typeof value === "string" && (DEMO_ROLES as readonly string[]).includes(value);
}

function readStoredRole(): DemoRole | null {
  try {
    const stored = window.sessionStorage.getItem(ROLE_STORAGE_KEY);
    return isDemoRole(stored) ? stored : null;
  } catch {
    return null;
  }
}

function forbidden<T>(role: DemoRole, action: CommandAction): CommandResult<T> {
  return { ok: false, status: 403, code: "FORBIDDEN_ROLE", message: forbiddenMessage(role, action) };
}

function conflict<T>(code: string, message: string): CommandResult<T> {
  return { ok: false, status: 409, code, message };
}

function downloadText(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/* ---------- provider ---------- */

export function StoreProvider({
  defaultRole,
  children,
}: {
  /** Role used when this tab has no stored role yet (the route's natural operator). */
  defaultRole: DemoRole;
  children: ReactNode;
}) {
  const [mode, setMode] = useState<DataMode>(CONFIGURED_MODE);
  const [status, setStatus] = useState<StoreStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<LiveLink>(CONFIGURED_MODE === "api" ? "connecting" : "local");
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [role, setRoleState] = useState<DemoRole>(defaultRole);
  const [pending, setPending] = useState<StoreAction | null>(null);
  const [lastSync, setLastSync] = useState<SyncEvent | null>(null);
  const [notice, setNotice] = useState<StoreNotice | null>(null);
  const [attempt, setAttempt] = useState(0);

  const roleRef = useRef<DemoRole>(defaultRole);
  const revisionRef = useRef<number | null>(null);
  const mockLedger = useRef<Ledger | null>(null);
  const retryRef = useRef<(() => Promise<unknown>) | null>(null);
  const noticeSeq = useRef(0);
  const refreshState = useRef<{ inflight: boolean; again: boolean }>({ inflight: false, again: false });

  const applySnapshot = useCallback((next: LiveSnapshot) => {
    revisionRef.current = next.revision;
    setSnapshot(next);
    setStatus("ready");
    setError(null);
  }, []);

  /* ----- role ----- */

  useEffect(() => {
    const stored = readStoredRole();
    if (stored && stored !== roleRef.current) {
      roleRef.current = stored;
      setRoleState(stored);
    }
    if (!stored) {
      // Pin the opening role to this tab so navigation keeps the same operator.
      try {
        window.sessionStorage.setItem(ROLE_STORAGE_KEY, roleRef.current);
      } catch {
        // Best effort.
      }
    }
  }, []);

  const setRole = useCallback(
    (next: DemoRole) => {
      roleRef.current = next;
      setRoleState(next);
      setNotice((current) => (current?.kind === "forbidden" ? null : current));
      try {
        window.sessionStorage.setItem(ROLE_STORAGE_KEY, next);
      } catch {
        // Per-tab role persistence is best effort.
      }
      if (mode === "api") {
        // Keeps the httpOnly session cookie aligned; every command still sends X-Demo-Role.
        void fetch("/api/v1/session/role", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: next }),
        }).catch(() => undefined);
      }
    },
    [mode],
  );

  /* ----- api mode: state fetch + SSE ----- */

  const refresh = useCallback(async () => {
    const gate = refreshState.current;
    if (gate.inflight) {
      gate.again = true;
      return;
    }
    gate.inflight = true;
    try {
      do {
        gate.again = false;
        const response = await fetch("/api/v1/state?encoding=tagged", { cache: "no-store" });
        if (!response.ok) throw new Error(`GET /api/v1/state answered HTTP ${response.status}`);
        const parsed = TaggedStateSchema.safeParse(decodeState(await response.text()));
        if (!parsed.success) throw new Error("GET /api/v1/state returned an unexpected payload");
        const { revision, snapshot: sim, anprEvents } = parsed.data.data;
        if (revision !== revisionRef.current) applySnapshot({ revision, sim, anprEvents });
        else setStatus("ready");
      } while (gate.again);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "State request failed";
      if (revisionRef.current === null) {
        setStatus("error");
        setError(message);
      } else {
        setNotice({
          id: ++noticeSeq.current,
          kind: "error",
          action: null,
          role: roleRef.current,
          message: `Live state refresh failed: ${message}`,
          permitted: [],
        });
      }
    } finally {
      gate.inflight = false;
    }
  }, [applySnapshot]);

  useEffect(() => {
    if (mode !== "api") return;
    setStatus((current) => (current === "error" ? "loading" : current));
    void refresh();

    if (typeof EventSource === "undefined") {
      setLink("reconnecting");
      return;
    }
    const source = new EventSource("/api/v1/events");
    setLink("connecting");
    source.onopen = () => {
      setLink("live");
      // Catch up on anything broadcast while the stream was down.
      void refresh();
    };
    source.onerror = () => setLink("reconnecting");

    const onEvent = (event: MessageEvent<string>) => {
      let revision = -1;
      try {
        const parsed = RevisionSchema.safeParse(JSON.parse(event.data));
        if (parsed.success) revision = parsed.data.revision;
      } catch {
        // Malformed payloads still trigger a refetch below.
      }
      setLastSync({ type: event.type, revision, at: Date.now() });
      if (revision === -1 || revision !== revisionRef.current) void refresh();
    };
    for (const type of SSE_EVENT_TYPES) source.addEventListener(type, onEvent);
    return () => source.close();
  }, [mode, refresh, attempt]);

  /* ----- mock mode: local ledger + cross-tab storage sync ----- */

  const persistMock = useCallback(
    (ledger: Ledger) => {
      const text = encodeState(ledger);
      try {
        window.localStorage.setItem(MOCK_STORAGE_KEY, text);
      } catch {
        // Quota or private mode: the in-tab sandbox still works.
      }
      // Re-decode so subscribers receive fresh object identities after in-place engine mutations.
      const copy = decodeMockLedger(text);
      if (copy) applySnapshot(toSnapshot(copy));
    },
    [applySnapshot],
  );

  useEffect(() => {
    if (mode !== "mock") return;
    setLink("local");
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(MOCK_STORAGE_KEY);
    } catch {
      stored = null;
    }
    const ledger = decodeMockLedger(stored) ?? seedLedger();
    mockLedger.current = ledger;
    persistMock(ledger);

    const onStorage = (event: StorageEvent) => {
      if (event.key !== MOCK_STORAGE_KEY) return;
      const next = decodeMockLedger(event.newValue);
      if (!next) return;
      mockLedger.current = next;
      applySnapshot(toSnapshot(decodeMockLedger(event.newValue) ?? next));
      setLastSync({ type: "storage.sync", revision: next.revision, at: Date.now() });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [mode, persistMock, applySnapshot]);

  /* ----- command plumbing ----- */

  const finish = useCallback(
    <T,>(action: StoreAction, result: CommandResult<T>, rerun: () => Promise<unknown>): CommandResult<T> => {
      if (result.ok) {
        setNotice(null);
        retryRef.current = null;
        return result;
      }
      const isForbidden = result.status === 403 && action !== "demo.reset";
      retryRef.current = isForbidden ? rerun : null;
      setNotice({
        id: ++noticeSeq.current,
        kind: isForbidden ? "forbidden" : "error",
        action,
        role: roleRef.current,
        message: `${result.status > 0 ? `${result.status} ${result.code}: ` : ""}${result.message}`,
        permitted: isForbidden ? permittedRoles(action) : [],
      });
      return result;
    },
    [],
  );

  const apiCall = useCallback(
    async <T,>(path: string, body: unknown, pick: (data: unknown) => T): Promise<CommandResult<T>> => {
      let response: Response;
      try {
        response = await fetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Demo-Role": roleRef.current },
          body: JSON.stringify(body ?? {}),
        });
      } catch {
        return { ok: false, status: 0, code: "NETWORK_ERROR", message: "SI-TANGGAP API is unreachable" };
      }
      const json: unknown = await response.json().catch(() => null);
      const failure = ErrorEnvelopeSchema.safeParse(json);
      if (!response.ok || failure.success) {
        return {
          ok: false,
          status: response.status,
          code: failure.success ? failure.data.error.code : "HTTP_ERROR",
          message: failure.success ? failure.data.error.message : `Request failed (HTTP ${response.status})`,
        };
      }
      void refresh();
      const success = SuccessEnvelopeSchema.safeParse(json);
      try {
        if (!success.success) throw new Error("envelope");
        return { ok: true, data: pick(success.data.data) };
      } catch {
        return { ok: false, status: response.status, code: "BAD_RESPONSE", message: "Unexpected API response shape" };
      }
    },
    [refresh],
  );

  /** Runs a ledger command locally with the same role guard and audit trail as the API. */
  const mockCall = useCallback(
    <T,>(action: StoreAction, apply: (ledger: Ledger, role: DemoRole) => CommandResult<T>): CommandResult<T> => {
      const ledger = mockLedger.current;
      if (!ledger) return { ok: false, status: 503, code: "NOT_READY", message: "Offline sandbox is loading" };
      const actor = roleRef.current;
      if (action !== "demo.reset" && !canRun(actor, action)) {
        appendAudit(ledger, actor, action, "denied", `Requires ${permittedRoles(action).join(", ")}`);
        persistMock(ledger);
        return forbidden(actor, action);
      }
      if (action === "demo.reset") {
        const next = resetLedger(ledger.revision, actor);
        mockLedger.current = next;
        persistMock(next);
        return apply(next, actor);
      }
      ledger.revision += 1;
      const result = apply(ledger, actor);
      if (!result.ok) {
        ledger.revision -= 1;
        return result;
      }
      capLedger(ledger);
      persistMock(ledger);
      return result;
    },
    [persistMock],
  );

  const execute = useCallback(
    async <T,>(
      action: StoreAction,
      api: () => Promise<CommandResult<T>>,
      mock: (ledger: Ledger, role: DemoRole) => CommandResult<T>,
    ): Promise<CommandResult<T>> => {
      const rerun = async (): Promise<CommandResult<T>> => {
        setPending(action);
        try {
          const result = mode === "api" ? await api() : mockCall(action, mock);
          return finish(action, result, rerun);
        } finally {
          setPending(null);
        }
      };
      return rerun();
    },
    [mode, mockCall, finish],
  );

  const commands = useMemo<StoreCommands>(() => {
    const ignore = (): unknown => null;
    return {
      loadScene: (sceneId) =>
        execute(
          "scene.load",
          () => apiCall("/api/v1/scene", { sceneId }, ignore),
          (ledger, role) => {
            applyLoadScene(ledger, role, sceneId, undefined);
            return { ok: true, data: null };
          },
        ),
      step: (ticks) =>
        execute(
          "sim.step",
          () => apiCall("/api/v1/step", { ticks }, ignore),
          (ledger, role) => {
            applyStep(ledger, role, ticks);
            return { ok: true, data: null };
          },
        ),
      approvePolicy: (itemIds) =>
        execute(
          "policy.approve",
          () => apiCall("/api/v1/pemda/approve", { itemIds }, ignore),
          (ledger, role) =>
            applyApprovePolicy(ledger, role, itemIds)
              ? { ok: true, data: null }
              : conflict("NO_PENDING_POLICY", "No WATCH or CRISIS circular is awaiting approval"),
        ),
      approveDiversion: () =>
        execute(
          "diversion.approve",
          () => apiCall("/api/v1/pertamina/diversion", {}, ignore),
          (ledger, role) =>
            applyApproveDiversion(ledger, role)
              ? { ok: true, data: null }
              : conflict("NO_PENDING_DIVERSION", "No cross-terminal bridging request is awaiting dispatch"),
        ),
      updateQuota: (quota, lockOnWatch) =>
        execute(
          "quota.update",
          () => apiCall("/api/v1/pertamina/quota", { ...quota, lockOnWatch }, ignore),
          (ledger, role) => {
            applyQuota(ledger, role, quota, lockOnWatch);
            return { ok: true, data: null };
          },
        ),
      evaluateFrame: (frame) =>
        execute(
          "pos.evaluate",
          () => apiCall("/api/v1/pos/evaluate", frame, (data) => EvaluateResponseSchema.parse(data).decision),
          (ledger, role) => ({ ok: true, data: toFrameVerdict(applyEvaluateFrame(ledger, role, frame).decision) }),
        ),
      submitReport: (input) =>
        execute(
          "report.submit",
          () => apiCall("/api/v1/public/report", input, (data) => ReportResponseSchema.parse(data).report),
          (ledger, role) => {
            const report = applySubmitReport(ledger, role, input);
            return report
              ? { ok: true, data: report }
              : { ok: false, status: 400, code: "VALIDATION_ERROR", message: "Report rejected" };
          },
        ),
      reset: () =>
        execute(
          "demo.reset",
          () => apiCall("/api/v1/demo/reset", {}, ignore),
          () => ({ ok: true, data: null }),
        ),
    };
  }, [execute, apiCall]);

  const exportAuditCsv = useCallback(async () => {
    if (mode === "mock") {
      const ledger = mockLedger.current;
      if (ledger) downloadText(AUDIT_CSV_FILENAME, auditCsv(ledger));
      return;
    }
    try {
      const response = await fetch(AUDIT_CSV_PATH, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      downloadText(AUDIT_CSV_FILENAME, await response.text());
    } catch (cause) {
      setNotice({
        id: ++noticeSeq.current,
        kind: "error",
        action: null,
        role: roleRef.current,
        message: `Audit CSV export failed (${cause instanceof Error ? cause.message : "network"})`,
        permitted: [],
      });
    }
  }, [mode]);

  const switchRoleAndRetry = useCallback(
    (next: DemoRole) => {
      const rerun = retryRef.current;
      setRole(next);
      if (rerun) void rerun();
    },
    [setRole],
  );

  const value = useMemo<StoreValue>(
    () => ({
      configuredMode: CONFIGURED_MODE,
      mode,
      status,
      error,
      link,
      snapshot,
      role,
      setRole,
      pending,
      lastSync,
      notice,
      dismissNotice: () => setNotice(null),
      switchRoleAndRetry,
      commands,
      exportAuditCsv,
      retry: () => {
        setStatus("loading");
        setError(null);
        setAttempt((n) => n + 1);
      },
      switchToOfflineSandbox: () => {
        setNotice(null);
        setStatus("loading");
        setMode("mock");
      },
    }),
    [mode, status, error, link, snapshot, role, setRole, pending, lastSync, notice, switchRoleAndRetry, commands, exportAuditCsv],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
