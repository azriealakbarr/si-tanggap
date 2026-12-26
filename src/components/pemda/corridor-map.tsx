"use client";

import { useState, type KeyboardEvent } from "react";
import { STOCK_CLASSES, STOCK_CLASS_META, StockClassBadge } from "@/components/workspace/stock-class";
import { isDisrupted, truckPosition } from "@/lib/engine/sim";
import type { SimulationState, SpbuState, StockClass } from "@/lib/engine/types";
import { formatHours, formatKL } from "@/lib/telemetry/format";
import { displayR } from "@/lib/telemetry/snapshots";

type LatLng = readonly [number, number];
type Point = [number, number];

/** Map window: Jember Regency with corridor entry points on the frame edge. */
const BOUNDS = { west: 113.2, east: 113.98, north: -7.88, south: -8.42 };
const WIDTH = 800;
const PAD = 14;
const SCALE = (WIDTH - PAD * 2) / (BOUNDS.east - BOUNDS.west);
const HEIGHT = Math.round((BOUNDS.north - BOUNDS.south) * SCALE + PAD * 2);

function project([lat, lng]: LatLng): Point {
  return [PAD + (lng - BOUNDS.west) * SCALE, PAD + (BOUNDS.north - lat) * SCALE];
}

function inView([lat, lng]: LatLng): boolean {
  return lng >= BOUNDS.west && lng <= BOUNDS.east && lat <= BOUNDS.north && lat >= BOUNDS.south;
}

function clampToFrame([x, y]: Point): Point {
  return [Math.min(Math.max(x, PAD), WIDTH - PAD), Math.min(Math.max(y, PAD), HEIGHT - PAD)];
}

interface CorridorMeta {
  terminal: string;
  label: string;
  sourceId: string;
}

const CORRIDORS: Record<string, CorridorMeta> = {
  gumitir: { terminal: "TBBM Tanjungwangi", label: "Mount Gumitir", sourceId: "tanjungwangi" },
  alternatif: { terminal: "TBBM Tanjungwangi", label: "Northern detour", sourceId: "tanjungwangi" },
  malang: { terminal: "TBBM Malang", label: "Lumajang corridor", sourceId: "malang" },
  surabaya: { terminal: "TBBM Surabaya Group", label: "Probolinggo corridor", sourceId: "surabaya" },
};

type CorridorState = "active" | "standby" | "disrupted";

function corridorState(sim: SimulationState, id: string): CorridorState {
  const meta = CORRIDORS[id];
  if (!meta) return "standby";
  const active = sim.sources.some((s) => s.active && s.id === meta.sourceId);
  if (id === "gumitir") return isDisrupted(sim) ? "disrupted" : "active";
  if (id === "alternatif") return isDisrupted(sim) ? "active" : "standby";
  return active ? "active" : "standby";
}

const CORRIDOR_STROKE: Record<CorridorState, { stroke: string; width: number; dash?: string }> = {
  active: { stroke: "var(--accent-primary)", width: 3 },
  standby: { stroke: "var(--border-strong)", width: 1.5, dash: "6 5" },
  disrupted: { stroke: "var(--status-crisis-fg)", width: 2, dash: "3 4" },
};

const CORRIDOR_TAG: Record<CorridorState, string> = {
  active: "bg-accent-soft text-on-accent-soft",
  standby: "bg-subtle text-muted",
  disrupted: "bg-crisis-bg text-crisis-fg",
};

function corridorGeometry(path: readonly LatLng[], hub: LatLng): { points: Point[]; anchor: Point } {
  const firstIn = path.findIndex(inView);
  const start = Math.max(firstIn, 0);
  const visible = path.slice(start).filter(inView).map(project);
  const before = firstIn > 0 ? path[firstIn - 1] : undefined;
  const anchor = before ? clampToFrame(project(before)) : (visible[0] ?? project(hub));
  return { points: [anchor, ...visible, project(hub)], anchor };
}

function toPath(points: readonly Point[]): string {
  return points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
}

function anchorLabel([x, y]: Point): { x: number; y: number; anchor: "start" | "end" } {
  if (x >= WIDTH - PAD - 1) return { x: x - 10, y: y + (y < 60 ? 18 : -10), anchor: "end" };
  if (x <= PAD + 1) return { x: x + 10, y: y + 22, anchor: "start" };
  return x < WIDTH / 2 ? { x: x + 10, y: y + 18, anchor: "start" } : { x: x - 10, y: y + 18, anchor: "end" };
}

