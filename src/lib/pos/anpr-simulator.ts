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

interface Box {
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

/** Where each object sits in the rendered frames of `public/lane`, in 640 x 360 frame pixels. */
const LANE_LAYOUT: Record<LaneVisual, LaneLayout> = {
  motorcycle: {
    vehicle: { x: 246, y: 58, w: 184, h: 278 },
    plate: { x: 250, y: 260, w: 51, h: 33 },
    jerrycan: { x: 337, y: 198, w: 55, h: 78 },
    tank: { x: 271, y: 203, w: 68, h: 52 },
    letter: { x: 87, y: 136, w: 50, h: 55 },
  },
  sedan: {
    vehicle: { x: 212, y: 52, w: 298, h: 232 },
    plate: { x: 280, y: 181, w: 61, h: 29 },
    jerrycan: { x: 182, y: 227, w: 47, h: 67 },
    tank: { x: 257, y: 122, w: 141, h: 78 },
    letter: { x: 87, y: 136, w: 50, h: 55 },
  },
  "modified-tank": {
    vehicle: { x: 181, y: 49, w: 329, h: 235 },
    plate: { x: 278, y: 217, w: 60, h: 30 },
    jerrycan: { x: 182, y: 227, w: 47, h: 67 },
    tank: { x: 257, y: 122, w: 141, h: 78 },
    letter: { x: 87, y: 136, w: 50, h: 55 },
  },
  commercial: {
    vehicle: { x: 250, y: 26, w: 312, h: 228 },
    plate: { x: 315, y: 197, w: 45, h: 26 },
    jerrycan: { x: 186, y: 230, w: 47, h: 68 },
    tank: { x: 440, y: 137, w: 83, h: 69 },
    letter: { x: 87, y: 136, w: 50, h: 55 },
  },
  photo: {
    vehicle: { x: 112, y: 48, w: 416, h: 280 },
    plate: { x: 268, y: 262, w: 104, h: 30 },
    jerrycan: { x: 462, y: 164, w: 70, h: 92 },
    tank: { x: 176, y: 140, w: 288, h: 80 },
    letter: { x: 136, y: 88, w: 52, h: 66 },
  },
};

interface LanePreset {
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
    label: "Motorcycle with 20 L jerrycan",
    expected: "Blocked",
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
    label: "Car with modified tank",
    expected: "Blocked",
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
    label: "Car, clean",
    expected: "Approved 20 L",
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
    label: "Motorcycle with exemption letter",
    expected: "Approved",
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

export const VEHICLE_LABEL: Record<AnprFrameInput["vehicleType"], string> = {
  motorcycle: "Motorcycle",
  car: "Car",
  commercial: "Commercial",
};

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** YOLO + OCR detections for a frame, in integer frame pixels. */
export function detectionBoxes(frame: AnprFrameInput, visual: LaneVisual): Detection[] {
  const layout = LANE_LAYOUT[visual];
  const plateText = frame.plateRaw.trim().toUpperCase();
  const detections: Detection[] = [
    {
      kind: "vehicle",
      label: `${VEHICLE_LABEL[frame.vehicleType]} ${pct(frame.yoloConfidence)}`,
      confidence: frame.yoloConfidence,
      ...layout.vehicle,
    },
    {
      kind: "plate",
      label: `${plateText} ${pct(frame.ocrConfidence)}`,
      confidence: frame.ocrConfidence,
      ...layout.plate,
    },
  ];
  if (frame.jerrycanDetected) {
    detections.push({
      kind: "jerrycan",
      label: `Jerrycan ${pct(frame.yoloConfidence)}`,
      confidence: frame.yoloConfidence,
      ...layout.jerrycan,
    });
  }
  if (frame.modifiedTankDetected) {
    detections.push({
      kind: "modified-tank",
      label: `Modified tank ${pct(frame.yoloConfidence)}`,
      confidence: frame.yoloConfidence,
      ...layout.tank,
    });
  }
  if (frame.officialExemptionLetter) {
    detections.push({
      kind: "exemption-letter",
      label: `Letter ${pct(frame.ocrConfidence)}`,
      confidence: frame.ocrConfidence,
      ...layout.letter,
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
