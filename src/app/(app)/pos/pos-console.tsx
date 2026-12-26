"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { LaneCamera } from "@/components/pos/lane-camera";
import { PhotoUpload } from "@/components/pos/photo-upload";
import { RejectionLog, type Rejection } from "@/components/pos/rejection-log";
import { TechnicalDetails } from "@/components/pos/technical-details";
import { useCustomVehicle, VehicleTester } from "@/components/pos/vehicle-tester";
import { useWorkspace } from "@/components/shell/workspace-context";
import { TabSheet } from "@/components/ui/tab-sheet";
import {
  ANPR_PRESETS,
  BLOCK_REASON_LABEL,
  maskPlate,
  toFrameVerdict,
  type FrameVerdict,
} from "@/lib/engine/anpr-presets";
import { evaluateAnprFrame } from "@/lib/engine/pos";
import type { AnprFrameInput } from "@/lib/engine/types";
import {
  frameFingerprint,
  initialSimulatorState,
  laneVisualFor,
  simulatorReducer,
  VEHICLE_LABEL,
  type LaneCapture,
} from "@/lib/pos/anpr-simulator";
import { formatPercent, formatSimClock } from "@/lib/ui/format";

interface LaneEvent {
  id: number;
  t: number;
  frame: AnprFrameInput;
  verdict: FrameVerdict;
  /** false while buffered in the local Redis queue (MQTT uplink cut). */
  synced: boolean;
}

