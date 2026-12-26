"use client";

import { createContext, useContext } from "react";
import type { DemoRole } from "@/lib/access";
import type { SimulationState } from "@/lib/engine/types";
import type { AnprEventRecord } from "@/lib/ledger";
import type { useStore } from "@/lib/store";
import type { SceneSnapshot } from "@/lib/telemetry/snapshots";
import type { Workspace } from "./workspaces";

type Store = ReturnType<typeof useStore>;

interface WorkspaceContextValue {
  workspace: Workspace;
  /** Preset descriptor of the loaded scene; null after a custom sequence of steps from a reset. */
  scene: SceneSnapshot | null;
  role: DemoRole;
  setRole: (role: DemoRole) => void;
  /** Live sandbox engine state (server snapshot in `api` mode, local ledger in `mock` mode). */
  sim: SimulationState;
  revision: number;
  /** Edge-AI ANPR evaluations recorded since the last scene load (masked plates only). */
  anprEvents: AnprEventRecord[];
  commands: Store["commands"];
  /** Command currently in flight, used to disable buttons and show progress. */
  pending: Store["pending"];
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside <AppShell>");
  return value;
}
