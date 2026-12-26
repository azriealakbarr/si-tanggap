import { describe, expect, it } from "vitest";
import { createScene } from "@/lib/engine/scenes";
import { stationsShortOfTanker } from "../shortfall";

const station = (id: number, hoursLeft: number, etaHours: number) => ({ id, hoursLeft, etaHours });

describe("stationsShortOfTanker", () => {
  it("keeps only stations that run dry before their tanker, longest gap first", () => {
    const short = stationsShortOfTanker([station(1, 10, 12), station(2, 30, 12), station(3, 4, 14), station(4, 12, 12)]);
    expect(short.map((s) => [s.id, s.shortHours])).toEqual([
      [3, 10],
      [1, 2],
    ]);
  });

  it("agrees with the engine ratio R < 1 on a crisis scene", () => {
    const sim = createScene("crisis");
    expect(sim).toBeDefined();
    const spbu = sim?.spbu ?? [];
    expect(stationsShortOfTanker(spbu).length).toBe(spbu.filter((s) => s.r < 1).length);
    expect(stationsShortOfTanker(spbu).length).toBeGreaterThan(0);
  });
});
