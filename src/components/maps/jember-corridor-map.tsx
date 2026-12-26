"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { LegendSwatchIcon } from "@/components/charts/chart-legend";
import { STOCK_CLASSES, STOCK_CLASS_META, StockClassBadge } from "@/components/workspace/stock-class";
import type { SimulationState, SpbuState } from "@/lib/engine/types";
import {
  corridorWaypoints,
  fallbackRoadRoute,
  fetchRoadRoute,
  type CorridorId,
  type RoadRoute,
} from "@/lib/routing/osrm";
import { formatHours, formatKL } from "@/lib/telemetry/format";
import { displayR } from "@/lib/telemetry/snapshots";
import { BasemapSwitcher, OfflineBasemapNote, type BasemapId } from "./basemaps";
import type { CorridorView } from "./jember-corridor-canvas";
import { CORRIDOR_IDS, CORRIDOR_META, corridorState, isBridgingCorridor, type CorridorState } from "./corridors";
import { statusGlyphSvg } from "./status-glyph";

const JemberCorridorCanvas = dynamic(() => import("./jember-corridor-canvas"), {
  ssr: false,
  loading: () => (
    <div className="geo-map geo-map-loading" role="status">
      Loading Jember basemap
    </div>
  ),
});

const CORRIDOR_TAG: Record<CorridorState, string> = {
  active: "bg-accent-soft text-on-accent-soft",
  standby: "bg-subtle text-muted",
  disrupted: "bg-crisis-bg text-crisis-fg",
};

function initialRoutes(): Record<CorridorId, RoadRoute> {
  const route = (id: CorridorId) => fallbackRoadRoute(corridorWaypoints(id));
  return { gumitir: route("gumitir"), alternatif: route("alternatif"), malang: route("malang"), surabaya: route("surabaya") };
}

/** Corridor polylines start on the offline arterial geometry, then upgrade to OSRM when reachable. */
function useCorridorRoutes(): Record<CorridorId, RoadRoute> {
  const [routes, setRoutes] = useState(initialRoutes);
  useEffect(() => {
    let live = true;
    for (const id of CORRIDOR_IDS) {
      void fetchRoadRoute(corridorWaypoints(id)).then((route) => {
        if (live && route.source === "osrm") setRoutes((prev) => ({ ...prev, [id]: route }));
      });
    }
    return () => {
      live = false;
    };
  }, []);
  return routes;
}

function sortByRisk(stations: readonly SpbuState[]): SpbuState[] {
  return [...stations].sort((a, b) => a.hoursLeft - b.hoursLeft || a.id - b.id);
}

