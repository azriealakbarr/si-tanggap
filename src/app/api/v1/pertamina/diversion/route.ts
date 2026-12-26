import { applyApproveDiversion, hasPendingDiversion } from "@/lib/ledger";
import { publish } from "@/lib/server/events";
import { fail, ok } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { toJson } from "@/lib/server/serialize";
import { eventSummary } from "@/lib/server/views";

export const dynamic = "force-dynamic";

export function POST(request: Request): Response {
  const auth = authorize(request, "diversion.approve");
  if (!auth.ok) return auth.response;

  const repo = getRepository();
  if (!hasPendingDiversion(repo.read().sim)) {
    return fail(409, "NO_PENDING_DIVERSION", "No cross-terminal bridging request is awaiting dispatch");
  }

  const result = repo.mutate((state) => {
    const diversion = applyApproveDiversion(state, auth.role);
    return toJson({ ...eventSummary(state), diversion });
  });

  publish("diversion.approved", result);
  return ok(result);
}
