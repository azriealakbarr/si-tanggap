import { compareScenarios } from "@/lib/server/compare";
import { ok } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export function GET(): Response {
  return ok(compareScenarios());
}
