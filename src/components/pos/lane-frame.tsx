import type { AnprFrameInput } from "@/lib/engine/types";
import {
  FRAME_HEIGHT,
  FRAME_WIDTH,
  LANE_LAYOUT,
  type Box,
  type Detection,
  type DetectionKind,
  type LaneVisual,
} from "@/lib/pos/anpr-simulator";

/* Fixed IR sensor palette: the feed renders identically in Light and Dark mode. */
export const IR = {
  bg: "#0B1219",
  floor: "#101A24",
  grid: "#1B2836",
  body: "#3B4A5C",
  bodyHi: "#5B6B7E",
  glass: "#1E293B",
  dark: "#070C11",
  lamp: "#CBD5E1",
  ink: "#E2E8F0",
  dim: "#94A3B8",
} as const;

const DETECTION_COLOR: Record<DetectionKind, string> = {
  vehicle: "#6EE7B7",
  plate: "#93C5FD",
  jerrycan: "#FCA5A5",
  "modified-tank": "#FCD34D",
  "exemption-letter": "#A5F3FC",
};

const MONO = "var(--font-mono), ui-monospace, monospace";

function Plate({ box, text }: { box: Box; text: string }) {
  return (
    <g>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={3} fill={IR.ink} stroke={IR.dark} strokeWidth={2} />
      <text
        x={box.x + box.w / 2}
        y={box.y + box.h * 0.72}
        textAnchor="middle"
        fontFamily={MONO}
        fontWeight={700}
        fontSize={Math.round(box.h * 0.6)}
        fill={IR.dark}
        textLength={box.w - 10}
        lengthAdjust="spacingAndGlyphs"
      >
        {text.slice(0, 11)}
      </text>
    </g>
  );
}

function Jerrycan({ box }: { box: Box }) {
  const { x, y, w, h } = box;
  return (
    <g>
      <path
        d={`M${x + 6} ${y + 14} L${x + w - 14} ${y + 14} L${x + w - 4} ${y + 24} L${x + w - 4} ${y + h - 4} L${x + 4} ${y + h - 4} L${x + 4} ${y + 16} Z`}
        fill={IR.bodyHi}
        stroke={IR.dim}
        strokeWidth={2}
      />
      <rect x={x + 10} y={y + 2} width={w * 0.42} height={12} rx={4} fill="none" stroke={IR.dim} strokeWidth={3} />
      <rect x={x + w - 14} y={y + 4} width={8} height={12} fill={IR.dim} />
      <path d={`M${x + 10} ${y + 28} L${x + w - 10} ${y + h - 10} M${x + w - 10} ${y + 28} L${x + 10} ${y + h - 10}`} stroke={IR.body} strokeWidth={4} />
      <text x={x + w / 2} y={y + h / 2 + 6} textAnchor="middle" fontFamily={MONO} fontSize={13} fontWeight={700} fill={IR.ink}>
        20L
      </text>
    </g>
  );
}

function Letter({ box }: { box: Box }) {
  const { x, y, w, h } = box;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={2} fill={IR.ink} transform={`rotate(-6 ${x + w / 2} ${y + h / 2})`} />
      <g stroke={IR.dim} strokeWidth={2} transform={`rotate(-6 ${x + w / 2} ${y + h / 2})`}>
        <path d={`M${x + 6} ${y + 10} H${x + w - 6} M${x + 6} ${y + 18} H${x + w - 6} M${x + 6} ${y + 26} H${x + w - 12}`} />
        <circle cx={x + w - 12} cy={y + h - 12} r={6} fill="none" />
      </g>
    </g>
  );
}

