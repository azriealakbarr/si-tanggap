"use client";

import { useEffect, useId, useRef, type ChangeEvent, type Dispatch } from "react";
import { Camera, Database, ImageUp, Radio, RadioTower, ScanLine } from "lucide-react";
import type { FrameVerdict } from "@/lib/engine/anpr-presets";
import type { AnprFrameInput } from "@/lib/engine/types";
import {
  detectionBoxes,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  LANE_PRESETS,
  photoFingerprint,
  presetCapture,
  SCAN_DURATION_MS,
  type LaneCapture,
  type LanePreset,
  type LedgerStatus,
  type SimulatorAction,
  type SimulatorState,
} from "@/lib/pos/anpr-simulator";
import { formatPercent } from "@/lib/ui/format";
import { IR, LaneFrame } from "./lane-frame";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MONO = "var(--font-mono), ui-monospace, monospace";

const LEDGER_TEXT: Record<LedgerStatus, string> = {
  preview: "Edge preview, not committed",
  pending: "Committing to POS ledger",
  committed: "MQTT synced to POS ledger",
  buffered: "Redis queued, uplink offline",
  rejected: "Not committed: role guard",
};

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Decode an uploaded lane photo and compute its 9 x 8 luminance grid for dHash. */
async function readLanePhoto(file: File): Promise<{ url: string; luma: number[] }> {
  if (!file.type.startsWith("image/")) throw new Error("Unsupported file: choose an image");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("Photo exceeds the 10 MB edge buffer");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 9;
    canvas.height = 8;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(image, 0, 0, 9, 8);
    const { data } = ctx.getImageData(0, 0, 9, 8);
    const luma: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      luma.push(0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0));
    }
    return { url, luma };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error instanceof Error && error.message ? error : new Error("Photo could not be decoded");
  }
}

function Pill({ tone, children }: { tone: "normal" | "watch" | "crisis"; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: `var(--status-${tone}-bg)`, color: `var(--status-${tone}-fg)` }}
    >
      {children}
    </span>
  );
}

/**
 * Edge-AI ANPR Lane Camera Simulator: sample IR lane frames and uploaded lane
 * photos run through a scan sweep, YOLO + OCR detection overlay and the
 * deterministic `evaluateAnprFrame()` gatekeeper. Simulated Telemetry Sandbox.
 */
