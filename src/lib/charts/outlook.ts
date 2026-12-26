import { stockOutlook } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import { niceCeiling } from "./scale";

/** Horizon markers on the 48-hour Regional Stock Outlook. */
export const OUTLOOK_HORIZONS = [0, 12, 24, 36, 48] as const;
export type OutlookHorizon = (typeof OUTLOOK_HORIZONS)[number];

export type OutlookTier = "above" | "below" | "empty";

interface OutlookPoint {
  h: number;
  stockKL: number;
  /** Cumulative bridging inflow (non-primary terminals) delivered by hour h. */
  bridgingKL: number;
}

interface OutlookBreakdown {
  h: OutlookHorizon;
  stockKL: number;
  criticalKL: number;
  /** Cumulative served demand drawn down by hour h. */
  demandKL: number;
  /** Scheduled tanker loads arriving by hour h. */
  tankerKL: number;
  /** Primary terminal (TBBM Tanjungwangi) pipeline inflow by hour h. */
  primaryInflowKL: number;
  /** Cross-terminal bridging inflow (TBBM Malang, TBBM Surabaya Group) by hour h. */
  bridgingKL: number;
  tier: OutlookTier;
}

interface OutlookChartData {
  hours: number;
  criticalKL: number;
  demandKLh: number;
  yMax: number;
  points: OutlookPoint[];
  horizons: OutlookBreakdown[];
  criticalIn: number | null;
  emptyIn: number | null;
}

interface Inflow {
  afterHours: number;
  rateKLh: number;
}

/** Cumulative inflow by hour h, matching `projectStock` (inflow counts once h - 1 >= lead). */
function cumulativeInflow(inflows: readonly Inflow[], h: number): number {
  let total = 0;
  for (const inflow of inflows) {
    const hoursFlowing = Math.max(0, h - Math.ceil(inflow.afterHours));
    total += hoursFlowing * inflow.rateKLh;
  }
  return total;
}

function tierOf(stockKL: number, criticalKL: number): OutlookTier {
  if (stockKL <= 0) return "empty";
  return stockKL < criticalKL ? "below" : "above";
}

/** Chart series and per-horizon breakdown for the Pemda 48-hour outlook. */
export function buildOutlookChart(sim: SimulationState, hours = 48): OutlookChartData {
  const outlook = stockOutlook(sim, hours);
  const demandKLh = outlook.critical / sim.cfg.ews.stockCriticalHours;
  const active = sim.sources.filter((s) => s.active);
  const toInflow = (s: (typeof active)[number]): Inflow => ({ afterHours: s.leadHours, rateKLh: s.rateKLh });
  const primary = active.filter((s) => s.primary).map(toInflow);
  const bridging = active.filter((s) => !s.primary).map(toInflow);
  const arrivals = sim.trucks.map((truck) => ({ inHours: truck.etaAt - sim.t, volumeKL: truck.volumeKL }));

  const points: OutlookPoint[] = outlook.points.map((p) => ({
    h: p.h,
    stockKL: p.stockKL,
    bridgingKL: cumulativeInflow(bridging, p.h),
  }));

  const horizons: OutlookBreakdown[] = OUTLOOK_HORIZONS.filter((h) => h <= hours).map((h) => {
    const stockKL = points[h]?.stockKL ?? 0;
    return {
      h,
      stockKL,
      criticalKL: outlook.critical,
      demandKL: demandKLh * h,
      tankerKL: arrivals.filter((a) => a.inHours > 0 && a.inHours <= h).reduce((n, a) => n + a.volumeKL, 0),
      primaryInflowKL: cumulativeInflow(primary, h),
      bridgingKL: cumulativeInflow(bridging, h),
      tier: tierOf(stockKL, outlook.critical),
    };
  });

  const peak = Math.max(
    outlook.critical * 1.5,
    ...points.map((p) => p.stockKL),
    ...points.map((p) => p.bridgingKL),
  );

  return {
    hours,
    criticalKL: outlook.critical,
    demandKLh,
    yMax: niceCeiling(peak),
    points,
    horizons,
    criticalIn: outlook.criticalIn,
    emptyIn: outlook.emptyIn,
  };
}
