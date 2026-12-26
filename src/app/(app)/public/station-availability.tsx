"use client";

import { useEffect, useMemo, useState } from "react";
import { MapPin, Navigation } from "lucide-react";
import { statusGlyphSvg } from "@/components/maps/status-glyph";
import { PublicStationMap } from "@/components/maps/public-station-map";
import { STOCK_CLASS_LABEL, StockClassBadge } from "@/components/status-badge";
import type { CommuterOrigin, PublicStationView } from "@/lib/engine/public";
import type { StockClass } from "@/lib/engine/types";
import { fallbackRoadRoute, fetchRoadRoute, type LatLng, type RoadRoute } from "@/lib/routing/osrm";
import { formatNumber } from "@/lib/ui/format";

const CLASSES: readonly StockClass[] = ["safe", "watch", "critical", "empty"];
const NEAREST_COUNT = 8;

function queueLabel(minutes: number | null): string {
  if (minutes === null) return "Closed until next delivery";
  if (minutes < 1) return "Under 1 min queue";
  if (minutes >= 180) return "3h+ queue";
  return `About ${formatNumber(minutes)} min queue`;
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
  const listed = showAll ? filtered : filtered.slice(0, NEAREST_COUNT);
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
    <section className="ws-sheet ws-sheet-pad" aria-labelledby="stations-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="stations-title" className="ws-sheet-title">
          Nearest Station Availability
        </h2>
        <label className="grid gap-1 text-xs font-medium text-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Commuter origin
          </span>
          <select
            className="ctl min-w-56"
            value={origin.id}
            onChange={(event) => onOriginChange(event.target.value)}
            aria-controls="public-station-map"
          >
            {origins.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by availability">
        {CLASSES.map((klass) => (
          <button
            key={klass}
            type="button"
            aria-pressed={filter.has(klass)}
            onClick={() => toggle(klass)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-[10px] border px-3 text-sm ${
              filter.has(klass)
                ? "border-[var(--border-strong)] bg-[var(--bg-surface)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]"
            }`}
          >
            <span className="inline-flex" dangerouslySetInnerHTML={{ __html: statusGlyphSvg(klass, 16) }} />
            {STOCK_CLASS_LABEL[klass]}
            <span className="tabular-nums text-[var(--text-muted)]">{counts[klass]}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          {listed.length === 0 ? (
            <p className="rounded-[10px] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-muted)]">
              No stations match the selected availability filters.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)]">
              {listed.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    aria-pressed={s.id === selectedId}
                    aria-controls="public-station-map commuter-route"
                    className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-[10px] px-2 py-2 text-left ${
                      s.id === selectedId ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{s.name}</span>
                      <span className="block text-xs text-[var(--text-muted)]">
                        {s.district} · {formatNumber(s.distanceKm, 1)} km direct · {queueLabel(s.queueMinutes)}
                      </span>
                    </span>
                    <StockClassBadge klass={s.klass} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {filtered.length > NEAREST_COUNT ? (
            <button
              type="button"
              className="btn-secondary mt-3 w-full"
              onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
            >
              {showAll ? `Show nearest ${NEAREST_COUNT}` : `Show all ${filtered.length} stations`}
            </button>
          ) : null}
        </div>

        <figure className="grid gap-2">
          <PublicStationMap
            stations={filtered}
            origin={origin}
            selectedId={selectedId}
            onSelect={setSelectedId}
            route={route}
            queueLabel={queueLabel}
          />
          <figcaption id="commuter-route" aria-live="polite" className="chart-readout">
            {selected && route ? (
              <>
                <span className="flex flex-wrap items-center gap-2">
                  <Navigation className="h-4 w-4 text-accent" aria-hidden="true" />
                  <span className="font-semibold">
                    {origin.name} to {selected.name}
                  </span>
                  <StockClassBadge klass={selected.klass} />
                </span>
                <span className="mt-1 block tabular-nums">
                  {formatNumber(route.distanceKm, 1)} km by road · about {formatNumber(Math.max(1, route.durationMin))} min
                  driving · {queueLabel(selected.queueMinutes)}
                </span>
                <span className="mt-1 block text-xs text-muted">
                  {route.source === "osrm" ? "Route: OSRM driving network" : "Route: East Java arterial road geometry"}.
                  Categorical availability only; station tank volumes are not published.
                </span>
              </>
            ) : (
              <span className="text-muted">No station selected · origin {origin.name}</span>
            )}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
