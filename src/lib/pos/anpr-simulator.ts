import { sha256Hex } from "@/lib/engine/sha256";
import type { AnprFrameInput } from "@/lib/engine/types";

/**
 * Edge-AI ANPR lane camera simulator (Simulated Telemetry Sandbox).
 * Pure, deterministic logic shared by the `/pos` camera panel and its tests:
 * sample lane presets, frame composition layouts, pixel-aligned detection boxes,
 * frame fingerprints and the scan state machine. No DOM access here.
 */

export const FRAME_WIDTH = 640;
export const FRAME_HEIGHT = 360;
export const SCAN_DURATION_MS = 900;

export type LaneVisual = "motorcycle" | "sedan" | "modified-tank" | "commercial" | "photo";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LaneLayout {
  vehicle: Box;
  plate: Box;
  jerrycan: Box;
  tank: Box;
  letter: Box;
}

/** Composition of each sample frame on the 640 x 360 IR sensor grid (integer pixels). */
export const LANE_LAYOUT: Record<LaneVisual, LaneLayout> = {
  motorcycle: {
    vehicle: { x: 236, y: 84, w: 168, h: 236 },
    plate: { x: 284, y: 250, w: 72, h: 22 },
    jerrycan: { x: 404, y: 168, w: 58, h: 78 },
    tank: { x: 0, y: 0, w: 0, h: 0 },
    letter: { x: 196, y: 150, w: 44, h: 56 },
  },
  sedan: {
    vehicle: { x: 148, y: 118, w: 344, h: 202 },
    plate: { x: 282, y: 254, w: 76, h: 24 },
    jerrycan: { x: 500, y: 214, w: 58, h: 78 },
    tank: { x: 0, y: 0, w: 0, h: 0 },
    letter: { x: 404, y: 140, w: 44, h: 56 },
  },
  "modified-tank": {
    vehicle: { x: 136, y: 92, w: 368, h: 228 },
    plate: { x: 282, y: 264, w: 76, h: 24 },
    jerrycan: { x: 512, y: 214, w: 58, h: 78 },
    tank: { x: 184, y: 150, w: 272, h: 72 },
    letter: { x: 404, y: 108, w: 44, h: 56 },
  },
  commercial: {
    vehicle: { x: 128, y: 56, w: 384, h: 266 },
    plate: { x: 282, y: 276, w: 76, h: 24 },
    jerrycan: { x: 520, y: 220, w: 58, h: 78 },
    tank: { x: 176, y: 120, w: 288, h: 80 },
    letter: { x: 420, y: 80, w: 44, h: 56 },
  },
  photo: {
    vehicle: { x: 112, y: 48, w: 416, h: 280 },
    plate: { x: 268, y: 262, w: 104, h: 30 },
    jerrycan: { x: 462, y: 164, w: 70, h: 92 },
    tank: { x: 176, y: 140, w: 288, h: 80 },
    letter: { x: 136, y: 88, w: 52, h: 66 },
  },
};

export interface LanePreset {
  id: string;
  label: string;
  /** Expected verdict while the Edge-AI quota lock is active. */
  expected: string;
  visual: LaneVisual;
  frame: AnprFrameInput;
}

