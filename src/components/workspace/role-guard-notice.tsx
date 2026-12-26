"use client";

import { Lock } from "lucide-react";
import { useWorkspace } from "@/components/shell/workspace-context";
import type { DemoRole } from "@/components/shell/workspaces";

/** Read-only notice mirroring the API 403 FORBIDDEN_ROLE guard, with a one-click role switch. */
export function RoleGuardNotice({ allowed }: { allowed: readonly DemoRole[] }) {
  const { role, setRole } = useWorkspace();
  const target = allowed[0];
  return (
    <div
      role="note"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm bg-crisis-bg px-3 py-2 text-sm text-crisis-fg"
    >
      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        Read-only for <span className="font-mono text-[13px]">{role}</span>. Requires{" "}
        <span className="font-mono text-[13px]">{[...allowed, "ADMIN"].join(" / ")}</span>.
      </p>
      {target ? (
        <button
          type="button"
          onClick={() => setRole(target)}
          className="inline-flex min-h-11 items-center rounded-sm border border-current px-3 text-sm font-semibold md:min-h-9"
        >
          Switch to {target}
        </button>
      ) : null}
    </div>
  );
}
