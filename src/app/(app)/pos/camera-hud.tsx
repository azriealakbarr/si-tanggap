import { Camera, Database, Radio, RadioTower } from "lucide-react";
import type { FrameVerdict } from "@/lib/engine/anpr-presets";
import type { AnprFrameInput, VehicleType } from "@/lib/engine/types";
import { formatPercent } from "@/lib/ui/format";

/* Fixed IR camera feed palette: the feed renders identically in Light and Dark mode. */
const FEED = {
  bg: "#0B1219",
  grid: "#1B2836",
  ink: "#E2E8F0",
  dim: "#94A3B8",
  vehicle: "#6EE7B7",
  plate: "#93C5FD",
  jerrycan: "#FCA5A5",
  tank: "#FCD34D",
} as const;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const VEHICLE_BOX: Record<VehicleType, Box> = {
  motorcycle: { x: 220, y: 120, w: 200, h: 190 },
  car: { x: 150, y: 140, w: 340, h: 170 },
  commercial: { x: 120, y: 90, w: 400, h: 220 },
};

const PLATE_BOX: Record<VehicleType, Box> = {
  motorcycle: { x: 285, y: 250, w: 70, h: 24 },
  car: { x: 280, y: 262, w: 80, h: 24 },
  commercial: { x: 280, y: 270, w: 80, h: 24 },
};

function Silhouette({ type }: { type: VehicleType }) {
  const stroke = FEED.dim;
  if (type === "motorcycle") {
    return (
      <g fill="none" stroke={stroke} strokeWidth={3}>
        <circle cx={262} cy={290} r={22} />
        <circle cx={378} cy={290} r={22} />
        <path d="M262 290 L300 230 L350 230 L378 290 M300 230 L290 190 L330 175 M350 230 L360 200 L395 200" />
      </g>
    );
  }
  if (type === "car") {
    return (
      <g fill="none" stroke={stroke} strokeWidth={3}>
        <path d="M160 285 L170 230 L220 180 L410 180 L460 230 L480 285 Z" />
        <path d="M230 190 L250 230 L390 230 L410 190" />
        <circle cx={220} cy={295} r={18} />
        <circle cx={420} cy={295} r={18} />
      </g>
    );
  }
  return (
    <g fill="none" stroke={stroke} strokeWidth={3}>
      <rect x={130} y={100} width={380} height={185} rx={6} />
      <path d="M150 140 L490 140 M150 230 L490 230" />
      <circle cx={190} cy={298} r={18} />
      <circle cx={450} cy={298} r={18} />
    </g>
  );
}

function Detection({
  box,
  color,
  label,
  dashed = false,
}: {
  box: Box;
  color: string;
  label: string;
  dashed?: boolean;
}) {
  const labelWidth = label.length * 7.4 + 12;
  const labelY = box.y - 20 < 4 ? box.y + box.h + 2 : box.y - 20;
  return (
    <g>
      <rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeDasharray={dashed ? "6 4" : undefined}
      />
      <rect x={box.x} y={labelY} width={labelWidth} height={18} fill={color} />
      <text
        x={box.x + 6}
        y={labelY + 13}
        fill={FEED.bg}
        fontSize={12}
        fontWeight={600}
        fontFamily="var(--font-mono), monospace"
      >
        {label}
      </text>
    </g>
  );
}

