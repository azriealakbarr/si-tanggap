"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Download,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RefreshCw,
  WifiOff,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { BrandSymbol } from "@/components/brand/brand-mark";
import { SandboxPill } from "@/components/status/status-badge";
import { useRootAttribute } from "@/components/theme/root-attribute";
import { SIDEBAR_STORAGE_KEY } from "@/components/theme/theme-boot";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import {
  StoreNoticeBanner,
  WorkspaceError,
  WorkspaceLoading,
} from "@/components/workspace/workspace-states";
import { DEMO_ROLES } from "@/lib/access";
import { StoreProvider, useStore } from "@/lib/store";
import type { SceneSnapshot } from "@/lib/telemetry/snapshots";
import { WorkspaceContext } from "./workspace-context";
import { DEFAULT_SCENE_ID, WORKSPACES, findWorkspace } from "./workspaces";

type ViewportTier = "mobile" | "tablet" | "desktop";

const TABLET_QUERY = "(min-width: 768px)";
const DESKTOP_QUERY = "(min-width: 1200px)";

function useViewportTier(): ViewportTier {
  return useSyncExternalStore<ViewportTier>(
    (onChange) => {
      const queries = [window.matchMedia(TABLET_QUERY), window.matchMedia(DESKTOP_QUERY)];
      queries.forEach((q) => q.addEventListener("change", onChange));
      return () => queries.forEach((q) => q.removeEventListener("change", onChange));
    },
    () => {
      if (window.matchMedia(DESKTOP_QUERY).matches) return "desktop";
      return window.matchMedia(TABLET_QUERY).matches ? "tablet" : "mobile";
    },
    () => "desktop",
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function NavList({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-1">
      {WORKSPACES.map(({ href, navLabel, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              className="nav-item"
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
              <span className="sidebar-text">{navLabel}</span>
              <span className="nav-tooltip" aria-hidden="true">
                {navLabel}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function BrandLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      className="flex min-h-11 items-center gap-2.5 rounded-sm font-display text-[15px] font-bold tracking-tight text-ink"
    >
      <BrandSymbol className="h-8 w-8 shrink-0" />
      <span className="sidebar-text">SI-TANGGAP</span>
    </Link>
  );
}

const selectClass =
  "h-11 rounded-sm border border-line-strong bg-surface px-2.5 text-sm text-ink md:h-9";

const LINK_LABEL = {
  connecting: "Connecting SSE",
  live: "SSE live",
  reconnecting: "SSE reconnecting",
  local: "Offline sandbox",
} as const;

/** Live sync state: SSE stream in `api` mode, cross-tab localStorage ledger in `mock` mode. */
function LinkPill() {
  const { link, snapshot } = useStore();
  const Icon = link === "local" ? WifiOff : Radio;
  const tone =
    link === "live"
      ? "bg-normal-bg text-normal-fg"
      : link === "local"
        ? "bg-subtle text-muted"
        : "bg-watch-bg text-watch-fg";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-semibold ${tone}`}
      title={link === "local" ? "NEXT_PUBLIC_DATA_MODE=mock: tabs sync through localStorage" : "GET /api/v1/events"}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {LINK_LABEL[link]}
      {snapshot ? <span className="font-mono font-medium">rev {snapshot.revision}</span> : null}
    </span>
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
  const pathname = usePathname();
  const workspace = findWorkspace(pathname);
  const store = useStore();
  const { role, setRole, snapshot, status, commands, pending, lastSync } = store;
  const tier = useViewportTier();
  const desktopCollapsed = useRootAttribute(
    "data-sidebar",
    (root) => root.getAttribute("data-sidebar") === "collapsed",
    false,
  );
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const sim = snapshot?.sim ?? null;
  const scene = scenes.find((s) => s.id === sim?.scene) ?? null;

  useEffect(() => {
    if (tier !== "mobile") drawerRef.current?.close();
  }, [tier]);

  const expanded = tier === "desktop" ? !desktopCollapsed : tier === "tablet" && tabletExpanded;

  function toggleSidebar() {
    if (tier === "mobile") {
      drawerRef.current?.showModal();
      setDrawerOpen(true);
      return;
    }
    if (tier === "tablet") {
      setTabletExpanded((open) => !open);
      return;
    }
    const next = desktopCollapsed ? "expanded" : "collapsed";
    if (next === "collapsed") {
      document.documentElement.setAttribute("data-sidebar", "collapsed");
    } else {
      document.documentElement.removeAttribute("data-sidebar");
    }
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, next);
    } catch {
      // Preference persistence is best effort.
    }
  }

  function closeDrawer() {
    drawerRef.current?.close();
  }

  const contextValue = useMemo(
    () =>
      snapshot
        ? {
            workspace,
            scene,
            role,
            setRole,
            sim: snapshot.sim,
            revision: snapshot.revision,
            anprEvents: snapshot.anprEvents,
            commands,
            pending,
          }
        : null,
    [workspace, scene, role, setRole, snapshot, commands, pending],
  );

  const toggleLabel =
    tier === "mobile" ? "Open navigation" : expanded ? "Collapse sidebar" : "Expand sidebar";
  const ToggleIcon = tier === "mobile" ? Menu : expanded ? PanelLeftClose : PanelLeftOpen;

  return (
    <div
      className="app-shell"
      data-tablet-sidebar={tabletExpanded ? "expanded" : "rail"}
    >
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-sm focus:bg-accent focus:px-3 focus:py-2 focus:text-on-accent"
      >
        Skip to workspace
      </a>

      <aside id="app-sidebar" className="app-sidebar" aria-label="Workspace navigation">
        <div className="sidebar-brand flex h-16 items-center border-b border-line">
          <BrandLink />
        </div>
        <nav aria-label="Workspaces" className="flex-1 px-3 py-4">
          <p className="sidebar-text mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
            Workspaces
          </p>
          <NavList pathname={pathname} />
        </nav>
        <p className="sidebar-text border-t border-line px-6 py-4 text-xs leading-relaxed text-muted">
          GIC 2026 · Track 3
          <br />
          Politeknik Negeri Jember
        </p>
      </aside>

      <dialog
        ref={drawerRef}
        className="app-drawer"
        aria-label="Workspace navigation"
        onKeyDown={trapFocus}
        onClose={() => {
          setDrawerOpen(false);
          toggleRef.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-between border-b border-line px-4">
            <BrandLink onNavigate={closeDrawer} />
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close navigation"
              className="inline-flex h-11 w-11 items-center justify-center rounded-sm text-ink hover:bg-subtle"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Workspaces" className="flex-1 px-3 py-4">
            <NavList pathname={pathname} onNavigate={closeDrawer} />
          </nav>
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 md:px-6">
            <button
              ref={toggleRef}
              type="button"
              onClick={toggleSidebar}
              aria-label={toggleLabel}
              aria-controls={tier === "mobile" ? undefined : "app-sidebar"}
              aria-expanded={tier === "mobile" ? drawerOpen : expanded}
              aria-haspopup={tier === "mobile" ? "dialog" : undefined}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-ink hover:bg-subtle md:h-9 md:w-9"
            >
              <ToggleIcon className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="font-display text-lg font-semibold tracking-tight md:text-xl">
              {workspace.title}
            </h1>
            <span className="inline-flex items-center rounded-pill border border-line px-2.5 py-1 text-xs font-medium text-muted">
              Jember Regency · 41 SPBUs · 650 kL/day
            </span>

            <div className="flex w-full flex-wrap items-center gap-2 lg:ml-auto lg:w-auto">
              <label className="flex items-center gap-1.5 text-xs font-medium text-muted">
                Scene
                <select
                  className={selectClass}
                  value={sim?.scene ?? DEFAULT_SCENE_ID}
                  disabled={!sim || pending !== null}
                  onChange={(event) => void commands.loadScene(event.target.value)}
                >
                  {scenes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-xs font-medium text-muted">
                Role
                <select
                  className={`${selectClass} font-mono text-[13px]`}
                  value={role}
                  onChange={(event) => {
                    const next = DEMO_ROLES.find((r) => r === event.target.value);
                    if (next) setRole(next);
                  }}
                >
                  {DEMO_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <SandboxPill variant="responsive" />
              <LinkPill />
              <button
                type="button"
                onClick={() => void store.exportAuditCsv()}
                disabled={!sim}
                className="inline-flex h-11 items-center gap-1.5 rounded-sm border border-line-strong px-3 text-sm font-medium text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60 md:h-9"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Export Audit CSV
              </button>
              <button
                type="button"
                onClick={() => void commands.reset()}
                disabled={!sim || pending !== null}
                className="inline-flex h-11 items-center gap-1.5 rounded-sm border border-line-strong px-3 text-sm font-medium text-ink hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-60 md:h-9"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Reset Seed
              </button>
              <ThemeToggle />
            </div>
          </div>
          <StoreNoticeBanner />
        </header>

        <p className="sr-only" aria-live="polite">
          {lastSync
            ? `Live update ${lastSync.type}, revision ${lastSync.revision}. Role ${role}.`
            : `Role ${role}${scene ? `, scene ${scene.label}` : ""}`}
        </p>

        <main id="workspace-main" className="min-w-0 flex-1 px-4 py-6 md:px-6 lg:px-8">
          {status === "error" ? (
            <WorkspaceError message={store.error ?? "Unknown error"} />
          ) : contextValue && status === "ready" ? (
            <WorkspaceContext.Provider value={contextValue}>{children}</WorkspaceContext.Provider>
          ) : (
            <WorkspaceLoading title={workspace.title} />
          )}
        </main>
      </div>
    </div>
  );
}
