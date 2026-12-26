import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { createScene, SCENE_LIST } from "@/lib/engine/scenes";
import { metrics, runScenario } from "@/lib/engine/sim";
import type { RegionStatus, SimulationState } from "@/lib/engine/types";

/** Display ceiling for R so Infinity never reaches serialized client props. */
const R_CEILING = 9.99;

export function displayR(r: number): number {
  if (!Number.isFinite(r)) return R_CEILING;
  return Math.round(Math.min(Math.max(r, 0), R_CEILING) * 100) / 100;
}

type SlaSnapshot = {
  status: "WATCH" | "CRISIS";
  remainingHours: number | null;
  closedInHours: number | null;
} | null;

/** Open SLA countdown or closure duration at the current simulation hour. */
export function slaSnapshot(sim: SimulationState): SlaSnapshot {
  const { sla } = sim;
  if (!sla) return null;
  return {
    status: sla.status,
    remainingHours: sla.doneAt === null ? Math.max(0, sla.deadlineAt - sim.t) : null,
    closedInHours: sla.doneAt === null ? null : sla.doneAt - sla.startAt,
  };
}

export interface SceneSnapshot {
  id: string;
  label: string;
  summary: string;
  simHour: number;
  status: RegionStatus;
  r: number;
  criticalCount: number;
  emptyCount: number;
  totalSpbu: number;
  coverHours: number;
  queueMinutes: number;
  crisisLock: boolean;
  sla: SlaSnapshot;
}

function snapshot(
  sim: SimulationState,
  scene: { id: string; label: string; summary: string },
): SceneSnapshot {
  const { region } = sim;
  return {
    ...scene,
    simHour: sim.t,
    status: region.status,
    r: displayR(region.r),
    criticalCount: region.criticalCount,
    emptyCount: region.emptyCount,
    totalSpbu: sim.spbu.length,
    coverHours: Math.round(region.coverHours * 10) / 10,
    queueMinutes: Math.round(region.queueMinutes),
    crisisLock: sim.crisisMode.active,
    sla: slaSnapshot(sim),
  };
}

/** Deterministic snapshots of the 7 preset scenes for the AppShell scene selector. */
export function buildSceneSnapshots(): SceneSnapshot[] {
  return SCENE_LIST.flatMap((scene) => {
    const sim = createScene(scene.id);
    return sim ? [snapshot(sim, scene)] : [];
  });
}

export interface TelemetryPoint {
  t: number;
  r: number;
  status: RegionStatus;
  criticalCount: number;
  emptyCount: number;
}

export interface ComparisonRun {
  series: TelemetryPoint[];
  spbuEverEmpty: number;
  unservedKL: number;
  stockoutHours: number;
  policyResponseHours: number | null;
  hoardedKL: number;
  rejectedTx: number;
}

export interface LandingComparison {
  noSystem: ComparisonRun;
  v2: ComparisonRun;
  totalSpbu: number;
  disruption: { startHour: number; endHour: number };
  thresholds: { rNormal: number; rCrisis: number };
}

function comparisonRun(sim: SimulationState): ComparisonRun {
  const m = metrics(sim);
  return {
    series: sim.series.map((point) => ({
      t: point.t,
      r: displayR(point.r),
      status: point.status,
      criticalCount: point.criticalCount,
      emptyCount: point.emptyCount,
    })),
    spbuEverEmpty: m.spbuEverEmpty,
    unservedKL: Math.round(m.unservedKL),
    stockoutHours: Math.round(m.stockoutHours),
    policyResponseHours: m.policyResponseHours,
    hoardedKL: Math.round(m.hoardedKL),
    rejectedTx: m.rejectedTx,
  };
}

/** 14-day deterministic No System vs SI-TANGGAP v2 (Watch + Crisis lock) runs. */
export function buildLandingComparison(): LandingComparison {
  const noSystem = runScenario(DEFAULT_CONFIG, { withSystem: false });
  const v2 = runScenario({ ...DEFAULT_CONFIG, lockOnWatch: true }, { withSystem: true });
  return {
    noSystem: comparisonRun(noSystem),
    v2: comparisonRun(v2),
    totalSpbu: v2.spbu.length,
    disruption: {
      startHour: DEFAULT_CONFIG.scenario.disruptionStartHour,
      endHour: DEFAULT_CONFIG.scenario.disruptionEndHour,
    },
    thresholds: { rNormal: DEFAULT_CONFIG.ews.rNormal, rCrisis: DEFAULT_CONFIG.ews.rCrisis },
  };
}
