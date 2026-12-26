import { afterEach, describe, expect, it, vi } from "vitest";
import { haversineKm, ROAD_ADJACENCY, ROAD_NODES } from "../east-java-roads";
import {
  buildOsrmUrl,
  clearRouteCache,
  CORRIDOR_WAYPOINTS,
  corridorWaypoints,
  fallbackRoadRoute,
  fetchRoadRoute,
  parseOsrmRoute,
  pointAlongRoute,
  type CorridorId,
  type LatLng,
} from "../osrm";

function node(id: string): LatLng {
  const found = ROAD_NODES.get(id);
  if (!found) throw new Error(`missing node ${id}`);
  return found.at;
}

function containsPoint(route: readonly LatLng[], point: LatLng): boolean {
  return route.some(([lat, lng]) => lat === point[0] && lng === point[1]);
}

function longestSegmentKm(route: readonly LatLng[]): number {
  let max = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1];
    const b = route[i];
    if (a && b) max = Math.max(max, haversineKm(a, b));
  }
  return max;
}

afterEach(() => {
  clearRouteCache();
});

describe("East Java arterial road graph", () => {
  it("is fully connected from every terminal to Jember", () => {
    for (const terminal of ["tbbm-tanjungwangi", "tbbm-malang", "tbbm-surabaya"]) {
      const route = fallbackRoadRoute([node(terminal), node("alun-alun")]);
      expect(route.coordinates[0]).toEqual(node(terminal));
      expect(route.coordinates[route.coordinates.length - 1]).toEqual(node("alun-alun"));
      expect(route.coordinates.length).toBeGreaterThan(4);
    }
    for (const [id, edges] of ROAD_ADJACENCY) {
      expect(edges.length, id).toBeGreaterThan(0);
    }
  });
});

describe("fallbackRoadRoute", () => {
  it("routes TBBM Tanjungwangi through Kalibaru, Mount Gumitir, Garahan and Silo", () => {
    const route = fallbackRoadRoute(corridorWaypoints("gumitir"));
    for (const id of ["kalibaru", "gumitir", "garahan", "silo"]) {
      expect(containsPoint(route.coordinates, node(id)), id).toBe(true);
    }
    const ids = route.coordinates.map(([lat, lng]) =>
      [...ROAD_NODES.values()].find((n) => n.at[0] === lat && n.at[1] === lng)?.id,
    );
    expect(ids.indexOf("kalibaru")).toBeLessThan(ids.indexOf("garahan"));
    expect(ids.indexOf("garahan")).toBeLessThan(ids.indexOf("silo"));
  });

  it("routes TBBM Malang and TBBM Surabaya Group via Probolinggo, Lumajang and Tanggul", () => {
    for (const id of ["malang", "surabaya"] as const) {
      const route = fallbackRoadRoute(corridorWaypoints(id));
      for (const town of ["probolinggo", "lumajang", "tanggul"]) {
        expect(containsPoint(route.coordinates, node(town)), `${id} ${town}`).toBe(true);
      }
    }
  });

  it("never draws a straight chord: road distance exceeds the great-circle distance", () => {
    for (const id of Object.keys(CORRIDOR_WAYPOINTS) as CorridorId[]) {
      const waypoints = corridorWaypoints(id);
      const route = fallbackRoadRoute(waypoints);
      const first = waypoints[0];
      const last = waypoints[waypoints.length - 1];
      if (!first || !last) throw new Error("empty corridor");
      expect(route.distanceKm).toBeGreaterThan(haversineKm(first, last));
      expect(longestSegmentKm(route.coordinates)).toBeLessThan(haversineKm(first, last) * 0.6);
      expect(route.durationMin).toBeGreaterThan(0);
      expect(route.source).toBe("fallback");
    }
  });

  it("uses street-grid connectors for urban commuter trips instead of a diagonal line", () => {
    const origin: LatLng = [-8.1596, 113.7228];
    const station: LatLng = [-8.205, 113.62];
    const route = fallbackRoadRoute([origin, station]);
    expect(route.coordinates[0]).toEqual(origin);
    expect(route.coordinates[route.coordinates.length - 1]).toEqual(station);
    expect(route.coordinates.length).toBeGreaterThan(3);
    expect(route.distanceKm).toBeGreaterThan(haversineKm(origin, station));
  });

  it("is deterministic", () => {
    const a = fallbackRoadRoute(corridorWaypoints("alternatif"));
    const b = fallbackRoadRoute(corridorWaypoints("alternatif"));
    expect(a).toEqual(b);
    expect(containsPoint(a.coordinates, node("situbondo"))).toBe(true);
    expect(containsPoint(a.coordinates, node("bondowoso"))).toBe(true);
  });
});

