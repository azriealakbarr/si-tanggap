import type { SpbuState } from "@/lib/engine/types";

/** Stations whose stock ends before the next tanker arrives (R < 1), longest gap first. */
export function stationsShortOfTanker<T extends Pick<SpbuState, "id" | "hoursLeft" | "etaHours">>(
  stations: readonly T[],
): (T & { shortHours: number })[] {
  return stations
    .filter((s) => s.hoursLeft < s.etaHours)
    .map((s) => ({ ...s, shortHours: s.etaHours - s.hoursLeft }))
    .sort((a, b) => b.shortHours - a.shortHours || a.id - b.id);
}
