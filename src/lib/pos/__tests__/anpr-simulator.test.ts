import { describe, expect, it } from "vitest";
import { evaluateAnprFrame, pseudonymizePlate } from "@/lib/engine/pos";
import {
  defaultPresetForScene,
  detectionBoxes,
  differenceHash,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  frameFingerprint,
  initialSimulatorState,
  LANE_PRESETS,
  laneVisualFor,
  photoFingerprint,
  presetCapture,
  simulatorReducer,
  type LaneCapture,
} from "../anpr-simulator";

const LOCK = { active: true, quota: { motorcycle: 5, car: 20, commercial: 60 } };

function preset(id: string) {
  const found = LANE_PRESETS.find((p) => p.id === id);
  if (!found) throw new Error(`missing preset ${id}`);
  return found;
}

describe("lane presets", () => {
  it("cover the 4 required sample lanes with expected verdicts under the quota lock", () => {
    expect(LANE_PRESETS.map((p) => p.frame.plateRaw)).toEqual(["P 6104 RW", "P 7412 ZM", "P 4001 SN", "P 1006 SA"]);
    const verdict = (id: string) => evaluateAnprFrame(preset(id).frame, LOCK);

    const jerrycan = verdict("lane-moto-jerrycan");
    expect(jerrycan.allowed).toBe(false);
    expect(jerrycan.reason).toBe("jerrycan-detected");

    const tank = verdict("lane-modified-tank");
    expect(tank.allowed).toBe(false);
    expect(tank.reason).toBe("modified-tank-detected");

    const sedan = verdict("lane-sedan-clean");
    expect(sedan.allowed).toBe(true);
    expect(sedan.dispenseLiters).toBe(20);

    const exemption = verdict("lane-exemption");
    expect(exemption.allowed).toBe(true);
    expect(exemption.reason).toBe("exemption-approved");
  });

  it("issues the UU PDP SHA-256 plate token through evaluateAnprFrame", () => {
    const result = evaluateAnprFrame(preset("lane-moto-jerrycan").frame, LOCK);
    expect(result.plateToken).toBe(pseudonymizePlate("P 6104 RW"));
    expect(result.plateToken).toMatch(/^plt_[0-9a-f]{12}$/);
  });

  it("opens hoarding scenes on the jerrycan frame and calm scenes on the clean sedan", () => {
    expect(defaultPresetForScene("crisis").frame.plateRaw).toBe("P 6104 RW");
    expect(defaultPresetForScene("anpr-block").frame.plateRaw).toBe("P 6104 RW");
    expect(defaultPresetForScene("normal").frame.plateRaw).toBe("P 4001 SN");
    expect(defaultPresetForScene(null).frame.plateRaw).toBe("P 4001 SN");
  });
});

describe("detection boxes", () => {
  it("are integer-aligned, inside the sensor frame, and include plate and payload boxes", () => {
    for (const p of LANE_PRESETS) {
      const boxes = detectionBoxes(p.frame, p.visual);
      for (const box of boxes) {
        for (const value of [box.x, box.y, box.w, box.h]) expect(Number.isInteger(value)).toBe(true);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w).toBeLessThanOrEqual(FRAME_WIDTH);
        expect(box.y + box.h).toBeLessThanOrEqual(FRAME_HEIGHT);
        expect(box.w).toBeGreaterThan(0);
      }
      const plate = boxes.find((b) => b.kind === "plate");
      expect(plate?.label).toContain(p.frame.plateRaw);
      expect(plate?.label).toContain(`${Math.round(p.frame.ocrConfidence * 100)}%`);
    }
    const kinds = (id: string) => detectionBoxes(preset(id).frame, preset(id).visual).map((b) => b.kind);
    expect(kinds("lane-moto-jerrycan")).toEqual(["vehicle", "plate", "jerrycan"]);
    expect(kinds("lane-modified-tank")).toEqual(["vehicle", "plate", "modified-tank"]);
    expect(kinds("lane-sedan-clean")).toEqual(["vehicle", "plate"]);
    expect(kinds("lane-exemption")).toEqual(["vehicle", "plate", "jerrycan", "exemption-letter"]);
  });

  it("keeps every object of every lane picture inside the frame", () => {
    const loaded = {
      ...preset("lane-exemption").frame,
      jerrycanDetected: true,
      modifiedTankDetected: true,
      officialExemptionLetter: true,
    };
    for (const visual of ["motorcycle", "sedan", "modified-tank", "commercial", "photo"] as const) {
      const boxes = detectionBoxes(loaded, visual);
      expect(boxes).toHaveLength(5);
      for (const box of boxes) {
        expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
        expect(Math.min(box.w, box.h)).toBeGreaterThan(0);
        expect(box.x + box.w).toBeLessThanOrEqual(FRAME_WIDTH);
        expect(box.y + box.h).toBeLessThanOrEqual(FRAME_HEIGHT);
      }
    }
  });

  it("maps frames to lane compositions", () => {
    expect(laneVisualFor(preset("lane-moto-jerrycan").frame)).toBe("motorcycle");
    expect(laneVisualFor(preset("lane-modified-tank").frame)).toBe("modified-tank");
    expect(laneVisualFor(preset("lane-sedan-clean").frame)).toBe("sedan");
    expect(laneVisualFor({ ...preset("lane-sedan-clean").frame, vehicleType: "commercial" })).toBe("commercial");
  });
});

