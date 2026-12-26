"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { BrandLink } from "@/components/brand/brand-mark";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import {
  StoreNoticeBanner,
  WorkspaceError,
  WorkspaceLoading,
} from "@/components/workspace/workspace-states";
import { StoreProvider, useStore } from "@/lib/store";
import type { SceneSnapshot } from "@/lib/telemetry/snapshots";
import { LiveToasts } from "./live-toasts";
import { SandboxStrip } from "./sandbox-strip";
import { WorkspaceContext } from "./workspace-context";
import { WORKSPACES, findWorkspace, type Workspace } from "./workspaces";

function SheetTab({ workspace, current }: { workspace: Workspace; current: boolean }) {
  return (
    <Link
      href={workspace.href}
      data-ply={workspace.ply}
      className="sheet-tab"
      aria-current={current ? "page" : undefined}
    >
      <span>{workspace.navLabel}</span>
      <span className="sheet-tab-job">{workspace.job}</span>
    </Link>
  );
}

export function AppShell({ scenes, children }: { scenes: SceneSnapshot[]; children: ReactNode }) {
  const pathname = usePathname();
  return (
    <StoreProvider defaultRole={findWorkspace(pathname).defaultRole}>
      <Shell scenes={scenes}>{children}</Shell>
    </StoreProvider>
  );
}

function Shell({ scenes, children }: { scenes: SceneSnapshot[]; children: ReactNode }) {
  const workspace = findWorkspace(usePathname());
  const store = useStore();
  const { snapshot, status, commands, pending, lastSync } = store;
  const sim = snapshot?.sim ?? null;
  const scene = scenes.find((s) => s.id === sim?.scene) ?? null;

  const contextValue = useMemo(
    () =>
      snapshot
        ? {
            workspace,
            scene,
            sim: snapshot.sim,
            revision: snapshot.revision,
            anprEvents: snapshot.anprEvents,
            commands,
            pending,
          }
        : null,
    [workspace, scene, snapshot, commands, pending],
  );

  const copies = WORKSPACES.filter((w) => w.ply !== "test");
  const test = WORKSPACES.filter((w) => w.ply === "test");

  return (
    <div className="flex min-h-dvh flex-col" data-ply={workspace.ply}>
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-sm focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Skip to workspace
      </a>

      <div className="sticky top-0 z-40">
        <StoreNoticeBanner />
      </div>

      <header className="desk-width flex flex-wrap items-end gap-x-2 pt-3 lg:flex-nowrap lg:gap-x-8 lg:pt-5">
        <div className="self-center">
          <BrandLink />
        </div>
        <nav aria-label="Workspaces" className="contents">
          <ul className="order-last flex w-full items-end lg:order-none lg:w-auto">
            {copies.map((w) => (
              <li key={w.href} className="max-lg:flex-1 max-lg:[&>a]:w-full">
                <SheetTab workspace={w} current={w === workspace} />
              </li>
            ))}
          </ul>
          <ul className="ml-auto flex items-end self-end">
            {test.map((w) => (
              <li key={w.href}>
                <SheetTab workspace={w} current={w === workspace} />
              </li>
            ))}
          </ul>
        </nav>
        <ThemeToggle className="self-center" />
      </header>

      <p className="sr-only" aria-live="polite">
      {lastSync
        ? `Live update ${lastSync.type}, revision ${lastSync.revision}.`
        : (scene?.label ?? "")}
    </p>

      <main id="workspace-main" className="desk-width min-w-0 flex-1 pb-8">
        <h1 className="sr-only">{workspace.title}</h1>
        {status === "error" ? (
          <WorkspaceError message={store.error ?? "Unknown error"} />
        ) : contextValue && status === "ready" ? (
          <WorkspaceContext.Provider value={contextValue}>{children}</WorkspaceContext.Provider>
        ) : (
          <WorkspaceLoading title={workspace.title} />
        )}
      </main>

      <SandboxStrip scenes={scenes} />
      <LiveToasts />
    </div>
  );
}
