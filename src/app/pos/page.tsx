import type { Metadata } from "next";
import { ANPR_PRESETS, toFrameVerdict, type FrameVerdict } from "@/lib/engine/anpr-presets";
import { evaluateAnprFrame } from "@/lib/engine/pos";
import { WorkspaceHeader } from "@/components/workspace-header";
import { formatSimClock } from "@/lib/ui/format";
import { posLockMode, posScene } from "./lane";
import { PosConsole, type StationRejection } from "./pos-console";

export const metadata: Metadata = {
  title: "POS Gatekeeper | SI-TANGGAP",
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
    <>
      <WorkspaceHeader
        title="SPBU Tawang Alun, Pump 3"
        current="/pos"
        status={sim.region.status}
        clock={formatSimClock(sim.t)}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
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
      </main>
    </>
  );
}
