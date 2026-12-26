import { AnprFrameInputSchema } from "@/lib/engine/types";
import { applyEvaluateFrame } from "@/lib/ledger";
import { publish } from "@/lib/server/events";
import { ok, readBody } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { toJson } from "@/lib/server/serialize";

export const dynamic = "force-dynamic";

const BodySchema = AnprFrameInputSchema.extend({ plateRaw: AnprFrameInputSchema.shape.plateRaw.max(16) }).strict();

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, "pos.evaluate");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const repo = getRepository();
  const result = repo.mutate((state) => applyEvaluateFrame(state, auth.role, body.data));

  const revision = repo.read().revision;
  publish("pos.evaluated", toJson({ revision, event: result.event }));
  return ok(toJson({ revision, ...result }));
}