export function CameraHud({
  frame,
  verdict,
  clock,
  uplinkOnline,
  pendingEvents,
}: {
  frame: AnprFrameInput;
  verdict: FrameVerdict;
  clock: string;
  uplinkOnline: boolean;
  pendingEvents: number;
}) {
  const vehicleBox = VEHICLE_BOX[frame.vehicleType];
  const plateBox = PLATE_BOX[frame.vehicleType];
  const yolo = formatPercent(frame.yoloConfidence);
  const ocr = formatPercent(frame.ocrConfidence);
  const plateText = verdict.normalizedPlate ?? frame.plateRaw.toUpperCase();
  const jerrycanBox: Box =
    frame.vehicleType === "motorcycle"
      ? { x: 395, y: 215, w: 52, h: 64 }
      : { x: 500, y: 230, w: 52, h: 64 };
  const tankBox: Box = { x: vehicleBox.x + 30, y: vehicleBox.y + vehicleBox.h - 46, w: 120, h: 34 };

  const summary = [
    `${frame.vehicleType} detected at ${yolo} YOLO confidence`,
    `plate ${plateText} read at ${ocr} OCR confidence`,
    frame.jerrycanDetected ? "jerrycan detected" : "no jerrycan",
    frame.modifiedTankDetected ? "modified tank detected" : "no modified tank",
    `verdict ${verdict.allowed ? "approved" : "blocked"}`,
  ].join(", ");

  return (
    <section className="ws-sheet ws-sheet-pad" aria-labelledby="hud-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="hud-title" className="ws-sheet-title inline-flex items-center gap-2">
          <Camera className="h-4 w-4" aria-hidden="true" />
          Edge-AI Camera HUD
        </h2>
        <span className="font-mono text-xs text-[var(--text-muted)]">
          CAM-03 IR ANPR · YOLO + OCR
        </span>
      </div>

      <svg
        viewBox="0 0 640 360"
        role="img"
        aria-label={`ANPR frame: ${summary}`}
        className="h-auto w-full rounded-[10px]"
      >
        <defs>
          <pattern id="hud-scan" width="640" height="4" patternUnits="userSpaceOnUse">
            <rect width="640" height="1" fill={FEED.grid} />
          </pattern>
        </defs>
        <rect width="640" height="360" fill={FEED.bg} />
        <rect width="640" height="360" fill="url(#hud-scan)" />
        <path d="M60 330 L580 330 M200 330 L170 360 M440 330 L470 360" stroke={FEED.grid} strokeWidth={3} />

        <Silhouette type={frame.vehicleType} />

        <Detection
          box={vehicleBox}
          color={FEED.vehicle}
          label={`${frame.vehicleType.toUpperCase()} ${yolo}`}
          dashed
        />
        <Detection box={plateBox} color={FEED.plate} label={`PLATE OCR ${ocr}`} />
        {frame.jerrycanDetected ? (
          <Detection box={jerrycanBox} color={FEED.jerrycan} label={`JERRYCAN ${yolo}`} />
        ) : null}
        {frame.modifiedTankDetected ? (
          <Detection box={tankBox} color={FEED.tank} label={`MOD TANK ${yolo}`} />
        ) : null}

        <text x={16} y={26} fill={FEED.ink} fontSize={13} fontFamily="var(--font-mono), monospace">
          SPBU TAWANG ALUN · PUMP 3
        </text>
        <text x={16} y={44} fill={FEED.dim} fontSize={12} fontFamily="var(--font-mono), monospace">
          {clock}
        </text>

        <g>
          <rect x={476} y={14} width={150} height={74} rx={6} fill={FEED.grid} />
          <text x={486} y={32} fill={FEED.dim} fontSize={11} fontFamily="var(--font-mono), monospace">
            IR PLATE CROP
          </text>
          <rect x={486} y={40} width={130} height={36} rx={4} fill={FEED.ink} />
          <text
            x={551}
            y={64}
            textAnchor="middle"
            fill={FEED.bg}
            fontSize={16}
            fontWeight={700}
            fontFamily="var(--font-mono), monospace"
          >
            {plateText.slice(0, 11)}
          </text>
        </g>

        <rect x={0} y={336} width={640} height={24} fill={verdict.allowed ? "#052E16" : "#450A0A"} />
        <text
          x={16}
          y={353}
          fill={verdict.allowed ? FEED.vehicle : FEED.jerrycan}
          fontSize={12}
          fontWeight={700}
          fontFamily="var(--font-mono), monospace"
        >
          {verdict.allowed ? "APPROVED" : "BLOCKED"} · {verdict.mqttTopic}
        </text>
      </svg>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-[var(--text-muted)]">YOLO object confidence</dt>
          <dd className="font-mono tabular-nums">{yolo}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">OCR plate confidence</dt>
          <dd className="font-mono tabular-nums">{ocr}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Jerrycan / Modified tank</dt>
          <dd className="font-mono">
            {frame.jerrycanDetected ? "YES" : "NO"} / {frame.modifiedTankDetected ? "YES" : "NO"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--text-muted)]">Manual review</dt>
          <dd className="font-mono">{verdict.requiresManualReview ? "REQUIRED" : "NOT REQUIRED"}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
          style={{
            backgroundColor: pendingEvents > 0 ? "var(--status-watch-bg)" : "var(--status-normal-bg)",
            color: pendingEvents > 0 ? "var(--status-watch-fg)" : "var(--status-normal-fg)",
          }}
        >
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          Redis Local Queue: {pendingEvents} pending
        </span>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
          style={{
            backgroundColor: uplinkOnline ? "var(--status-normal-bg)" : "var(--status-crisis-bg)",
            color: uplinkOnline ? "var(--status-normal-fg)" : "var(--status-crisis-fg)",
          }}
        >
          {uplinkOnline ? (
            <RadioTower className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          MQTT Sync: {uplinkOnline ? "ONLINE" : "OFFLINE, edge decisions buffered"}
        </span>
      </div>
    </section>
  );
}
