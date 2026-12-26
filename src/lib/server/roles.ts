import { z } from "zod";
import { fail } from "./http";
import { getRepository } from "./repository";

export const DemoRoleSchema = z.enum(["PEMDA", "PERTAMINA", "POS_OPERATOR", "PUBLIC", "ADMIN"]);
export type DemoRole = z.infer<typeof DemoRoleSchema>;

const ROLE_COOKIE = "sitanggap_role";
export const ROLE_HEADER = "X-Demo-Role";
const DEFAULT_ROLE: DemoRole = "PUBLIC";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 12;

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Active demo role resolution order: `X-Demo-Role` header, then `sitanggap_role` cookie,
 * then least-privilege `PUBLIC`. Unknown values are ignored.
 */
export function resolveRole(request: Request): DemoRole {
  const candidates = [
    request.headers.get(ROLE_HEADER),
    readCookie(request.headers.get("cookie"), ROLE_COOKIE),
  ];
  for (const candidate of candidates) {
    const parsed = DemoRoleSchema.safeParse(candidate?.trim().toUpperCase());
    if (parsed.success) return parsed.data;
  }
  return DEFAULT_ROLE;
}

export function roleCookie(role: DemoRole, request: Request): string {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${ROLE_COOKIE}=${role}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; HttpOnly; SameSite=Lax${secure}`;
}

type Authorization = { ok: true; role: DemoRole } | { ok: false; response: Response };

/** Strict role guard. Denied attempts are written to the audit log and answered with 403. */
export function authorize(
  request: Request,
  allowed: readonly DemoRole[],
  action: string,
): Authorization {
  const role = resolveRole(request);
  if (role === "ADMIN" || allowed.includes(role)) return { ok: true, role };

  const permitted = [...new Set([...allowed, "ADMIN"])].join(", ");
  getRepository().recordDenied(role, action, `Requires ${permitted}`);
  return {
    ok: false,
    response: fail(403, "FORBIDDEN_ROLE", `Role ${role} may not perform ${action}. Requires ${permitted}.`),
  };
}
