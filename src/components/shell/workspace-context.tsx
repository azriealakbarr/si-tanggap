"use client";

import { createContext, useContext } from "react";
import type { SceneSnapshot } from "@/lib/telemetry/snapshots";
import type { DemoRole, Workspace } from "./workspaces";

interface WorkspaceContextValue {
  workspace: Workspace;
  scene: SceneSnapshot;
  role: DemoRole;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside <AppShell>");
  return value;
}
