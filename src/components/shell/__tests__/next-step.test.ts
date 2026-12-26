import { describe, expect, it } from "vitest";
import { createScene } from "@/lib/engine/scenes";
import { approveDiversion, approvePolicy } from "@/lib/engine/sim";
import { nextStep } from "../next-step";

function scene(id: string) {
  const sim = createScene(id);
  if (!sim) throw new Error(`missing scene ${id}`);
  return sim;
}

describe("nextStep", () => {
  it("walks the whole story from the opening crisis", () => {
    const sim = scene("crisis");
    expect(nextStep(sim, 0, "/public")).toMatchObject({ number: 1, href: "/pemda#sign" });
    approvePolicy(sim);
    expect(nextStep(sim, 0, "/pemda")).toMatchObject({ number: 2, href: "/pertamina#bridging" });
    approveDiversion(sim);
    expect(nextStep(sim, 0, "/pertamina")).toMatchObject({ number: 3, href: "/pos" });
    expect(nextStep(sim, 1, "/pos")).toMatchObject({ number: 4, href: "/public" });
    expect(nextStep(sim, 1, "/public")).toMatchObject({ number: 5, href: "/simulation" });
    expect(nextStep(sim, 1, "/simulation")).toBeNull();
  });

  it("skips Pertamina when the letter asked for no fuel", () => {
    const sim = scene("crisis");
    approvePolicy(sim, []);
    expect(nextStep(sim, 0, "/pemda")).toMatchObject({ number: 3 });
  });

  it("has no step before a crisis starts", () => {
    expect(nextStep(scene("normal"), 0, "/pemda")).toBeNull();
  });

  it("points at the open task in every later scene", () => {
    expect(nextStep(scene("watch"), 0, "/pemda")?.number).toBe(1);
    expect(nextStep(scene("diversion"), 0, "/pemda")?.number).toBe(2);
    expect(nextStep(scene("response"), 0, "/pemda")?.number).toBe(3);
  });
});
