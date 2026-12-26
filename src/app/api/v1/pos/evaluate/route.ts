import { evaluateAnprFrame } from "@/lib/engine/pos";
import { AnprFrameInputSchema } from "@/lib/engine/types";
import { publish } from "@/lib/server/events";
import { ok, readBody } from "@/lib/server/http";
import { getRepository, type AnprEventRecord } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { toJson } from "@/lib/server/serialize";

export const dynamic = "force-dynamic";

const BodySchema = AnprFrameInputSchema.extend({ plateRaw: AnprFrameInputSchema.shape.plateRaw.max(16) }).strict();

/** "P 6104 RW" -> "P 6*** RW". Raw plates are never persisted (UU PDP No. 27/2022). */
function maskPlate(normalized: string | null): string | null {
  if (!normalized) return null;
  const [prefix, digits = "", suffix = ""] = normalized.split(" ");
  return `${prefix} ${digits.slice(0, 1)}*** ${suffix}`;
}

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, ["POS_OPERATOR"], "pos.evaluate");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const frame = body.data;
  const repo = getRepository();
  const result = repo.mutate((state) => {
    const { sim } = state;
    const decision = evaluateAnprFrame(frame, { active: sim.crisisMode.active, quota: sim.crisisMode.quota });
    const station = sim.cfg.posStation;
    const record: AnprEventRecord = {
      id: `ANPR-${String(state.revision).padStart(5, "0")}`,
      simHour: sim.t,
      station: station.spbuName,
      pump: station.pump,
      vehicleType: frame.vehicleType,
      plateToken: decision.plateToken,
      plateMasked: maskPlate(decision.normalizedPlate),
      allowed: decision.allowed,
      reason: decision.reason,
      dispenseLiters: decision.dispenseLiters,
      requiresManualReview: decision.requiresManualReview,
      mqttTopic: decision.mqttTopic,
    };
    state.anprEvents.push(record);

    if (!decision.allowed) {
      const spbu = sim.spbu.find((candidate) => candidate.name === station.spbuName);
      if (spbu) spbu.rejectedToday += 1;
      sim.totals.rejectedTx += 1;
      sim.totals.rejectedToday += 1;
      repo.audit(
        state,
        auth.role,
        "pos.violation",
        "blocked",
        `${station.spbuName} Pump ${station.pump}; ${frame.vehicleType}; ${decision.reason}; ${record.plateMasked ?? "unreadable"} (${decision.plateToken ?? "no-token"})`,
      );
    }
    return { decision, event: record, crisisModeActive: sim.crisisMode.active };
  });

  const revision = repo.read().revision;
  publish("pos.evaluated", toJson({ revision, event: result.event }));
  return ok(toJson({ revision, ...result }));
}
