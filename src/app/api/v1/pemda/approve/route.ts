import { z } from "zod";
import { approvePolicy, pendingPolicyStatus } from "@/lib/engine/sim";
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
  const auth = authorize(request, ["PEMDA"], "policy.approve");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const repo = getRepository();
  const status = pendingPolicyStatus(repo.read().sim);
  if (!status) return fail(409, "NO_PENDING_POLICY", "No WATCH or CRISIS circular is awaiting approval");

  const result = repo.mutate((state) => {
    approvePolicy(state.sim, body.data.itemIds);
    const policy = state.sim.policy[status];
    repo.audit(
      state,
      auth.role,
      "policy.approve",
      "applied",
      `${status} circular approved: ${policy?.items.join(", ") ?? ""}`,
    );
    return toJson({
      ...eventSummary(state),
      approvedStatus: status,
      policy,
      sla: state.sim.sla,
      diversion: state.sim.diversion,
    });
  });

  publish("policy.approved", result);
  return ok(result);
}