function Motorcycle({ layout, frame }: { layout: (typeof LANE_LAYOUT)["motorcycle"]; frame: AnprFrameInput }) {
  const cx = layout.vehicle.x + layout.vehicle.w / 2;
  return (
    <g>
      {/* Rider (helmet, shoulders, torso) */}
      <circle cx={cx} cy={112} r={24} fill={IR.body} stroke={IR.bodyHi} strokeWidth={2} />
      <rect x={cx - 18} y={104} width={36} height={12} rx={5} fill={IR.glass} />
      <path d={`M${cx - 46} 150 Q${cx} 128 ${cx + 46} 150 L${cx + 30} 222 L${cx - 30} 222 Z`} fill={IR.body} stroke={IR.bodyHi} strokeWidth={2} />
      {/* Handlebar and mirrors */}
      <path d={`M${cx - 76} 160 L${cx + 76} 160`} stroke={IR.bodyHi} strokeWidth={5} strokeLinecap="round" />
      <circle cx={cx - 78} cy={142} r={9} fill={IR.glass} stroke={IR.bodyHi} strokeWidth={2} />
      <circle cx={cx + 78} cy={142} r={9} fill={IR.glass} stroke={IR.bodyHi} strokeWidth={2} />
      {/* Seat, tail and lamp */}
      <rect x={cx - 30} y={218} width={60} height={26} rx={9} fill={IR.bodyHi} />
      <rect x={cx - 22} y={238} width={44} height={10} rx={3} fill={IR.lamp} />
      {/* Rear wheel */}
      <rect x={cx - 15} y={276} width={30} height={44} rx={13} fill={IR.dark} stroke={IR.body} strokeWidth={3} />
      <Plate box={layout.plate} text={frame.plateRaw.trim().toUpperCase()} />
      {frame.jerrycanDetected ? (
        <g>
          <path d={`M${cx + 30} 226 L${layout.jerrycan.x + 6} ${layout.jerrycan.y + 40}`} stroke={IR.dim} strokeWidth={3} />
          <Jerrycan box={layout.jerrycan} />
        </g>
      ) : null}
      {frame.officialExemptionLetter ? <Letter box={layout.letter} /> : null}
    </g>
  );
}

function CarRear({ layout, frame, tank }: { layout: (typeof LANE_LAYOUT)["sedan"]; frame: AnprFrameInput; tank: boolean }) {
  const v = layout.vehicle;
  const left = v.x;
  const right = v.x + v.w;
  const roofY = tank ? v.y : v.y + 10;
  const beltY = v.y + (tank ? 120 : 78);
  return (
    <g>
      {/* Cabin and rear glass */}
      <path
        d={`M${left + 50} ${beltY} L${left + 86} ${roofY} L${right - 86} ${roofY} L${right - 50} ${beltY} Z`}
        fill={IR.body}
        stroke={IR.bodyHi}
        strokeWidth={2}
      />
      <path
        d={`M${left + 70} ${beltY - 6} L${left + 98} ${roofY + 10} L${right - 98} ${roofY + 10} L${right - 70} ${beltY - 6} Z`}
        fill={IR.glass}
      />
      {/* Lower body, tail lamps, bumper */}
      <rect x={left} y={beltY} width={v.w} height={v.y + v.h - beltY - 24} rx={18} fill={IR.body} stroke={IR.bodyHi} strokeWidth={2} />
      <rect x={left + 12} y={beltY + 18} width={66} height={20} rx={4} fill={IR.lamp} />
      <rect x={right - 78} y={beltY + 18} width={66} height={20} rx={4} fill={IR.lamp} />
      <rect x={left + 8} y={v.y + v.h - 34} width={v.w - 16} height={18} rx={6} fill={IR.bodyHi} />
      <rect x={left + 22} y={v.y + v.h - 20} width={46} height={20} rx={4} fill={IR.dark} />
      <rect x={right - 68} y={v.y + v.h - 20} width={46} height={20} rx={4} fill={IR.dark} />
      {tank ? (
        <g>
          {/* Open tailgate exposing an oversized auxiliary tank */}
          <rect x={layout.tank.x} y={layout.tank.y} width={layout.tank.w} height={layout.tank.h} rx={layout.tank.h / 2} fill={IR.bodyHi} stroke={IR.ink} strokeWidth={2} />
          <path
            d={`M${layout.tank.x + 60} ${layout.tank.y} V${layout.tank.y + layout.tank.h} M${layout.tank.x + layout.tank.w - 60} ${layout.tank.y} V${layout.tank.y + layout.tank.h}`}
            stroke={IR.body}
            strokeWidth={6}
          />
          <path d={`M${layout.tank.x + layout.tank.w} ${layout.tank.y + 36} q28 10 18 54`} fill="none" stroke={IR.dim} strokeWidth={4} />
        </g>
      ) : null}
      <Plate box={layout.plate} text={frame.plateRaw.trim().toUpperCase()} />
      {frame.jerrycanDetected ? <Jerrycan box={layout.jerrycan} /> : null}
      {frame.officialExemptionLetter ? <Letter box={layout.letter} /> : null}
    </g>
  );
}

