import { createScene } from "@/lib/engine/scenes";
import type { QuotaConfig, SimulationState } from "@/lib/engine/types";

let cached: SimulationState | null = null;

/** Deterministic `anpr-block` scene: CRISIS lock active at SPBU Tawang Alun Pump 3. */
export function posScene(): SimulationState {
  if (!cached) {
    const sim = createScene("anpr-block");
    if (!sim) throw new Error("Scene anpr-block is not defined");
    cached = sim;
  }
  return cached;
}

export function posLockMode(): { active: boolean; quota: QuotaConfig } {
  const sim = posScene();
  return { active: sim.crisisMode.active, quota: { ...sim.crisisMode.quota } };
}
