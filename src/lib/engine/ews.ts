import { DEFAULT_CONFIG } from "./config";
import type { PolicyRecommendation, RegionStatus, SimConfig, StockClass } from "./types";

export const STATUS_RANK: Record<RegionStatus, number> = {
  NORMAL: 0,
  WATCH: 1,
  CRISIS: 2,
};

/** Remaining hours of sellable stock: Th = S / q. */
export function hoursOfStock(stockKL: number, salesRateKLh: number): number {
  if (stockKL <= 0) return 0;
  return salesRateKLh > 0 ? stockKL / salesRateKLh : Infinity;
}

/** Stock-to-arrival resilience ratio: R = Th / T_ETA. */
export function ratioR(hoursLeft: number, etaHours: number): number {
  if (!Number.isFinite(etaHours)) {
    return Number.isFinite(hoursLeft) ? 0 : Infinity;
  }
  return etaHours > 0 ? hoursLeft / etaHours : Infinity;
}

/** Station stock health tier for map & telemetry views. */
export function stockClass(
  hoursLeft: number,
  thresholds: SimConfig["ews"] = DEFAULT_CONFIG.ews,
): StockClass {
  if (hoursLeft <= 0) return "empty";
  if (hoursLeft > thresholds.stockSafeHours) return "safe";
  return hoursLeft < thresholds.stockCriticalHours ? "critical" : "watch";
}

/** Regional governance alert status from decision matrix. */
export function regionStatus(
  input: { r: number; criticalShare: number; consumptionRatio: number },
  thresholds: SimConfig["ews"] = DEFAULT_CONFIG.ews,
): RegionStatus {
  if (
    input.r < thresholds.rCrisis ||
    input.criticalShare >= thresholds.criticalShareCrisis
  ) {
    return "CRISIS";
  }
  if (
    input.r < thresholds.rNormal ||
    input.consumptionRatio > thresholds.consumptionWatch
  ) {
    return "WATCH";
  }
  return "NORMAL";
}

export function recommendations(
  status: RegionStatus,
  cfg: SimConfig = DEFAULT_CONFIG,
): PolicyRecommendation[] {
  if (status === "NORMAL") return [];
  return cfg.recommendations[status];
}

export function slaHours(
  status: RegionStatus,
  cfg: SimConfig = DEFAULT_CONFIG,
): number | null {
  if (status === "NORMAL") return null;
  return cfg.slaHours[status];
}

export function median(values: number[]): number {
  if (values.length === 0) return Infinity;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? Infinity;
  }
  const left = sorted[mid - 1] ?? 0;
  const right = sorted[mid] ?? 0;
  return (left + right) / 2;
}
