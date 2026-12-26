"use client";

import { FastForward } from "lucide-react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { canRun, permittedRoles } from "@/lib/access";
import { formatSimClock } from "@/lib/telemetry/format";

const TICKS_PER_HOUR = 4;

export function SimClockBar() {
  const { sim, scene, role, commands, pending } = useWorkspace();
  const allowed = canRun(role, "sim.step");

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-sm">
        <span className="text-muted">Sandbox clock </span>
        <span className="font-mono text-[13px] font-semibold">{formatSimClock(sim.t)}</span>
        <span className="text-muted"> · Preset: {scene?.label ?? "Custom sequence"}</span>
      </p>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending === "sim.step"}
          title={allowed ? "POST /api/v1/step" : `Requires ${permittedRoles("sim.step").join(", ")}`}
          onClick={() => void commands.step(TICKS_PER_HOUR)}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-sm border border-line-strong bg-surface px-3 text-sm font-medium text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60 md:min-h-9"
        >
          <FastForward className="h-4 w-4" aria-hidden="true" />
          Advance 1 h
        </button>
      </div>
    </div>
  );
}
