import { z } from "zod";
import { ok, readBody } from "@/lib/server/http";
import { DemoRoleSchema, ROLE_HEADER, roleCookie } from "@/lib/server/roles";

export const dynamic = "force-dynamic";

const BodySchema = z.object({ role: DemoRoleSchema }).strict();

export async function POST(request: Request): Promise<Response> {
  const body = await readBody(request, BodySchema);
  if (!body.ok) return body.response;
  const { role } = body.data;
  return ok(
    { role },
    { headers: { "Set-Cookie": roleCookie(role, request), [ROLE_HEADER]: role } },
  );
}
