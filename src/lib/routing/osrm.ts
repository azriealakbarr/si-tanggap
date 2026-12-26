import { z } from "zod";
import { haversineKm, ROAD_ADJACENCY, ROAD_NODES, type LatLng } from "./east-java-roads";

export type { LatLng } from "./east-java-roads";

export interface RoadRoute {
  /** Road-following polyline, [lat, lng] pairs from origin to destination. */
  coordinates: LatLng[];
  distanceKm: number;
  durationMin: number;
  source: "osrm" | "fallback";
}

/** Supply corridors drawn on the Regency Command map, as ordered road node waypoints. */
export const CORRIDOR_WAYPOINTS = {
  gumitir: ["tbbm-tanjungwangi", "kalibaru", "gumitir", "garahan", "silo", "alun-alun"],
  alternatif: ["tbbm-tanjungwangi", "situbondo", "bondowoso", "arjasa", "alun-alun"],
  malang: ["tbbm-malang", "probolinggo", "lumajang", "tanggul", "alun-alun"],
  surabaya: ["tbbm-surabaya", "probolinggo", "lumajang", "tanggul", "alun-alun"],
} as const satisfies Record<string, readonly string[]>;

export type CorridorId = keyof typeof CORRIDOR_WAYPOINTS;

export function isCorridorId(id: string): id is CorridorId {
  return id in CORRIDOR_WAYPOINTS;
}

/** Waypoint coordinates for a corridor. */
export function corridorWaypoints(id: CorridorId): LatLng[] {
  return CORRIDOR_WAYPOINTS[id].map((nodeId) => {
    const node = ROAD_NODES.get(nodeId);
    if (!node) throw new Error(`Unknown road node ${nodeId}`);
    return node.at;
  });
}

const OSRM_BASE = "https://router.project-osrm.org/route/v1/driving";
/** Driving speed assumed on the short connector from a road node to the exact point. */
const LAST_MILE_KMH = 20;
/** Connectors shorter than this (km) are drawn as a single segment. */
const SNAP_KM = 0.05;

/** OSRM expects `lng,lat` pairs separated by `;`. */
export function buildOsrmUrl(waypoints: readonly LatLng[]): string {
  const coords = waypoints.map(([lat, lng]) => `${lng.toFixed(6)},${lat.toFixed(6)}`).join(";");
  return `${OSRM_BASE}/${coords}?overview=full&geometries=geojson`;
}

function nearestNode(point: LatLng): string {
  let bestId = "alun-alun";
  let bestKm = Infinity;
  for (const node of ROAD_NODES.values()) {
    const km = haversineKm(point, node.at);
    if (km < bestKm) {
      bestKm = km;
      bestId = node.id;
    }
  }
  return bestId;
}

/** Dijkstra shortest driving time between two road nodes. Returns node ids and minutes. */
function shortestPath(from: string, to: string): { nodes: string[]; minutes: number; km: number } {
  const minutes = new Map<string, number>([[from, 0]]);
  const km = new Map<string, number>([[from, 0]]);
  const previous = new Map<string, string>();
  const open = new Set<string>([from]);
  const closed = new Set<string>();

  while (open.size > 0) {
    let current: string | undefined;
    for (const id of open) {
      if (current === undefined || (minutes.get(id) ?? Infinity) < (minutes.get(current) ?? Infinity)) current = id;
    }
    if (current === undefined) break;
    open.delete(current);
    if (current === to) break;
    closed.add(current);
    for (const edge of ROAD_ADJACENCY.get(current) ?? []) {
      if (closed.has(edge.to)) continue;
      const cost = (minutes.get(current) ?? 0) + (edge.km / edge.speedKmh) * 60;
      if (cost < (minutes.get(edge.to) ?? Infinity)) {
        minutes.set(edge.to, cost);
        km.set(edge.to, (km.get(current) ?? 0) + edge.km);
        previous.set(edge.to, current);
        open.add(edge.to);
      }
    }
  }

  const nodes = [to];
  let cursor = to;
  while (cursor !== from) {
    const prev = previous.get(cursor);
    if (prev === undefined) return { nodes: [from], minutes: 0, km: 0 };
    nodes.unshift(prev);
    cursor = prev;
  }
  return { nodes, minutes: minutes.get(to) ?? 0, km: km.get(to) ?? 0 };
}

/** Street-grid connector: travel along the latitude first, then the longitude. */
function connector(from: LatLng, to: LatLng): { points: LatLng[]; km: number } {
  if (haversineKm(from, to) < SNAP_KM) return { points: [to], km: haversineKm(from, to) };
  const elbow: LatLng = [to[0], from[1]];
  return { points: [elbow, to], km: haversineKm(from, elbow) + haversineKm(elbow, to) };
}

function pushUnique(target: LatLng[], points: readonly LatLng[]): void {
  for (const point of points) {
    const last = target[target.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) target.push(point);
  }
}

/**
 * Offline road-following route through the East Java arterial graph. Each leg snaps
 * to the nearest road node at both ends, follows the shortest-time node path, and
 * uses street-grid connectors for the last mile. Never returns a straight chord
 * between two distant points.
 */
