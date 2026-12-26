"use client";

import { ArrowRight, FastForward, RotateCcw } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PopoverButton } from "@/components/ui/popover-button";
import { SelectField } from "@/components/ui/select-field";
import { useStore } from "@/lib/store";
import { formatSimClock } from "@/lib/telemetry/format";
import type { SceneSnapshot } from "@/lib/telemetry/snapshots";
import { DEMO_STEPS, nextStep } from "./next-step";

const TICKS_PER_HOUR = 4;

const LINK_LABEL = {
  connecting: "Connecting.",
  live: "Live.",
  reconnecting: "Reconnecting.",
  local: "Runs in this browser.",
} as const;

/** The next task of the demo story, or a fresh start when there is none. */
function StepLink() {
  const pathname = usePathname();
  const { snapshot, commands, pending } = useStore();
  if (!snapshot) return null;
  const step = nextStep(snapshot.sim, snapshot.anprEvents.length, pathname);
  if (!step) {
    return (
      <button type="button" className="step-link max-sm:w-full" disabled={pending !== null} onClick={() => void commands.reset()}>
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Start over
      </button>
    );
  }
  return (
    <Link href={step.href} className="step-link max-sm:w-full">
      <span className="font-normal">
        Step {step.number} of {DEMO_STEPS}
      </span>
      {step.label}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}

function DemoControls({ scenes }: { scenes: SceneSnapshot[] }) {
  const { snapshot, commands, pending } = useStore();
  const sim = snapshot?.sim ?? null;
  const busy = !sim || pending !== null;

  return (
    <PopoverButton label="Demo controls">
      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void commands.reset()}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Start over
          </button>
          <p className="text-sm text-muted">Back to the crisis, before the letter is signed.</p>
        </div>
        <label className="grid gap-1.5 text-sm font-semibold">
          Jump to a moment
          <SelectField
            value=""
            placeholder="Choose a moment"
            disabled={busy}
            onChange={(sceneId) => void commands.loadScene(sceneId)}
            options={scenes.map((s) => ({ value: s.id, label: s.label }))}
          />
        </label>
        <div className="grid gap-1.5">
          <p className="text-sm font-semibold">Demo clock: {sim ? formatSimClock(sim.t) : ""}</p>
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => void commands.step(TICKS_PER_HOUR)}>
            <FastForward className="h-4 w-4" aria-hidden="true" />
            Skip 1 hour
          </button>
          <p className="text-sm text-muted">Stations sell fuel and tankers drive on.</p>
        </div>
      </div>
    </PopoverButton>
  );
}

/** Demo chrome below the desks: which task is next, and every sandbox-only control behind one button. */
export function SandboxStrip({ scenes }: { scenes: SceneSnapshot[] }) {
  const { snapshot, link } = useStore();
  const steady = link === "live" || link === "local";

  return (
    <section aria-label="Sandbox" className="sandbox-strip">
      <div className="desk-width flex flex-wrap items-center justify-between gap-x-5 py-1 max-sm:pb-2">
        <p className="mr-auto min-w-0">
          <span className="font-semibold">Simulated Telemetry Sandbox</span>{" "}
          <span className="text-muted max-sm:sr-only">
            {snapshot ? `${formatSimClock(snapshot.sim.t)}. ` : ""}
            <span className={steady ? undefined : "font-semibold text-watch-fg"}>{LINK_LABEL[link]}</span>
          </span>
        </p>
        <div className="max-sm:order-last max-sm:w-full">
          <StepLink />
        </div>
        <DemoControls scenes={scenes} />
      </div>
    </section>
  );
}
