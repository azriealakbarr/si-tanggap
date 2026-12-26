"use client";

import { useEffect, useRef, type Dispatch } from "react";
import type { FrameVerdict } from "@/lib/engine/anpr-presets";
import {
  detectionBoxes,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  SCAN_DURATION_MS,
  type SimulatorAction,
  type SimulatorState,
} from "@/lib/pos/anpr-simulator";
import { LaneFrame } from "./lane-frame";

/** Pump lane camera: runs the scan and marks the detections. Simulated Telemetry Sandbox. */
export function LaneCamera({
  state,
  dispatch,
  verdict,
  clock,
}: {
  state: SimulatorState;
  dispatch: Dispatch<SimulatorAction>;
  verdict: FrameVerdict;
  clock: string;
}) {
  const { capture, phase, scanId } = state;
  const scanning = phase === "scanning";
  const unread = scanning || state.ledger === "preview";
  const imageUrl = capture.source.kind === "photo" ? capture.source.imageUrl : null;
  const boxes = detectionBoxes(capture.frame, capture.visual);

  useEffect(() => {
    if (phase !== "scanning") return;
    const timer = window.setTimeout(() => dispatch({ type: "scan-complete", scanId }), SCAN_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [phase, scanId, dispatch]);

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

  return (
    <svg
      viewBox={`0 0 ${FRAME_WIDTH} ${FRAME_HEIGHT}`}
      role="img"
      aria-label={
        scanning
          ? `Pump camera, scanning ${capture.source.label}`
          : unread
            ? `Pump camera, ${capture.source.label}, not checked yet`
            : `Pump camera, ${capture.source.label}. Found: ${boxes.map((b) => b.label).join(", ")}`
      }
      className="block h-auto w-full rounded-sm"
    >
      <LaneFrame
        visual={capture.visual}
        plate={capture.frame.plateRaw.trim().toUpperCase()}
        kinds={new Set(boxes.map((b) => b.kind))}
        imageUrl={imageUrl}
        detections={unread ? [] : boxes}
        blocked={!verdict.allowed}
      />
      {scanning ? (
        <g className="lane-sweep" aria-hidden="true">
          <linearGradient id="lane-sweep-band" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#CFD9FF" stopOpacity={0} />
            <stop offset="90%" stopColor="#CFD9FF" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.9} />
          </linearGradient>
          <rect y={-72} width={FRAME_WIDTH} height={72} fill="url(#lane-sweep-band)" />
        </g>
      ) : null}
      <g fontSize={12} fontWeight={600} fill="#FFFFFF" aria-hidden="true">
        <g className="lane-label lane-label-below">
          <rect x={12} y={12} width={clock.length * 6.6 + 16} height={22} rx={4} fill="#0B1219" fillOpacity={0.82} />
          <text x={20} y={27}>
            {clock}
          </text>
        </g>
        <g className="lane-label lane-label-end">
          <rect x={scanning ? 552 : 576} y={12} width={scanning ? 76 : 52} height={22} rx={4} fill="#0B1219" fillOpacity={0.82} />
          {scanning ? null : <circle cx={587} cy={23} r={3.5} fill="#FF6A52" />}
          <text x={620} y={27} textAnchor="end">
            {scanning ? "Scanning" : "REC"}
          </text>
        </g>
      </g>
    </svg>
  );
}
