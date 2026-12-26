"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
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
import { escapeHtml, labelMarker, landmarkIcon, mountBasemap, statusIcon, tankerIcon, type BasemapController } from "./leaflet-kit";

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

interface Layers {
  corridors: L.LayerGroup;
  trucks: L.LayerGroup;
  landmarks: L.LayerGroup;
  stations: Map<number, { marker: L.Marker; klass: SpbuState["klass"] }>;
}

function stationAccessibleLabel(s: SpbuState): string {
  return `${s.name}, ${s.district}: ${STOCK_CLASS_META[s.klass].label}, ${formatHours(s.hoursLeft)} stock, R ${displayR(s.r).toFixed(2)}`;
}

function popupHtml(s: SpbuState): string {
  const r = Number.isFinite(s.r) ? displayR(s.r).toFixed(2) : "> 9.99";
  return `<div class="map-popup"><p class="map-popup-code">${escapeHtml(s.code)}</p><p class="map-popup-title">${escapeHtml(s.name)}</p><p class="map-popup-meta">${escapeHtml(s.district)} · ${STOCK_CLASS_META[s.klass].label}</p><p class="map-popup-meta">Stock ${formatHours(s.hoursLeft)} · ETA ${formatHours(s.etaHours)} · R ${r}</p></div>`;
}

function jemberBounds(sim: SimulationState): L.LatLngBounds {
  return L.latLngBounds([...sim.spbu.map((s): L.LatLngTuple => [s.lat, s.lng]), [sim.cfg.hub[0], sim.cfg.hub[1]]]);
}

function corridorBounds(routes: Record<CorridorId, RoadRoute>): L.LatLngBounds {
  return L.latLngBounds(CORRIDOR_IDS.flatMap((id) => routes[id].coordinates.map(([lat, lng]): L.LatLngTuple => [lat, lng])));
}

const CORRIDOR_CLASS = {
  primary: "route-line route-primary",
  bridging: "route-line route-bridging",
  standby: "route-line route-standby",
  disrupted: "route-line route-disrupted",
} as const;

const CORRIDOR_DASH: Record<keyof typeof CORRIDOR_CLASS, string | undefined> = {
  primary: undefined,
  bridging: "12 6",
  standby: "4 7",
  disrupted: "2 7",
};

