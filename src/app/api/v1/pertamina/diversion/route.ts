import { approveDiversion } from "@/lib/engine/sim";
import { publish } from "@/lib/server/events";
import { fail, ok } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { toJson } from "@/lib/server/serialize";
import { eventSummary } from "@/lib/server/views";

export const dynamic = "force-dynamic";

export function POST(request: Request): Response {
  const auth = authorize(request, ["PERTAMINA"], "diversion.approve");
  if (!auth.ok) return auth.response;

  const repo = getRepository();
  const pending = repo.read().sim.diversion;
  if (!pending || pending.approvedAt !== null) {
    return fail(409, "NO_PENDING_DIVERSION", "No cross-terminal bridging request is awaiting dispatch");
  }

  const result = repo.mutate((state) => {
    approveDiversion(state.sim);
    const diversion = state.sim.diversion;
    const plan = diversion?.plan.map((item) => `${item.name} ${item.kLday} kL/day`).join(", ") ?? "";
    repo.audit(state, auth.role, "diversion.approve", "applied", `Bridging dispatched: ${plan}; ${diversion?.trucks ?? 0} trucks`);
    return toJson({ ...eventSummary(state), diversion });
  });

  publish("diversion.approved", result);
  return ok(result);
}
