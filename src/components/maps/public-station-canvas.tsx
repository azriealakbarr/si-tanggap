"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import { STOCK_CLASS_META } from "@/components/workspace/stock-class";
import type { PublicStationView } from "@/lib/engine/public";
import type { RoadRoute } from "@/lib/routing/osrm";
import type { BasemapId } from "./basemaps";
import { escapeHtml, labelMarker, landmarkIcon, mountBasemap, statusIcon, type BasemapController } from "./leaflet-kit";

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
  const mapRef = useRef<L.Map | null>(null);
  const basemapRef = useRef<BasemapController | null>(null);
  const markersRef = useRef(new Map<number, { marker: L.Marker; klass: PublicStationView["klass"] }>());
  const originRef = useRef<L.Marker | null>(null);
  const routeRef = useRef<L.LayerGroup | null>(null);
  const handlers = useRef({ onSelect, onOffline });
  handlers.current.onSelect = onSelect;
  handlers.current.onOffline = onOffline;
  const initialBasemap = useRef(basemap);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const markers = markersRef.current;
    const map = L.map(el, { scrollWheelZoom: false, zoomSnap: 0.25 });
    map.attributionControl.setPrefix(false);
    map.setView([-8.17, 113.7], 12);
    mapRef.current = map;
    basemapRef.current = mountBasemap(map, initialBasemap.current, (offline) => handlers.current.onOffline(offline));
    routeRef.current = L.layerGroup().addTo(map);
    return () => {
      basemapRef.current?.destroy();
      map.remove();
      markers.clear();
      mapRef.current = null;
      originRef.current = null;
      routeRef.current = null;
      basemapRef.current = null;
    };
  }, []);

  useEffect(() => {
    basemapRef.current?.setBasemap(basemap);
  }, [basemap]);

  // Commuter origin marker.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    originRef.current?.remove();
    originRef.current = L.marker([origin.lat, origin.lng], {
      icon: landmarkIcon("origin", origin.name),
      interactive: false,
      keyboard: false,
      zIndexOffset: 800,
    }).addTo(map);
  }, [origin]);

  // Station markers for the active availability filters.
  useEffect(() => {
    const map = mapRef.current;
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
        const marker = L.marker([s.lat, s.lng], { icon: statusIcon(s.klass, false), keyboard: true })
          .bindPopup(popupHtml(s, queue), { autoPanPadding: [24, 24] })
          .on("click", () => handlers.current.onSelect(s.id))
          .addTo(map);
        entry = { marker, klass: s.klass };
        markers.set(s.id, entry);
      } else {
        if (entry.klass !== s.klass) {
          entry.marker.setIcon(statusIcon(s.klass, false));
          entry.klass = s.klass;
        }
        entry.marker.setPopupContent(popupHtml(s, queue));
      }
      labelMarker(entry.marker, `${s.name}, ${STOCK_CLASS_META[s.klass].label}, ${queue}. Show road route.`);
      const el = entry.marker.getElement();
      const selected = s.id === selectedId;
      el?.classList.toggle("map-pin-selected", selected);
      el?.setAttribute("aria-pressed", String(selected));
      entry.marker.setZIndexOffset(selected ? 1000 : 0);
    }
  }, [stations, selectedId, queueLabel]);

  // Road-following commuter route from the origin to the selected station.
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    if (!route || route.coordinates.length < 2) {
      map.setView([origin.lat, origin.lng], 13);
      return;
    }
    const latlngs = route.coordinates.map(([lat, lng]): L.LatLngTuple => [lat, lng]);
    L.polyline(latlngs, { className: "route-casing", weight: 8, interactive: false }).addTo(layer);
    const line = L.polyline(latlngs, { className: "route-line route-commuter", weight: 5, interactive: false }).addTo(layer);
    map.fitBounds(line.getBounds(), { padding: [40, 40], maxZoom: 15 });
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
