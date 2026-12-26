import Link from "next/link";
import { FlaskConical } from "lucide-react";
import type { RegionStatus } from "@/lib/engine/types";
import { RegionStatusBadge } from "./status-badge";

const WORKSPACES = [
  { href: "/pos", label: "POS Gatekeeper" },
  { href: "/public", label: "Public Portal" },
  { href: "/simulation", label: "Simulation Lab" },
] as const;

/**
 * Operational utility bar for Area Application routes. Interim chrome until the
 * collapsible AppShell (T1) wraps these workspaces.
 */
export function WorkspaceHeader({
  title,
  current,
  status,
  clock,
}: {
  title: string;
  current: (typeof WORKSPACES)[number]["href"];
  status?: RegionStatus;
  clock?: string;
}) {
  return (
    <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="font-display text-sm font-bold tracking-tight text-[var(--text-primary)]"
        >
          SI-TANGGAP
        </Link>
        <h1 className="font-display text-lg font-semibold tracking-tight">{title}</h1>
        <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
          Jember Regency · 41 SPBUs · 650 kL/day
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {status ? <RegionStatusBadge status={status} /> : null}
          {clock ? (
            <span className="font-mono text-xs text-[var(--text-muted)]">{clock}</span>
          ) : null}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--status-watch-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--status-watch-fg)]">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            Simulated Telemetry Sandbox
          </span>
        </div>
      </div>
      <nav aria-label="Workspaces" className="mx-auto max-w-7xl overflow-x-auto px-2 sm:px-4">
        <ul className="flex gap-1">
          {WORKSPACES.map((ws) => {
            const active = ws.href === current;
            return (
              <li key={ws.href}>
                <Link
                  href={ws.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 text-sm font-medium ${
                    active
                      ? "border-[var(--accent-primary)] text-[var(--text-primary)]"
                      : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {ws.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}
