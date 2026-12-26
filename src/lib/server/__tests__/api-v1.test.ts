import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as auditCsvRoute } from "@/app/api/v1/audit-logs.csv/route";
import { POST as resetRoute } from "@/app/api/v1/demo/reset/route";
import { GET as eventsRoute } from "@/app/api/v1/events/route";
import { GET as metaRoute } from "@/app/api/v1/meta/route";
import { POST as approveRoute } from "@/app/api/v1/pemda/approve/route";
import { POST as diversionRoute } from "@/app/api/v1/pertamina/diversion/route";
import { POST as quotaRoute } from "@/app/api/v1/pertamina/quota/route";
import { POST as posRoute } from "@/app/api/v1/pos/evaluate/route";
import { POST as reportRoute } from "@/app/api/v1/public/report/route";
import { POST as sceneRoute } from "@/app/api/v1/scene/route";
import { GET as sessionRoute } from "@/app/api/v1/session/route";
import { POST as roleRoute } from "@/app/api/v1/session/role/route";
import { GET as compareRoute } from "@/app/api/v1/simulation/compare/route";
import { GET as stateRoute } from "@/app/api/v1/state/route";
import { POST as stepRoute } from "@/app/api/v1/step/route";
import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { createScene } from "@/lib/engine/scenes";
import { computeImpactMetrics, metrics, runScenario, step } from "@/lib/engine/sim";
import { csvField } from "@/lib/audit-csv";
import { publish } from "../events";
import { createRepository, getRepository } from "../repository";
import type { DemoRole } from "@/lib/access";
import { decodeState, encodeState } from "@/lib/state-codec";
import { toJson } from "../serialize";

type Handler = (request: Request) => Response | Promise<Response>;

interface Envelope {
  success: boolean;
  data?: Record<string, unknown>;
  error?: { code: string; message: string };
}

const BASE = "http://localhost:3000";

function request(
  path: string,
  options: { method?: string; role?: DemoRole; cookie?: string; body?: unknown; rawBody?: string } = {},
): Request {
  const headers = new Headers();
  if (options.role) headers.set("X-Demo-Role", options.role);
  if (options.cookie) headers.set("Cookie", options.cookie);
  const hasBody = options.body !== undefined || options.rawBody !== undefined;
  if (hasBody) headers.set("Content-Type", "application/json");
  return new Request(`${BASE}${path}`, {
    method: options.method ?? (hasBody ? "POST" : "GET"),
    headers,
    body: options.rawBody ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
  });
}

async function call(
  handler: Handler,
  path: string,
  options: Parameters<typeof request>[1] = {},
): Promise<{ status: number; json: Envelope; response: Response }> {
  const response = await handler(request(path, options));
  const json = (await response.json()) as Envelope;
  return { status: response.status, json, response };
}

function data(result: { json: Envelope }): Record<string, unknown> {
  expect(result.json.success).toBe(true);
  return result.json.data ?? {};
}

function record(value: unknown): Record<string, unknown> {
  expect(typeof value).toBe("object");
  expect(value).not.toBeNull();
  return value as Record<string, unknown>;
}

const JERRYCAN_FRAME = {
  plateRaw: "p6104rw",
  vehicleType: "motorcycle",
  jerrycanDetected: true,
  modifiedTankDetected: false,
  officialExemptionLetter: false,
  ocrConfidence: 0.97,
  yoloConfidence: 0.93,
  litersUsedToday: 0,
  requestedLiters: 5,
} as const;

const MUTATIONS: {
  name: string;
  handler: Handler;
  path: string;
  body: unknown;
  allowed: DemoRole[];
}[] = [
  { name: "scene", handler: sceneRoute, path: "/api/v1/scene", body: { sceneId: "watch" }, allowed: ["PEMDA", "PERTAMINA"] },
  { name: "step", handler: stepRoute, path: "/api/v1/step", body: { ticks: 1 }, allowed: ["PEMDA", "PERTAMINA"] },
  { name: "pemda/approve", handler: approveRoute, path: "/api/v1/pemda/approve", body: {}, allowed: ["PEMDA"] },
  { name: "pertamina/diversion", handler: diversionRoute, path: "/api/v1/pertamina/diversion", body: {}, allowed: ["PERTAMINA"] },
  {
    name: "pertamina/quota",
    handler: quotaRoute,
    path: "/api/v1/pertamina/quota",
    body: { motorcycle: 4, car: 15, commercial: 50 },
    allowed: ["PERTAMINA"],
  },
  { name: "pos/evaluate", handler: posRoute, path: "/api/v1/pos/evaluate", body: JERRYCAN_FRAME, allowed: ["POS_OPERATOR"] },
  {
    name: "public/report",
    handler: reportRoute,
    path: "/api/v1/public/report",
    body: { type: "hoax", text: "All SPBUs closed" },
    allowed: ["PUBLIC", "PEMDA"],
  },
];