describe("OSRM client", () => {
  const osrmBody = {
    code: "Ok",
    routes: [
      {
        distance: 12345,
        duration: 1260,
        geometry: {
          coordinates: [
            [113.7228, -8.1596],
            [113.7, -8.17],
            [113.62, -8.205],
          ],
        },
      },
    ],
  };

  it("builds a driving URL with lng,lat order, full overview and GeoJSON geometry", () => {
    expect(buildOsrmUrl([[-8.1596, 113.7228], [-8.205, 113.62]])).toBe(
      "https://router.project-osrm.org/route/v1/driving/113.722800,-8.159600;113.620000,-8.205000?overview=full&geometries=geojson",
    );
  });

  it("parses OSRM geometry into [lat, lng] with km and minutes", () => {
    const route = parseOsrmRoute(osrmBody);
    expect(route).toEqual({
      coordinates: [
        [-8.1596, 113.7228],
        [-8.17, 113.7],
        [-8.205, 113.62],
      ],
      distanceKm: 12.35,
      durationMin: 21,
      source: "osrm",
    });
    expect(parseOsrmRoute({ code: "NoRoute", routes: [] })).toBeNull();
  });

  it("caches routes in memory per waypoint list", async () => {
    const fetcher = vi.fn(async () => ({ ok: true, json: async () => osrmBody }));
    const waypoints: LatLng[] = [
      [-8.1596, 113.7228],
      [-8.205, 113.62],
    ];
    const first = await fetchRoadRoute(waypoints, { fetcher });
    const second = await fetchRoadRoute(waypoints, { fetcher });
    expect(first.source).toBe("osrm");
    expect(second).toBe(first);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("falls back to arterial geometry on network failure and skips OSRM afterwards", async () => {
    const fetcher = vi.fn(async () => {
      throw new Error("offline");
    });
    const route = await fetchRoadRoute(corridorWaypoints("gumitir"), { fetcher });
    expect(route).toEqual(fallbackRoadRoute(corridorWaypoints("gumitir")));
    const next = await fetchRoadRoute(corridorWaypoints("malang"), { fetcher });
    expect(next.source).toBe("fallback");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("falls back when OSRM answers with an unusable body", async () => {
    const fetcher = vi.fn(async () => ({ ok: true, json: async () => ({ code: "Ok", routes: [] }) }));
    const route = await fetchRoadRoute(corridorWaypoints("surabaya"), { fetcher });
    expect(route.source).toBe("fallback");
  });
});

describe("pointAlongRoute", () => {
  it("interpolates by travelled distance and clamps to the ends", () => {
    const line: LatLng[] = [
      [0, 0],
      [0, 1],
      [0, 3],
    ];
    expect(pointAlongRoute(line, 0)).toEqual([0, 0]);
    expect(pointAlongRoute(line, 1)).toEqual([0, 3]);
    expect(pointAlongRoute(line, 2)).toEqual([0, 3]);
    const mid = pointAlongRoute(line, 0.5);
    expect(mid?.[1]).toBeCloseTo(1.5, 5);
    expect(pointAlongRoute([], 0.5)).toBeNull();
  });
});
