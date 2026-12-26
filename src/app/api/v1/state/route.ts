import { ok } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { stateView } from "@/lib/server/views";

export const dynamic = "force-dynamic";

export function GET(): Response {
  return ok(stateView(getRepository().read()));
}
