"use client";

import { useMemo, useState } from "react";
import { MapPin } from "lucide-react";
import { STOCK_CLASS_LABEL, StockClassBadge } from "@/components/status-badge";
import type { PublicStationView } from "@/lib/engine/public";
import type { StockClass } from "@/lib/engine/types";
import { formatNumber } from "@/lib/ui/format";

const CLASSES: readonly StockClass[] = ["safe", "watch", "critical", "empty"];
const NEAREST_COUNT = 8;
const MAP_W = 480;
const MAP_H = 340;
const PAD = 24;

const MARKER_COLOR: Record<StockClass, string> = {
  safe: "var(--status-normal-fg)",
  watch: "var(--status-watch-fg)",
  critical: "var(--status-crisis-fg)",
  empty: "var(--status-crisis-fg)",
};

function queueLabel(minutes: number | null): string {
  if (minutes === null) return "Closed until next delivery";
  if (minutes < 1) return "Under 1 min queue";
  if (minutes >= 180) return "3h+ queue";
  return `About ${formatNumber(minutes)} min queue`;
}

function Marker({ klass, x, y, size }: { klass: StockClass; x: number; y: number; size: number }) {
  const fill = MARKER_COLOR[klass];
  if (klass === "safe") return <circle cx={x} cy={y} r={size} fill={fill} />;
  if (klass === "watch") {
    return (
      <path
        d={`M${x} ${y - size * 1.2} L${x + size * 1.1} ${y + size * 0.8} L${x - size * 1.1} ${y + size * 0.8} Z`}
        fill={fill}
      />
    );
  }
  if (klass === "critical") {
    return (
      <path
        d={`M${x} ${y - size * 1.2} L${x + size * 1.2} ${y} L${x} ${y + size * 1.2} L${x - size * 1.2} ${y} Z`}
        fill={fill}
      />
    );
  }
  return (
    <g stroke={fill} strokeWidth={2}>
      <rect x={x - size} y={y - size} width={size * 2} height={size * 2} fill="var(--bg-surface)" />
      <path d={`M${x - size} ${y - size} L${x + size} ${y + size} M${x + size} ${y - size} L${x - size} ${y + size}`} />
    </g>
  );
}

export function StationAvailability({
  stations,
  origin,
}: {
  stations: PublicStationView[];
  origin: { name: string; lat: number; lng: number };
}) {
  const [filter, setFilter] = useState<Set<StockClass>>(() => new Set(CLASSES));
  const [showAll, setShowAll] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(stations[0]?.id ?? null);

  const counts = useMemo(() => {
    const result: Record<StockClass, number> = { safe: 0, watch: 0, critical: 0, empty: 0 };
    for (const s of stations) result[s.klass] += 1;
    return result;
  }, [stations]);

  const project = useMemo(() => {
    const lats = [...stations.map((s) => s.lat), origin.lat];
    const lngs = [...stations.map((s) => s.lng), origin.lng];
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const scale = Math.min(
      (MAP_W - PAD * 2) / Math.max(1e-6, maxLng - minLng),
      (MAP_H - PAD * 2) / Math.max(1e-6, maxLat - minLat),
    );
    const offX = (MAP_W - (maxLng - minLng) * scale) / 2;
    const offY = (MAP_H - (maxLat - minLat) * scale) / 2;
    return (p: { lat: number; lng: number }) => ({
      x: offX + (p.lng - minLng) * scale,
      y: offY + (maxLat - p.lat) * scale,
    });
  }, [stations, origin]);

  const filtered = stations.filter((s) => filter.has(s.klass));
  const listed = showAll ? filtered : filtered.slice(0, NEAREST_COUNT);
  const selected = stations.find((s) => s.id === selectedId) ?? null;
  const originPt = project(origin);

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
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="stations-title" className="ws-sheet-title">
          Nearest Station Availability
        </h2>
        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          From {origin.name}
        </span>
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
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
              <Marker klass={klass} x={8} y={8} size={5} />
            </svg>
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
                    className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-[10px] px-2 py-2 text-left ${
                      s.id === selectedId ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{s.name}</span>
                      <span className="block text-xs text-[var(--text-muted)]">
                        {s.district} · {formatNumber(s.distanceKm, 1)} km · {queueLabel(s.queueMinutes)}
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

        <figure>
          <svg
            viewBox={`0 0 ${MAP_W} ${MAP_H}`}
            className="h-auto w-full rounded-[10px] bg-[var(--bg-subtle)]"
            role="img"
            aria-label={`Map of ${filtered.length} Jember stations by availability${
              selected ? `, ${selected.name} selected` : ""
            }`}
          >
            {filtered.map((s) => {
              const pt = project(s);
              return (
                <g key={s.id}>
                  <title>{`${s.name}: ${STOCK_CLASS_LABEL[s.klass]}`}</title>
                  <Marker klass={s.klass} x={pt.x} y={pt.y} size={s.id === selectedId ? 7 : 5} />
                </g>
              );
            })}
            {selected && filter.has(selected.klass) ? (
              <circle
                cx={project(selected).x}
                cy={project(selected).y}
                r={13}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth={2.5}
              />
            ) : null}
            <g stroke="var(--accent-primary)" strokeWidth={2.5}>
              <path
                d={`M${originPt.x - 8} ${originPt.y} L${originPt.x + 8} ${originPt.y} M${originPt.x} ${originPt.y - 8} L${originPt.x} ${originPt.y + 8}`}
              />
            </g>
            <text
              x={originPt.x + 10}
              y={originPt.y - 8}
              fontSize={11}
              fill="var(--text-primary)"
              fontWeight={600}
              stroke="var(--bg-subtle)"
              strokeWidth={4}
              paintOrder="stroke"
            >
              {origin.name}
            </text>
          </svg>
          <figcaption className="mt-2 text-xs text-[var(--text-muted)]">
            Categorical availability only. Station tank volumes are not published.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
