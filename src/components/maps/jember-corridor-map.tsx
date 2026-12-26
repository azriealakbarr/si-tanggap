"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { PopoverButton } from "@/components/ui/popover-button";
import { STOCK_CLASSES, STOCK_CLASS_META } from "@/components/workspace/stock-class";
import type { SimulationState } from "@/lib/engine/types";
import { stationsShortOfTanker } from "@/lib/telemetry/shortfall";
import { BasemapSwitcher, OfflineBasemapNote, type BasemapId } from "./basemaps";
import type { CorridorView } from "./jember-corridor-canvas";
import type { CorridorRoutes } from "./use-corridor-routes";

const JemberCorridorCanvas = dynamic(() => import("./jember-corridor-canvas"), {
  ssr: false,
  loading: () => (
    <div className="geo-map geo-map-loading" role="status">
      Loading Jember basemap
    </div>
  ),
});

const SHORTFALL_ROWS = 4;

const VIEWS = [
  { id: "jember", label: "Jember" },
  { id: "corridors", label: "Full corridors" },
] as const satisfies readonly { id: CorridorView; label: string }[];

/** Map sheet of the Regency desk, with the stations that run dry before their tanker. */
export function JemberCorridorMap({
  sim,
  routes,
  selectedId,
  onSelect,
}: {
  sim: SimulationState;
  routes: CorridorRoutes;
  selectedId: number;
  onSelect: (id: number) => void;
}) {
  const [basemap, setBasemap] = useState<BasemapId>("street");
  const [view, setView] = useState<CorridorView>("jember");
  const [offline, setOffline] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const short = stationsShortOfTanker(sim.spbu);
  const listed = showAll ? short : short.slice(0, SHORTFALL_ROWS);
  const longestEta = Math.max(1, ...listed.map((s) => s.etaHours));
  const share = (hours: number) => `${(hours / longestEta) * 100}%`;

  return (
    <section aria-labelledby="corridor-map-title" className="map-regency overflow-hidden rounded-b-md bg-surface">
      <h2 id="corridor-map-title" className="sr-only">
        Jember station map
      </h2>
      <JemberCorridorCanvas
        sim={sim}
        routes={routes}
        selectedId={selectedId}
        onSelect={onSelect}
        basemap={basemap}
        view={view}
        onOffline={setOffline}
      />
      <div className="px-5 pb-3 pt-1 md:px-7">
        <div className="flex flex-wrap items-center gap-x-4 text-sm">
          {STOCK_CLASSES.map((klass) => {
            const count = sim.spbu.filter((s) => s.klass === klass).length;
            const tone = count === 0 ? "text-muted" : klass === "watch" ? "text-watch-fg" : klass === "critical" ? "text-crisis-fg" : "";
            return (
              <span key={klass} className={`${tone} ${count > 0 ? "font-semibold" : ""}`}>
                {STOCK_CLASS_META[klass].label} {count}
              </span>
            );
          })}
          <span className={short.length > 0 ? "font-semibold text-crisis-fg" : "text-muted"}>
            Dry before the tanker {short.length}
          </span>
          <span className="ml-auto">
            <PopoverButton label="Layers">
              <div className="grid gap-4 text-sm font-medium">
                <div className="grid justify-items-start gap-1.5">
                  Background
                  <BasemapSwitcher value={basemap} onChange={setBasemap} controls="jember-corridor-map" />
                </div>
                <div className="grid justify-items-start gap-1.5">
                  Area
                  <div className="seg" role="group" aria-label="Map area">
                    {VIEWS.map(({ id, label }) => (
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
              </div>
            </PopoverButton>
          </span>
        </div>
        <OfflineBasemapNote offline={offline} />

        <h3 className="ws-sheet-title mt-3">Runs dry first</h3>
        <p className="mb-3 mt-1 text-sm text-muted">Hours of stock against hours until the next tanker</p>
        {listed.length === 0 ? (
          <p className="border-t border-line py-4">No station runs dry before its next tanker.</p>
        ) : (
          <ul className={showAll ? "max-h-[26rem] overflow-y-auto overscroll-contain" : undefined}>
            {listed.map((s) => (
              <li key={s.id} className="border-t border-line">
                <button
                  type="button"
                  aria-pressed={s.id === selectedId}
                  aria-controls="jember-corridor-map"
                  onClick={() => onSelect(s.id)}
                  className="grid min-h-12 w-full grid-cols-[minmax(0,8.75rem)_minmax(0,1fr)_auto] items-center gap-4 text-left hover:bg-subtle"
                >
                  <span className="truncate font-semibold">{s.name.replace(/^SPBU /, "")}</span>
                  <span className="relative h-5" aria-hidden="true">
                    <span className="absolute inset-y-2 left-0 bg-crisis-fg/25" style={{ width: share(s.etaHours) }} />
                    <span className="absolute inset-y-1 left-0 bg-ink" style={{ width: share(s.hoursLeft) }} />
                    <span
                      className="absolute inset-y-0 w-[3px] -translate-x-full bg-crisis-fg"
                      style={{ left: share(s.etaHours) }}
                    />
                  </span>
                  <span className="whitespace-nowrap font-semibold text-crisis-fg">
                    {Math.max(1, Math.round(s.shortHours))} h short
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {short.length > SHORTFALL_ROWS ? (
          <div className="border-t border-line pt-1">
            <button type="button" className="link-btn" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
              {showAll ? "Worst four only" : `All ${short.length} stations`}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
