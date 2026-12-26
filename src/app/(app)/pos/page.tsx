import type { Metadata } from "next";
import { ANPR_PRESETS, toFrameVerdict, type FrameVerdict } from "@/lib/engine/anpr-presets";
import { evaluateAnprFrame } from "@/lib/engine/pos";
import { posLockMode, posScene } from "./lane";
import { PosConsole, type StationRejection } from "./pos-console";

export const metadata: Metadata = {
  title: "Edge-AI ANPR Gatekeeper | SI-TANGGAP",
};

export default function PosPage() {
  const sim = posScene();
  const { spbuName, pump } = sim.cfg.posStation;
  const station = sim.spbu.find((s) => s.name === spbuName);
  if (!station) throw new Error(`${spbuName} is missing from the station registry`);

  const mode = posLockMode();
  const presetVerdicts: Record<string, FrameVerdict> = Object.fromEntries(
    ANPR_PRESETS.map((preset) => [preset.id, toFrameVerdict(evaluateAnprFrame(preset.frame, mode))]),
  );

  const stationRejections: StationRejection[] = sim.speculators
    .filter((spec) => spec.spbuId === station.id && spec.countToday > 0)
    .sort((a, b) => b.countToday - a.countToday || a.plateMasked.localeCompare(b.plateMasked))
    .map((spec) => ({
      plateMasked: spec.plateMasked,
      reason: spec.reason,
      countToday: spec.countToday,
    }));

  return (
    <div className="mx-auto max-w-7xl">
        <PosConsole
          stationName={station.name}
          stationCode={station.code}
          pump={pump}
          startT={sim.t}
          lock={{
            active: sim.crisisMode.active,
            triggerTier: sim.crisisMode.triggerTier,
            since: sim.crisisMode.since,
            quota: { ...sim.crisisMode.quota },
          }}
          presetVerdicts={presetVerdicts}
          stationRejections={stationRejections}
        />
    </div>
  );
}
