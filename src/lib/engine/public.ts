import { step } from "./sim";
import type { SimConfig, SimulationState, SpbuState, StockClass } from "./types";

/**
 * Public-safe station view. Deliberately carries NO tank volume, capacity,
 * or delivery figures: the Public Risk Portal only discloses categorical
 * availability plus a queue estimate.
 */
export interface PublicStationView {
  id: number;
  code: string;
  name: string;
  district: string;
  klass: StockClass;
  distanceKm: number;
  queueMinutes: number | null;
  lat: number;
  lng: number;
}

export interface CommuterOrigin {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

/** Selectable commuter origins on the Public Risk Portal map (Jember landmarks). */
export const COMMUTER_ORIGINS: readonly CommuterOrigin[] = [
  { id: "alun-alun", name: "Alun-Alun Jember", lat: -8.1689, lng: 113.7022 },
  { id: "polije", name: "Politeknik Negeri Jember", lat: -8.1596, lng: 113.7228 },
  { id: "tawang-alun", name: "Terminal Tawang Alun", lat: -8.1935, lng: 113.6365 },
];

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Great-circle (haversine) distance in kilometres. */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Station queue estimate using the same M/M/1 service model as the regional
 * queue: rho = trailing 24h sales rate / (base rate x service headroom).
 * Returns null for empty stations (closed until next delivery).
 */
export function stationQueueMinutes(
  station: Pick<SpbuState, "klass" | "windowSum" | "baseRateKLh">,
  model: SimConfig["model"],
): number | null {
  if (station.klass === "empty") return null;
  const rho = station.windowSum / 24 / (station.baseRateKLh * model.serviceHeadroom);
  if (rho >= 1) return model.queueCapMinutes;
  return Math.min(model.queueCapMinutes, (model.serviceMinutes * rho) / (1 - rho));
}

/** All stations as public-safe views, sorted nearest-first from the citizen location. */
export function publicStations(
  sim: SimulationState,
  from: { lat: number; lng: number } = sim.cfg.userLocation,
): PublicStationView[] {
  return sim.spbu
    .map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      district: s.district,
      klass: s.klass,
      distanceKm: distanceKm(from, s),
      queueMinutes: stationQueueMinutes(s, sim.cfg.model),
      lat: s.lat,
      lng: s.lng,
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.id - b.id);
}

/** Next fixed official bulletin slot (every `intervalHours`, aligned to 00:00 WIB). */
export function nextBulletinAt(t: number, intervalHours = 3): number {
  return (Math.floor(t / intervalHours) + 1) * intervalHours;
}

/**
 * Projected return to NORMAL from the live state, assuming only decisions already
 * taken (no further approvals). Runs the deterministic engine on a clone up to the
 * scenario horizon; null means no recovery inside the horizon.
 */
export function projectNormalAt(sim: SimulationState): number | null {
  if (sim.region.status === "NORMAL") return sim.t;
  const probe = structuredClone(sim);
  const maxTicks = Math.round((probe.cfg.scenario.days * 24) / probe.cfg.tickHours);
  while (probe.tick < maxTicks) {
    step(probe);
    if (probe.region.status === "NORMAL") return probe.t;
  }
  return null;
}