export const LANE_PRESETS: readonly LanePreset[] = [
  {
    id: "lane-moto-jerrycan",
    label: "Motorcycle + 20L Jerrycan",
    expected: "BLOCKED",
    visual: "motorcycle",
    frame: {
      plateRaw: "P 6104 RW",
      vehicleType: "motorcycle",
      jerrycanDetected: true,
      modifiedTankDetected: false,
      officialExemptionLetter: false,
      ocrConfidence: 0.96,
      yoloConfidence: 0.94,
      litersUsedToday: 0,
      requestedLiters: 20,
    },
  },
  {
    id: "lane-modified-tank",
    label: "Modified Tank",
    expected: "BLOCKED",
    visual: "modified-tank",
    frame: {
      plateRaw: "P 7412 ZM",
      vehicleType: "car",
      jerrycanDetected: false,
      modifiedTankDetected: true,
      officialExemptionLetter: false,
      ocrConfidence: 0.93,
      yoloConfidence: 0.91,
      litersUsedToday: 0,
      requestedLiters: 60,
    },
  },
  {
    id: "lane-sedan-clean",
    label: "Standard Sedan, Clean",
    expected: "APPROVED 20L",
    visual: "sedan",
    frame: {
      plateRaw: "P 4001 SN",
      vehicleType: "car",
      jerrycanDetected: false,
      modifiedTankDetected: false,
      officialExemptionLetter: false,
      ocrConfidence: 0.98,
      yoloConfidence: 0.97,
      litersUsedToday: 0,
      requestedLiters: 20,
    },
  },
  {
    id: "lane-exemption",
    label: "Official Exemption Letter",
    expected: "APPROVED",
    visual: "motorcycle",
    frame: {
      plateRaw: "P 1006 SA",
      vehicleType: "motorcycle",
      jerrycanDetected: true,
      modifiedTankDetected: false,
      officialExemptionLetter: true,
      ocrConfidence: 0.95,
      yoloConfidence: 0.92,
      litersUsedToday: 0,
      requestedLiters: 25,
    },
  },
];

/** Scenes where the lane camera opens on the jerrycan hoarding attempt. */
const HOARDING_SCENES = new Set(["watch", "crisis", "anpr-block", "diversion", "response"]);

export function defaultPresetForScene(sceneId: string | null): LanePreset {
  const id = sceneId !== null && HOARDING_SCENES.has(sceneId) ? "lane-moto-jerrycan" : "lane-sedan-clean";
  const preset = LANE_PRESETS.find((p) => p.id === id) ?? LANE_PRESETS[0];
  if (!preset) throw new Error("No lane presets configured");
  return preset;
}

export function laneVisualFor(frame: AnprFrameInput): LaneVisual {
  if (frame.vehicleType === "motorcycle") return "motorcycle";
  if (frame.vehicleType === "commercial") return "commercial";
  return frame.modifiedTankDetected ? "modified-tank" : "sedan";
}

export type DetectionKind = "vehicle" | "plate" | "jerrycan" | "modified-tank" | "exemption-letter";

export interface Detection extends Box {
  kind: DetectionKind;
  label: string;
  /** Model confidence, 0..1. */
  confidence: number;
}

const VEHICLE_LABEL: Record<AnprFrameInput["vehicleType"], string> = {
  motorcycle: "MOTORCYCLE",
  car: "CAR",
  commercial: "COMMERCIAL",
};

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function snap(box: Box): Box {
  return { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.w), h: Math.round(box.h) };
}

/** YOLO + OCR detections for a frame, snapped to integer sensor pixels. */
export function detectionBoxes(frame: AnprFrameInput, visual: LaneVisual): Detection[] {
  const layout = LANE_LAYOUT[visual];
  const plateText = frame.plateRaw.trim().toUpperCase();
  const detections: Detection[] = [
    {
      kind: "vehicle",
      label: `${VEHICLE_LABEL[frame.vehicleType]} ${pct(frame.yoloConfidence)}`,
      confidence: frame.yoloConfidence,
      ...snap(layout.vehicle),
    },
    {
      kind: "plate",
      label: `OCR ${plateText} ${pct(frame.ocrConfidence)}`,
      confidence: frame.ocrConfidence,
      ...snap(layout.plate),
    },
  ];
  if (frame.jerrycanDetected) {
    detections.push({
      kind: "jerrycan",
      label: `JERRYCAN ${pct(frame.yoloConfidence)}`,
      confidence: frame.yoloConfidence,
      ...snap(layout.jerrycan),
    });
  }
  if (frame.modifiedTankDetected) {
    detections.push({
      kind: "modified-tank",
      label: `MOD TANK ${pct(frame.yoloConfidence)}`,
      confidence: frame.yoloConfidence,
      ...snap(layout.tank.w > 0 ? layout.tank : LANE_LAYOUT.photo.tank),
    });
  }
  if (frame.officialExemptionLetter) {
    detections.push({
      kind: "exemption-letter",
      label: `EXEMPTION ${pct(frame.ocrConfidence)}`,
      confidence: frame.ocrConfidence,
      ...snap(layout.letter),
    });
  }
  return detections;
}

