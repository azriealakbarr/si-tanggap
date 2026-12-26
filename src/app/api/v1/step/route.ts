import { z } from "zod";
import { step } from "@/lib/engine/sim";
import { publish } from "@/lib/server/events";
import { ok, readBody } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { eventSummary } from "@/lib/server/views";

export const dynamic = "force-dynamic";

const BodySchema = z.object({ ticks: z.number().int().min(1).max(96).default(1) }).strict();

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, ["PEMDA", "PERTAMINA"], "sim.step");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const { ticks } = body.data;
  const repo = getRepository();
  const summary = repo.mutate((state) => {
    const from = state.sim.t;
    for (let i = 0; i < ticks; i++) step(state.sim);
    repo.audit(state, auth.role, "sim.step", "applied", `Advanced ${ticks} tick(s) from H+${from.toFixed(2)}`);
    return eventSummary(state);
  });

  publish("sim.updated", summary);
  return ok(summary);
}
