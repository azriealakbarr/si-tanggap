import type { AnprFrameInput, BlockReason, PosDecision } from "./types";

/**
 * Deterministic ANPR camera frames approaching SPBU Tawang Alun Pump 3.
 * Plates are synthetic (Simulated Telemetry Sandbox). This module is
 * client-safe: it never imports node:crypto.
 */
interface AnprPreset {
  id: string;
  label: string;
  frame: AnprFrameInput;
}

export const ANPR_PRESETS: readonly AnprPreset[] = [
  {
    id: "moto-jerrycan",
    label: "Motorcycle + Jerrycan",
    frame: {
      plateRaw: "P 6104 RW",
      vehicleType: "motorcycle",
      jerrycanDetected: true,
      modifiedTankDetected: false,
      officialExemptionLetter: false,
      ocrConfidence: 0.96,
      yoloConfidence: 0.94,
      litersUsedToday: 0,
      requestedLiters: 30,
    },
  },
  {
    id: "car-modified-tank",
    label: "Modified Tank",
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
    id: "car-clean",
    label: "Car, Clean",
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
    id: "exemption-letter",
    label: "Official Exemption Letter",
    frame: {
      plateRaw: "P 2290 KA",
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
  {
    id: "moto-quota-used",
    label: "Motorcycle, Quota Used",
    frame: {
      plateRaw: "P 5530 AB",
      vehicleType: "motorcycle",
      jerrycanDetected: false,
      modifiedTankDetected: false,
      officialExemptionLetter: false,
      ocrConfidence: 0.97,
      yoloConfidence: 0.96,
      litersUsedToday: 5,
      requestedLiters: 5,
    },
  },
  {
    id: "commercial-partial",
    label: "Commercial, Partial Quota",
    frame: {
      plateRaw: "P 9134 UK",
      vehicleType: "commercial",
      jerrycanDetected: false,
      modifiedTankDetected: false,
      officialExemptionLetter: false,
      ocrConfidence: 0.94,
      yoloConfidence: 0.95,
      litersUsedToday: 20,
      requestedLiters: 60,
    },
  },
  {
    id: "moto-low-ocr",
    label: "Motorcycle, Low OCR",
    frame: {
      plateRaw: "P 1187 DK",
      vehicleType: "motorcycle",
      jerrycanDetected: false,
      modifiedTankDetected: false,
      officialExemptionLetter: false,
      ocrConfidence: 0.78,
      yoloConfidence: 0.9,
      litersUsedToday: 0,
      requestedLiters: 5,
    },
  },
];

/** Serializable verdict for the POS console (no Infinity, no raw plate in logs). */
export interface FrameVerdict {
  allowed: boolean;
  reason: BlockReason;
  /** null means no cap applies (lock inactive). */
  maxLiters: number | null;
  dispenseLiters: number;
  normalizedPlate: string | null;
  plateToken: string | null;
  requiresManualReview: boolean;
  mqttTopic: string;
}

export function toFrameVerdict(
  decision: PosDecision & {
    dispenseLiters: number;
    requiresManualReview: boolean;
    mqttTopic: string;
  },
): FrameVerdict {
  return {
    allowed: decision.allowed,
    reason: decision.reason,
    maxLiters: Number.isFinite(decision.maxLiters) ? decision.maxLiters : null,
    dispenseLiters: Number.isFinite(decision.dispenseLiters) ? decision.dispenseLiters : 0,
    normalizedPlate: decision.normalizedPlate,
    plateToken: decision.plateToken,
    requiresManualReview: decision.requiresManualReview,
    mqttTopic: decision.mqttTopic,
  };
}

/** Mask a normalized plate for operator logs: "P 6104 RW" -> "P 6*** RW". */
export function maskPlate(normalizedPlate: string | null): string {
  if (!normalizedPlate) return "Unreadable";
  const [region, digits, suffix] = normalizedPlate.split(" ");
  if (!region || !digits || !suffix) return "Unreadable";
  return `${region} ${digits.charAt(0)}${"*".repeat(Math.max(0, digits.length - 1))} ${suffix}`;
}

export const BLOCK_REASON_LABEL: Record<BlockReason, string> = {
  ok: "Within quota",
  "exemption-approved": "Exemption letter verified",
  "jerrycan-detected": "Jerrycan detected",
  "modified-tank-detected": "Modified tank detected",
  "daily-quota-exhausted": "Daily quota exhausted",
  "invalid-plate": "Invalid plate",
  "unknown-vehicle": "Unknown vehicle class",
};
