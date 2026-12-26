"use client";

import { Clock, Lock, ShieldCheck, Unlock } from "lucide-react";
import { SandboxPill, StatusBadge } from "@/components/status/status-badge";
import { formatSimClock, formatSlaClock } from "@/lib/telemetry/format";
import { useWorkspace } from "./workspace-context";
import { canRunCommand } from "./workspaces";

export function WorkspacePlaceholder() {
  const { workspace, scene, role } = useWorkspace();
  const authorized =
    workspace.commandRole === null || canRunCommand(role, [workspace.commandRole]);

  const ribbon = [
    { label: "Ratio R = Th / T_ETA", value: scene.r.toFixed(2), mono: true },
    { label: "Alert tier", value: <StatusBadge status={scene.status} /> },
    {
      label: scene.sla ? `${scene.sla.status} SLA` : "SLA",
      value: formatSlaClock(scene.sla),
      mono: true,
    },
    { label: "Critical stations", value: `${scene.criticalCount} / ${scene.totalSpbu}` },
    { label: "Regional cover", value: `${scene.coverHours.toFixed(1)} h` },
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <section aria-label="Regional telemetry" className="telemetry-ribbon">
        {ribbon.map((cell) => (
          <div key={cell.label} className="flex flex-col gap-1 px-4 py-3">
            <span className="text-xs font-medium text-muted">{cell.label}</span>
            <span
              className={`text-sm font-semibold text-ink ${cell.mono ? "font-mono text-[13px]" : ""}`}
            >
              {cell.value}
            </span>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="focal-status"
          className="flex flex-col gap-4 rounded-md bg-inverse p-6 text-on-inverse"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs text-on-inverse-muted">
              {formatSimClock(scene.simHour)}
            </p>
            <StatusBadge status={scene.status} />
          </div>
          <h2 id="focal-status" className="font-display text-2xl font-semibold tracking-tight">
            {scene.label}
          </h2>
          <p className="max-w-prose text-sm leading-relaxed text-on-inverse-muted">
            {scene.summary}
          </p>
          <p className="mt-auto inline-flex items-center gap-2 text-sm font-medium">
            {scene.crisisLock ? (
              <Lock className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Unlock className="h-4 w-4" aria-hidden="true" />
            )}
            {scene.crisisLock ? "Edge-AI POS quota lock active" : "Edge-AI POS quota lock on standby"}
          </p>
        </section>

        <section aria-labelledby="access-title" className="flex flex-col gap-3 rounded-md bg-surface p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id="access-title" className="font-display text-base font-semibold">
              Access
            </h2>
            <SandboxPill variant="compact" />
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Operator</dt>
            <dd>{workspace.operator}</dd>
            <dt className="text-muted">Active role</dt>
            <dd className="font-mono text-[13px]">{role}</dd>
            <dt className="text-muted">Command actions</dt>
            <dd className="flex items-start gap-1.5">
              {authorized ? (
                <>
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-normal-fg" aria-hidden="true" />
                  {workspace.commandRole ? `Authorized (${role})` : "Open to all roles"}
                </>
              ) : (
                <>
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-crisis-fg" aria-hidden="true" />
                  <span>
                    Read-only, requires{" "}
                    <span className="font-mono text-[13px]">{workspace.commandRole}</span>
                  </span>
                </>
              )}
            </dd>
          </dl>
        </section>
      </div>

      {workspace.pending ? (
        <section aria-labelledby="modules-title" className="rounded-md bg-surface">
          <h2
            id="modules-title"
            className="border-b border-line px-6 py-4 font-display text-base font-semibold"
          >
            Workspace modules
          </h2>
          <ul className="divide-y divide-line">
            {workspace.pending.modules.map((module) => (
              <li
                key={module.name}
                className="flex flex-col gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium">{module.name}</p>
                  <p className="text-xs text-muted">{module.detail}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 self-start rounded-xs bg-subtle px-2 py-0.5 font-mono text-xs text-muted sm:self-auto">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Build stage {workspace.pending?.stage}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
