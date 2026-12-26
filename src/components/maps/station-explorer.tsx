"use client";

import { LegendSwatchIcon } from "@/components/charts/chart-legend";
import { STOCK_CLASS_META, StockClassBadge } from "@/components/workspace/stock-class";
import { SelectField } from "@/components/ui/select-field";
import type { SimulationState } from "@/lib/engine/types";
import { formatHours, formatKL } from "@/lib/telemetry/format";
import { displayR } from "@/lib/telemetry/snapshots";
import { CORRIDOR_IDS, CORRIDOR_META, corridorState, isBridgingCorridor, type CorridorState } from "./corridors";
import type { CorridorRoutes } from "./use-corridor-routes";

const CORRIDOR_TAG: Record<CorridorState, string> = {
  active: "bg-accent-soft text-on-accent-soft",
  standby: "bg-subtle text-muted",
  disrupted: "bg-crisis-bg text-crisis-fg",
};

/** Full record of one station, plus every supply road and the map symbols. */
export function StationExplorer({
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
  const selected = sim.spbu.find((s) => s.id === selectedId) ?? sim.spbu[0];
  if (!selected) return <p className="text-muted">No station registered.</p>;
  const routeSource = CORRIDOR_IDS.every((id) => routes[id].source === "osrm") ? "OSRM" : "main roads of East Java";
  const facts = [
    ["Stock left (Th)", formatHours(selected.hoursLeft)],
    ["Next tanker (T_ETA)", formatHours(selected.etaHours)],
    ["Stock against tanker (R)", Number.isFinite(selected.r) ? displayR(selected.r).toFixed(2) : "> 9.99"],
    ["Tank level", `${Math.round((selected.stockKL / selected.capacityKL) * 100)}%`],
    ["On its way", formatKL(selected.incomingKL)],
    ["Blocked at the pump today", String(Math.round(selected.rejectedToday))],
    ["Coordinates", `${selected.lat.toFixed(4)}, ${selected.lng.toFixed(4)}`],
  ] as const;

  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
      <div className="min-w-0" aria-live="polite">
        <SelectField
          className="w-full"
          value={String(selected.id)}
          onChange={(value) => onSelect(Number(value))}
          aria-label="Station"
          aria-controls="jember-corridor-map"
          options={[...sim.spbu]
            .sort((a, b) => a.hoursLeft - b.hoursLeft || a.id - b.id)
            .map((s) => ({ value: String(s.id), label: `${s.name} (${STOCK_CLASS_META[s.klass].label})` }))}
        />
        <div className="mb-3 mt-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold leading-tight">{selected.name}</h3>
            <p className="text-sm text-muted">
              <span className="font-mono">{selected.code}</span>, {selected.district}
              {selected.urban ? ", city centre" : ""}
            </p>
          </div>
          <StockClassBadge klass={selected.klass} />
        </div>
        <dl className="fact-list">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="min-w-0">
        <h3 className="text-lg font-semibold">Supply roads</h3>
        <ul className="mt-3 border-b border-line">
          {CORRIDOR_IDS.map((id) => {
            const state = corridorState(sim, id);
            return (
              <li key={id} className="flex min-h-14 items-center justify-between gap-3 border-t border-line py-2">
                <span className="min-w-0">
                  <span className="block font-semibold">{CORRIDOR_META[id].terminal}</span>
                  <span className="block text-sm text-muted">
                    {CORRIDOR_META[id].label}, {Math.round(routes[id].distanceKm)} km
                    {isBridgingCorridor(id) ? ", extra fuel" : ""}
                  </span>
                </span>
                <span className={`tag shrink-0 ${CORRIDOR_TAG[state]}`}>{state}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-sm text-muted">
          {sim.trucks.length} tankers on the road. Routes: {routeSource}.
        </p>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted" aria-label="Road and tanker legend">
          <li className="inline-flex items-center gap-1.5">
            <LegendSwatchIcon item={{ color: "var(--text-primary)", swatch: "line" }} />
            Regular road
          </li>
          <li className="inline-flex items-center gap-1.5">
            <LegendSwatchIcon item={{ color: "var(--status-normal-fg)", swatch: "dashed", dash: "8 4" }} />
            Extra fuel road
          </li>
          <li className="inline-flex items-center gap-1.5">
            <LegendSwatchIcon item={{ color: "var(--status-crisis-fg)", swatch: "dashed", dash: "2 4" }} />
            Closed
          </li>
          <li className="inline-flex items-center gap-1.5">
            <LegendSwatchIcon item={{ color: "var(--border-strong)", swatch: "dashed", dash: "3 5" }} />
            Standby
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="map-tanker map-tanker-primary map-tanker-legend" aria-hidden="true" />
            Regular tanker
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="map-tanker map-tanker-bridging map-tanker-legend" aria-hidden="true" />
            Extra tanker
          </li>
        </ul>
      </div>
    </div>
  );
}
