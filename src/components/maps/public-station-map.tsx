"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { PublicStationView } from "@/lib/engine/public";
import type { RoadRoute } from "@/lib/routing/osrm";
import { BasemapSwitcher, OfflineBasemapNote, type BasemapId } from "./basemaps";

const PublicStationCanvas = dynamic(() => import("./public-station-canvas"), {
  ssr: false,
  loading: () => (
    <div className="geo-map geo-map-loading" role="status">
      Loading Jember basemap
    </div>
  ),
});

/** Leaflet + OpenStreetMap station availability map for the Public Risk Portal. */
export function PublicStationMap({
  stations,
  origin,
  selectedId,
  onSelect,
  route,
  queueLabel,
}: {
  stations: readonly PublicStationView[];
  origin: { name: string; lat: number; lng: number };
  selectedId: number | null;
  onSelect: (id: number) => void;
  route: RoadRoute | null;
  queueLabel: (minutes: number | null) => string;
}) {
  const [basemap, setBasemap] = useState<BasemapId>("street");
  const [offline, setOffline] = useState(false);
  return (
    <div className="grid gap-2">
      <BasemapSwitcher value={basemap} onChange={setBasemap} controls="public-station-map" />
      <PublicStationCanvas
        stations={stations}
        origin={origin}
        selectedId={selectedId}
        onSelect={onSelect}
        route={route}
        basemap={basemap}
        onOffline={setOffline}
        queueLabel={queueLabel}
      />
      <OfflineBasemapNote offline={offline} />
    </div>
  );
}
