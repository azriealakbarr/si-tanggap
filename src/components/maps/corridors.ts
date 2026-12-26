import { isDisrupted } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import type { CorridorId } from "@/lib/routing/osrm";

export type CorridorState = "active" | "standby" | "disrupted";

export const CORRIDOR_META: Record<CorridorId, { terminal: string; label: string; sourceId: string }> = {
  gumitir: { terminal: "TBBM Tanjungwangi", label: "Mount Gumitir", sourceId: "tanjungwangi" },
  alternatif: { terminal: "TBBM Tanjungwangi", label: "Northern detour (Situbondo, Bondowoso)", sourceId: "tanjungwangi" },
  malang: { terminal: "TBBM Malang", label: "Probolinggo, Lumajang", sourceId: "malang" },
  surabaya: { terminal: "TBBM Surabaya Group", label: "Probolinggo, Lumajang", sourceId: "surabaya" },
};

export const CORRIDOR_IDS: readonly CorridorId[] = ["gumitir", "alternatif", "malang", "surabaya"];

export function corridorState(sim: SimulationState, id: CorridorId): CorridorState {
  if (id === "gumitir") return isDisrupted(sim) ? "disrupted" : "active";
  if (id === "alternatif") return isDisrupted(sim) ? "active" : "standby";
  const sourceId = CORRIDOR_META[id].sourceId;
  return sim.sources.some((s) => s.active && s.id === sourceId) ? "active" : "standby";
}

/** Primary corridors carry TBBM Tanjungwangi supply; the rest are cross-terminal bridging. */
export function isBridgingCorridor(id: CorridorId): boolean {
  return id === "malang" || id === "surabaya";
}