describe("frame fingerprints", () => {
  it("are deterministic and distinct per frame", () => {
    const prints = LANE_PRESETS.map((p) => frameFingerprint(p.frame, p.visual));
    expect(new Set(prints).size).toBe(LANE_PRESETS.length);
    for (const print of prints) expect(print).toMatch(/^fp_[0-9a-f]{16}$/);
    const first = LANE_PRESETS[0];
    if (!first) throw new Error("no presets");
    expect(frameFingerprint(first.frame, first.visual)).toBe(prints[0]);
  });

  it("computes a 64-bit dHash from a 9 x 8 luminance grid", () => {
    const descending = Array.from({ length: 72 }, (_, i) => 255 - (i % 9) * 20);
    expect(differenceHash(descending)).toBe("ffffffffffffffff");
    const ascending = Array.from({ length: 72 }, (_, i) => (i % 9) * 20);
    expect(differenceHash(ascending)).toBe("0000000000000000");
    expect(photoFingerprint(descending)).toBe("fp_ffffffffffffffff");
    expect(() => differenceHash([1, 2, 3])).toThrow();
  });
});

describe("simulator state machine", () => {
  const sedan: LaneCapture = presetCapture(preset("lane-sedan-clean"));

  it("starts locked on the scene's default frame so the viewport is never blank", () => {
    const state = initialSimulatorState("crisis");
    expect(state.phase).toBe("locked");
    expect(state.ledger).toBe("preview");
    expect(state.capture.frame.plateRaw).toBe("P 6104 RW");
    expect(state.capture.fingerprint).toMatch(/^fp_/);
  });

  it("capture -> scanning -> locked, then ledger commit", () => {
    let state = initialSimulatorState("crisis");
    state = simulatorReducer(state, { type: "capture", scanId: 1, capture: sedan, animate: true });
    expect(state).toMatchObject({ phase: "scanning", scanId: 1, ledger: "pending" });
    expect(state.capture).toBe(sedan);
    state = simulatorReducer(state, { type: "scan-complete", scanId: 1 });
    expect(state.phase).toBe("locked");
    state = simulatorReducer(state, { type: "ledger", scanId: 1, status: "committed" });
    expect(state.ledger).toBe("committed");
  });

  it("skips the sweep under reduced motion", () => {
    const state = simulatorReducer(initialSimulatorState(null), { type: "capture", scanId: 1, capture: sedan, animate: false });
    expect(state.phase).toBe("locked");
  });

  it("ignores stale scan completions and ledger results", () => {
    let state = simulatorReducer(initialSimulatorState(null), { type: "capture", scanId: 1, capture: sedan, animate: true });
    const jerrycan = presetCapture(preset("lane-moto-jerrycan"));
    state = simulatorReducer(state, { type: "capture", scanId: 2, capture: jerrycan, animate: true });
    const stale = simulatorReducer(state, { type: "scan-complete", scanId: 1 });
    expect(stale.phase).toBe("scanning");
    const staleLedger = simulatorReducer(state, { type: "ledger", scanId: 1, status: "rejected" });
    expect(staleLedger.ledger).toBe("pending");
  });

  it("keeps the last frame on upload failure and recovers on the next capture", () => {
    const base = initialSimulatorState("anpr-block");
    const failed = simulatorReducer(base, { type: "fail", message: "Unsupported file: choose an image" });
    expect(failed.phase).toBe("error");
    expect(failed.capture).toBe(base.capture);
    expect(failed.error).toBe("Unsupported file: choose an image");
    const recovered = simulatorReducer(failed, { type: "capture", scanId: 3, capture: sedan, animate: true });
    expect(recovered.error).toBeNull();
    expect(recovered.phase).toBe("scanning");
  });

  it("re-arms on scene reset without reusing scan ids", () => {
    let state = simulatorReducer(initialSimulatorState("normal"), { type: "capture", scanId: 4, capture: sedan, animate: false });
    state = simulatorReducer(state, { type: "reset", sceneId: "crisis" });
    expect(state.capture.frame.plateRaw).toBe("P 6104 RW");
    expect(state.ledger).toBe("preview");
    expect(state.scanId).toBe(4);
  });
});