/** Leaflet + OpenStreetMap canvas. Loaded client-only through `next/dynamic`. */
export default function JemberCorridorCanvas({ sim, routes, selectedId, onSelect, basemap, view, onOffline }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const basemapRef = useRef<BasemapController | null>(null);
  const layersRef = useRef<Layers | null>(null);
  const handlers = useRef({ onSelect, onOffline, order: [] as number[] });
  handlers.current.onSelect = onSelect;
  handlers.current.onOffline = onOffline;
  const initialBasemap = useRef(basemap);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const map = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.25, attributionControl: true });
    map.attributionControl.setPrefix(false);
    map.setView([-8.2, 113.65], 10);
    mapRef.current = map;
    basemapRef.current = mountBasemap(map, initialBasemap.current, (offline) => handlers.current.onOffline(offline));
    layersRef.current = {
      corridors: L.layerGroup().addTo(map),
      landmarks: L.layerGroup().addTo(map),
      trucks: L.layerGroup().addTo(map),
      stations: new Map(),
    };
    return () => {
      basemapRef.current?.destroy();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
      basemapRef.current = null;
    };
  }, []);

  useEffect(() => {
    basemapRef.current?.setBasemap(basemap);
  }, [basemap]);

  // Viewport: Jember SPBUs or the full terminal corridors.
  const viewRef = useRef<CorridorView | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const first = viewRef.current === null;
    if (!first && viewRef.current === view) return;
    viewRef.current = view;
    const bounds = view === "jember" ? jemberBounds(sim) : corridorBounds(routes);
    map.fitBounds(bounds, { padding: [24, 24], animate: !first });
  }, [view, sim, routes]);

  // Road-following supply corridors.
  useEffect(() => {
    const layers = layersRef.current;
    if (!layers) return;
    layers.corridors.clearLayers();
    layers.landmarks.clearLayers();
    for (const id of CORRIDOR_IDS) {
      const state = corridorState(sim, id);
      const kind = state === "active" ? (isBridgingCorridor(id) ? "bridging" : "primary") : state;
      const latlngs = routes[id].coordinates.map(([lat, lng]): L.LatLngTuple => [lat, lng]);
      L.polyline(latlngs, { className: "route-casing", weight: 7, interactive: false }).addTo(layers.corridors);
      L.polyline(latlngs, {
        className: CORRIDOR_CLASS[kind],
        weight: kind === "standby" ? 3 : 4,
        dashArray: CORRIDOR_DASH[kind],
        interactive: true,
      })
        .bindTooltip(`${CORRIDOR_META[id].terminal} · ${CORRIDOR_META[id].label} · ${state}`, { sticky: true })
        .addTo(layers.corridors);
    }
    for (const terminal of sim.cfg.terminals) {
      L.marker([terminal.lat, terminal.lng], {
        icon: landmarkIcon("terminal", terminal.name),
        interactive: false,
        keyboard: false,
      }).addTo(layers.landmarks);
    }
    L.marker([sim.cfg.hub[0], sim.cfg.hub[1]], {
      icon: landmarkIcon("hub", "Jember city hub"),
      interactive: false,
      keyboard: false,
    }).addTo(layers.landmarks);
  }, [sim, routes]);

  // In-transit tankers placed along the road polyline (corridor + urban last mile).
  useEffect(() => {
    const layers = layersRef.current;
    if (!layers) return;
    layers.trucks.clearLayers();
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
      L.marker([at[0], at[1]], {
        icon: tankerIcon(isBridgingCorridor(corridorId)),
        interactive: false,
        keyboard: false,
        zIndexOffset: 500,
      }).addTo(layers.trucks);
    }
  }, [sim, routes]);

  // SPBU status markers: created once, icon swapped only when the class changes.
  useEffect(() => {
    const layers = layersRef.current;
    const map = mapRef.current;
    if (!layers || !map) return;
    handlers.current.order = [...sim.spbu].sort((a, b) => a.lng - b.lng || a.id - b.id).map((s) => s.id);
    for (const s of sim.spbu) {
      const existing = layers.stations.get(s.id);
      if (!existing) {
        const marker = L.marker([s.lat, s.lng], { icon: statusIcon(s.klass, false), keyboard: true, riseOnHover: true })
          .bindPopup(popupHtml(s), { closeButton: true, autoPanPadding: [24, 24] })
          .on("click", () => handlers.current.onSelect(s.id))
          .addTo(map);
        layers.stations.set(s.id, { marker, klass: s.klass });
        const el = marker.getElement();
        el?.addEventListener("keydown", (event) => {
          const order = handlers.current.order;
          const index = order.indexOf(s.id);
          const moves: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
          const step = moves[event.key];
          if (step === undefined || index < 0) return;
          event.preventDefault();
          const next = order[(index + step + order.length) % order.length];
          if (next === undefined) return;
          handlers.current.onSelect(next);
          layersRef.current?.stations.get(next)?.marker.getElement()?.focus();
        });
      } else {
        if (existing.klass !== s.klass) {
          existing.marker.setIcon(statusIcon(s.klass, false));
          existing.klass = s.klass;
        }
        existing.marker.setPopupContent(popupHtml(s));
      }
      const entry = layers.stations.get(s.id);
      if (!entry) continue;
      labelMarker(entry.marker, stationAccessibleLabel(s));
      const el = entry.marker.getElement();
      const selected = s.id === selectedId;
      el?.classList.toggle("map-pin-selected", selected);
      el?.setAttribute("tabindex", selected ? "0" : "-1");
      el?.setAttribute("aria-pressed", String(selected));
      entry.marker.setZIndexOffset(selected ? 1000 : 0);
    }
  }, [sim, selectedId]);

  // Open the inspection popup when the operator changes the selected station.
  const lastSelected = useRef(selectedId);
  useEffect(() => {
    if (lastSelected.current === selectedId) return;
    lastSelected.current = selectedId;
    const entry = layersRef.current?.stations.get(selectedId);
    if (entry && !entry.marker.isPopupOpen()) entry.marker.openPopup();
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
