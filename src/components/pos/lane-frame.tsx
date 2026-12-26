import { FRAME_HEIGHT, FRAME_WIDTH, type Detection, type LaneVisual } from "@/lib/pos/anpr-simulator";

type Point = readonly [number, number];
type Rect = readonly [x: number, y: number, w: number, h: number];

interface Scene {
  /** Plate corners in the render: top left, top right, bottom left. */
  plate: readonly [Point, Point, Point];
  /** Placement of the transparent cut-outs laid over the base render. */
  jerrycan: Rect;
  tank?: Rect;
}

const SCENES: Record<Exclude<LaneVisual, "photo">, Scene> = {
  motorcycle: { plate: [[256.89, 262.96], [297.18, 270.94], [253.9, 281.86]], jerrycan: [290, 189, 108, 132] },
  sedan: { plate: [[283.58, 184.27], [337.65, 188.82], [283.77, 201.59]], jerrycan: [171, 210, 93, 114] },
  "modified-tank": { plate: [[281.14, 220.64], [335.06, 226.09], [281.35, 237.73]], jerrycan: [169, 210, 95, 114] },
  commercial: {
    plate: [[318.74, 200.61], [356.38, 206.02], [318.75, 213.39]],
    jerrycan: [158, 225, 89, 103],
    tank: [431, 136, 97, 110],
  },
};
const LETTER: Rect = [68, 120, 80, 167];

const LABEL_H = 20;
const CHAR_W = 6.9;
/** Fixed on the camera picture, so the colours do not follow the theme. */
const TONE = {
  plain: { stroke: "#FFFFFF", bg: "#FFFFFF", ink: "#14161F" },
  plate: { stroke: "#8FA0FF", bg: "#CFD9FF", ink: "#14161F" },
  violation: { stroke: "#FF6A52", bg: "#C4260F", ink: "#FFFFFF" },
} as const;

function Cutout({ name, rect: [x, y, width, height] }: { name: string; rect: Rect }) {
  return <image href={`/lane/${name}.webp`} x={x} y={y} width={width} height={height} />;
}

function RenderedLane({ visual, plate, kinds }: { visual: keyof typeof SCENES; plate: string; kinds: Set<string> }) {
  const scene = SCENES[visual];
  const [[ax, ay], [bx, by], [cx, cy]] = scene.plate;
  // Maps a flat 100 x 40 plate onto the plate's perspective in the render.
  const onPlate = [(bx - ax) / 100, (by - ay) / 100, (cx - ax) / 40, (cy - ay) / 40, ax, ay].join(" ");
  return (
    <>
      <image href={`/lane/${visual}.webp`} width={FRAME_WIDTH} height={FRAME_HEIGHT} />
      {kinds.has("exemption-letter") ? <Cutout name="exemption-letter" rect={LETTER} /> : null}
      {kinds.has("jerrycan") ? <Cutout name={`${visual}-jerrycan`} rect={scene.jerrycan} /> : null}
      {scene.tank && kinds.has("modified-tank") ? <Cutout name={`${visual}-tank`} rect={scene.tank} /> : null}
      <text
        transform={`matrix(${onPlate})`}
        x={50}
        y={28}
        textAnchor="middle"
        textLength={plate.length > 9 ? 92 : undefined}
        lengthAdjust="spacingAndGlyphs"
        className="font-display"
        fontSize={22}
        fontWeight={800}
        fill="#14161F"
      >
        {plate}
      </text>
    </>
  );
}

function DetectionMark({ box, violation }: { box: Detection; violation: boolean }) {
  const { x, y, w, h } = box;
  const tone = TONE[violation ? "violation" : box.kind === "plate" ? "plate" : "plain"];
  const below = box.kind === "plate";
  const labelW = box.label.length * CHAR_W + 14;
  const labelY = below ? y + h + 3 : y - LABEL_H - 3;
  const arm = 16;
  return (
    <g>
      {box.kind === "vehicle" ? (
        <path
          d={`M${x} ${y + arm}V${y}h${arm}M${x + w - arm} ${y}h${arm}v${arm}M${x + w} ${y + h - arm}v${arm}h${-arm}M${x + arm} ${y + h}h${-arm}v${-arm}`}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={2.5}
        />
      ) : (
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={3}
          fill={violation ? tone.stroke : "none"}
          fillOpacity={0.14}
          stroke={tone.stroke}
          strokeWidth={2}
        />
      )}
      <g className={below ? "lane-label lane-label-below" : "lane-label"}>
        <rect x={x} y={labelY} width={labelW} height={LABEL_H} rx={3} fill={tone.bg} />
        <text x={x + 7} y={labelY + 14} fontSize={12} fontWeight={600} fill={tone.ink}>
          {box.label}
        </text>
      </g>
    </g>
  );
}

/** One camera picture: a rendered lane or an uploaded photo, with what the model found on it. */
export function LaneFrame({
  visual,
  plate,
  kinds,
  imageUrl,
  detections,
  blocked,
}: {
  visual: LaneVisual;
  plate: string;
  /** Objects present in the lane, drawn even while the scan still runs. */
  kinds: Set<string>;
  imageUrl: string | null;
  detections: readonly Detection[];
  blocked: boolean;
}) {
  return (
    <>
      <rect width={FRAME_WIDTH} height={FRAME_HEIGHT} fill="#0B1219" />
      {visual === "photo" ? (
        imageUrl ? (
          <image href={imageUrl} width={FRAME_WIDTH} height={FRAME_HEIGHT} preserveAspectRatio="xMidYMid slice" />
        ) : null
      ) : (
        <RenderedLane visual={visual} plate={plate} kinds={kinds} />
      )}
      {detections.map((box) => (
        <DetectionMark
          key={box.kind}
          box={box}
          violation={blocked && (box.kind === "jerrycan" || box.kind === "modified-tank")}
        />
      ))}
    </>
  );
}
