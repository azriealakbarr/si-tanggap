import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { pseudonymizePlate } from "@/lib/engine/pos";
import { createSim } from "@/lib/engine/sim";

/**
 * UU PDP tokens for the deterministic speculator pool (index-aligned with
 * SimulationState.speculators), computed once at render on the server.
 */
export function buildSpeculatorTokens(): string[] {
  const sim = createSim(DEFAULT_CONFIG, { withSystem: true });
  return sim.speculators.map((record, index) =>
    pseudonymizePlate(`${record.plateMasked}#${index}`),
  );
}