const ALL_ROLES: DemoRole[] = ["PEMDA", "PERTAMINA", "POS_OPERATOR", "PUBLIC", "ADMIN"];

function seedMetrics() {
  const sim = createScene("crisis", structuredClone(DEFAULT_CONFIG));
  if (!sim) throw new Error("crisis scene missing");
  return { sim, metrics: toJson(metrics(sim)) };
}

beforeEach(async () => {
  await resetRoute(request("/api/v1/demo/reset", { method: "POST", role: "ADMIN" }));
});

describe("GET /api/v1/meta and session", () => {
  it("returns calibrated Jember constants and the scene list", async () => {
    const meta = data(await call(metaRoute, "/api/v1/meta"));
    const constants = record(meta.constants);
    expect(constants.spbuCount).toBe(41);
    expect(constants.dailyDemandKL).toBe(650);
    expect(constants.bridgingReserveKLday).toBe(480);
    expect(meta.dataLabel).toBe("Simulated Telemetry Sandbox");
    expect(meta.seedScene).toBe("crisis");
    const scenes = meta.scenes as { id: string }[];
    expect(scenes.map((scene) => scene.id)).toEqual([
      "normal",
      "watch",
      "crisis",
      "anpr-block",
      "diversion",
      "response",
      "recovered",
    ]);
  });

  it("defaults to least-privilege PUBLIC and resolves header over cookie", async () => {
    expect(data(await call(sessionRoute, "/api/v1/session")).role).toBe("PUBLIC");
    expect(data(await call(sessionRoute, "/api/v1/session", { cookie: "sitanggap_role=PEMDA" })).role).toBe("PEMDA");
    const both = await call(sessionRoute, "/api/v1/session", { cookie: "sitanggap_role=PEMDA", role: "PERTAMINA" });
    expect(data(both).role).toBe("PERTAMINA");
    expect(both.response.headers.get("X-Demo-Role")).toBe("PERTAMINA");
    expect(data(await call(sessionRoute, "/api/v1/session", { cookie: "sitanggap_role=ROOT" })).role).toBe("PUBLIC");
  });

  it("switches role with an httpOnly cookie and rejects unknown roles", async () => {
    const result = await call(roleRoute, "/api/v1/session/role", { body: { role: "PERTAMINA" } });
    expect(result.status).toBe(200);
    expect(data(result).role).toBe("PERTAMINA");
    const cookie = result.response.headers.get("Set-Cookie") ?? "";
    expect(cookie).toContain("sitanggap_role=PERTAMINA");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).not.toContain("Secure");
    expect(result.response.headers.get("X-Demo-Role")).toBe("PERTAMINA");

    const session = await call(sessionRoute, "/api/v1/session", { cookie: cookie.split(";")[0] });
    expect(data(session).role).toBe("PERTAMINA");

    const bad = await call(roleRoute, "/api/v1/session/role", { body: { role: "ROOT" } });
    expect(bad.status).toBe(400);
    expect(bad.json.error?.code).toBe("VALIDATION_ERROR");
  });
});

describe("Role guard (403 FORBIDDEN_ROLE)", () => {
  for (const mutation of MUTATIONS) {
    const denied = ALL_ROLES.filter((role) => role !== "ADMIN" && !mutation.allowed.includes(role));
    it(`${mutation.name} rejects ${denied.join(", ")}`, async () => {
      const before = data(await call(stateRoute, "/api/v1/state"));
      for (const role of denied) {
        const result = await call(mutation.handler, mutation.path, { role, body: mutation.body });
        expect(result.status).toBe(403);
        expect(result.json.success).toBe(false);
        expect(result.json.error?.code).toBe("FORBIDDEN_ROLE");
        expect(result.json.data).toBeUndefined();
      }
      const after = data(await call(stateRoute, "/api/v1/state"));
      expect(after.revision).toBe(before.revision);
      expect(after.snapshot).toEqual(before.snapshot);

      const denials = getRepository()
        .read()
        .audit.filter((entry) => entry.outcome === "denied");
      expect(denials.map((entry) => entry.role)).toEqual(denied);
    });
  }

  it("treats requests without a role as PUBLIC", async () => {
    const result = await call(approveRoute, "/api/v1/pemda/approve", { body: {} });
    expect(result.status).toBe(403);
    expect(result.json.error?.message).toContain("PUBLIC");
  });

  it("lets ADMIN perform every guarded action", async () => {
    for (const mutation of MUTATIONS) {
      const result = await call(mutation.handler, mutation.path, { role: "ADMIN", body: mutation.body });
      expect([200, 201, 409]).toContain(result.status);
      expect(result.status).not.toBe(403);
    }
  });
});

