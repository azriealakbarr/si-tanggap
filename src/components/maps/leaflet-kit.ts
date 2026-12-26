import L from "leaflet";
import type { StockClass } from "@/lib/engine/types";
import { statusGlyphSvg } from "./status-glyph";
import type { BasemapId } from "./basemaps";

/** Imported only from client modules loaded through `next/dynamic` with `ssr: false`. */

const BASEMAP_TILES: Record<BasemapId, { url: string; attribution: string; maxZoom: number; subdomains?: string }> = {
  street: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
    subdomains: "abc",
  },
  terrain: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
    maxZoom: 17,
    subdomains: "abc",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    maxZoom: 19,
  },
};

function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/**
 * Offline-safe basemap: canvas tiles with a coordinate grid drawn from the active
 * theme tokens. Used whenever remote tiles fail so maps never render blank.
 */
class FallbackGridLayer extends L.GridLayer {
  private readonly palette = {
    surface: cssVar("--bg-subtle", "#E5EBF3"),
    line: cssVar("--border-subtle", "#CBD5E1"),
    ink: cssVar("--text-muted", "#475569"),
  };

  protected createTile(coords: L.Coords): HTMLElement {
    const tile = document.createElement("canvas");
    tile.width = 256;
    tile.height = 256;
    const ctx = tile.getContext("2d");
    if (!ctx) return tile;
    ctx.fillStyle = this.palette.surface;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = this.palette.line;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i + 0.5, 0);
      ctx.lineTo(i + 0.5, 256);
      ctx.moveTo(0, i + 0.5);
      ctx.lineTo(256, i + 0.5);
      ctx.stroke();
    }
    ctx.fillStyle = this.palette.ink;
    ctx.font = "11px ui-monospace, monospace";
    ctx.fillText(`z${coords.z} ${coords.x}/${coords.y}`, 6, 16);
    return tile;
  }
}

function createFallbackGridLayer(): L.GridLayer {
  return new FallbackGridLayer({ tileSize: 256, className: "basemap-fallback", attribution: "Offline grid basemap" });
}

export interface BasemapController {
  setBasemap: (id: BasemapId) => void;
  destroy: () => void;
}

/**
 * Mounts the selected basemap and swaps to the offline grid after repeated tile
 * failures before any tile loads (network blocked, offline demo, CI).
 */
export function mountBasemap(map: L.Map, initial: BasemapId, onOffline: (offline: boolean) => void): BasemapController {
  let current: L.TileLayer | null = null;
  let fallback: L.GridLayer | null = null;

  const goOffline = () => {
    if (current) {
      map.removeLayer(current);
      current = null;
    }
    if (!fallback) {
      fallback = createFallbackGridLayer();
      fallback.addTo(map);
      fallback.bringToBack();
    }
    onOffline(true);
  };

  const setBasemap = (id: BasemapId) => {
    if (current) map.removeLayer(current);
    if (fallback) {
      map.removeLayer(fallback);
      fallback = null;
    }
    onOffline(false);
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      goOffline();
      return;
    }
    const spec = BASEMAP_TILES[id];
    const layer = L.tileLayer(spec.url, {
      attribution: spec.attribution,
      maxZoom: spec.maxZoom,
      subdomains: spec.subdomains ?? "abc",
      className: `basemap-${id}`,
      crossOrigin: true,
    });
    let loaded = 0;
    let failed = 0;
    layer.on("tileload", () => {
      loaded += 1;
    });
    layer.on("tileerror", () => {
      failed += 1;
      if (loaded === 0 && failed >= 2 && current === layer) goOffline();
    });
    current = layer;
    layer.addTo(map);
  };

  setBasemap(initial);
  return {
    setBasemap,
    destroy: () => {
      if (current) map.removeLayer(current);
      if (fallback) map.removeLayer(fallback);
    },
  };
}

export function statusIcon(klass: StockClass, selected: boolean): L.DivIcon {
  const size = selected ? 30 : 24;
  return L.divIcon({
    className: `map-pin-host${selected ? " map-pin-selected" : ""}`,
    html: statusGlyphSvg(klass, size),
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

export function tankerIcon(bridging: boolean): L.DivIcon {
  return L.divIcon({
    className: "map-tanker-host",
    html: `<span class="map-tanker ${bridging ? "map-tanker-bridging" : "map-tanker-primary"}" aria-hidden="true"><svg viewBox="0 0 24 16" width="22" height="15"><rect x="1" y="3" width="14" height="9" rx="2"/><path d="M15 6h4l3 3v3h-7z"/><circle cx="6" cy="13.5" r="2"/><circle cx="18" cy="13.5" r="2"/></svg></span>`,
    iconSize: [26, 20],
    iconAnchor: [13, 10],
  });
}

export function landmarkIcon(kind: "terminal" | "hub" | "origin", label: string): L.DivIcon {
  return L.divIcon({
    className: "map-landmark-host",
    html: `<span class="map-landmark map-landmark-${kind}"><span class="map-landmark-dot" aria-hidden="true"></span><span class="map-landmark-label">${escapeHtml(label)}</span></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Leaflet keeps markers focusable; give them an accessible name. */
export function labelMarker(marker: L.Marker, label: string): void {
  const el = marker.getElement();
  if (!el) return;
  el.setAttribute("aria-label", label);
  el.setAttribute("role", "button");
}