function loadText(frame: AnprFrameInput): string {
  const found = [
    frame.jerrycanDetected ? "Jerrycan" : null,
    frame.modifiedTankDetected ? "Modified tank" : null,
    frame.officialExemptionLetter ? "Exemption letter" : null,
  ].filter((item): item is string => item !== null);
  if (found.length === 0) return "Clean";
  const text = found.join(", ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function queueCapture(frame: AnprFrameInput, label: string): LaneCapture {
  const visual = laneVisualFor(frame);
  return { source: { kind: "queue", label }, visual, frame, fingerprint: frameFingerprint(frame, visual) };
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function PosConsole() {
  const { sim, commands, pending: inFlight, anprEvents, scene } = useWorkspace();
  const { spbuName, pump } = sim.cfg.posStation;
  const station = sim.spbu.find((s) => s.name === spbuName);
  const stationName = station?.name ?? spbuName;
  const lock = sim.crisisMode;

  const [queue, setQueue] = useState<string[]>(() => ANPR_PRESETS.map((p) => p.id));
  const [events, setEvents] = useState<LaneEvent[]>([]);
  const [uplinkOnline, setUplinkOnline] = useState(true);
  const [lastFlush, setLastFlush] = useState<number | null>(null);
  const custom = useCustomVehicle();
  const pending = inFlight === "pos.evaluate";
  const sceneId = scene?.id ?? sim.scene;
  const [lane, dispatchLane] = useReducer(simulatorReducer, sceneId, initialSimulatorState);
  const scanCounter = useRef(0);
  const queuedEvents = events.filter((e) => !e.synced);

  // A scene change re-arms the lane camera on that scene's default sample frame.
  const lastScene = useRef(sceneId);
  useEffect(() => {
    if (lastScene.current === sceneId) return;
    lastScene.current = sceneId;
    dispatchLane({ type: "reset", sceneId });
  }, [sceneId]);

  /**
   * Online: the frame goes to POST /api/v1/pos/evaluate (or the offline ledger) and the
   * verdict is broadcast to every tab. Uplink cut: the edge node evaluates locally and
   * buffers the frame in its Redis queue until MQTT is restored.
   */
  async function evaluate(frame: AnprFrameInput): Promise<boolean> {
    let verdict: FrameVerdict;
    if (uplinkOnline) {
      const result = await commands.evaluateFrame(frame);
      if (!result.ok) return false;
      verdict = result.data;
    } else {
      verdict = toFrameVerdict(evaluateAnprFrame(frame, { active: lock.active, quota: lock.quota }));
    }
    setEvents((prev) => [
      { id: (prev[0]?.id ?? 0) + 1, t: sim.t, frame, verdict, synced: uplinkOnline },
      ...prev,
    ]);
    return true;
  }

  /** Run a lane capture through the scan, then commit it to the POS ledger. */
  async function runCapture(capture: LaneCapture): Promise<boolean> {
    scanCounter.current += 1;
    const scanId = scanCounter.current;
    const online = uplinkOnline;
    dispatchLane({ type: "capture", scanId, capture, animate: !prefersReducedMotion() });
    const ok = await evaluate(capture.frame);
    dispatchLane({ type: "ledger", scanId, status: ok ? (online ? "committed" : "buffered") : "rejected" });
    return ok;
  }

  async function evaluatePreset(id: string | undefined): Promise<void> {
    const preset = ANPR_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    if (await runCapture(queueCapture(preset.frame, preset.label))) setQueue((prev) => prev.filter((q) => q !== id));
  }

  /** The vehicle already in front of the camera, before anyone has checked it. */
  async function evaluateWaiting(): Promise<void> {
    const { frame } = lane.capture;
    if (await runCapture(lane.capture)) {
      setQueue((prev) => prev.filter((id) => ANPR_PRESETS.find((p) => p.id === id)?.frame.plateRaw !== frame.plateRaw));
    }
  }

  async function toggleUplink(): Promise<void> {
    if (uplinkOnline) {
      setUplinkOnline(false);
      return;
    }
    let flushed = 0;
    for (const event of [...queuedEvents].reverse()) {
      const result = await commands.evaluateFrame(event.frame);
      if (!result.ok) break;
      flushed += 1;
      setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, synced: true } : e)));
    }
    setLastFlush(flushed);
    if (flushed === queuedEvents.length) setUplinkOnline(true);
  }

  function checkCustom(): void {
    const result = custom.parse();
    if (result.ok) void runCapture(queueCapture(result.frame, "Your own vehicle"));
  }

  const rejections: Rejection[] = [
    ...queuedEvents
      .filter((e) => !e.verdict.allowed)
      .map((e) => ({
        id: `queued-${e.id}`,
        time: formatSimClock(e.t),
        plate: maskPlate(e.verdict.normalizedPlate),
        token: e.verdict.plateToken,
        reason: e.verdict.reason,
        tries: 1,
        synced: false,
      })),
    ...anprEvents
      .filter((e) => !e.allowed && e.station === spbuName)
      .reverse()
      .map((e) => ({
        id: e.id,
        time: formatSimClock(e.simHour),
        plate: e.plateMasked ?? "Unreadable",
        token: e.plateToken,
        reason: e.reason,
        tries: 1,
        synced: true,
      })),
    ...sim.speculators
      .filter((spec) => spec.spbuId === station?.id && spec.countToday > 0)
      .sort((a, b) => b.countToday - a.countToday || a.plateMasked.localeCompare(b.plateMasked))
      .map((spec, i) => ({
        id: `model-${i}`,
        time: "Earlier today",
        plate: spec.plateMasked,
        token: null,
        reason: spec.reason,
        tries: spec.countToday,
        synced: true,
      })),
  ];

  const { capture } = lane;
  const verdict = toFrameVerdict(evaluateAnprFrame(capture.frame, { active: lock.active, quota: lock.quota }));
  const scanning = lane.phase === "scanning";
  const unchecked = lane.ledger === "preview";
  const headline = unchecked ? "READY" : scanning ? "SCANNING" : verdict.allowed ? "APPROVED" : "BLOCKED";
  const clock = formatSimClock(sim.t);
  const limits = `${lock.quota.motorcycle} L motorcycle, ${lock.quota.car} L car, ${lock.quota.commercial} L commercial`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <section
        className="focal-card grid gap-6 md:p-7! lg:grid-cols-[minmax(0,63fr)_minmax(0,44fr)] lg:gap-9"
        aria-labelledby="verdict-title"
      >
        <LaneCamera state={lane} dispatch={dispatchLane} verdict={verdict} clock={clock} />
        <div className="flex min-w-0 flex-col gap-6 lg:justify-between">
          <p className="flex flex-wrap justify-between gap-x-4">
            <span>
              {stationName}, pump {pump}
            </span>
            <span className="font-mono text-sm">{station?.code ?? "unregistered"}</span>
          </p>
          <div aria-live="polite">
            <h2
              id="verdict-title"
              className={`figure text-[clamp(3.5rem,6.4vw,5.75rem)] ${
                scanning || unchecked ? "" : verdict.allowed ? "text-ply-normal" : "text-ply-crisis"
              }`}
            >
              {headline}
            </h2>
            <p className="mt-3 text-xl font-semibold">
              {unchecked
                ? "First in line, not checked yet"
                : scanning
                  ? "Reading plate and load"
                  : BLOCK_REASON_LABEL[verdict.reason]}
              {!scanning && !unchecked && verdict.requiresManualReview ? ". Ask the officer to check by hand." : ""}
            </p>
          </div>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] divide-x divide-on-sheet/25">
            <div className="flex flex-col pr-4 sm:pr-7">
              <dt className="order-2 mt-2 text-sm">{unchecked ? "asked" : `of ${capture.frame.requestedLiters} L asked`}</dt>
              <dd className="figure text-3xl sm:text-4xl">{unchecked ? `${capture.frame.requestedLiters} L` : scanning ? "..." : `${verdict.dispenseLiters} L`}</dd>
            </div>
            <div className="flex min-w-0 flex-col pl-4 sm:pl-7">
              <dt className="order-2 mt-2 text-sm">
                {VEHICLE_LABEL[capture.frame.vehicleType]}
                {unchecked ? "" : `, plate read ${formatPercent(capture.frame.ocrConfidence)} sure`}
              </dt>
              <dd className="figure text-3xl sm:text-4xl break-words">{capture.frame.plateRaw.trim().toUpperCase()}</dd>
            </div>
          </dl>
          <div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="btn-primary min-h-15 flex-1 text-lg whitespace-nowrap"
                disabled={(!unchecked && queue.length === 0) || pending || scanning}
                onClick={() => void (unchecked ? evaluateWaiting() : evaluatePreset(queue[0]))}
              >
                {unchecked ? "Check this vehicle" : "Check next vehicle"}
              </button>
              <PhotoUpload
                disabled={pending || scanning}
                resolveFrame={custom.parse}
                onCapture={(next) => void runCapture(next)}
                onError={(message) => dispatchLane({ type: "fail", message })}
              />
            </div>
            {lane.error ? (
              <p className="mt-3 font-semibold text-ply-crisis" role="alert">
                {lane.error}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section
        aria-label="Limits and link"
        className="ws-sheet flex flex-wrap items-center justify-between gap-x-6 px-5 py-2 md:px-7"
      >
        <p className="py-1.5">
          <span className="font-semibold">
            {lock.active
              ? `Limits on${lock.since === null ? "" : ` since ${formatSimClock(lock.since)}`}:`
              : "Limits off. In a crisis:"}
          </span>{" "}
          {limits}
        </p>
        <div className="flex flex-wrap items-center gap-x-5" role="status">
          <span className={`tag ${uplinkOnline ? "bg-normal-bg text-normal-fg" : "bg-crisis-bg text-crisis-fg"}`}>
            {uplinkOnline ? "Online" : "Offline"}
          </span>
          <span className={queuedEvents.length > 0 ? "font-semibold text-watch-fg" : undefined}>
            {uplinkOnline && lastFlush ? `${lastFlush} synced now` : `${queuedEvents.length} waiting to sync`}
          </span>
          <button
            type="button"
            className="link-btn"
            disabled={pending}
            aria-pressed={!uplinkOnline}
            onClick={() => void toggleUplink()}
          >
            {uplinkOnline ? "Test offline" : "Go back online"}
          </button>
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,8fr)_minmax(0,9fr)]">
        <section className="ws-sheet ws-sheet-pad" aria-labelledby="queue-title">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="queue-title" className="ws-sheet-title">
              In the queue
            </h2>
            <span className="text-muted">{queue.length === 1 ? "1 vehicle" : `${queue.length} vehicles`}</span>
          </div>
          {queue.length === 0 ? (
            <div className="border-t border-line pt-4">
              <p className="text-muted">No vehicle waits at pump {pump}.</p>
              <button
                type="button"
                className="btn-secondary mt-3"
                onClick={() => setQueue(ANPR_PRESETS.map((p) => p.id))}
              >
                Load the queue again
              </button>
            </div>
          ) : (
            <ul>
              {queue.map((id) => {
                const preset = ANPR_PRESETS.find((p) => p.id === id);
                if (!preset) return null;
                const { frame } = preset;
                const suspect = (frame.jerrycanDetected || frame.modifiedTankDetected) && !frame.officialExemptionLetter;
                return (
                  <li
                    key={id}
                    className="grid min-h-14 grid-cols-[6.25rem_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-line py-1 sm:grid-cols-[6.25rem_6.75rem_minmax(0,1fr)_auto]"
                  >
                    <span className="whitespace-nowrap font-mono text-sm max-sm:row-span-2">{frame.plateRaw}</span>
                    <span>{VEHICLE_LABEL[frame.vehicleType]}</span>
                    <span
                      className={`max-sm:col-start-2 max-sm:row-start-2 ${suspect ? "font-semibold text-crisis-fg" : "text-muted"}`}
                    >
                      {loadText(frame)}
                    </span>
                    <button
                      type="button"
                      className="link-btn px-1 max-sm:col-start-3 max-sm:row-span-2 max-sm:row-start-1"
                      disabled={pending || scanning}
                      onClick={() => void evaluatePreset(id)}
                      aria-label={`Check ${frame.plateRaw}, ${preset.label}`}
                    >
                      Check
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <TabSheet
          label="Pump records"
          tabs={[
            {
              id: "rejected",
              label: "Rejected today",
              badge: String(rejections.reduce((n, r) => n + r.tries, 0)),
              content: <RejectionLog rows={rejections} stationName={stationName} />,
            },
            {
              id: "try",
              label: "Try a vehicle",
              content: (
                <VehicleTester
                  custom={custom}
                  disabled={pending || scanning}
                  onCapture={(next) => void runCapture(next)}
                  onCheck={checkCustom}
                />
              ),
            },
            {
              id: "details",
              label: "Technical details",
              content: <TechnicalDetails lane={lane} verdict={verdict} lock={lock} waiting={queuedEvents.length} />,
            },
          ]}
        />
      </div>
    </div>
  );
}
