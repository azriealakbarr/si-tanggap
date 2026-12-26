import { z } from "zod";
import { setCrisisQuota } from "@/lib/engine/sim";
import { QuotaConfigSchema } from "@/lib/engine/types";
import { publish } from "@/lib/server/events";
import { ok, readBody } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { toJson } from "@/lib/server/serialize";
import { eventSummary } from "@/lib/server/views";

export const dynamic = "force-dynamic";

const QUOTA_TOPIC = "sitanggap/jbr/pos/quota-config";
const BodySchema = QuotaConfigSchema.extend({ lockOnWatch: z.boolean().optional() }).strict();

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, ["PERTAMINA"], "quota.update");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const { lockOnWatch, ...quota } = body.data;
  const repo = getRepository();
  const result = repo.mutate((state) => {
    setCrisisQuota(state.sim, quota);
    if (lockOnWatch !== undefined) state.sim.cfg = { ...state.sim.cfg, lockOnWatch };
    repo.audit(
      state,
      auth.role,
      "quota.update",
      "applied",
      `Quota ${quota.motorcycle}/${quota.car}/${quota.commercial} L (motorcycle/car/commercial); lockOnWatch=${state.sim.cfg.lockOnWatch}`,
    );
    return toJson({
      ...eventSummary(state),
      quota: state.sim.crisisMode.quota,
      lockOnWatch: state.sim.cfg.lockOnWatch,
      mqttTopic: QUOTA_TOPIC,
    });
  });

  publish("sim.updated", result);
  return ok(result);
}
