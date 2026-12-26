import { z } from "zod";
import { pendingPolicyStatus } from "@/lib/engine/sim";
import { applyApprovePolicy } from "@/lib/ledger";
import { publish } from "@/lib/server/events";
import { fail, ok, readBody } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { toJson } from "@/lib/server/serialize";
import { eventSummary } from "@/lib/server/views";

export const dynamic = "force-dynamic";

const BodySchema = z
  .object({ itemIds: z.array(z.string().min(1).max(64)).max(20).optional() })
  .strict();

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, "policy.approve");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const repo = getRepository();
  if (!pendingPolicyStatus(repo.read().sim)) {
    return fail(409, "NO_PENDING_POLICY", "No WATCH or CRISIS circular is awaiting approval");
  }

  const result = repo.mutate((state) => {
    const approved = applyApprovePolicy(state, auth.role, body.data.itemIds);
    return toJson({
      ...eventSummary(state),
      approvedStatus: approved?.status ?? null,
      policy: approved?.policy ?? null,
      sla: state.sim.sla,
      diversion: state.sim.diversion,
    });
  });

  publish("policy.approved", result);
  return ok(result);
}
