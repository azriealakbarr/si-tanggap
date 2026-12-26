"use client";

import { createContext, useContext } from "react";
import type { SimulationState } from "@/lib/engine/types";
import type { SceneSnapshot } from "@/lib/telemetry/snapshots";
import type { DemoRole, Workspace } from "./workspaces";

interface WorkspaceContextValue {
  workspace: Workspace;
  scene: SceneSnapshot;
  role: DemoRole;
  setRole: (role: DemoRole) => void;
  /** Live sandbox engine state for the selected scene (mutated by workspace commands). */
  sim: SimulationState;
  /** Increments after every scene load or command so memoized views refresh. */
  simVersion: number;
  mutate: (command: (sim: SimulationState) => void) => void;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside <AppShell>");
  return value;
}
