import { z } from "zod";
import { applyStep } from "@/lib/ledger";
import { publish } from "@/lib/server/events";
import { ok, readBody } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { eventSummary } from "@/lib/server/views";

export const dynamic = "force-dynamic";

const BodySchema = z.object({ ticks: z.number().int().min(1).max(96).default(1) }).strict();

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, "sim.step");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const { ticks } = body.data;
  const summary = getRepository().mutate((state) => {
    applyStep(state, auth.role, ticks);
    return eventSummary(state);
  });

  publish("sim.updated", summary);
  return ok(summary);
}
