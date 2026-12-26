/**
 * Demo role guard shared by the `/api/v1/*` route handlers and the offline
 * `mock` client store, so both modes answer the same `403 FORBIDDEN_ROLE`
 * (docs/09-API-CONTRACT.md). `ADMIN` may run every command.
 */
export const DEMO_ROLES = ["PEMDA", "PERTAMINA", "POS_OPERATOR", "PUBLIC", "ADMIN"] as const;
export type DemoRole = (typeof DEMO_ROLES)[number];

export const COMMAND_ROLES = {
  "scene.load": ["PEMDA", "PERTAMINA"],
  "sim.step": ["PEMDA", "PERTAMINA"],
  "policy.approve": ["PEMDA"],
  "diversion.approve": ["PERTAMINA"],
  "quota.update": ["PERTAMINA"],
  "pos.evaluate": ["POS_OPERATOR"],
  "report.submit": ["PUBLIC", "PEMDA"],
} as const satisfies Record<string, readonly DemoRole[]>;

export type CommandAction = keyof typeof COMMAND_ROLES;

function canRunCommand(role: DemoRole, allowed: readonly DemoRole[]): boolean {
  return role === "ADMIN" || allowed.includes(role);
}

export function canRun(role: DemoRole, action: CommandAction): boolean {
  return canRunCommand(role, COMMAND_ROLES[action]);
}

/** Roles that may run `action`, always ending with ADMIN. */
export function permittedRoles(action: CommandAction): DemoRole[] {
  return [...new Set<DemoRole>([...COMMAND_ROLES[action], "ADMIN"])];
}

export function forbiddenMessage(role: DemoRole, action: CommandAction): string {
  return `Role ${role} may not perform ${action}. Requires ${permittedRoles(action).join(", ")}.`;
}