function StationShape({ klass, x, y }: { klass: StockClass; x: number; y: number }) {
  const fill = STOCK_CLASS_META[klass].ink;
  const common = { fill, stroke: "var(--bg-surface)", strokeWidth: 1.5 };
  switch (klass) {
    case "safe":
      return <circle cx={x} cy={y} r={6.5} {...common} />;
    case "watch":
      return <path d={`M${x} ${y - 8} L${x + 7.5} ${y + 5.5} L${x - 7.5} ${y + 5.5} Z`} {...common} />;
    case "critical":
      return <path d={`M${x} ${y - 8} L${x + 8} ${y} L${x} ${y + 8} L${x - 8} ${y} Z`} {...common} />;
    case "empty":
      return (
        <g>
          <rect x={x - 6.5} y={y - 6.5} width={13} height={13} rx={2} {...common} />
          <path
            d={`M${x - 3.5} ${y - 3.5} L${x + 3.5} ${y + 3.5} M${x + 3.5} ${y - 3.5} L${x - 3.5} ${y + 3.5}`}
            stroke="var(--bg-surface)"
            strokeWidth={1.75}
          />
        </g>
      );
  }
}

function LegendShape({ klass }: { klass: StockClass }) {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
      <StationShape klass={klass} x={10} y={10} />
    </svg>
  );
}

function stationLabel(s: SpbuState): string {
  return `${s.name}, ${s.district}: ${STOCK_CLASS_META[s.klass].label}, ${formatHours(s.hoursLeft)} stock, R ${displayR(s.r).toFixed(2)}`;
}

function sortByRisk(stations: readonly SpbuState[]): SpbuState[] {
  return [...stations].sort((a, b) => a.hoursLeft - b.hoursLeft || a.id - b.id);
}

