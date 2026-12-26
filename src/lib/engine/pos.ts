import { createHash } from "node:crypto";
import type { AnprFrameInput, PosDecision, QuotaConfig, VehicleType } from "./types";

const PLATE_PATTERN = /^([A-Z]{1,2})\s*(\d{1,4})\s*([A-Z]{1,3})$/;

/** Normalize Indonesian vehicle registration plate (e.g., "p6104rw" -> "P 6104 RW"). */
export function parsePlate(text: string): string | null {
  const match = PLATE_PATTERN.exec(text.trim().toUpperCase());
  if (!match) return null;
  return `${match[1]} ${match[2]} ${match[3]}`;
}

/** Salted SHA-256 pseudonym for UU PDP (Law No. 27/2022) compliant crisis-only plate tracking. */
export function pseudonymizePlate(normalizedPlate: string, salt = "sitanggap-jember-2026"): string {
  const digest = createHash("sha256")
    .update(`${salt}:${normalizedPlate}`)
    .digest("hex")
    .slice(0, 12);
  return `plt_${digest}`;
}

/**
 * Layer 2 deterministic gatekeeper: evaluates a vehicle transaction at SPBU POS
 * against active crisis/watch quota caps and Edge-AI YOLO/OCR anomaly flags.
 */
export function checkTransaction(
  vehicle: {
    type: VehicleType | string;
    jerrycan: boolean;
    modifiedTank: boolean;
    officialExemptionLetter?: boolean;
  },
  litersUsedToday: number,
  mode: { active: boolean; quota: QuotaConfig },
  plateRaw?: string,
): PosDecision {
  const normalizedPlate = plateRaw !== undefined ? parsePlate(plateRaw) : null;
  const plateToken = normalizedPlate ? pseudonymizePlate(normalizedPlate) : null;

  if (plateRaw !== undefined && !normalizedPlate) {
    return {
      allowed: false,
      maxLiters: 0,
      reason: "invalid-plate",
      normalizedPlate: null,
      plateToken: null,
    };
  }

  if (!mode.active) {
    return {
      allowed: true,
      maxLiters: Infinity,
      reason: "ok",
      normalizedPlate,
      plateToken,
    };
  }

  if (vehicle.jerrycan) {
    if (vehicle.officialExemptionLetter) {
      return {
        allowed: true,
        maxLiters: mode.quota.commercial,
        reason: "exemption-approved",
        normalizedPlate,
        plateToken,
      };
    }
    return {
      allowed: false,
      maxLiters: 0,
      reason: "jerrycan-detected",
      normalizedPlate,
      plateToken,
    };
  }

  if (vehicle.modifiedTank) {
    return {
      allowed: false,
      maxLiters: 0,
      reason: "modified-tank-detected",
      normalizedPlate,
      plateToken,
    };
  }

  const cap =
    vehicle.type === "motorcycle"
      ? mode.quota.motorcycle
      : vehicle.type === "car"
        ? mode.quota.car
        : vehicle.type === "commercial"
          ? mode.quota.commercial
          : undefined;

  if (cap === undefined) {
    return {
      allowed: false,
      maxLiters: 0,
      reason: "unknown-vehicle",
      normalizedPlate,
      plateToken,
    };
  }

  const remaining = Math.max(0, cap - litersUsedToday);
  if (remaining <= 0) {
    return {
      allowed: false,
      maxLiters: 0,
      reason: "daily-quota-exhausted",
      normalizedPlate,
      plateToken,
    };
  }

  return {
    allowed: true,
    maxLiters: remaining,
    reason: "ok",
    normalizedPlate,
    plateToken,
  };
}

/** Evaluate a full Edge-AI ANPR (YOLO + OCR) camera frame at the dispenser lane. */
export function evaluateAnprFrame(
  frame: AnprFrameInput,
  mode: { active: boolean; quota: QuotaConfig },
): PosDecision & {
  dispenseLiters: number;
  requiresManualReview: boolean;
  mqttTopic: string;
} {
  const decision = checkTransaction(
    {
      type: frame.vehicleType,
      jerrycan: frame.jerrycanDetected,
      modifiedTank: frame.modifiedTankDetected,
      officialExemptionLetter: frame.officialExemptionLetter,
    },
    frame.litersUsedToday,
    mode,
    frame.plateRaw,
  );

  const dispenseLiters = decision.allowed
    ? Math.min(frame.requestedLiters, decision.maxLiters)
    : 0;

  return {
    ...decision,
    dispenseLiters,
    requiresManualReview: frame.ocrConfidence < 0.85 || frame.yoloConfidence < 0.8,
    mqttTopic: decision.allowed
      ? "sitanggap/jbr/pos/tx-approved"
      : "sitanggap/jbr/pos/violation-alert",
  };
}
