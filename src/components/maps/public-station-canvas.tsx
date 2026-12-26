"use client";

import type { Marker, Popup } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { STOCK_CLASS_META } from "@/components/workspace/stock-class";
import type { PublicStationView } from "@/lib/engine/public";
import type { RoadRoute } from "@/lib/routing/osrm";
import type { BasemapId } from "./basemaps";
import { boundsOf, escapeHtml, landmarkMarker, mountMap, setMarkerGlyph, stationMarker, type MapController } from "./map-kit";

interface Props {
  stations: readonly PublicStationView[];
  origin: { name: string; lat: number; lng: number };
  selectedId: number | null;
  onSelect: (id: number) => void;
  route: RoadRoute | null;
  basemap: BasemapId;
  onOffline: (offline: boolean) => void;
  queueLabel: (minutes: number | null) => string;
}

/** Public-safe popup: categorical status and queue estimate only, never tank volumes. */
function popupHtml(s: PublicStationView, queue: string): string {
  return `<div class="map-popup"><p class="map-popup-title">${escapeHtml(s.name)}</p><p class="map-popup-meta">${escapeHtml(s.district)} · ${STOCK_CLASS_META[s.klass].label}</p><p class="map-popup-meta">${escapeHtml(queue)}</p></div>`;
}

export default function PublicStationCanvas({
  stations,
  origin,
  selectedId,
  onSelect,
  route,
  basemap,
  onOffline,
  queueLabel,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<MapController | null>(null);
  const markersRef = useRef(new Map<number, { marker: Marker; popup: Popup; klass: PublicStationView["klass"] }>());
  const originRef = useRef<Marker | null>(null);
  const handlers = useRef({ onSelect, onOffline });
  handlers.current.onSelect = onSelect;
  handlers.current.onOffline = onOffline;
  const initialBasemap = useRef(basemap);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const markers = markersRef.current;
    const controller = mountMap(el, {
      basemap: initialBasemap.current,
      center: [113.7, -8.17],
      zoom: 11,
      onOffline: (offline) => handlers.current.onOffline(offline),
    });
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      markers.clear();
      originRef.current = null;
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setBasemap(basemap);
  }, [basemap]);

  // Commuter origin marker.
  useEffect(() => {
    const map = controllerRef.current?.map;
    if (!map) return;
    originRef.current?.remove();
    originRef.current = landmarkMarker("origin", origin.name, [origin.lat, origin.lng]).addTo(map);
  }, [origin]);

  // Station markers for the active availability filters.
  useEffect(() => {
    const map = controllerRef.current?.map;
    if (!map) return;
    const markers = markersRef.current;
    const visible = new Set(stations.map((s) => s.id));
    for (const [id, entry] of markers) {
      if (!visible.has(id)) {
        entry.marker.remove();
        markers.delete(id);
      }
    }
    for (const s of stations) {
      const queue = queueLabel(s.queueMinutes);
      let entry = markers.get(s.id);
      if (!entry) {
        entry = { ...stationMarker(s.klass, [s.lat, s.lng]), klass: s.klass };
        entry.marker.addTo(map);
        entry.marker.getElement().addEventListener("click", () => handlers.current.onSelect(s.id));
        markers.set(s.id, entry);
      } else if (entry.klass !== s.klass) {
        setMarkerGlyph(entry.marker, s.klass);
        entry.klass = s.klass;
      }
      entry.popup.setHTML(popupHtml(s, queue));
      const el = entry.marker.getElement();
      const selected = s.id === selectedId;
      el.classList.toggle("map-pin-selected", selected);
      el.setAttribute("aria-label", `${s.name}, ${STOCK_CLASS_META[s.klass].label}, ${queue}. Show road route.`);
      el.setAttribute("tabindex", "0");
      el.setAttribute("aria-pressed", String(selected));
    }
  }, [stations, selectedId, queueLabel]);

  // Road-following commuter route from the origin to the selected station.
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    if (!route || route.coordinates.length < 2) {
      controller.setRoutes([]);
      controller.map.easeTo({ center: [origin.lng, origin.lat], zoom: 12 });
      return;
    }
    controller.setRoutes([{ kind: "commuter", coordinates: route.coordinates }]);
    controller.map.fitBounds(boundsOf(route.coordinates), { padding: 48, maxZoom: 14.5 });
  }, [route, origin]);

  return (
    <div
      ref={containerRef}
      id="public-station-map"
      className="geo-map"
      role="region"
      aria-label={`OpenStreetMap of Jember SPBU availability from ${origin.name}`}
    />
  );
}
