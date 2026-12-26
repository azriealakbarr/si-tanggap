import { describe, expect, it } from "vitest";
import type { StockClass } from "@/lib/engine/types";
import { nearestShortlist } from "../shortlist";

/** Stations ordered by distance, one letter per class. */
function stations(classes: string): { id: number; klass: StockClass }[] {
  const byLetter: Record<string, StockClass> = { s: "safe", w: "watch", c: "critical", e: "empty" };
  return [...classes].map((letter, id) => ({ id, klass: byLetter[letter] ?? "watch" }));
}

const ids = (classes: string) => nearestShortlist(stations(classes)).map((s) => s.id);

describe("nearestShortlist", () => {
  it("swaps the fifth row for the nearest Safe station when none is closer", () => {
    expect(ids("wwwwwwcsws")).toEqual([0, 1, 2, 3, 7]);
  });

  it("keeps plain distance order when a Safe station is already listed or none exists", () => {
    expect(ids("wswwwwws")).toEqual([0, 1, 2, 3, 4]);
    expect(ids("wwwwswws")).toEqual([0, 1, 2, 3, 4]);
    expect(ids("wwwwwwww")).toEqual([0, 1, 2, 3, 4]);
    expect(ids("ww")).toEqual([0, 1]);
  });
});
