import type { StockClass } from "@/lib/engine/types";

const ROWS = 5;

/** Nearest stations of a list ordered by distance, always with the nearest Safe one when it exists. */
export function nearestShortlist<T extends { klass: StockClass }>(byDistance: readonly T[]): T[] {
  const nearest = byDistance.slice(0, ROWS);
  const safe = byDistance.find((s) => s.klass === "safe");
  return safe && !nearest.includes(safe) ? [...nearest.slice(0, ROWS - 1), safe] : nearest;
}