export function fallbackRoadRoute(waypoints: readonly LatLng[]): RoadRoute {
  const first = waypoints[0];
  if (!first) return { coordinates: [], distanceKm: 0, durationMin: 0, source: "fallback" };
  const coordinates: LatLng[] = [first];
  let distanceKm = 0;
  let durationMin = 0;

  for (let i = 1; i < waypoints.length; i++) {
    const from = waypoints[i - 1];
    const to = waypoints[i];
    if (!from || !to) continue;
    const startId = nearestNode(from);
    const endId = nearestNode(to);

    if (startId === endId) {
      const leg = connector(from, to);
      pushUnique(coordinates, leg.points);
      distanceKm += leg.km;
      durationMin += (leg.km / LAST_MILE_KMH) * 60;
      continue;
    }

    const path = shortestPath(startId, endId);
    const startAt = ROAD_NODES.get(startId)?.at ?? from;
    const endAt = ROAD_NODES.get(endId)?.at ?? to;
    const onRamp = connector(from, startAt);
    const offRamp = connector(endAt, to);
    pushUnique(coordinates, onRamp.points);
    pushUnique(
      coordinates,
      path.nodes.map((id) => ROAD_NODES.get(id)?.at ?? startAt),
    );
    pushUnique(coordinates, offRamp.points);
    distanceKm += onRamp.km + path.km + offRamp.km;
    durationMin += path.minutes + ((onRamp.km + offRamp.km) / LAST_MILE_KMH) * 60;
  }

  return {
    coordinates,
    distanceKm: Number(distanceKm.toFixed(2)),
    durationMin: Number(durationMin.toFixed(1)),
    source: "fallback",
  };
}

/** Position at `fraction` (0..1) of the travelled distance along a road polyline. */
export function pointAlongRoute(coordinates: readonly LatLng[], fraction: number): LatLng | null {
  const first = coordinates[0];
  if (!first) return null;
  const legs: number[] = [];
  for (let i = 1; i < coordinates.length; i++) {
    const a = coordinates[i - 1];
    const b = coordinates[i];
    legs.push(a && b ? haversineKm(a, b) : 0);
  }
  const total = legs.reduce((n, km) => n + km, 0);
  let remaining = Math.min(1, Math.max(0, fraction)) * total;
  for (let i = 0; i < legs.length; i++) {
    const km = legs[i] ?? 0;
    const a = coordinates[i];
    const b = coordinates[i + 1];
    if (!a || !b) continue;
    if (remaining <= km && km > 0) {
      const t = remaining / km;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    remaining -= km;
  }
  return coordinates[coordinates.length - 1] ?? first;
}

const OsrmResponseSchema = z.object({
  code: z.literal("Ok"),
  routes: z
    .array(
      z.object({
        distance: z.number().nonnegative(),
        duration: z.number().nonnegative(),
        geometry: z.object({
          coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
        }),
      }),
    )
    .min(1),
});

/** Parse an OSRM `route` response into a RoadRoute, or null when it is unusable. */
export function parseOsrmRoute(body: unknown): RoadRoute | null {
  const parsed = OsrmResponseSchema.safeParse(body);
  if (!parsed.success) return null;
  const route = parsed.data.routes[0];
  if (!route) return null;
  return {
    coordinates: route.geometry.coordinates.map(([lng, lat]): LatLng => [lat, lng]),
    distanceKm: Number((route.distance / 1000).toFixed(2)),
    durationMin: Number((route.duration / 60).toFixed(1)),
    source: "osrm",
  };
}

type Fetcher = (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

const cache = new Map<string, Promise<RoadRoute>>();
let osrmUnavailable = false;

function cacheKey(waypoints: readonly LatLng[]): string {
  return waypoints.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join(";");
}

/** Clears the in-memory route cache and the OSRM availability flag. */
export function clearRouteCache(): void {
  cache.clear();
  osrmUnavailable = false;
}

async function requestOsrm(waypoints: readonly LatLng[], fetcher: Fetcher, timeoutMs: number): Promise<RoadRoute> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(buildOsrmUrl(waypoints), { signal: controller.signal });
    if (!response.ok) throw new Error("OSRM request failed");
    const route = parseOsrmRoute(await response.json());
    if (!route) throw new Error("OSRM returned no route");
    return route;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Road route through the waypoints from the OSRM public driving API, memoised per
 * waypoint list. Any network error, timeout or unusable response falls back to the
 * deterministic arterial geometry, and later calls skip OSRM for the session.
 * Never rejects.
 */
export function fetchRoadRoute(
  waypoints: readonly LatLng[],
  options: { fetcher?: Fetcher; timeoutMs?: number } = {},
): Promise<RoadRoute> {
  const key = cacheKey(waypoints);
  const cached = cache.get(key);
  if (cached) return cached;

  const fetcher: Fetcher | undefined =
    options.fetcher ?? (typeof fetch === "function" ? (url, init) => fetch(url, init) : undefined);
  const pending =
    osrmUnavailable || !fetcher || waypoints.length < 2
      ? Promise.resolve(fallbackRoadRoute(waypoints))
      : requestOsrm(waypoints, fetcher, options.timeoutMs ?? 4500).catch(() => {
          osrmUnavailable = true;
          return fallbackRoadRoute(waypoints);
        });
  cache.set(key, pending);
  return pending;
}
