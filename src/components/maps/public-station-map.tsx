"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { PopoverButton } from "@/components/ui/popover-button";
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

/** Station availability map of the Citizens page; `children` caption the selected route. */
export function PublicStationMap({
  stations,
  origin,
  selectedId,
  onSelect,
  route,
  queueLabel,
  children,
}: {
  stations: readonly PublicStationView[];
  origin: { name: string; lat: number; lng: number };
  selectedId: number | null;
  onSelect: (id: number) => void;
  route: RoadRoute | null;
  queueLabel: (minutes: number | null) => string;
  children: ReactNode;
}) {
  const [basemap, setBasemap] = useState<BasemapId>("street");
  const [offline, setOffline] = useState(false);
  return (
    <>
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
      <figcaption className="flex flex-col gap-x-6 gap-y-1 px-4 pb-1 pt-3 md:px-6 lg:min-h-24 lg:flex-row lg:items-center lg:px-3 lg:py-3">
        {children}
        <PopoverButton label="Map layers">
          <BasemapSwitcher value={basemap} onChange={setBasemap} controls="public-station-map" />
        </PopoverButton>
      </figcaption>
      <div className="px-4 md:px-6 lg:px-3">
        <OfflineBasemapNote offline={offline} />
      </div>
    </>
  );
}
