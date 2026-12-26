"use client";

import type { Marker, Popup } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { STOCK_CLASS_META } from "@/components/workspace/stock-class";
import type { SimulationState, SpbuState } from "@/lib/engine/types";
import {
  fallbackRoadRoute,
  isCorridorId,
  pointAlongRoute,
  type CorridorId,
  type LatLng,
  type RoadRoute,
} from "@/lib/routing/osrm";
import { formatHours } from "@/lib/telemetry/format";
import { displayR } from "@/lib/telemetry/snapshots";
import type { BasemapId } from "./basemaps";
import { CORRIDOR_IDS, CORRIDOR_META, corridorState, isBridgingCorridor } from "./corridors";
import {
  boundsOf,
  escapeHtml,
  landmarkMarker,
  mountMap,
  setMarkerGlyph,
  stationMarker,
  tankerMarker,
  type MapController,
} from "./map-kit";

export type CorridorView = "jember" | "corridors";

interface Props {
  sim: SimulationState;
  routes: Record<CorridorId, RoadRoute>;
  selectedId: number;
  onSelect: (id: number) => void;
  basemap: BasemapId;
  view: CorridorView;
  onOffline: (offline: boolean) => void;
}

interface StationEntry {
  marker: Marker;
  popup: Popup;
  klass: SpbuState["klass"];
}

function stationAccessibleLabel(s: SpbuState): string {
  return `${s.name}, ${s.district}: ${STOCK_CLASS_META[s.klass].label}, ${formatHours(s.hoursLeft)} stock, R ${displayR(s.r).toFixed(2)}`;
}

function popupHtml(s: SpbuState): string {
  const r = Number.isFinite(s.r) ? displayR(s.r).toFixed(2) : "> 9.99";
  return `<div class="map-popup"><p class="map-popup-code">${escapeHtml(s.code)}</p><p class="map-popup-title">${escapeHtml(s.name)}</p><p class="map-popup-meta">${escapeHtml(s.district)} · ${STOCK_CLASS_META[s.klass].label}</p><p class="map-popup-meta">Stock ${formatHours(s.hoursLeft)} · ETA ${formatHours(s.etaHours)} · R ${r}</p></div>`;
}

function jemberPoints(sim: SimulationState): LatLng[] {
  return [...sim.spbu.map((s): LatLng => [s.lat, s.lng]), [sim.cfg.hub[0], sim.cfg.hub[1]]];
}

function clearMarkers(markers: Marker[]): void {
  for (const marker of markers.splice(0)) marker.remove();
}

