"use client";

import { useCallback, useState } from "react";
import { createScene } from "@/lib/engine/scenes";
import { createSim } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";

interface SimSessionState {
  sceneId: string;
  sim: SimulationState;
  version: number;
}

function load(sceneId: string): SimulationState {
  return createScene(sceneId) ?? createSim();
}

interface SimSession extends SimSessionState {
  loadScene: (sceneId: string) => void;
  /** Runs an engine command against the live sandbox state and re-renders subscribers. */
  mutate: (command: (sim: SimulationState) => void) => void;
}

/**
 * Browser-side deterministic engine session for the Area Application workspaces.
 * Scene presets replay the calibrated engine, so server render and hydration match.
 */
export function useSimSession(initialSceneId: string): SimSession {
  const [state, setState] = useState<SimSessionState>(() => ({
    sceneId: initialSceneId,
    sim: load(initialSceneId),
    version: 0,
  }));

  const loadScene = useCallback((sceneId: string) => {
    setState((prev) => ({ sceneId, sim: load(sceneId), version: prev.version + 1 }));
  }, []);

  const mutate = useCallback(
    (command: (sim: SimulationState) => void) => {
      command(state.sim);
      setState((prev) => ({ ...prev, version: prev.version + 1 }));
    },
    [state.sim],
  );

  return { ...state, loadScene, mutate };
}