/** Deterministic fingerprint of a rendered sample frame (composition + payload). */
export function frameFingerprint(frame: AnprFrameInput, visual: LaneVisual): string {
  const canonical = [
    visual,
    frame.plateRaw.trim().toUpperCase(),
    frame.vehicleType,
    frame.jerrycanDetected,
    frame.modifiedTankDetected,
    frame.officialExemptionLetter,
    frame.ocrConfidence,
    frame.yoloConfidence,
  ].join("|");
  return `fp_${sha256Hex(canonical).slice(0, 16)}`;
}

/**
 * 64-bit difference hash (dHash) of a 9 x 8 luminance grid: bit = left pixel
 * brighter than its right neighbour. Robust to resizing and recompression.
 */
export function differenceHash(luma: ArrayLike<number>, width = 9, height = 8): string {
  if (luma.length < width * height) throw new Error("Luminance grid too small");
  let hex = "";
  let nibble = 0;
  let bits = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width - 1; x++) {
      const left = luma[y * width + x] ?? 0;
      const right = luma[y * width + x + 1] ?? 0;
      nibble = (nibble << 1) | (left > right ? 1 : 0);
      bits += 1;
      if (bits === 4) {
        hex += nibble.toString(16);
        nibble = 0;
        bits = 0;
      }
    }
  }
  return hex;
}

export function photoFingerprint(luma: ArrayLike<number>): string {
  return `fp_${differenceHash(luma)}`;
}

export type LaneSource =
  | { kind: "preset"; presetId: string; label: string }
  | { kind: "queue"; label: string }
  | { kind: "photo"; label: string; imageUrl: string };

export interface LaneCapture {
  source: LaneSource;
  visual: LaneVisual;
  frame: AnprFrameInput;
  fingerprint: string;
}

/** Where the evaluated frame stands in the POS audit ledger. */
export type LedgerStatus = "preview" | "pending" | "committed" | "buffered" | "rejected";

export interface SimulatorState {
  phase: "scanning" | "locked" | "error";
  scanId: number;
  capture: LaneCapture;
  ledger: LedgerStatus;
  error: string | null;
}

export type SimulatorAction =
  | { type: "capture"; scanId: number; capture: LaneCapture; animate: boolean }
  | { type: "scan-complete"; scanId: number }
  | { type: "ledger"; scanId: number; status: LedgerStatus }
  | { type: "fail"; message: string }
  | { type: "reset"; sceneId: string | null };

export function presetCapture(preset: LanePreset): LaneCapture {
  return {
    source: { kind: "preset", presetId: preset.id, label: preset.label },
    visual: preset.visual,
    frame: preset.frame,
    fingerprint: frameFingerprint(preset.frame, preset.visual),
  };
}

/** Initial state: the scene's default sample frame is already locked, never a blank viewport. */
export function initialSimulatorState(sceneId: string | null): SimulatorState {
  return {
    phase: "locked",
    scanId: 0,
    capture: presetCapture(defaultPresetForScene(sceneId)),
    ledger: "preview",
    error: null,
  };
}

export function simulatorReducer(state: SimulatorState, action: SimulatorAction): SimulatorState {
  switch (action.type) {
    case "capture":
      return {
        phase: action.animate ? "scanning" : "locked",
        scanId: action.scanId,
        capture: action.capture,
        ledger: "pending",
        error: null,
      };
    case "scan-complete":
      if (state.phase !== "scanning" || action.scanId !== state.scanId) return state;
      return { ...state, phase: "locked" };
    case "ledger":
      if (action.scanId !== state.scanId) return state;
      return { ...state, ledger: action.status };
    case "fail":
      return { ...state, phase: "error", error: action.message };
    case "reset":
      return { ...initialSimulatorState(action.sceneId), scanId: state.scanId };
  }
}
