import "maplibre-gl/dist/maplibre-gl.css";
import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  type ExpressionSpecification,
  type LngLatLike,
  type StyleSpecification,
} from "maplibre-gl";
import type { StockClass } from "@/lib/engine/types";
import type { LatLng } from "@/lib/routing/osrm";
import type { BasemapId } from "./basemaps";
import { statusGlyphSvg } from "./status-glyph";

/** Imported only from client modules loaded through `next/dynamic` with `ssr: false`. */

const VECTOR_STYLE = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`;
const TERRAIN_PITCH = 56;

const ELEVATION: StyleSpecification["sources"][string] = {
  type: "raster-dem",
  tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
  encoding: "terrarium",
  tileSize: 256,
  maxzoom: 13,
  attribution: "Elevation: SRTM via Mapzen Terrain Tiles",
};

const SATELLITE: StyleSpecification = {
  version: 8,
  sources: {
    imagery: {
      type: "raster",
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Tiles &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    },
  },
  layers: [{ id: "imagery", type: "raster", source: "imagery" }],
};

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Offline basemap: a 0.1 degree grid in theme colours, so maps never render blank. */
function gridStyle(): StyleSpecification {
  const lines: number[][][] = [];
  for (let i = 0; i <= 30; i++) lines.push([[112 + i / 10, -9], [112 + i / 10, -7]]);
  for (let i = 0; i <= 20; i++) lines.push([[112, -9 + i / 10], [115, -9 + i / 10]]);
  return {
    version: 8,
    sources: {
      grid: {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: lines } },
        attribution: "Offline grid basemap",
      },
    },
    layers: [
      { id: "background", type: "background", paint: { "background-color": token("--bg-subtle") } },
      { id: "grid", type: "line", source: "grid", paint: { "line-color": token("--border-subtle") } },
    ],
  };
}

function isStyle(body: unknown): body is StyleSpecification {
  return typeof body === "object" && body !== null && "layers" in body && "sources" in body;
}

/** OpenFreeMap vector style, tinted with the theme's own ground and water. */
async function vectorStyle(terrain: boolean): Promise<StyleSpecification> {
  const dark = document.documentElement.classList.contains("dark");
  const response = await fetch(VECTOR_STYLE(dark), { signal: AbortSignal.timeout(6000) });
  const style: unknown = await response.json();
  if (!response.ok || !isStyle(style)) throw new Error("Basemap style unavailable");
  const layers = style.layers.map((layer) => {
    if (layer.type === "background") return { ...layer, paint: { "background-color": token("--bg-subtle") } };
    if (layer.id === "water" && layer.type === "fill") return { ...layer, paint: { "fill-color": token("--map-water") } };
    return layer;
  });
  if (!terrain) return { ...style, layers };
  const firstLine = layers.findIndex((layer) => layer.type === "line");
  layers.splice(firstLine < 0 ? layers.length : firstLine, 0, {
    id: "hillshade",
    type: "hillshade",
    source: "elevation",
    paint: {
      "hillshade-exaggeration": 0.45,
      "hillshade-shadow-color": dark ? "#05060B" : "#6C7285",
      "hillshade-highlight-color": dark ? "#4A5272" : "#FFFFFF",
    },
  });
  return {
    ...style,
    layers,
    sources: { ...style.sources, elevation: ELEVATION, relief: ELEVATION },
    terrain: { source: "relief", exaggeration: 1.7 },
  };
}

type RouteKind = "primary" | "bridging" | "standby" | "disrupted" | "commuter";

export interface MapRoute {
  kind: RouteKind;
  coordinates: readonly LatLng[];
  /** Shown while the pointer is over the road. */
  label?: string;
}

const ROUTE_STYLE: Record<RouteKind, { color: string; width: number; dash?: [number, number] }> = {
  standby: { color: "--border-strong", width: 2.5, dash: [1.4, 2.2] },
  primary: { color: "--text-primary", width: 4 },
  bridging: { color: "--status-normal-fg", width: 4, dash: [3, 1.5] },
  disrupted: { color: "--status-crisis-fg", width: 4, dash: [0.6, 1.4] },
  commuter: { color: "--accent-primary", width: 5 },
};
const ROUTE_KINDS: readonly RouteKind[] = ["standby", "primary", "bridging", "disrupted", "commuter"];
const isKind = (kind: RouteKind): ExpressionSpecification => ["==", ["get", "kind"], kind];

export interface MapController {
  map: MapLibreMap;
  setBasemap: (id: BasemapId) => void;
  setRoutes: (routes: readonly MapRoute[]) => void;
  destroy: () => void;
}

function toLngLat([lat, lng]: LatLng): [number, number] {
  return [lng, lat];
}

export function boundsOf(points: readonly LatLng[]): LngLatBounds {
  return points.reduce((bounds, point) => bounds.extend(toLngLat(point)), new LngLatBounds());
}

/**
 * Mounts a MapLibre map whose style follows the basemap choice and the theme.
 * Falls back to the offline grid when the style or its first tiles cannot load.
 */
export function mountMap(
  container: HTMLElement,
  options: { basemap: BasemapId; center: LngLatLike; zoom: number; onOffline: (offline: boolean) => void },
): MapController {
  const map = new MapLibreMap({
    container,
    style: gridStyle(),
    center: options.center,
    zoom: options.zoom,
    cooperativeGestures: true,
    attributionControl: { compact: true },
    maxPitch: 70,
  });
  map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");

  let basemap = options.basemap;
  let routes: readonly MapRoute[] = [];
  let request = 0;
  let styleReady = false;
  let tilesLoaded = false;
  let tilesFailed = 0;

  const drawRoutes = () => {
    if (!styleReady) return;
    const data: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: routes.map((route) => ({
        type: "Feature",
        properties: { kind: route.kind, label: route.label ?? "" },
        geometry: { type: "LineString", coordinates: route.coordinates.map(toLngLat) },
      })),
    };
    const source = map.getSource("routes");
    if (source && "setData" in source && typeof source.setData === "function") {
      source.setData(data);
      return;
    }
    map.addSource("routes", { type: "geojson", data });
    const layout = { "line-cap": "round", "line-join": "round" } as const;
    map.addLayer({
      id: "route-casing",
      type: "line",
      source: "routes",
      layout,
      paint: { "line-color": token("--bg-surface"), "line-width": 8, "line-opacity": 0.9 },
    });
    for (const kind of ROUTE_KINDS) {
      const { color, width, dash } = ROUTE_STYLE[kind];
      map.addLayer({
        id: `route-${kind}`,
        type: "line",
        source: "routes",
        filter: isKind(kind),
        layout: dash ? { "line-join": "round" } : layout,
        paint: { "line-color": token(color), "line-width": width, ...(dash ? { "line-dasharray": dash } : {}) },
      });
    }
  };
  map.on("style.load", () => {
    styleReady = true;
    drawRoutes();
  });

  const replaceStyle = (style: StyleSpecification) => {
    styleReady = false;
    map.setStyle(style, { diff: false });
  };

  const goOffline = () => {
    options.onOffline(true);
    replaceStyle(gridStyle());
  };

  const applyStyle = async () => {
    const current = ++request;
    tilesLoaded = false;
    tilesFailed = 0;
    options.onOffline(false);
    try {
      const style = basemap === "satellite" ? SATELLITE : await vectorStyle(basemap === "terrain");
      if (current !== request) return;
      replaceStyle(style);
      map.easeTo({ pitch: basemap === "terrain" ? TERRAIN_PITCH : 0, bearing: basemap === "terrain" ? -14 : 0, duration: 900 });
    } catch {
      if (current === request) goOffline();
    }
  };

  map.on("sourcedata", (event) => {
    if (event.tile && event.sourceId !== "routes") tilesLoaded = true;
  });
  map.on("error", () => {
    tilesFailed += 1;
    if (!tilesLoaded && tilesFailed === 2) goOffline();
  });

  const tooltip = new Popup({ closeButton: false, closeOnClick: false, className: "map-tooltip", offset: 12 });
  map.on("mousemove", "route-casing", (event) => {
    const label: unknown = event.features?.[0]?.properties.label;
    if (typeof label !== "string" || label === "") return;
    tooltip.setLngLat(event.lngLat).setText(label).addTo(map);
  });
  map.on("mouseleave", "route-casing", () => tooltip.remove());

  const theme = new MutationObserver(() => void applyStyle());
  theme.observe(document.documentElement, { attributeFilter: ["class"] });
  void applyStyle();

  return {
    map,
    setBasemap: (id) => {
      if (id === basemap) return;
      basemap = id;
      void applyStyle();
    },
    setRoutes: (next) => {
      routes = next;
      drawRoutes();
    },
    destroy: () => {
      request += 1;
      theme.disconnect();
      map.remove();
    },
  };
}

function markerElement(className: string, html: string): HTMLElement {
  const el = document.createElement("div");
  el.className = className;
  el.innerHTML = html;
  return el;
}

/** Status pin that behaves as a button and opens its popup. */
export function stationMarker(klass: StockClass, at: LatLng): { marker: Marker; popup: Popup } {
  // The popup also opens when the clock moves the selection, so it must not take focus from another control.
  const popup = new Popup({ offset: 16, maxWidth: "260px", focusAfterOpen: false });
  const element = markerElement("map-pin-host", statusGlyphSvg(klass, 24));
  element.setAttribute("role", "button");
  const marker = new Marker({ element, subpixelPositioning: true }).setLngLat(toLngLat(at)).setPopup(popup);
  return { marker, popup };
}

export function setMarkerGlyph(marker: Marker, klass: StockClass): void {
  marker.getElement().innerHTML = statusGlyphSvg(klass, 24);
}

export function tankerMarker(bridging: boolean, at: LatLng): Marker {
  const element = markerElement(
    "map-tanker-host",
    `<span class="map-tanker ${bridging ? "map-tanker-bridging" : "map-tanker-primary"}"><svg viewBox="0 0 24 16" width="22" height="15"><rect x="1" y="3" width="14" height="9" rx="2"/><path d="M15 6h4l3 3v3h-7z"/><circle cx="6" cy="13.5" r="2"/><circle cx="18" cy="13.5" r="2"/></svg></span>`,
  );
  return new Marker({ element }).setLngLat(toLngLat(at));
}

export function landmarkMarker(kind: "terminal" | "hub" | "origin", label: string, at: LatLng): Marker {
  const element = markerElement(
    "map-landmark-host",
    `<span class="map-landmark map-landmark-${kind}"><span class="map-landmark-dot"></span><span class="map-landmark-label">${escapeHtml(label)}</span></span>`,
  );
  return new Marker({ element, anchor: "left", offset: [-7, 0] }).setLngLat(toLngLat(at));
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
