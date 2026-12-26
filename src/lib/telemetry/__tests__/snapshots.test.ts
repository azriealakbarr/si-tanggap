import { describe, expect, it } from "vitest";
import { SCENE_LIST } from "@/lib/engine/scenes";
import { buildLandingComparison, buildSceneSnapshots } from "../snapshots";

describe("scene snapshots", () => {
  const snapshots = buildSceneSnapshots();

  it("covers every preset scene in order", () => {
    expect(snapshots.map((s) => s.id)).toEqual(SCENE_LIST.map((s) => s.id));
  });

  it("are JSON-safe (no Infinity or NaN) for client props", () => {
    expect(JSON.parse(JSON.stringify(snapshots))).toEqual(snapshots);
  });

  it("puts the crisis scene in CRISIS with an open SLA clock", () => {
    const crisis = snapshots.find((s) => s.id === "crisis");
    expect(crisis?.status).toBe("CRISIS");
    expect(crisis?.r).toBeLessThan(1);
    expect(crisis?.sla?.remainingHours).toBeGreaterThan(0);
    expect(crisis?.sla?.remainingHours).toBeLessThanOrEqual(24);
  });

  it("closes the CRISIS SLA in under 3 hours once Pemda approves", () => {
    const diversion = snapshots.find((s) => s.id === "diversion");
    expect(diversion?.sla?.closedInHours).not.toBeNull();
    expect(diversion?.sla?.closedInHours).toBeLessThan(3);
  });
});

describe("landing comparison", () => {
  const comparison = buildLandingComparison();

  it("runs 14 days of hourly telemetry for both arms", () => {
    expect(comparison.noSystem.series).toHaveLength(14 * 24);
    expect(comparison.v2.series).toHaveLength(14 * 24);
    expect(JSON.parse(JSON.stringify(comparison))).toEqual(comparison);
  });

  it("shows v2 reducing stockouts, unserved demand and policy latency", () => {
    const { noSystem, v2 } = comparison;
    expect(v2.spbuEverEmpty).toBeLessThan(noSystem.spbuEverEmpty);
    expect(v2.unservedKL).toBeLessThan(noSystem.unservedKL);
    expect(v2.policyResponseHours ?? Infinity).toBeLessThan(noSystem.policyResponseHours ?? 0);
  });
});
