import { z } from "zod";
import { QuotaConfigSchema } from "@/lib/engine/types";
import { applyQuota } from "@/lib/ledger";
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
  const auth = authorize(request, "quota.update");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const { lockOnWatch, ...quota } = body.data;
  const result = getRepository().mutate((state) => {
    applyQuota(state, auth.role, quota, lockOnWatch);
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
