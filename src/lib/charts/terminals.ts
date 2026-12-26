import type { SimulationState, StockClass } from "@/lib/engine/types";
import { niceCeiling } from "./scale";

interface TerminalBar {
  id: string;
  name: string;
  primary: boolean;
  /** Volume currently dispatched to Jember per day from this terminal (kL/day). */
  dispatchKLday: number;
  /** Bridging reserve still uncommitted after active diversions (kL/day); 0 for the primary terminal. */
  reserveKLday: number;
  enduranceDays: number;
  klass: StockClass;
}

interface TerminalBarData {
  rows: TerminalBar[];
  /** Shared axis maximum for the two kL series. */
  maxKL: number;
  /** Axis maximum for the endurance series. */
  maxDays: number;
}

export function enduranceClass(days: number, thresholds: SimulationState["cfg"]["terminalDays"]): StockClass {
  if (days < thresholds.crisis) return "critical";
  if (days < thresholds.low) return "watch";
  return "safe";
}

/** Grouped bars for the 3-Terminal Reserve & Endurance chart on `/pertamina`. */
export function buildTerminalBars(sim: SimulationState): TerminalBarData {
  const rows = sim.terminals.map((terminal): TerminalBar => {
    const base = sim.cfg.terminals.find((t) => t.id === terminal.id);
    const source = sim.sources.find((s) => s.id === terminal.id && s.active);
    const dispatchKLday = (source?.rateKLh ?? 0) * 24;
    const spare = base?.spareKLday ?? 0;
    return {
      id: terminal.id,
      name: terminal.name,
      primary: base?.primary === true,
      dispatchKLday,
      reserveKLday: Math.max(0, spare - terminal.divertKLday),
      enduranceDays: terminal.days,
      klass: enduranceClass(terminal.days, sim.cfg.terminalDays),
    };
  });
  return {
    rows,
    maxKL: niceCeiling(Math.max(1, ...rows.flatMap((r) => [r.dispatchKLday, r.reserveKLday]))),
    maxDays: niceCeiling(Math.max(sim.cfg.terminalDays.high, ...rows.map((r) => r.enduranceDays))),
  };
}
