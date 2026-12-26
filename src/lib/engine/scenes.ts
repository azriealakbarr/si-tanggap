import { DEFAULT_CONFIG } from "./config";
import { addReport, approvePolicy, autoRespond, createSim, step } from "./sim";
import type { RegionStatus, SimConfig, SimulationState } from "./types";

interface SceneDescriptor {
  id: string;
  label: string;
  summary: string;
}

interface SceneDefinition extends SceneDescriptor {
  play: (sim: SimulationState) => boolean;
}

function runUntil(
  sim: SimulationState,
  done: (s: SimulationState) => boolean,
  auto: boolean,
): boolean {
  const maxTicks = Math.round((sim.cfg.scenario.days * 24) / sim.cfg.tickHours);
  while (sim.tick < maxTicks && !done(sim)) {
    step(sim);
    if (auto) autoRespond(sim);
  }
  return done(sim);
}

function advance(sim: SimulationState, hours: number, auto: boolean): boolean {
  const until = sim.t + hours;
  return runUntil(sim, (s) => s.t >= until, auto);
}

const reached = (status: RegionStatus) => (sim: SimulationState): boolean =>
  sim.region.status === status;

const recovered = (sim: SimulationState): boolean =>
  sim.marks.normalAgainAt !== null;

const SCENES: readonly SceneDefinition[] = [
  {
    id: "normal",
    label: "Normal day",
    summary: "Baseline 41-station telemetry prior to Mount Gumitir corridor shock",
    play: (sim) => advance(sim, 20, false),
  },
  {
    id: "watch",
    label: "Watch, letter not signed",
    summary: "Stock-to-arrival ratio R < 1.5; WATCH recommendations awaiting Pemda approval",
    play: (sim) => runUntil(sim, reached("WATCH"), false) && advance(sim, 1, false),
  },
  {
    id: "crisis",
    label: "Crisis, letter not signed",
    summary: "R < 1.0 or >= 30% stations critical; Edge-AI POS lock active, SLA countdown running",
    play: (sim) => runUntil(sim, reached("CRISIS"), false) && advance(sim, 1.5, false),
  },
  {
    id: "anpr-block",
    label: "Crisis, jerrycan at the pump",
    summary: "SPBU Tawang Alun Pump 3 rejects jerrycan attempt under active crisis lock",
    play: (sim) => runUntil(sim, reached("CRISIS"), false) && advance(sim, 1.5, false),
  },
  {
    id: "diversion",
    label: "Signed, Pertamina to send tankers",
    summary: "Pemda approved CRISIS circular; cross-terminal bridging awaiting Pertamina dispatch",
    play: (sim) =>
      runUntil(sim, reached("CRISIS"), false) &&
      advance(sim, 1, false) &&
      approvePolicy(sim) &&
      advance(sim, 0.5, false),
  },
  {
    id: "response",
    label: "Tankers on the way",
    summary: "Bridging tankers en route from Malang & Surabaya; hoax clarified on Public Portal",
    play: (sim) =>
      runUntil(sim, reached("CRISIS"), true) &&
      advance(sim, 1, true) &&
      addReport(sim, {
        type: "hoax",
        text: "Forwarded message claiming all SPBUs in Jember are closed until next week",
      }) &&
      advance(sim, 29, true),
  },
  {
    id: "recovered",
    label: "Back to normal",
    summary: "24h stability hold satisfied; crisis lock automatically lifted",
    play: (sim) => runUntil(sim, recovered, true) && advance(sim, 2, true),
  },
];

export const SCENE_LIST: readonly SceneDescriptor[] = SCENES.map(
  ({ id, label, summary }) => ({ id, label, summary }),
);

export function createScene(
  id: string,
  cfg: SimConfig = DEFAULT_CONFIG,
): SimulationState | null {
  const scene = SCENES.find((candidate) => candidate.id === id);
  if (!scene) return null;
  const sim = createSim(cfg, { withSystem: true });
  scene.play(sim);
  sim.scene = id;
  return sim;
}
