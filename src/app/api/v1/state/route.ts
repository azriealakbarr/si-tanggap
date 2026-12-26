import { ok } from "@/lib/server/http";
import { getRepository } from "@/lib/server/repository";
import { taggedStateBody, stateView } from "@/lib/server/views";

export const dynamic = "force-dynamic";

/**
 * Default: plain JSON view per docs/09-API-CONTRACT.md. `?encoding=tagged` returns the
 * lossless engine snapshot (Infinity and Set tagged) consumed by the client store.
 */
export function GET(request: Request): Response {
  const state = getRepository().read();
  if (new URL(request.url).searchParams.get("encoding") === "tagged") {
    return new Response(taggedStateBody(state), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return ok(stateView(state));
}
