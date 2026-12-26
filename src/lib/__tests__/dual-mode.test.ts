import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as resetRoute } from "@/app/api/v1/demo/reset/route";
import { POST as approveRoute } from "@/app/api/v1/pemda/approve/route";
import { POST as diversionRoute } from "@/app/api/v1/pertamina/diversion/route";
import { POST as quotaRoute } from "@/app/api/v1/pertamina/quota/route";
import { POST as posRoute } from "@/app/api/v1/pos/evaluate/route";
import { POST as reportRoute } from "@/app/api/v1/public/report/route";
import { GET as stateRoute } from "@/app/api/v1/state/route";
import { COMMAND_ROLES, DEMO_ROLES, canRun, forbiddenMessage, permittedRoles } from "@/lib/access";
import { auditCsv } from "@/lib/audit-csv";
import { ANPR_PRESETS } from "@/lib/engine/anpr-presets";
import { createScene } from "@/lib/engine/scenes";
import { projectNormalAt } from "@/lib/engine/public";
import { sha256Hex } from "@/lib/engine/sha256";
import { pseudonymizePlate } from "@/lib/engine/pos";
import {
  applyApproveDiversion,
  applyApprovePolicy,
  applyEvaluateFrame,
  applyQuota,
  applySubmitReport,
  resetLedger,
  seedLedger,
} from "@/lib/ledger";
import { getRepository } from "@/lib/server/repository";
import { decodeState, encodeState } from "@/lib/state-codec";

const BASE = "http://localhost:3000";

function post(path: string, role: string, body: unknown = {}): Request {
  return new Request(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Demo-Role": role },
    body: JSON.stringify(body),
  });
}

const JERRYCAN = ANPR_PRESETS[0]?.frame;
if (!JERRYCAN) throw new Error("ANPR preset missing");

beforeEach(async () => {
  await resetRoute(post("/api/v1/demo/reset", "ADMIN"));
});

describe("Browser-safe SHA-256 (UU PDP pseudonyms)", () => {
  it("matches node:crypto for ASCII, UTF-8 and multi-block inputs", () => {
    const inputs = ["", "abc", "sitanggap-jember-2026:P 6104 RW", "Jember · Tawang Alun", "x".repeat(200)];
    for (const input of inputs) {
      expect(sha256Hex(input)).toBe(createHash("sha256").update(input).digest("hex"));
    }
  });

  it("keeps the published plate token format", () => {
    expect(pseudonymizePlate("P 6104 RW")).toMatch(/^plt_[0-9a-f]{12}$/);
  });
});

describe("Shared role guard (api and mock)", () => {
  it("allows ADMIN everywhere and mirrors docs/09-API-CONTRACT.md", () => {
    for (const action of Object.keys(COMMAND_ROLES) as (keyof typeof COMMAND_ROLES)[]) {
      expect(canRun("ADMIN", action)).toBe(true);
      expect(permittedRoles(action).at(-1)).toBe("ADMIN");
    }
    expect(COMMAND_ROLES["policy.approve"]).toEqual(["PEMDA"]);
    expect(COMMAND_ROLES["diversion.approve"]).toEqual(["PERTAMINA"]);
    expect(COMMAND_ROLES["pos.evaluate"]).toEqual(["POS_OPERATOR"]);
    expect(canRun("PERTAMINA", "policy.approve")).toBe(false);
  });

  it("returns the same 403 message the API sends", async () => {
    const response = await approveRoute(post("/api/v1/pemda/approve", "PERTAMINA"));
    expect(response.status).toBe(403);
    const json = (await response.json()) as { error: { code: string; message: string } };
    expect(json.error.code).toBe("FORBIDDEN_ROLE");
    expect(json.error.message).toBe(forbiddenMessage("PERTAMINA", "policy.approve"));
    expect(DEMO_ROLES).toContain("ADMIN");
  });
});

