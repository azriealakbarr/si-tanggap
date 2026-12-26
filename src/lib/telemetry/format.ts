import type { SceneSnapshot } from "./snapshots";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Simulation hour to "Day 2 · 20:15" (day 1 starts at hour 0). */
export function formatSimClock(hour: number): string {
  const totalMinutes = Math.round(hour * 60);
  const day = Math.floor(totalMinutes / 1440) + 1;
  const minutes = totalMinutes % 1440;
  return `Day ${day} · ${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** SLA state: open countdown "HH:MM:SS", closed duration, or none. */
export function formatSlaClock(sla: SceneSnapshot["sla"]): string {
  if (!sla) return "No open SLA";
  if (sla.remainingHours !== null) {
    const seconds = Math.round(sla.remainingHours * 3600);
    return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  }
  const minutes = Math.round((sla.closedInHours ?? 0) * 60);
  return `Closed in ${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m`;
}

/** Hours readout with a ceiling so Infinity (no sales) renders as a bound. */
export function formatHours(hours: number): string {
  if (!Number.isFinite(hours) || hours > 99) return "> 99 h";
  return `${hours.toFixed(1)} h`;
}

const klFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatKL(kl: number): string {
  return `${klFormat.format(Math.round(kl))} kL`;
}