describe("Validation", () => {
  it("rejects malformed JSON, unknown fields, and out-of-range values", async () => {
    const invalidJson = await call(stepRoute, "/api/v1/step", { role: "PEMDA", rawBody: "{ticks:" });
    expect(invalidJson.status).toBe(400);
    expect(invalidJson.json.error?.code).toBe("INVALID_JSON");

    for (const body of [{ ticks: 0 }, { ticks: 97 }, { ticks: 1.5 }, { ticks: 1, extra: true }]) {
      const result = await call(stepRoute, "/api/v1/step", { role: "PEMDA", body });
      expect(result.status).toBe(400);
      expect(result.json.error?.code).toBe("VALIDATION_ERROR");
    }

    const scene = await call(sceneRoute, "/api/v1/scene", { role: "PEMDA", body: { sceneId: "apocalypse" } });
    expect(scene.status).toBe(400);

    const quota = await call(quotaRoute, "/api/v1/pertamina/quota", {
      role: "PERTAMINA",
      body: { motorcycle: 0, car: 20, commercial: 60 },
    });
    expect(quota.status).toBe(400);

    const report = await call(reportRoute, "/api/v1/public/report", {
      role: "PUBLIC",
      body: { type: "hoax", text: "x".repeat(201) },
    });
    expect(report.status).toBe(400);

    const frame = await call(posRoute, "/api/v1/pos/evaluate", {
      role: "POS_OPERATOR",
      body: { ...JERRYCAN_FRAME, ocrConfidence: 2 },
    });
    expect(frame.status).toBe(400);
  });

  it("rejects bodies over 16 KiB", async () => {
    const result = await call(reportRoute, "/api/v1/public/report", {
      role: "PUBLIC",
      rawBody: JSON.stringify({ type: "hoax", text: "x".repeat(20_000) }),
    });
    expect(result.status).toBe(413);
    expect(result.json.error?.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("returns 409 when nothing is pending", async () => {
    const diversion = await call(diversionRoute, "/api/v1/pertamina/diversion", { role: "PERTAMINA", body: {} });
    expect(diversion.status).toBe(409);
    expect(diversion.json.error?.code).toBe("NO_PENDING_DIVERSION");

    await call(sceneRoute, "/api/v1/scene", { role: "PEMDA", body: { sceneId: "normal" } });
    const approve = await call(approveRoute, "/api/v1/pemda/approve", { role: "PEMDA", body: {} });
    expect(approve.status).toBe(409);
    expect(approve.json.error?.code).toBe("NO_PENDING_POLICY");
  });
});

describe("Deterministic state and metrics", () => {
  it("seeds the crisis Golden Seed identically to the engine scene", async () => {
    const state = data(await call(stateRoute, "/api/v1/state"));
    const { sim, metrics: expected } = seedMetrics();
    expect(state.metrics).toEqual(expected);
    expect(state.snapshot).toEqual(toJson(sim));
    expect(state.dataLabel).toBe("Simulated Telemetry Sandbox");

    const snapshot = record(state.snapshot);
    expect(snapshot.scene).toBe("crisis");
    expect(record(snapshot.region).status).toBe("CRISIS");
    expect(record(snapshot.crisisMode).active).toBe(true);
    expect((snapshot.spbu as unknown[]).length).toBe(41);
    expect(record(state.pending).policy).toBe("CRISIS");
    expect(record(state.slaCompliance)).toEqual({ onTime: 0, total: 0, pending: 1 });
    expect(record(state.stockOutlook).points).toHaveLength(49);
  });

  it("advances the simulation identically to the engine step function", async () => {
    const result = await call(stepRoute, "/api/v1/step", { role: "PEMDA", body: { ticks: 8 } });
    const { sim } = seedMetrics();
    for (let i = 0; i < 8; i++) step(sim);
    expect(data(result).t).toBe(sim.t);
    const state = data(await call(stateRoute, "/api/v1/state"));
    expect(state.metrics).toEqual(toJson(metrics(sim)));
  });

  it("loads preset scenes with lockOnWatch without mutating DEFAULT_CONFIG", async () => {
    const result = await call(sceneRoute, "/api/v1/scene", {
      role: "PERTAMINA",
      body: { sceneId: "watch", lockOnWatch: true },
    });
    expect(result.status).toBe(200);
    expect(data(result).scene).toBe("watch");
    expect(data(result).status).toBe("WATCH");
    expect(data(result).crisisModeActive).toBe(true);
    expect(DEFAULT_CONFIG.lockOnWatch).toBe(false);
  });

  it("returns the deterministic 14-day comparison from the engine", async () => {
    const compare = data(await call(compareRoute, "/api/v1/simulation/compare"));
    const baseline = metrics(runScenario(DEFAULT_CONFIG, { withSystem: false }));
    const v1 = metrics(runScenario({ ...DEFAULT_CONFIG, lockOnWatch: false }, { withSystem: true }));
    const v2 = metrics(runScenario({ ...DEFAULT_CONFIG, lockOnWatch: true }, { withSystem: true }));
    const scenarios = record(compare.scenarios);
    expect(record(scenarios.baseline).metrics).toEqual(toJson(baseline));
    expect(record(scenarios.v1CrisisLock).metrics).toEqual(toJson(v1));
    expect(record(scenarios.v2WatchLock).metrics).toEqual(toJson(v2));
    expect(compare.impactMetrics).toEqual(computeImpactMetrics(baseline, v2));
    expect(compare.impactMetricsV1).toEqual(computeImpactMetrics(baseline, v1));
    expect(record(scenarios.baseline).series).toHaveLength(14 * 24);
    expect(v2.spbuEverEmpty).toBeLessThanOrEqual(baseline.spbuEverEmpty);

    const again = data(await call(compareRoute, "/api/v1/simulation/compare"));
    expect(again).toEqual(compare);
  });
});

describe("Full multi-agency flow", () => {
  it("pemda -> pertamina -> pos -> public -> csv -> reset", async () => {
    const seedState = data(await call(stateRoute, "/api/v1/state"));

    // Pemda approves the CRISIS circular inside the 24h SLA.
    const approve = await call(approveRoute, "/api/v1/pemda/approve", {
      role: "PEMDA",
      body: { itemIds: ["wfh", "priority-lane", "supply-diversion"] },
    });
    expect(approve.status).toBe(200);
    const approved = data(approve);
    expect(approved.approvedStatus).toBe("CRISIS");
    expect(approved.revision).toBe(Number(seedState.revision) + 1);
    expect(record(approved.policy).items).toEqual(["wfh", "priority-lane", "pos-lock", "supply-diversion"]);
    expect(approved.pendingPolicy).toBeNull();
    expect(approved.pendingDiversion).toBe(true);
    const diversionRequest = record(approved.diversion);
    expect(diversionRequest.approvedAt).toBeNull();

    const secondApprove = await call(approveRoute, "/api/v1/pemda/approve", { role: "PEMDA", body: {} });
    expect(secondApprove.status).toBe(409);

    // Pertamina dispatches cross-terminal bridging and tightens quotas.
    const divert = await call(diversionRoute, "/api/v1/pertamina/diversion", { role: "PERTAMINA" });
    expect(divert.status).toBe(200);
    const diversion = record(data(divert).diversion);
    expect(diversion.approvedAt).not.toBeNull();
    const plan = diversion.plan as { terminalId: string; kLday: number }[];
    expect(plan.length).toBeGreaterThan(0);
    expect(plan.reduce((total, item) => total + item.kLday, 0)).toBeLessThanOrEqual(480);
    expect(data(divert).pendingDiversion).toBe(false);

    const quota = await call(quotaRoute, "/api/v1/pertamina/quota", {
      role: "PERTAMINA",
      body: { motorcycle: 4, car: 15, commercial: 50, lockOnWatch: true },
    });
    expect(quota.status).toBe(200);
    expect(data(quota).quota).toEqual({ motorcycle: 4, car: 15, commercial: 50 });
    expect(data(quota).lockOnWatch).toBe(true);
    expect(DEFAULT_CONFIG.lockOnWatch).toBe(false);

    // POS operator: jerrycan is blocked, a clean motorcycle gets the tightened quota.
    const blocked = await call(posRoute, "/api/v1/pos/evaluate", { role: "POS_OPERATOR", body: JERRYCAN_FRAME });
    expect(blocked.status).toBe(200);
    const blockedDecision = record(data(blocked).decision);
    expect(blockedDecision.allowed).toBe(false);
    expect(blockedDecision.reason).toBe("jerrycan-detected");
    expect(blockedDecision.mqttTopic).toBe("sitanggap/jbr/pos/violation-alert");
    const blockedEvent = record(data(blocked).event);
    expect(blockedEvent.plateMasked).toBe("P 6*** RW");
    expect(String(blockedEvent.plateToken)).toMatch(/^plt_[0-9a-f]{12}$/);
    expect(blockedEvent.station).toBe("SPBU Tawang Alun");

    const allowed = await call(posRoute, "/api/v1/pos/evaluate", {
      role: "POS_OPERATOR",
      body: { ...JERRYCAN_FRAME, plateRaw: "P 1234 AB", jerrycanDetected: false, litersUsedToday: 1 },
    });
    expect(record(data(allowed).event).id).toBe(`ANPR-${String(data(allowed).revision).padStart(5, "0")}`);
    const allowedDecision = record(data(allowed).decision);
    expect(allowedDecision.allowed).toBe(true);
    expect(allowedDecision.dispenseLiters).toBe(3);

    // Public citizen report.
    const report = await call(reportRoute, "/api/v1/public/report", {
      role: "PUBLIC",
      body: { type: "hoarding", text: "=cmd|' /C calc'!A0 jerrycans at Mastrip" },
    });
    expect(report.status).toBe(201);
    expect(record(data(report).report).id).toBe("RPT-001");

    const state = data(await call(stateRoute, "/api/v1/state"));
    const snapshot = record(state.snapshot);
    expect(record(snapshot.policy).CRISIS).not.toBeNull();
    expect(snapshot.wfhActive).toBe(true);
    expect((snapshot.reports as unknown[]).length).toBe(1);
    expect((state.anprEvents as unknown[]).length).toBe(2);
    expect(record(state.slaCompliance)).toEqual({ onTime: 1, total: 1, pending: 0 });
    expect(record(snapshot.totals).rejectedTx).toBe(
      Number(record(record(seedState.snapshot).totals).rejectedTx) + 1,
    );
    expect(JSON.stringify(state)).not.toMatch(/P ?6104 ?RW/i);

    // CSV audit export.
    const csvResponse = await auditCsvRoute();
    expect(csvResponse.headers.get("Content-Type")).toContain("text/csv");
    expect(csvResponse.headers.get("Content-Disposition")).toContain("attachment");
    const csv = await csvResponse.text();
    expect(csv.endsWith("\r\n")).toBe(true);
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe("record_type,ref,sim_hour,role,action,outcome,detail,recorded_at");
    const actions = lines.slice(1).map((line) => line.split(",")[4]);
    expect(actions).toEqual(
      expect.arrayContaining([
        "demo.reset",
        "policy.approve",
        "diversion.approve",
        "quota.update",
        "pos.violation",
        "report.submit",
        "sla.CRISIS",
        "sla.compliance",
      ]),
    );
    expect(csv).toContain("RPT-001 hoarding: =cmd|' /C calc'!A0 jerrycans at Mastrip");
    expect(csv).not.toMatch(/P ?6104 ?RW/i);
    expect(lines.at(-1)).toContain("1/1 on-time");
    expect(csv).toContain("sla,SLA-001,40.25,PEMDA,sla.WATCH,superseded,");
    expect(csv).toContain("sla,SLA-002,42.50,PEMDA,sla.CRISIS,on-time,");

    // Reset restores the deterministic Golden Seed.
    const reset = await call(resetRoute, "/api/v1/demo/reset", { method: "POST", role: "PUBLIC" });
    expect(reset.status).toBe(200);
    expect(data(reset).scene).toBe("crisis");
    const restored = data(await call(stateRoute, "/api/v1/state"));
    expect(restored.snapshot).toEqual(seedState.snapshot);
    expect(restored.metrics).toEqual(seedState.metrics);
    expect(restored.anprEvents).toEqual([]);
    expect(Number(restored.revision)).toBeGreaterThan(Number(seedState.revision));
    const restoredCsv = await (await auditCsvRoute()).text();
    expect(restoredCsv.trimEnd().split("\r\n").filter((line) => line.startsWith("audit,"))).toHaveLength(1);
  });
});

describe("GET /api/v1/events (SSE)", () => {
  it("streams named events to subscribers and cleans up on abort", async () => {
    const controller = new AbortController();
    const response = await eventsRoute(
      new Request(`${BASE}/api/v1/events`, { signal: controller.signal }),
    );
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    expect(response.headers.get("Cache-Control")).toContain("no-cache");
    const reader = response.body?.getReader();
    if (!reader) throw new Error("SSE body missing");
    const decoder = new TextDecoder();

    const hello = decoder.decode((await reader.read()).value);
    expect(hello).toContain("retry: 3000");

    await call(approveRoute, "/api/v1/pemda/approve", { role: "PEMDA", body: {} });
    const chunk = decoder.decode((await reader.read()).value);
    expect(chunk).toMatch(/^id: \d+\nevent: policy\.approved\ndata: \{.*\}\n\n$/);
    const payload = JSON.parse(chunk.split("data: ")[1] ?? "{}") as Record<string, unknown>;
    expect(payload.approvedStatus).toBe("CRISIS");

    await call(resetRoute, "/api/v1/demo/reset", { method: "POST" });
    expect(decoder.decode((await reader.read()).value)).toContain("event: demo.reset");

    controller.abort();
    expect((await reader.read()).done).toBe(true);
    expect(() => publish("sim.updated", { after: "abort" })).not.toThrow();
  });
});

describe("Persistence", () => {
  const dir = mkdtempSync(join(tmpdir(), "sitanggap-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("round-trips Infinity and Set values losslessly", () => {
    const { sim } = seedMetrics();
    const decoded = decodeState(encodeState({ sim, text: "Infinity" })) as { sim: typeof sim; text: string };
    expect(decoded.text).toBe("Infinity");
    expect(decoded.sim.everEmpty).toBeInstanceOf(Set);
    expect(decoded.sim.totals.minCoverHours).toBe(sim.totals.minCoverHours);
    expect(metrics(decoded.sim)).toEqual(metrics(sim));
    expect(toJson({ a: Infinity, b: new Set([3, 1]) })).toEqual({ a: null, b: [1, 3] });
  });

  it("writes the JSON state file atomically and reloads it in a new process", () => {
    const path = join(dir, "state.json");
    const first = createRepository({ mode: "file", path });
    expect(first.mode).toBe("file");
    first.mutate((state) => {
      step(state.sim);
      first.audit(state, "PEMDA", "sim.step", "applied", "test");
    });
    const onDisk = readFileSync(path, "utf8");
    expect(onDisk).toContain('"$set"');

    const second = createRepository({ mode: "file", path });
    expect(second.read().revision).toBe(1);
    expect(second.read().audit.map((entry) => entry.action)).toEqual(["sim.step"]);
    expect(metrics(second.read().sim)).toEqual(metrics(first.read().sim));
  });

  it("reseeds and keeps a backup when the state file is corrupt", () => {
    const path = join(dir, "corrupt.json");
    writeFileSync(path, "{not json");
    const repo = createRepository({ mode: "file", path });
    expect(repo.read().sim.scene).toBe("crisis");
    expect(readFileSync(`${path}.corrupt`, "utf8")).toBe("{not json");
  });

  it("uses in-memory isolation under Vitest", () => {
    expect(getRepository().mode).toBe("memory");
  });

  it("encodes CSV fields per RFC 4180", () => {
    expect(csvField("plain")).toBe("plain");
    expect(csvField('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvField("line\nbreak")).toBe('"line\nbreak"');
    expect(csvField("@SUM(A1)")).toBe("'@SUM(A1)");
  });
});

describe("Read-only hosting (Vercel)", () => {
  it("serves and mutates from memory when the state file cannot be written", () => {
    // A regular file as parent directory is unwritable on every OS, unlike "/proc" on Windows.
    const dir = mkdtempSync(join(tmpdir(), "sitanggap-readonly-"));
    const blocker = join(dir, "not-a-directory");
    writeFileSync(blocker, "");
    try {
      const repo = createRepository({ mode: "file", path: join(blocker, "state.json") });
      expect(repo.mode).toBe("memory");
      const before = repo.read().revision;
      repo.mutate((state) => {
        state.sim.t += 0;
      });
      expect(repo.read().revision).toBe(before + 1);
      expect(repo.reset("ADMIN").audit).toHaveLength(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
