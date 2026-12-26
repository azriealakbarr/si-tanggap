"use client";

import { FastForward } from "lucide-react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { canRunCommand, type DemoRole } from "@/components/shell/workspaces";
import { step } from "@/lib/engine/sim";
import { formatSimClock } from "@/lib/telemetry/format";

/** Roles allowed to advance the sandbox clock (POST /api/v1/step). */
const STEP_ROLES: readonly DemoRole[] = ["PEMDA", "PERTAMINA"];
const TICKS_PER_HOUR = 4;

export function SimClockBar() {
  const { sim, scene, role, mutate } = useWorkspace();
  const allowed = canRunCommand(role, STEP_ROLES);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-sm">
        <span className="text-muted">Sandbox clock </span>
        <span className="font-mono text-[13px] font-semibold">{formatSimClock(sim.t)}</span>
        <span className="text-muted"> · Preset: {scene.label}</span>
      </p>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!allowed}
          title={allowed ? undefined : "Requires PEMDA, PERTAMINA or ADMIN"}
          onClick={() =>
            mutate((s) => {
              for (let i = 0; i < TICKS_PER_HOUR; i++) step(s);
            })
          }
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60 md:min-h-9"
        >
          <FastForward className="h-4 w-4" aria-hidden="true" />
          Advance 1 h
        </button>
      </div>
    </div>
  );
}
