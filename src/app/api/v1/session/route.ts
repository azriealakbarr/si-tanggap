import { ok } from "@/lib/server/http";
import { DemoRoleSchema, resolveRole, ROLE_HEADER } from "@/lib/server/roles";

export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  const role = resolveRole(request);
  return ok({ role, roles: DemoRoleSchema.options }, { headers: { [ROLE_HEADER]: role } });
}
