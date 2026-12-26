/** Simulation clock label, e.g. t = 44.25 -> "Day 2, 20:15 WIB". */
export function formatSimClock(t: number): string {
  const totalMinutes = Math.round(t * 60);
  const day = Math.floor(totalMinutes / 1440) + 1;
  const minuteOfDay = totalMinutes % 1440;
  const hh = String(Math.floor(minuteOfDay / 60)).padStart(2, "0");
  const mm = String(minuteOfDay % 60).padStart(2, "0");
  return `Day ${day}, ${hh}:${mm} WIB`;
}

export function formatNumber(value: number, digits = 0): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatIDR(value: number): string {
  return `IDR ${formatNumber(Math.round(value))}`;
}

export function formatPercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

export function formatHours(hours: number | null): string {
  return hours === null ? "Not reached" : `${formatNumber(hours, 1)} h`;
}
