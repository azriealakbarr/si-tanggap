"use client";

import { useState, useTransition } from "react";
import { Lock, RefreshCw, ScanLine, Unplug, Plug } from "lucide-react";
import {
  ANPR_PRESETS,
  BLOCK_REASON_LABEL,
  maskPlate,
  type FrameVerdict,
} from "@/lib/engine/anpr-presets";
import {
  AnprFrameInputSchema,
  type AnprFrameInput,
  type QuotaConfig,
  type VehicleType,
} from "@/lib/engine/types";
import { formatSimClock } from "@/lib/ui/format";
import { evaluateFrameAction } from "./actions";
import { CameraHud } from "./camera-hud";

export interface StationRejection {
  plateMasked: string;
  reason: keyof typeof BLOCK_REASON_LABEL;
  countToday: number;
}

interface LaneEvent {
  id: number;
  t: number;
  frame: AnprFrameInput;
  verdict: FrameVerdict;
  synced: boolean;
}

const VEHICLE_LABEL: Record<VehicleType, string> = {
  motorcycle: "Motorcycle",
  car: "Car",
  commercial: "Commercial",
};

const FRAME_INTERVAL_HOURS = 0.05; // 3 minutes between dispenser frames

function payloadFlags(frame: AnprFrameInput): string {
  const flags = [
    frame.jerrycanDetected ? "Jerrycan" : null,
    frame.modifiedTankDetected ? "Modified tank" : null,
    frame.officialExemptionLetter ? "Exemption letter" : null,
  ].filter((flag): flag is string => flag !== null);
  return flags.length > 0 ? flags.join(", ") : "Clean";
}

interface CustomFields {
  plateRaw: string;
  vehicleType: VehicleType;
  jerrycanDetected: boolean;
  modifiedTankDetected: boolean;
  officialExemptionLetter: boolean;
  ocrPct: string;
  yoloPct: string;
  litersUsedToday: string;
  requestedLiters: string;
}

const INITIAL_CUSTOM: CustomFields = {
  plateRaw: "p 3318 jh",
  vehicleType: "motorcycle",
  jerrycanDetected: false,
  modifiedTankDetected: false,
  officialExemptionLetter: false,
  ocrPct: "92",
  yoloPct: "90",
  litersUsedToday: "2",
  requestedLiters: "5",
};

