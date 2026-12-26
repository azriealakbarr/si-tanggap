import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import { distanceKm } from "../public";
import { createSim } from "../sim";

const { spbu } = createSim();

/** OpenStreetMap `amenity=fuel` positions, a source independent from the registry coordinates. */
const OSM_REFERENCE = [
  { code: "54.681.02", lat: -8.19717, lng: 113.63473 },
  { code: "54.681.04", lat: -8.17872, lng: 113.67942 },
  { code: "54.681.16", lat: -8.35913, lng: 113.47208 },
  { code: "54.681.18", lat: -8.15992, lng: 113.72 },
  { code: "54.681.21", lat: -8.18021, lng: 113.86474 },
  { code: "54.681.27", lat: -8.30737, lng: 113.43874 },
  { code: "54.681.28", lat: -8.11624, lng: 113.74883 },
  { code: "54.681.32", lat: -8.1261, lng: 113.37733 },
];

describe("Jember station registry", () => {
  it("lists 41 distinct stations", () => {
    expect(spbu).toHaveLength(41);
    expect(new Set(spbu.map((s) => s.code)).size).toBe(41);
    expect(new Set(spbu.map((s) => s.name)).size).toBe(41);
  });

  it("never uses 54.681.05, which is absent from the ESDM distributor list", () => {
    expect(spbu.map((s) => s.code)).not.toContain("54.681.05");
  });

  it.each(OSM_REFERENCE)("places $code within 100 m of its OpenStreetMap position", ({ code, lat, lng }) => {
    const station = spbu.find((s) => s.code === code);
    expect(station).toBeDefined();
    if (station) expect(distanceKm(station, { lat, lng })).toBeLessThan(0.1);
  });

  it("keeps stations in place when the simulation seed changes", () => {
    const position = (s: { code: string; lat: number; lng: number }) => [s.code, s.lat, s.lng];
    const reseeded = createSim({ ...DEFAULT_CONFIG, seed: DEFAULT_CONFIG.seed + 1 }).spbu;
    expect(reseeded.map(position)).toEqual(spbu.map(position));
  });

  it("keeps stations at least 100 m apart", () => {
    const tooClose = spbu.flatMap((a, i) =>
      spbu.slice(i + 1).filter((b) => distanceKm(a, b) < 0.1).map((b) => `${a.code} ${b.code}`),
    );
    expect(tooClose).toEqual([]);
  });

  it("registers the ANPR demo station under its real number", () => {
    expect(spbu.find((s) => s.name === DEFAULT_CONFIG.posStation.spbuName)?.code).toBe("54.681.02");
  });
});