export function JemberCorridorMap({ sim }: { sim: SimulationState }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [basemap, setBasemap] = useState<BasemapId>("street");
  const [view, setView] = useState<CorridorView>("jember");
  const [offline, setOffline] = useState(false);
  const routes = useCorridorRoutes();
  const byRisk = sortByRisk(sim.spbu);
  const activeId = selectedId ?? byRisk[0]?.id ?? 0;
  const selected = sim.spbu.find((s) => s.id === activeId) ?? sim.spbu[0];
  const routeSource = CORRIDOR_IDS.every((id) => routes[id].source === "osrm") ? "OSRM driving routes" : "East Java arterial geometry";

  const counts = STOCK_CLASSES.map((klass) => ({ klass, count: sim.spbu.filter((s) => s.klass === klass).length }));

  return (
    <section aria-labelledby="corridor-map-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="corridor-map-title" className="ws-sheet-title">
          Jember 41-SPBU Corridor & Station Map
        </h2>
        <p className="text-xs text-muted">
          {sim.trucks.length} tankers in transit · {routeSource}
        </p>
      </div>

      <div className="grid gap-0 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0 p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <BasemapSwitcher value={basemap} onChange={setBasemap} controls="jember-corridor-map" />
            <div className="seg" role="group" aria-label="Map extent">
              {(
                [
                  ["jember", "Jember SPBUs"],
                  ["corridors", "Full corridors"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className="seg-btn"
                  aria-pressed={view === id}
                  aria-controls="jember-corridor-map"
                  onClick={() => setView(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <JemberCorridorCanvas
            sim={sim}
            routes={routes}
            selectedId={activeId}
            onSelect={setSelectedId}
            basemap={basemap}
            view={view}
            onOffline={setOffline}
          />
          <div className="mt-2">
            <OfflineBasemapNote offline={offline} />
          </div>

          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted" aria-label="Map legend">
            {counts.map(({ klass, count }) => (
              <li key={klass} className="inline-flex items-center gap-1.5">
                <span className="inline-flex" dangerouslySetInnerHTML={{ __html: statusGlyphSvg(klass, 16) }} />
                <span className="font-medium text-ink">{STOCK_CLASS_META[klass].label}</span>
                {STOCK_CLASS_META[klass].detail} ({count})
              </li>
            ))}
            <li className="inline-flex items-center gap-1.5">
              <LegendSwatchIcon item={{ color: "var(--accent-primary)", swatch: "line" }} />
              Primary corridor
            </li>
            <li className="inline-flex items-center gap-1.5">
              <LegendSwatchIcon item={{ color: "var(--status-normal-fg)", swatch: "dashed", dash: "8 4" }} />
              Bridging corridor
            </li>
            <li className="inline-flex items-center gap-1.5">
              <LegendSwatchIcon item={{ color: "var(--status-crisis-fg)", swatch: "dashed", dash: "2 4" }} />
              Disrupted
            </li>
            <li className="inline-flex items-center gap-1.5">
              <LegendSwatchIcon item={{ color: "var(--border-strong)", swatch: "dashed", dash: "3 5" }} />
              Standby
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="map-tanker map-tanker-primary map-tanker-legend" aria-hidden="true" />
              Primary tanker
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span className="map-tanker map-tanker-bridging map-tanker-legend" aria-hidden="true" />
              Bridging tanker
            </li>
          </ul>

          <ul className="mt-3 grid gap-x-4 gap-y-1.5 border-t border-line pt-3 text-sm sm:grid-cols-2" aria-label="Supply corridors">
            {CORRIDOR_IDS.map((id) => {
              const state = corridorState(sim, id);
              const route = routes[id];
              return (
                <li key={id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="font-medium">{CORRIDOR_META[id].terminal}</span>
                    <span className="text-muted">
                      {" "}
                      · {CORRIDOR_META[id].label} · {Math.round(route.distanceKm)} km
                      {isBridgingCorridor(id) ? " · bridging" : ""}
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-xs px-1.5 py-0.5 font-mono text-xs ${CORRIDOR_TAG[state]}`}>{state}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {selected ? (
          <aside aria-label="Selected station" aria-live="polite" className="border-t border-line p-4 xl:border-l xl:border-t-0">
            <label className="mb-4 flex flex-col gap-1 text-xs font-medium text-muted">
              Station
              <select
                className="h-11 rounded-sm border border-line-strong bg-surface px-2.5 text-sm text-ink"
                value={selected.id}
                onChange={(event) => setSelectedId(Number(event.target.value))}
                aria-controls="jember-corridor-map"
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
            <p className="text-sm text-muted">
              {selected.district}
              {selected.urban ? " · urban core" : ""}
            </p>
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
                <dd className="font-semibold">{Math.round((selected.stockKL / selected.capacityKL) * 100)}%</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Inbound load</dt>
                <dd className="font-semibold">{formatKL(selected.incomingKL)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">ANPR blocks today</dt>
                <dd className="font-semibold">{Math.round(selected.rejectedToday)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-muted">Coordinates</dt>
                <dd className="font-mono text-[13px]">
                  {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}
                </dd>
              </div>
            </dl>
          </aside>
        ) : null}
      </div>
    </section>
  );
}
