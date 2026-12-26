"use client";

import { Lock } from "lucide-react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { COMMAND_ROLES, permittedRoles, type CommandAction } from "@/lib/access";

/**
 * Inline role guard hint mirroring the API `403 FORBIDDEN_ROLE` rule. The command
 * button stays enabled, so an attempt still reaches the guard and raises the
 * shell notice; this hint offers the same one-click role switch up front.
 */
export function RoleGuardNotice({ action }: { action: CommandAction }) {
  const { role, setRole } = useWorkspace();
  const target = COMMAND_ROLES[action][0];
  return (
    <div
      role="note"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm bg-crisis-bg px-3 py-2 text-sm text-crisis-fg"
    >
      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <span className="font-mono text-[13px]">{role}</span> lacks{" "}
        <span className="font-mono text-[13px]">{action}</span>. Requires{" "}
        <span className="font-mono text-[13px]">{permittedRoles(action).join(" / ")}</span>.
      </p>
      <button
        type="button"
        onClick={() => setRole(target)}
        className="inline-flex min-h-11 items-center rounded-sm border border-current px-3 text-sm font-semibold md:min-h-9"
      >
        Switch to {target}
      </button>
    </div>
  );
}
