"use client";

import { OctagonAlert, Lock, RefreshCw, WifiOff, X } from "lucide-react";
import type { ReactNode } from "react";
import { useStore } from "@/lib/store";

/** Skeleton shown while the first `/api/v1/state` snapshot (or the offline ledger) loads. */
export function WorkspaceLoading({ title }: { title: string }) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6" aria-busy="true">
      <p role="status" className="text-sm text-muted">
        Loading {title} telemetry
      </p>
      <div className="h-12 animate-pulse rounded-md bg-surface motion-reduce:animate-none" />
      <div className="h-44 animate-pulse rounded-md bg-inverse/90 motion-reduce:animate-none" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-md bg-surface motion-reduce:animate-none" />
        <div className="h-64 animate-pulse rounded-md bg-surface motion-reduce:animate-none" />
      </div>
    </div>
  );
}

/** First-load failure: retry the API or continue on the in-browser deterministic ledger. */
export function WorkspaceError({ message }: { message: string }) {
  const { retry, switchToOfflineSandbox, configuredMode } = useStore();
  return (
    <section
      role="alert"
      aria-labelledby="workspace-error-title"
      className="mx-auto flex max-w-2xl flex-col gap-4 rounded-md bg-surface p-6"
    >
      <h2
        id="workspace-error-title"
        className="inline-flex items-center gap-2 font-display text-lg font-semibold"
      >
        <OctagonAlert className="h-5 w-5 text-crisis-fg" aria-hidden="true" />
        Live telemetry unavailable
      </h2>
      <p className="text-sm text-muted">
        <span className="font-mono text-[13px]">{message}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={retry} className="btn-primary">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry API
        </button>
        {configuredMode === "api" ? (
          <button type="button" onClick={switchToOfflineSandbox} className="btn-secondary">
            <WifiOff className="h-4 w-4" aria-hidden="true" />
            Continue in Offline Sandbox
          </button>
        ) : null}
      </div>
    </section>
  );
}

/** Empty list or panel body with a terse operational message. */
export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-sm bg-subtle px-4 py-3 text-sm text-muted">{children}</p>;
}

/** Command failure banner: `403 FORBIDDEN_ROLE` offers a one-click role switch that re-runs the command. */
export function StoreNoticeBanner() {
  const { notice, dismissNotice, switchRoleAndRetry } = useStore();
  if (!notice) return null;
  const forbidden = notice.kind === "forbidden";
  const targets = notice.permitted.filter((role) => role !== "ADMIN");

  return (
    <div
      role="alert"
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5 text-sm md:px-6 ${
        forbidden ? "border-crisis-fg/40 bg-crisis-bg text-crisis-fg" : "border-watch-fg/40 bg-watch-bg text-watch-fg"
      }`}
    >
      {forbidden ? (
        <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <OctagonAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <p className="min-w-0 flex-1">
        {forbidden ? <span className="font-semibold">Role restricted. </span> : null}
        <span className="font-mono text-[13px]">{notice.message}</span>
      </p>
      {targets.map((role) => (
        <button
          key={role}
          type="button"
          onClick={() => switchRoleAndRetry(role)}
          className="inline-flex min-h-11 items-center rounded-sm border border-current px-3 text-sm font-semibold md:min-h-9"
        >
          Switch to {role} and retry
        </button>
      ))}
      <button
        type="button"
        onClick={dismissNotice}
        aria-label="Dismiss notice"
        className="inline-flex h-11 w-11 items-center justify-center rounded-sm md:h-9 md:w-9"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
