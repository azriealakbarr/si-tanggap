"use client";

import { useEffect, useState } from "react";
import { corridorWaypoints, fallbackRoadRoute, fetchRoadRoute, type CorridorId, type RoadRoute } from "@/lib/routing/osrm";
import { CORRIDOR_IDS } from "./corridors";

export type CorridorRoutes = Record<CorridorId, RoadRoute>;

function initialRoutes(): CorridorRoutes {
  const route = (id: CorridorId) => fallbackRoadRoute(corridorWaypoints(id));
  return { gumitir: route("gumitir"), alternatif: route("alternatif"), malang: route("malang"), surabaya: route("surabaya") };
}

/** Corridor polylines start on the offline arterial geometry, then upgrade to OSRM when reachable. */
export function useCorridorRoutes(): CorridorRoutes {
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