describe("GET /api/v1/state?encoding=tagged", () => {
  it("round-trips the engine snapshot losslessly (Infinity and Set)", async () => {
    const response = stateRoute(new Request(`${BASE}/api/v1/state?encoding=tagged`));
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const decoded = decodeState(await response.text()) as {
      success: boolean;
      data: { revision: number; snapshot: unknown; anprEvents: unknown[] };
    };
    const state = getRepository().read();
    expect(decoded.success).toBe(true);
    expect(decoded.data.revision).toBe(state.revision);
    expect(encodeState(decoded.data.snapshot)).toBe(encodeState(state.sim));
    expect((decoded.data.snapshot as { everEmpty: unknown }).everEmpty).toBeInstanceOf(Set);
  });

  it("keeps the plain JSON contract without the query", async () => {
    const json = (await stateRoute(new Request(`${BASE}/api/v1/state`)).json()) as {
      data: { metrics: unknown; slaCompliance: unknown };
    };
    expect(json.data.metrics).toBeDefined();
    expect(json.data.slaCompliance).toBeDefined();
  });
});

describe("Offline mock ledger parity with /api/v1/*", () => {
  it("produces the same engine state and audit trail as the API for the Golden Demo flow", async () => {
    const quota = { motorcycle: 5, car: 20, commercial: 60 };
    const report = { type: "hoax", text: "All SPBUs in Jember are closed" } as const;

    await approveRoute(post("/api/v1/pemda/approve", "PEMDA", { itemIds: ["wfh", "priority-lane", "supply-diversion"] }));
    await diversionRoute(post("/api/v1/pertamina/diversion", "PERTAMINA"));
    await quotaRoute(post("/api/v1/pertamina/quota", "PERTAMINA", { ...quota, lockOnWatch: true }));
    await posRoute(post("/api/v1/pos/evaluate", "POS_OPERATOR", JERRYCAN));
    await reportRoute(post("/api/v1/public/report", "PUBLIC", report));
    const server = getRepository().read();

    const local = resetLedger(seedLedger().revision, "ADMIN");
    const bump = () => {
      local.revision += 1;
    };
    bump();
    expect(applyApprovePolicy(local, "PEMDA", ["wfh", "priority-lane", "supply-diversion"])?.status).toBe("CRISIS");
    bump();
    expect(applyApproveDiversion(local, "PERTAMINA")).not.toBeNull();
    bump();
    applyQuota(local, "PERTAMINA", quota, true);
    bump();
    expect(applyEvaluateFrame(local, "POS_OPERATOR", JERRYCAN).decision.reason).toBe("jerrycan-detected");
    bump();
    expect(applySubmitReport(local, "PUBLIC", report)?.id).toBe("RPT-001");

    expect(encodeState(local.sim)).toBe(encodeState(server.sim));
    const withoutId = (events: typeof local.anprEvents) =>
      events.map((event) => Object.fromEntries(Object.entries(event).filter(([key]) => key !== "id")));
    expect(withoutId(local.anprEvents)).toEqual(withoutId(server.anprEvents));
    expect(local.audit.map((entry) => [entry.action, entry.outcome, entry.detail])).toEqual(
      server.audit.map((entry) => [entry.action, entry.outcome, entry.detail]),
    );
    const strip = (csv: string) => csv.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, "TS");
    expect(strip(auditCsv(local))).toBe(strip(auditCsv(server)));
  });

  it("applies lockOnWatch through the engine policy toggle", () => {
    const local = seedLedger();
    applyQuota(local, "PERTAMINA", { motorcycle: 5, car: 20, commercial: 60 }, true);
    expect(local.sim.cfg.lockOnWatch).toBe(true);
    expect(local.sim.log.some((entry) => entry.text.includes("Lock on WATCH (v2) enabled"))).toBe(true);
  });
});

describe("Public recovery projection", () => {
  it("is deterministic, does not mutate live state, and reports NORMAL immediately", () => {
    const crisis = createScene("crisis");
    const normal = createScene("normal");
    if (!crisis || !normal) throw new Error("scenes missing");
    const before = encodeState(crisis);
    const first = projectNormalAt(crisis);
    expect(first).toBe(projectNormalAt(crisis));
    expect(encodeState(crisis)).toBe(before);
    if (first !== null) expect(first).toBeGreaterThan(crisis.t);
    expect(projectNormalAt(normal)).toBe(normal.t);
  });
});