/** MapLibre GL + OpenStreetMap canvas. Loaded client-only through `next/dynamic`. */
export default function JemberCorridorCanvas({ sim, routes, selectedId, onSelect, basemap, view, onOffline }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<MapController | null>(null);
  const stationsRef = useRef(new Map<number, StationEntry>());
  const landmarksRef = useRef<Marker[]>([]);
  const trucksRef = useRef<Marker[]>([]);
  const handlers = useRef({ onSelect, onOffline, order: [] as number[] });
  handlers.current.onSelect = onSelect;
  handlers.current.onOffline = onOffline;
  const initialBasemap = useRef(basemap);
  const viewRef = useRef<CorridorView | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const stations = stationsRef.current;
    const controller = mountMap(el, {
      basemap: initialBasemap.current,
      center: [113.65, -8.2],
      zoom: 9,
      onOffline: (offline) => handlers.current.onOffline(offline),
    });
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      stations.clear();
      landmarksRef.current = [];
      trucksRef.current = [];
      viewRef.current = null;
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setBasemap(basemap);
  }, [basemap]);

  // Viewport: Jember SPBUs or the full terminal corridors.
  useEffect(() => {
    const map = controllerRef.current?.map;
    if (!map) return;
    const first = viewRef.current === null;
    if (!first && viewRef.current === view) return;
    viewRef.current = view;
    const points = view === "jember" ? jemberPoints(sim) : CORRIDOR_IDS.flatMap((id) => routes[id].coordinates);
    map.fitBounds(boundsOf(points), { padding: 36, animate: !first });
  }, [view, sim, routes]);

  // Road-following supply corridors.
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    controller.setRoutes(
      CORRIDOR_IDS.map((id) => {
        const state = corridorState(sim, id);
        return {
          kind: state === "active" ? (isBridgingCorridor(id) ? "bridging" : "primary") : state,
          coordinates: routes[id].coordinates,
          label: `${CORRIDOR_META[id].terminal} · ${CORRIDOR_META[id].label} · ${state}`,
        };
      }),
    );
    clearMarkers(landmarksRef.current);
    landmarksRef.current = [
      ...sim.cfg.terminals.map((terminal) => landmarkMarker("terminal", terminal.name, [terminal.lat, terminal.lng])),
      landmarkMarker("hub", "Jember city hub", [sim.cfg.hub[0], sim.cfg.hub[1]]),
    ];
    for (const marker of landmarksRef.current) marker.addTo(controller.map);
  }, [sim, routes]);

  // In-transit tankers placed along the road polyline (corridor + urban last mile).
  useEffect(() => {
    const map = controllerRef.current?.map;
    if (!map) return;
    clearMarkers(trucksRef.current);
    for (const truck of sim.trucks) {
      if (!isCorridorId(truck.route)) continue;
      const corridorId = truck.route;
      const corridor = routes[corridorId];
      const target = sim.spbu[truck.to];
      if (!target) continue;
      const hub: LatLng = corridor.coordinates[corridor.coordinates.length - 1] ?? [sim.cfg.hub[0], sim.cfg.hub[1]];
      const lastMile = fallbackRoadRoute([hub, [target.lat, target.lng]]).coordinates;
      const path = [...corridor.coordinates, ...lastMile.slice(1)];
      const fraction = (sim.t - truck.departAt) / Math.max(0.01, truck.etaAt - truck.departAt);
      const at = pointAlongRoute(path, fraction);
      if (!at) continue;
      trucksRef.current.push(tankerMarker(isBridgingCorridor(corridorId), at).addTo(map));
    }
  }, [sim, routes]);

  // SPBU status markers: created once, glyph swapped only when the class changes.
  useEffect(() => {
    const map = controllerRef.current?.map;
    if (!map) return;
    const stations = stationsRef.current;
    handlers.current.order = [...sim.spbu].sort((a, b) => a.lng - b.lng || a.id - b.id).map((s) => s.id);
    for (const s of sim.spbu) {
      let entry = stations.get(s.id);
      if (!entry) {
        entry = { ...stationMarker(s.klass, [s.lat, s.lng]), klass: s.klass };
        entry.marker.addTo(map);
        stations.set(s.id, entry);
        const el = entry.marker.getElement();
        el.addEventListener("click", () => handlers.current.onSelect(s.id));
        el.addEventListener("keydown", (event) => {
          const order = handlers.current.order;
          const index = order.indexOf(s.id);
          const moves: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
          const step = moves[event.key];
          if (step === undefined || index < 0) return;
          event.preventDefault();
          event.stopPropagation();
          const next = order[(index + step + order.length) % order.length];
          if (next === undefined) return;
          handlers.current.onSelect(next);
          stations.get(next)?.marker.getElement().focus();
        });
      } else if (entry.klass !== s.klass) {
        setMarkerGlyph(entry.marker, s.klass);
        entry.klass = s.klass;
      }
      entry.popup.setHTML(popupHtml(s));
      const el = entry.marker.getElement();
      const selected = s.id === selectedId;
      el.classList.toggle("map-pin-selected", selected);
      el.classList.toggle("map-pin-short", s.hoursLeft < s.etaHours);
      el.setAttribute("aria-label", stationAccessibleLabel(s));
      el.setAttribute("tabindex", selected ? "0" : "-1");
      el.setAttribute("aria-pressed", String(selected));
    }
  }, [sim, selectedId]);

  // Open the inspection popup when the operator changes the selected station.
  const lastSelected = useRef(selectedId);
  useEffect(() => {
    if (lastSelected.current === selectedId) return;
    lastSelected.current = selectedId;
    const entry = stationsRef.current.get(selectedId);
    const map = controllerRef.current?.map;
    if (!entry || !map) return;
    if (!entry.popup.isOpen()) entry.marker.togglePopup();
    map.easeTo({ center: entry.marker.getLngLat(), duration: 700 });
  }, [selectedId]);

  return (
    <div
      ref={containerRef}
      id="jember-corridor-map"
      className="geo-map"
      role="region"
      aria-label="OpenStreetMap of Jember SPBUs and supply corridors. Arrow keys move between stations."
    />
  );
}
