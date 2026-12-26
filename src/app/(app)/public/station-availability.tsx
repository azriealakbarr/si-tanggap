"use client";

import { useEffect, useMemo, useState } from "react";
import { SelectField } from "@/components/ui/select-field";
import { PublicStationMap } from "@/components/maps/public-station-map";
import { STOCK_CLASS_LABEL, StockClassBadge } from "@/components/status-badge";
import type { CommuterOrigin, PublicStationView } from "@/lib/engine/public";
import type { StockClass } from "@/lib/engine/types";
import { fallbackRoadRoute, fetchRoadRoute, type LatLng, type RoadRoute } from "@/lib/routing/osrm";
import { nearestShortlist } from "@/lib/telemetry/shortlist";
import { formatNumber } from "@/lib/ui/format";

const CLASSES: readonly StockClass[] = ["safe", "watch", "critical", "empty"];
const CLASS_TONE: Record<StockClass, string> = {
  safe: "text-ink",
  watch: "text-watch-fg",
  critical: "text-crisis-fg",
  empty: "text-ink",
};

function queueLabel(minutes: number | null): string {
  if (minutes === null) return "closed until the next delivery";
  if (minutes < 1) return "under 1 min queue";
  if (minutes >= 180) return "over 3 h queue";
  return `about ${formatNumber(minutes)} min queue`;
}

/** Commuter road route to the selected station: offline geometry first, OSRM when reachable. */
function useCommuterRoute(origin: CommuterOrigin, station: PublicStationView | null): RoadRoute | null {
  const toLat = station?.lat;
  const toLng = station?.lng;
  const waypoints = useMemo<LatLng[] | null>(
    () =>
      toLat === undefined || toLng === undefined
        ? null
        : [
            [origin.lat, origin.lng],
            [toLat, toLng],
          ],
    [origin.lat, origin.lng, toLat, toLng],
  );
  const key = waypoints ? waypoints.map((p) => p.join(",")).join(";") : "";
  const [fetched, setFetched] = useState<{ key: string; route: RoadRoute } | null>(null);

  useEffect(() => {
    if (!waypoints) return;
    let live = true;
    void fetchRoadRoute(waypoints).then((route) => {
      if (live) setFetched({ key, route });
    });
    return () => {
      live = false;
    };
  }, [waypoints, key]);

  return useMemo(() => {
    if (!waypoints) return null;
    if (fetched && fetched.key === key) return fetched.route;
    return fallbackRoadRoute(waypoints);
  }, [waypoints, fetched, key]);
}

export function StationAvailability({
  stations,
  origin,
  origins,
  onOriginChange,
}: {
  stations: PublicStationView[];
  origin: CommuterOrigin;
  origins: readonly CommuterOrigin[];
  onOriginChange: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Set<StockClass>>(() => new Set(CLASSES));
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(stations[0]?.id ?? null);

  const counts = useMemo(() => {
    const result: Record<StockClass, number> = { safe: 0, watch: 0, critical: 0, empty: 0 };
    for (const s of stations) result[s.klass] += 1;
    return result;
  }, [stations]);

  const filtered = useMemo(() => stations.filter((s) => filter.has(s.klass)), [stations, filter]);
  const shortlist = nearestShortlist(filtered);
  const swappedIn = showAll ? undefined : shortlist.find((s, i) => s !== filtered[i]);
  const listed = showAll ? filtered : shortlist;
  const selected = stations.find((s) => s.id === selectedId) ?? null;
  const route = useCommuterRoute(origin, selected);

  function toggle(klass: StockClass): void {
    setFilter((prev) => {
      const next = new Set(prev);
      if (next.has(klass)) next.delete(klass);
      else next.add(klass);
      return next;
    });
  }

  return (
    <section
      className="ws-sheet map-public grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,31fr)_minmax(0,57fr)] lg:grid-rows-[auto_minmax(0,1fr)]"
      aria-labelledby="stations-title"
    >
      <div className="px-4 pb-3 pt-5 md:px-6 md:pt-6">
        <h2 id="stations-title" className="ws-sheet-title">
          Nearest stations
        </h2>
        <SelectField
          className="mt-3.5 w-full"
          value={origin.id}
          onChange={onOriginChange}
          aria-label="Start from"
          aria-controls="public-station-map"
          options={origins.map((o) => ({ value: o.id, label: `From ${o.name}` }))}
        />
        <div className="mt-1 flex flex-wrap gap-x-4" role="group" aria-label="Show stations by stock">
          {CLASSES.map((klass) => (
            <button
              key={klass}
              type="button"
              aria-pressed={filter.has(klass)}
              onClick={() => toggle(klass)}
              className={`inline-flex min-h-11 items-center gap-1 text-sm hover:underline ${
                !filter.has(klass) ? "text-muted line-through" : counts[klass] > 0 ? CLASS_TONE[klass] : "text-muted"
              } ${counts[klass] > 0 ? "font-semibold" : ""}`}
            >
              {STOCK_CLASS_LABEL[klass]} {counts[klass]}
            </button>
          ))}
        </div>
      </div>

      <figure className="flex min-w-0 flex-col lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pr-3 lg:pt-3">
        <PublicStationMap
          stations={filtered}
          origin={origin}
          selectedId={selectedId}
          onSelect={setSelectedId}
          route={route}
          queueLabel={queueLabel}
        >
          <div id="commuter-route" aria-live="polite" className="min-w-0 flex-1">
            {selected && route ? (
              <>
                <p className="text-lg font-semibold leading-snug">
                  {origin.name} to {selected.name}
                </p>
                <p className="text-muted">
                  {formatNumber(route.distanceKm, 1)} km by road, about{" "}
                  {formatNumber(Math.max(1, route.durationMin))} min driving, {queueLabel(selected.queueMinutes)}
                </p>
              </>
            ) : (
              <p className="text-muted">Choose a station to see the road from {origin.name}.</p>
            )}
          </div>
          <p className="text-sm text-muted lg:w-56">
            Route: {route?.source === "osrm" ? "OSRM" : "main roads of East Java"}. Status only, tank volumes are not
            published.
          </p>
        </PublicStationMap>
      </figure>

      <div className="flex min-w-0 flex-col">
        {listed.length === 0 ? (
          <p className="border-t border-line p-6 text-muted">No station matches. Turn a stock level back on.</p>
        ) : (
          <ul className={showAll ? "max-h-[26rem] overflow-y-auto overscroll-contain" : undefined}>
            {listed.map((s) => (
              <li key={s.id} className="border-t border-line">
                <button
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  aria-pressed={s.id === selectedId}
                  aria-controls="public-station-map commuter-route"
                  className={`flex min-h-16 w-full items-center justify-between gap-3 px-4 py-2 text-left md:px-6 ${
                    s.id === selectedId ? "bg-accent-soft" : "hover:bg-subtle"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{s.name}</span>
                    <span className="block text-sm text-muted">
                      {s === swappedIn ? "Nearest Safe: " : ""}
                      {formatNumber(s.distanceKm, 1)} km, {queueLabel(s.queueMinutes)}
                    </span>
                  </span>
                  <StockClassBadge klass={s.klass} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {filtered.length > shortlist.length ? (
          <div className="border-t border-line px-4 py-1 md:px-6">
            <button type="button" className="link-btn" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
              {showAll ? "Nearest only" : `All ${filtered.length} stations`}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