export function CorridorMap({ sim }: { sim: SimulationState }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const stations = sim.spbu;
  const order = [...stations].sort((a, b) => a.lng - b.lng || a.id - b.id);
  const byRisk = sortByRisk(stations);
  const activeId = selectedId ?? byRisk[0]?.id ?? 0;
  const selected = stations.find((s) => s.id === activeId) ?? stations[0];
  const hub = project(sim.cfg.hub);

  const counts = STOCK_CLASSES.map((klass) => ({
    klass,
    count: stations.filter((s) => s.klass === klass).length,
  }));

  const trucks = sim.trucks
    .map((truck) => ({ truck, at: truckPosition(sim, truck) }))
    .filter(({ at }) => inView(at));

  function focusStation(id: number) {
    setSelectedId(id);
    const node = document.getElementById(`spbu-marker-${id}`);
    node?.focus();
  }

  function onKeyDown(event: KeyboardEvent<SVGGElement>, index: number) {
    const keys: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: order.length - 1,
    };
    const next = keys[event.key];
    if (next === undefined) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        const station = order[index];
        if (station) setSelectedId(station.id);
      }
      return;
    }
    event.preventDefault();
    const target = order[(next + order.length) % order.length];
    if (target) focusStation(target.id);
  }

  return (
    <section aria-labelledby="corridor-map-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="corridor-map-title" className="ws-sheet-title">
          Jember 41-SPBU Corridor & Station Map
        </h2>
        <p className="text-xs text-muted">
          {trucks.length} tankers in view · {sim.trucks.length} in transit
        </p>
      </div>

      <div className="grid gap-0 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 p-3 sm:p-4">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="h-auto w-full"
            role="group"
            aria-label="Supply corridors and SPBU stations in Jember Regency"
          >
            <rect x={0} y={0} width={WIDTH} height={HEIGHT} rx={10} fill="var(--bg-subtle)" />

            {Object.entries(sim.cfg.routes).map(([id, path]) => {
              const meta = CORRIDORS[id];
              if (!meta) return null;
              const state = corridorState(sim, id);
              const style = CORRIDOR_STROKE[state];
              const { points, anchor } = corridorGeometry(path, sim.cfg.hub);
              const label = anchorLabel(anchor);
              return (
                <g key={id}>
                  <path
                    d={toPath(points)}
                    fill="none"
                    stroke={style.stroke}
                    strokeWidth={style.width}
                    strokeDasharray={style.dash}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <circle cx={anchor[0]} cy={anchor[1]} r={5} fill={style.stroke} />
                  <text
                    className="map-label"
                    x={label.x}
                    y={label.y}
                    textAnchor={label.anchor}
                    fontSize={12}
                    fontWeight={600}
                    fill="var(--text-primary)"
                  >
                    {id === "alternatif" ? meta.label : meta.terminal}
                  </text>
                  <text
                    className="map-label"
                    x={label.x}
                    y={label.y + 14}
                    textAnchor={label.anchor}
                    fontSize={12}
                    fill="var(--text-muted)"
                  >
                    {id === "alternatif" ? state : `${meta.label} · ${state}`}
                  </text>
                </g>
              );
            })}

            <g aria-hidden="true">
              <circle cx={hub[0]} cy={hub[1]} r={9} fill="none" stroke="var(--text-primary)" strokeWidth={1.5} />
              <text className="map-label" x={hub[0] - 14} y={hub[1] + 26} textAnchor="end" fontSize={12} fontWeight={600} fill="var(--text-primary)">
                Jember city hub
              </text>
            </g>

            <g role="listbox" aria-label={`${stations.length} SPBU stations, arrow keys to move`}>
              {order.map((s, index) => {
                const [x, y] = project([s.lat, s.lng]);
                const isSelected = s.id === selected?.id;
                return (
                  <g
                    key={s.id}
                    id={`spbu-marker-${s.id}`}
                    role="option"
                    aria-selected={isSelected}
                    aria-label={stationLabel(s)}
                    tabIndex={isSelected ? 0 : -1}
                    className="map-station"
                    onClick={() => setSelectedId(s.id)}
                    onKeyDown={(event) => onKeyDown(event, index)}
                  >
                    <circle
                      className="map-station-ring"
                      cx={x}
                      cy={y}
                      r={12}
                      fill="transparent"
                      stroke="var(--text-primary)"
                      strokeWidth={isSelected ? 2 : 0}
                    />
                    <StationShape klass={s.klass} x={x} y={y} />
                  </g>
                );
              })}
            </g>

            <g aria-hidden="true">
              {trucks.map(({ truck, at }) => {
                const [x, y] = project(at);
                const bridging = truck.from !== "tanjungwangi";
                return (
                  <rect
                    key={truck.id}
                    x={x - 5}
                    y={y - 3.5}
                    width={10}
                    height={7}
                    rx={1.5}
                    fill={bridging ? "var(--text-primary)" : "var(--accent-primary)"}
                    stroke="var(--bg-surface)"
                    strokeWidth={1.25}
                  />
                );
              })}
            </g>
          </svg>

          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted" aria-label="Map legend">
            {counts.map(({ klass, count }) => (
              <li key={klass} className="inline-flex items-center gap-1.5">
                <LegendShape klass={klass} />
                <span className="font-medium text-ink">{STOCK_CLASS_META[klass].label}</span>
                {STOCK_CLASS_META[klass].detail} ({count})
              </li>
            ))}
            <li className="inline-flex items-center gap-1.5">
              <span className="inline-block h-[7px] w-2.5 rounded-[2px] bg-accent" aria-hidden="true" />
              Primary tanker
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="inline-block h-[7px] w-2.5 rounded-[2px] bg-ink" aria-hidden="true" />
              Bridging tanker
            </li>
          </ul>

          <ul className="mt-3 grid gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm sm:grid-cols-2" aria-label="Supply corridors">
            {Object.keys(sim.cfg.routes).map((id) => {
              const meta = CORRIDORS[id];
              if (!meta) return null;
              const state = corridorState(sim, id);
              return (
                <li key={id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="font-medium">{meta.terminal}</span>
                    <span className="text-muted"> · {meta.label}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-xs px-1.5 py-0.5 font-mono text-xs ${CORRIDOR_TAG[state]}`}
                  >
                    {state}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {selected ? (
          <aside
            aria-label="Selected station"
            aria-live="polite"
            className="border-t border-line p-4 xl:border-l xl:border-t-0"
          >
            <label className="mb-4 flex flex-col gap-1 text-xs font-medium text-muted">
              Station
              <select
                className="h-11 rounded-sm border border-line-strong bg-surface px-2.5 text-sm text-ink md:h-9"
                value={selected.id}
                onChange={(event) => setSelectedId(Number(event.target.value))}
              >
                {byRisk.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({STOCK_CLASS_META[s.klass].label})
                  </option>
                ))}
              </select>
            </label>
            <p className="font-mono text-xs text-muted">{selected.code}</p>
            <h3 className="mt-1 font-display text-lg font-semibold leading-tight">{selected.name}</h3>
            <p className="text-sm text-muted">{selected.district}{selected.urban ? " · urban core" : ""}</p>
            <div className="mt-3">
              <StockClassBadge klass={selected.klass} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Stock (Th)</dt>
                <dd className="font-semibold">{formatHours(selected.hoursLeft)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Next tanker (T_ETA)</dt>
                <dd className="font-semibold">{formatHours(selected.etaHours)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Ratio R</dt>
                <dd className="font-mono text-[13px] font-semibold">
                  {Number.isFinite(selected.r) ? displayR(selected.r).toFixed(2) : "> 9.99"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Tank level</dt>
                <dd className="font-semibold">
                  {Math.round((selected.stockKL / selected.capacityKL) * 100)}%
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Inbound load</dt>
                <dd className="font-semibold">{formatKL(selected.incomingKL)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">ANPR blocks today</dt>
                <dd className="font-semibold">{Math.round(selected.rejectedToday)}</dd>
              </div>
            </dl>
          </aside>
        ) : null}
      </div>
    </section>
  );
}
