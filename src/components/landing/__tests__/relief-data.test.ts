import { describe, expect, it } from "vitest";
import { JEMBER_STATIONS } from "@/lib/engine/stations";
import { CORRIDOR_WAYPOINTS } from "@/lib/routing/osrm";
import { ROAD_NODES } from "@/lib/routing/east-java-roads";
import relief from "../relief-data.json";

const [west = 0, south = 0, east = 0, north = 0] = relief.bounds;
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const mercator = (lat: number) => Math.asinh(Math.tan(rad(lat)));
const scale = relief.width / rad(east - west);

/** Same Web Mercator projection the model was cut with. */
function project(lat: number, lng: number): [number, number] {
  return [rad(lng - (west + east) / 2) * scale, (mercator(lat) - (mercator(north) + mercator(south)) / 2) * scale];
}

function gap(a: readonly number[], b: readonly number[]): number {
  return Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0));
}

describe("landing relief data", () => {
  it("pins every Jember station, in engine order, where the engine says it is", () => {
    expect(relief.stations).toHaveLength(JEMBER_STATIONS.length);
    JEMBER_STATIONS.forEach((station, i) => {
      expect(gap(relief.stations[i] ?? [], project(station.lat, station.lng)), station.name).toBeLessThan(0.01);
    });
  });

  it("runs both Tanjungwangi roads from the terminal to the town square, one of them over Gumitir", () => {
    const square = ROAD_NODES.get(CORRIDOR_WAYPOINTS.gumitir.at(-1) ?? "")?.at;
    const port = ROAD_NODES.get(CORRIDOR_WAYPOINTS.gumitir[0])?.at;
    if (!square || !port) throw new Error("Road nodes missing");
    for (const route of [relief.routes.gumitir, relief.routes.north]) {
      expect(gap(route[0] ?? [], project(...port))).toBeLessThan(0.3);
      expect(gap(route.at(-1) ?? [], project(...square))).toBeLessThan(0.3);
    }
    const nearest = (route: number[][]) => Math.min(...route.map((point) => gap(point, relief.gumitir)));
    expect(nearest(relief.routes.gumitir)).toBeLessThan(0.3);
    expect(nearest(relief.routes.north)).toBeGreaterThan(1);
  });
});