export function AnprCameraSimulator({
  state,
  dispatch,
  verdict,
  stationCode,
  pump,
  clock,
  uplinkOnline,
  pendingEvents,
  disabled,
  onCapture,
  resolvePhotoFrame,
}: {
  state: SimulatorState;
  dispatch: Dispatch<SimulatorAction>;
  verdict: FrameVerdict;
  stationCode: string;
  pump: number;
  clock: string;
  uplinkOnline: boolean;
  pendingEvents: number;
  disabled: boolean;
  onCapture: (capture: LaneCapture) => void;
  resolvePhotoFrame: () => { ok: true; frame: AnprFrameInput } | { ok: false; message: string };
}) {
  const inputId = useId();
  const { capture, phase } = state;
  const scanning = phase === "scanning";
  const detections = scanning ? [] : detectionBoxes(capture.frame, capture.visual);
  const activePresetId = capture.source.kind === "preset" ? capture.source.presetId : null;
  const imageUrl = capture.source.kind === "photo" ? capture.source.imageUrl : null;
  const yolo = formatPercent(capture.frame.yoloConfidence);
  const ocr = formatPercent(capture.frame.ocrConfidence);

  // Finish the IR sweep after SCAN_DURATION_MS.
  useEffect(() => {
    if (phase !== "scanning") return;
    const scanId = state.scanId;
    const timer = window.setTimeout(() => dispatch({ type: "scan-complete", scanId }), SCAN_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [phase, state.scanId, dispatch]);

  // Release object URLs of replaced uploads.
  const urlRef = useRef<string | null>(null);
  useEffect(() => {
    const previous = urlRef.current;
    urlRef.current = imageUrl;
    if (previous && previous !== imageUrl) URL.revokeObjectURL(previous);
  }, [imageUrl]);
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  function runPreset(preset: LanePreset) {
    onCapture(presetCapture(preset));
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const resolved = resolvePhotoFrame();
    if (!resolved.ok) {
      dispatch({ type: "fail", message: resolved.message });
      return;
    }
    try {
      const photo = await readLanePhoto(file);
      onCapture({
        source: { kind: "photo", label: file.name, imageUrl: photo.url },
        visual: "photo",
        frame: resolved.frame,
        fingerprint: photoFingerprint(photo.luma),
      });
    } catch (error) {
      dispatch({ type: "fail", message: error instanceof Error ? error.message : "Photo could not be decoded" });
    }
  }

  const summary = scanning
    ? `Scanning ${capture.source.label}`
    : [
        `${capture.source.label}: ${capture.frame.vehicleType} at ${yolo} YOLO confidence`,
        `plate ${verdict.normalizedPlate ?? capture.frame.plateRaw} read at ${ocr} OCR confidence`,
        capture.frame.jerrycanDetected ? "jerrycan detected" : "no jerrycan",
        capture.frame.modifiedTankDetected ? "modified tank detected" : "no modified tank",
        capture.frame.officialExemptionLetter ? "exemption letter detected" : null,
        `verdict ${verdict.allowed ? "approved" : "blocked"}`,
      ]
        .filter((part): part is string => part !== null)
        .join(", ");

  return (
    <section className="ws-sheet ws-sheet-pad" aria-labelledby="anpr-sim-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="anpr-sim-title" className="ws-sheet-title inline-flex items-center gap-2">
          <Camera className="h-4 w-4" aria-hidden="true" />
          Edge-AI ANPR Lane Camera
        </h2>
        <span className="font-mono text-xs text-muted">IR-CAM 1080p · YOLO + OCR</span>
      </div>

      <div className="relative overflow-hidden rounded-[10px]">
        <svg viewBox={`0 0 ${FRAME_WIDTH} ${FRAME_HEIGHT}`} role="img" aria-label={`ANPR lane frame. ${summary}`} className="block h-auto w-full">
          <LaneFrame visual={capture.visual} frame={capture.frame} imageUrl={imageUrl} pump={pump} detections={detections} />

          <g fontFamily={MONO}>
            <rect x={8} y={18} width={330} height={40} rx={4} fill={IR.bg} opacity={0.78} />
            <text x={16} y={34} fill={IR.ink} fontSize={12} fontWeight={600}>
              SPBU {stationCode} · LANE {pump} · IR-CAM 1080p
            </text>
            <text x={16} y={51} fill={IR.dim} fontSize={11}>
              {clock} · {capture.fingerprint}
            </text>
            <circle cx={612} cy={32} r={5} fill={scanning ? "#FCD34D" : "#FCA5A5"} />
            <text x={602} y={36} textAnchor="end" fill={IR.ink} fontSize={11} fontWeight={600}>
              {scanning ? "SCANNING" : "REC"}
            </text>
          </g>

          {scanning ? (
            <g className="ir-sweep" aria-hidden="true">
              <defs>
                <linearGradient id="ir-sweep-band" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#93C5FD" stopOpacity={0} />
                  <stop offset="85%" stopColor="#93C5FD" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#E2E8F0" stopOpacity={0.9} />
                </linearGradient>
              </defs>
              <rect x={0} y={-72} width={FRAME_WIDTH} height={72} fill="url(#ir-sweep-band)" />
            </g>
          ) : null}

          <rect x={0} y={FRAME_HEIGHT - 24} width={FRAME_WIDTH} height={24} fill={scanning ? IR.grid : verdict.allowed ? "#052E16" : "#450A0A"} />
          <text
            x={16}
            y={FRAME_HEIGHT - 8}
            fill={scanning ? IR.ink : verdict.allowed ? "#6EE7B7" : "#FCA5A5"}
            fontSize={12}
            fontWeight={700}
            fontFamily={MONO}
          >
            {scanning
              ? "IR SWEEP · YOLO + OCR INFERENCE"
              : `${verdict.allowed ? "APPROVED" : "BLOCKED"} · ${verdict.maxLiters === null ? "NO CAP" : `${verdict.dispenseLiters}L`} · ${verdict.mqttTopic}`}
          </text>
        </svg>
      </div>

      <p className="mt-2 text-xs text-muted" role="status">
        {state.error ? (
          <span className="font-medium text-crisis-fg">{state.error}</span>
        ) : scanning ? (
          "Scanning lane frame"
        ) : (
          `Frame locked · ${verdict.allowed ? "APPROVED" : "BLOCKED"} · ${LEDGER_TEXT[state.ledger]}`
        )}
      </p>

      <div className="mt-3 grid gap-2">
        <p className="text-xs font-medium text-muted" id={`${inputId}-presets`}>
          Sample lane frames
        </p>
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-labelledby={`${inputId}-presets`}>
          {LANE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="lane-preset"
              aria-pressed={activePresetId === preset.id}
              disabled={disabled || scanning}
              onClick={() => runPreset(preset)}
            >
              <span className="font-mono text-[13px] font-semibold">{preset.frame.plateRaw}</span>
              <span className="text-sm">{preset.label}</span>
              <span className="text-xs text-muted">Under lock: {preset.expected}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id={inputId}
            type="file"
            accept="image/*"
            className="file-input sr-only"
            disabled={disabled || scanning}
            onChange={(event) => void onFile(event)}
          />
          <label htmlFor={inputId} className={`btn-secondary ${disabled || scanning ? "pointer-events-none opacity-60" : ""}`}>
            <ImageUp className="h-4 w-4" aria-hidden="true" />
            Upload Lane Photo
          </label>
          <span className="text-xs text-muted">
            {capture.source.kind === "photo"
              ? `Photo ${capture.source.label} · OCR and payload flags from Custom Frame Tester`
              : "JPG, PNG or WebP up to 10 MB · OCR and payload flags from Custom Frame Tester"}
          </span>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-muted">YOLO object confidence</dt>
          <dd className="font-mono tabular-nums">{yolo}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">OCR plate confidence</dt>
          <dd className="font-mono tabular-nums">{ocr}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Frame fingerprint</dt>
          <dd className="font-mono text-[13px] break-all">{capture.fingerprint}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">UU PDP SHA-256 token</dt>
          <dd className="font-mono text-[13px] break-all">{verdict.plateToken ?? "Not issued"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Jerrycan / Modified tank</dt>
          <dd className="font-mono">
            {capture.frame.jerrycanDetected ? "YES" : "NO"} / {capture.frame.modifiedTankDetected ? "YES" : "NO"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Exemption letter</dt>
          <dd className="font-mono">{capture.frame.officialExemptionLetter ? "VERIFIED" : "NONE"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Manual review</dt>
          <dd className="font-mono">{verdict.requiresManualReview ? "REQUIRED" : "NOT REQUIRED"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Frame source</dt>
          <dd className="truncate">{capture.source.label}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
        <Pill tone={pendingEvents > 0 ? "watch" : "normal"}>
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          Redis Local Queue: {pendingEvents} pending
        </Pill>
        <Pill tone={uplinkOnline ? "normal" : "crisis"}>
          {uplinkOnline ? <RadioTower className="h-3.5 w-3.5" aria-hidden="true" /> : <Radio className="h-3.5 w-3.5" aria-hidden="true" />}
          MQTT Sync: {uplinkOnline ? "ONLINE" : "OFFLINE, edge decisions buffered"}
        </Pill>
        <Pill tone={scanning ? "watch" : "normal"}>
          <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
          {scanning ? "IR sweep active" : "Detections locked"}
        </Pill>
      </div>
    </section>
  );
}
