import { publish } from "@/lib/server/events";
import { ok } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { resolveRole } from "@/lib/server/roles";
import { eventSummary } from "@/lib/server/views";

export const dynamic = "force-dynamic";

export function POST(request: Request): Response {
  const state = getRepository().reset(resolveRole(request));
  const summary = eventSummary(state);
  publish("demo.reset", summary);
  return ok(summary);
}
