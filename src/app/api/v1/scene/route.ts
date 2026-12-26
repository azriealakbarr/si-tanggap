import { z } from "zod";
import { SCENE_LIST } from "@/lib/engine/scenes";
import { applyLoadScene } from "@/lib/ledger";
import { publish } from "@/lib/server/events";
import { ok, readBody } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { authorize } from "@/lib/server/roles";
import { eventSummary } from "@/lib/server/views";

export const dynamic = "force-dynamic";

const SCENE_IDS = SCENE_LIST.map((scene) => scene.id);

const BodySchema = z
  .object({
    sceneId: z.string().refine((id) => SCENE_IDS.includes(id), {
      message: `Unknown scene. Expected one of ${SCENE_IDS.join(", ")}`,
    }),
    lockOnWatch: z.boolean().optional(),
  })
  .strict();

export async function POST(request: Request): Promise<Response> {
  const auth = authorize(request, "scene.load");
  if (!auth.ok) return auth.response;
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;

  const { sceneId, lockOnWatch } = body.data;
  const summary = getRepository().mutate((state) => {
    applyLoadScene(state, auth.role, sceneId, lockOnWatch);
    return eventSummary(state);
  });

  publish("sim.updated", summary);
  return ok(summary);
}
