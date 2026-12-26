import { recommendations } from "@/lib/engine/ews";
import { metrics, pendingPolicyStatus, slaCompliance, stockOutlook } from "@/lib/engine/sim";
import type { StoreState } from "./repository";
import { encodeState } from "@/lib/state-codec";
import { toJson } from "./serialize";

/**
 * Small JSON-safe payload attached to SSE events so tabs can decide whether to
 * refetch `/state`. A non-finite `r` serializes to `null`.
 */
export function eventSummary(state: StoreState) {
  const { sim } = state;
  return {
    revision: state.revision,
    scene: sim.scene,
    t: sim.t,
    tick: sim.tick,
    status: sim.region.status,
    r: sim.region.r,
    crisisModeActive: sim.crisisMode.active,
    pendingPolicy: pendingPolicyStatus(sim),
    pendingDiversion: sim.diversion !== null && sim.diversion.approvedAt === null,
  };
}

export function stateView(state: StoreState) {
  const { sim } = state;
  const pendingPolicy = pendingPolicyStatus(sim);
  return toJson({
    revision: state.revision,
    dataLabel: "Simulated Telemetry Sandbox",
    snapshot: sim,
    metrics: metrics(sim),
    stockOutlook: stockOutlook(sim),
    slaCompliance: slaCompliance(sim),
    pending: {
      policy: pendingPolicy,
      recommendations: pendingPolicy ? recommendations(pendingPolicy, sim.cfg) : [],
      diversion: sim.diversion !== null && sim.diversion.approvedAt === null,
    },
    anprEvents: state.anprEvents,
  });
}

/**
 * Lossless envelope for `GET /api/v1/state?encoding=tagged`: the client store decodes it
 * with `decodeState` and recomputes metrics locally with the same deterministic engine.
 */
export function taggedStateBody(state: StoreState): string {
  return encodeState({
    success: true,
    data: {
      revision: state.revision,
      dataLabel: "Simulated Telemetry Sandbox",
      snapshot: state.sim,
      anprEvents: state.anprEvents,
    },
  });
}