function TruckRear({ layout, frame }: { layout: (typeof LANE_LAYOUT)["commercial"]; frame: AnprFrameInput }) {
  const v = layout.vehicle;
  return (
    <g>
      <rect x={v.x + 8} y={v.y} width={v.w - 16} height={v.h - 50} rx={6} fill={IR.body} stroke={IR.bodyHi} strokeWidth={2} />
      <path d={`M${v.x + v.w / 2} ${v.y} V${v.y + v.h - 50}`} stroke={IR.bodyHi} strokeWidth={3} />
      <path d={`M${v.x + 24} ${v.y + 30} H${v.x + v.w - 24} M${v.x + 24} ${v.y + v.h - 80} H${v.x + v.w - 24}`} stroke={IR.glass} strokeWidth={4} />
      <rect x={v.x} y={v.y + v.h - 50} width={v.w} height={22} rx={4} fill={IR.bodyHi} />
      <rect x={v.x + 14} y={v.y + v.h - 46} width={40} height={14} rx={3} fill={IR.lamp} />
      <rect x={v.x + v.w - 54} y={v.y + v.h - 46} width={40} height={14} rx={3} fill={IR.lamp} />
      <rect x={v.x + 30} y={v.y + v.h - 28} width={70} height={28} rx={6} fill={IR.dark} />
      <rect x={v.x + v.w - 100} y={v.y + v.h - 28} width={70} height={28} rx={6} fill={IR.dark} />
      {frame.modifiedTankDetected ? (
        <rect x={layout.tank.x} y={layout.tank.y} width={layout.tank.w} height={layout.tank.h} rx={layout.tank.h / 2} fill={IR.bodyHi} stroke={IR.ink} strokeWidth={2} />
      ) : null}
      <Plate box={layout.plate} text={frame.plateRaw.trim().toUpperCase()} />
      {frame.jerrycanDetected ? <Jerrycan box={layout.jerrycan} /> : null}
      {frame.officialExemptionLetter ? <Letter box={layout.letter} /> : null}
    </g>
  );
}

/** Forecourt backdrop: canopy light, pump island and perspective lane markings. */
function Forecourt({ pump }: { pump: number }) {
  return (
    <g>
      <defs>
        <radialGradient id="ir-canopy" cx="50%" cy="0%" r="85%">
          <stop offset="0%" stopColor="#243244" />
          <stop offset="100%" stopColor={IR.bg} />
        </radialGradient>
      </defs>
      <rect width={FRAME_WIDTH} height={FRAME_HEIGHT} fill="url(#ir-canopy)" />
      <rect y={226} width={FRAME_WIDTH} height={FRAME_HEIGHT - 226} fill={IR.floor} />
      <path d="M0 226 H640 M120 226 L-40 360 M520 226 L680 360 M320 226 V360" stroke={IR.grid} strokeWidth={3} strokeDasharray="0" />
      <rect x={0} y={8} width={FRAME_WIDTH} height={6} fill="#334155" />
      <g>
        <rect x={28} y={150} width={70} height={150} rx={4} fill={IR.glass} stroke={IR.body} strokeWidth={2} />
        <rect x={40} y={166} width={46} height={30} rx={2} fill={IR.grid} />
        <text x={63} y={232} textAnchor="middle" fontFamily={MONO} fontSize={22} fontWeight={700} fill={IR.dim}>
          {pump}
        </text>
        <rect x={20} y={298} width={86} height={12} rx={2} fill={IR.body} />
      </g>
    </g>
  );
}