export function PosConsole({
  stationName,
  stationCode,
  pump,
  startT,
  lock,
  presetVerdicts,
  stationRejections,
}: {
  stationName: string;
  stationCode: string;
  pump: number;
  startT: number;
  lock: { active: boolean; triggerTier: string | null; since: number | null; quota: QuotaConfig };
  presetVerdicts: Record<string, FrameVerdict>;
  stationRejections: StationRejection[];
}) {
  const first = ANPR_PRESETS[0];
  const firstVerdict = first ? presetVerdicts[first.id] : undefined;

  const [queue, setQueue] = useState<string[]>(() => ANPR_PRESETS.slice(1).map((p) => p.id));
  const [events, setEvents] = useState<LaneEvent[]>(() =>
    first && firstVerdict
      ? [{ id: 1, t: startT, frame: first.frame, verdict: firstVerdict, synced: true }]
      : [],
  );
  const [uplinkOnline, setUplinkOnline] = useState(true);
  const [lastFlush, setLastFlush] = useState<number | null>(null);
  const [custom, setCustom] = useState<CustomFields>(INITIAL_CUSTOM);
  const [customError, setCustomError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const active = events[0];
  const clockT = active ? active.t : startT;
  const pendingEvents = events.filter((e) => !e.synced).length;

  function record(frame: AnprFrameInput, verdict: FrameVerdict): void {
    setEvents((prev) => [
      {
        id: (prev[0]?.id ?? 0) + 1,
        t: (prev[0]?.t ?? startT) + FRAME_INTERVAL_HOURS,
        frame,
        verdict,
        synced: uplinkOnline,
      },
      ...prev,
    ]);
  }

  function evaluatePreset(id: string): void {
    const preset = ANPR_PRESETS.find((p) => p.id === id);
    const verdict = presetVerdicts[id];
    if (!preset || !verdict) return;
    setQueue((prev) => prev.filter((q) => q !== id));
    record(preset.frame, verdict);
  }

  function toggleUplink(): void {
    if (uplinkOnline) {
      setUplinkOnline(false);
      return;
    }
    setLastFlush(pendingEvents);
    setEvents((prev) => prev.map((e) => ({ ...e, synced: true })));
    setUplinkOnline(true);
  }

  function submitCustom(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const candidate = {
      plateRaw: custom.plateRaw,
      vehicleType: custom.vehicleType,
      jerrycanDetected: custom.jerrycanDetected,
      modifiedTankDetected: custom.modifiedTankDetected,
      officialExemptionLetter: custom.officialExemptionLetter,
      ocrConfidence: Number(custom.ocrPct) / 100,
      yoloConfidence: Number(custom.yoloPct) / 100,
      litersUsedToday: Number(custom.litersUsedToday),
      requestedLiters: Number(custom.requestedLiters),
    };
    const parsed = AnprFrameInputSchema.safeParse(candidate);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setCustomError(
        issue ? `${issue.path.join(".") || "frame"}: ${issue.message}` : "Invalid frame",
      );
      return;
    }
    setCustomError(null);
    startTransition(async () => {
      const result = await evaluateFrameAction(parsed.data);
      if (result.ok) {
        record(result.frame, result.verdict);
      } else {
        setCustomError(result.error);
      }
    });
  }

  const blockedEvents = events.filter((e) => !e.verdict.allowed);
  const verdict = active?.verdict;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {active && verdict ? (
        <section
          className="focal-card lg:col-span-12"
          aria-labelledby="verdict-title"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="focal-muted text-xs font-medium uppercase tracking-wide">
                {stationName} · Pump {pump} ·{" "}
                <span className="font-mono normal-case">{stationCode}</span> · Edge-AI ANPR Gatekeeper
              </p>
              <h2 id="verdict-title" className="font-display mt-2 text-4xl font-bold tracking-tight">
                {verdict.allowed ? "APPROVED" : "BLOCKED"}
              </h2>
              <p className="mt-1 text-sm">
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: verdict.allowed
                      ? "var(--status-normal-bg)"
                      : "var(--status-crisis-bg)",
                    color: verdict.allowed ? "var(--status-normal-fg)" : "var(--status-crisis-fg)",
                  }}
                >
                  {verdict.reason}
                </span>
                <span className="focal-muted ml-2">{BLOCK_REASON_LABEL[verdict.reason]}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="focal-muted text-xs">Max allowed</p>
              <p className="font-display text-4xl font-bold tabular-nums">
                {verdict.maxLiters === null ? "No cap" : `${verdict.maxLiters} L`}
              </p>
              <p className="focal-muted text-xs tabular-nums">
                Dispense {verdict.dispenseLiters} L of {active.frame.requestedLiters} L requested
              </p>
            </div>
          </div>
          <dl className="mt-5 grid gap-4 border-t border-[var(--text-on-inverse-muted)]/30 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="focal-muted text-xs">Normalized plate</dt>
              <dd className="font-mono text-sm">{verdict.normalizedPlate ?? "Unreadable"}</dd>
            </div>
            <div>
              <dt className="focal-muted text-xs">UU PDP SHA-256 token</dt>
              <dd className="font-mono text-sm break-all">{verdict.plateToken ?? "Not issued"}</dd>
            </div>
            <div>
              <dt className="focal-muted text-xs">MQTT topic</dt>
              <dd className="font-mono text-sm break-all">{verdict.mqttTopic}</dd>
            </div>
            <div>
              <dt className="focal-muted text-xs">Frame time</dt>
              <dd className="font-mono text-sm">{formatSimClock(active.t)}</dd>
            </div>
          </dl>
        </section>
      ) : null}

      <div className="lg:col-span-7">
        {active && verdict ? (
          <CameraHud
            frame={active.frame}
            verdict={verdict}
            clock={formatSimClock(clockT)}
            uplinkOnline={uplinkOnline}
            pendingEvents={pendingEvents}
          />
        ) : null}
      </div>

      <section className="ws-sheet lg:col-span-5" aria-labelledby="queue-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="queue-title" className="ws-sheet-title">
            Upcoming Lane Queue
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Lock {lock.active ? "ACTIVE" : "INACTIVE"}
            {lock.triggerTier ? ` (${lock.triggerTier})` : ""} · {lock.quota.motorcycle}L /{" "}
            {lock.quota.car}L / {lock.quota.commercial}L
          </span>
        </div>
        {lock.since !== null ? (
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Quota lock pushed via MQTT at {formatSimClock(lock.since)}
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary inline-flex items-center gap-2"
            disabled={queue.length === 0}
            onClick={() => {
              const head = queue[0];
              if (head) evaluatePreset(head);
            }}
          >
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            Evaluate Next Frame
          </button>
          <button
            type="button"
            className="btn-secondary inline-flex items-center gap-2"
            onClick={toggleUplink}
            aria-pressed={!uplinkOnline}
          >
            {uplinkOnline ? (
              <Unplug className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Plug className="h-4 w-4" aria-hidden="true" />
            )}
            {uplinkOnline ? "Cut MQTT Uplink" : "Restore MQTT Uplink"}
          </button>
        </div>
        {lastFlush !== null && uplinkOnline ? (
          <p className="mt-2 text-xs text-[var(--text-muted)]" role="status">
            Redis queue flushed: {lastFlush} buffered event{lastFlush === 1 ? "" : "s"} synced to Pemda
          </p>
        ) : null}

        {queue.length === 0 ? (
          <div className="mt-4 rounded-[10px] bg-[var(--bg-subtle)] p-4 text-sm">
            <p className="font-medium">Lane clear</p>
            <p className="text-[var(--text-muted)]">No vehicles awaiting ANPR capture at Pump {pump}.</p>
            <button
              type="button"
              className="btn-secondary mt-3 inline-flex items-center gap-2"
              onClick={() => setQueue(ANPR_PRESETS.map((p) => p.id))}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reload Approach Queue
            </button>
          </div>
        ) : (
          <table className="data-table mt-4">
            <thead>
              <tr>
                <th scope="col">Plate</th>
                <th scope="col">Vehicle</th>
                <th scope="col">Payload</th>
                <th scope="col">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {queue.map((id) => {
                const preset = ANPR_PRESETS.find((p) => p.id === id);
                if (!preset) return null;
                return (
                  <tr key={id}>
                    <td data-label="Plate" className="whitespace-nowrap font-mono text-[13px]">
                      {preset.frame.plateRaw}
                    </td>
                    <td data-label="Vehicle">{VEHICLE_LABEL[preset.frame.vehicleType]}</td>
                    <td data-label="Payload">{payloadFlags(preset.frame)}</td>
                    <td data-label="Action">
                      <button
                        type="button"
                        className="btn-secondary min-h-11 whitespace-nowrap"
                        onClick={() => evaluatePreset(id)}
                        aria-label={`Evaluate ANPR frame ${preset.frame.plateRaw}, ${preset.label}`}
                      >
                        Evaluate
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="ws-sheet lg:col-span-5" aria-labelledby="custom-title">
        <h2 id="custom-title" className="ws-sheet-title">
          Custom Frame Tester
        </h2>
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={submitCustom} noValidate>
          <label className="grid gap-1 text-sm sm:col-span-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">OCR plate text</span>
            <input
              className="ctl font-mono"
              value={custom.plateRaw}
              maxLength={16}
              onChange={(e) => setCustom({ ...custom, plateRaw: e.target.value })}
              required
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-xs font-medium text-[var(--text-muted)]">Vehicle class</span>
            <select
              className="ctl"
              value={custom.vehicleType}
              onChange={(e) =>
                setCustom({ ...custom, vehicleType: e.target.value as VehicleType })
              }
            >
              <option value="motorcycle">Motorcycle</option>
              <option value="car">Car</option>
              <option value="commercial">Commercial</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-xs font-medium text-[var(--text-muted)]">Used today (L)</span>
            <input
              className="ctl tabular-nums"
              type="number"
              min={0}
              step={1}
              value={custom.litersUsedToday}
              onChange={(e) => setCustom({ ...custom, litersUsedToday: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-xs font-medium text-[var(--text-muted)]">Requested (L)</span>
            <input
              className="ctl tabular-nums"
              type="number"
              min={0}
              step={1}
              value={custom.requestedLiters}
              onChange={(e) => setCustom({ ...custom, requestedLiters: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-xs font-medium text-[var(--text-muted)]">OCR confidence (%)</span>
            <input
              className="ctl tabular-nums"
              type="number"
              min={0}
              max={100}
              value={custom.ocrPct}
              onChange={(e) => setCustom({ ...custom, ocrPct: e.target.value })}
            />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="text-xs font-medium text-[var(--text-muted)]">YOLO confidence (%)</span>
            <input
              className="ctl tabular-nums"
              type="number"
              min={0}
              max={100}
              value={custom.yoloPct}
              onChange={(e) => setCustom({ ...custom, yoloPct: e.target.value })}
            />
          </label>
          <fieldset className="grid gap-1 sm:col-span-2">
            <legend className="text-xs font-medium text-[var(--text-muted)]">YOLO payload flags</legend>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {(
                [
                  ["jerrycanDetected", "Jerrycan"],
                  ["modifiedTankDetected", "Modified tank"],
                  ["officialExemptionLetter", "Exemption letter"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                    checked={custom[key]}
                    onChange={(e) => setCustom({ ...custom, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {customError ? (
            <p className="text-sm font-medium text-[var(--status-crisis-fg)] sm:col-span-2" role="alert">
              {customError}
            </p>
          ) : null}
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary inline-flex items-center gap-2" disabled={pending}>
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              {pending ? "Evaluating" : "Evaluate ANPR Frame"}
            </button>
          </div>
        </form>
      </section>

      <section className="ws-sheet lg:col-span-7" aria-labelledby="rejection-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="rejection-title" className="ws-sheet-title">
            Today&apos;s Station Rejection Log
          </h2>
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {blockedEvents.length + stationRejections.reduce((n, r) => n + r.countToday, 0)} rejected
            attempts today
          </span>
        </div>
        {blockedEvents.length === 0 && stationRejections.length === 0 ? (
          <p className="mt-4 rounded-[10px] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-muted)]">
            No rejected transactions recorded at {stationName} today.
          </p>
        ) : (
          <table className="data-table mt-4">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Plate</th>
                <th scope="col">UU PDP token</th>
                <th scope="col">Reason</th>
                <th scope="col">Sync</th>
              </tr>
            </thead>
            <tbody>
              {blockedEvents.map((e) => (
                <tr key={`lane-${e.id}`}>
                  <td data-label="Time" className="whitespace-nowrap font-mono text-[13px]">
                    {formatSimClock(e.t).replace(/^Day \d+, /, "")}
                  </td>
                  <td data-label="Plate" className="whitespace-nowrap font-mono text-[13px]">
                    {maskPlate(e.verdict.normalizedPlate)}
                  </td>
                  <td data-label="UU PDP token" className="whitespace-nowrap font-mono text-[13px]">
                    {e.verdict.plateToken ?? "Not issued"}
                  </td>
                  <td data-label="Reason">{BLOCK_REASON_LABEL[e.verdict.reason]}</td>
                  <td data-label="Sync">{e.synced ? "MQTT synced" : "Redis queued"}</td>
                </tr>
              ))}
              {stationRejections.map((r, idx) => (
                <tr key={`model-${idx}`}>
                  <td data-label="Time">Earlier today</td>
                  <td data-label="Plate" className="whitespace-nowrap font-mono text-[13px]">
                    {r.plateMasked}
                  </td>
                  <td data-label="UU PDP token" className="text-[var(--text-muted)]">
                    Pseudonymized at edge
                  </td>
                  <td data-label="Reason">
                    {BLOCK_REASON_LABEL[r.reason]}
                    {r.countToday > 1 ? ` (${r.countToday} attempts)` : ""}
                  </td>
                  <td data-label="Sync">MQTT synced</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