function DetectionBox({ detection }: { detection: Detection }) {
  const color = DETECTION_COLOR[detection.kind];
  const labelW = Math.round(detection.label.length * 7.3 + 12);
  const below = detection.kind === "plate" && detection.y + detection.h + 20 <= FRAME_HEIGHT - 24;
  const above = !below && detection.y - 20 >= 22;
  const labelY = above ? detection.y - 20 : detection.y + detection.h + 2;
  const labelX = Math.min(detection.x, FRAME_WIDTH - labelW - 2);
  return (
    <g shapeRendering="crispEdges">
      <rect x={detection.x} y={detection.y} width={detection.w} height={detection.h} fill="none" stroke={color} strokeWidth={2} />
      <path
        d={`M${detection.x} ${detection.y + 12} V${detection.y} H${detection.x + 12} M${detection.x + detection.w - 12} ${detection.y + detection.h} H${detection.x + detection.w} V${detection.y + detection.h - 12}`}
        stroke={color}
        strokeWidth={4}
        fill="none"
      />
      <rect x={labelX} y={labelY} width={labelW} height={18} fill={color} />
      <text x={labelX + 6} y={labelY + 13} fill={IR.bg} fontSize={12} fontWeight={700} fontFamily={MONO}>
        {detection.label}
      </text>
    </g>
  );
}

export function LaneFrame({
  visual,
  frame,
  imageUrl,
  pump,
  detections,
}: {
  visual: LaneVisual;
  frame: AnprFrameInput;
  imageUrl: string | null;
  pump: number;
  detections: readonly Detection[];
}) {
  return (
    <g>
      <defs>
        <pattern id="ir-scanlines" width={FRAME_WIDTH} height={4} patternUnits="userSpaceOnUse">
          <rect width={FRAME_WIDTH} height={1} fill={IR.grid} opacity={0.55} />
        </pattern>
      </defs>
      {visual === "photo" && imageUrl ? (
        <g>
          <defs>
            <filter id="ir-mono">
              <feColorMatrix type="saturate" values="0" />
              <feComponentTransfer>
                <feFuncR type="linear" slope="0.9" intercept="0.02" />
                <feFuncG type="linear" slope="0.95" intercept="0.03" />
                <feFuncB type="linear" slope="0.9" intercept="0.02" />
              </feComponentTransfer>
            </filter>
          </defs>
          <rect width={FRAME_WIDTH} height={FRAME_HEIGHT} fill={IR.bg} />
          <image href={imageUrl} x={0} y={0} width={FRAME_WIDTH} height={FRAME_HEIGHT} preserveAspectRatio="xMidYMid slice" filter="url(#ir-mono)" />
        </g>
      ) : (
        <g>
          <Forecourt pump={pump} />
          {visual === "motorcycle" ? <Motorcycle layout={LANE_LAYOUT.motorcycle} frame={frame} /> : null}
          {visual === "sedan" ? <CarRear layout={LANE_LAYOUT.sedan} frame={frame} tank={false} /> : null}
          {visual === "modified-tank" ? <CarRear layout={LANE_LAYOUT["modified-tank"]} frame={frame} tank /> : null}
          {visual === "commercial" ? <TruckRear layout={LANE_LAYOUT.commercial} frame={frame} /> : null}
        </g>
      )}
      <rect width={FRAME_WIDTH} height={FRAME_HEIGHT} fill="url(#ir-scanlines)" pointerEvents="none" />
      {detections.map((d) => (
        <DetectionBox key={d.kind} detection={d} />
      ))}
    </g>
  );
}
