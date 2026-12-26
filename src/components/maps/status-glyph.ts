import type { StockClass } from "@/lib/engine/types";

/**
 * Status marker glyphs: every class has its own shape AND inner icon, so status
 * never relies on color alone. Colors come from DESIGN.md tokens via CSS classes
 * (`.map-pin-*` in globals.css) so Light and Dark mode stay in sync.
 * Static trusted markup shared by Leaflet `divIcon`s and the React legend.
 */
const GLYPHS: Record<StockClass, string> = {
  // Circle + check mark
  safe: '<circle class="pin-shape" cx="12" cy="12" r="9"/><path class="pin-ink" d="M8 12.2l2.7 2.7L16.2 9.4"/>',
  // Triangle + exclamation
  watch:
    '<path class="pin-shape" d="M12 2.6L22 20.4H2z"/><path class="pin-ink" d="M12 9v5.2"/><circle class="pin-dot" cx="12" cy="17.1" r="1.25"/>',
  // Diamond + exclamation
  critical:
    '<path class="pin-shape" d="M12 1.8L22.2 12 12 22.2 1.8 12z"/><path class="pin-ink" d="M12 7.4v5.6"/><circle class="pin-dot" cx="12" cy="16.2" r="1.25"/>',
  // Rounded square + cross
  empty: '<rect class="pin-shape" x="3" y="3" width="18" height="18" rx="3"/><path class="pin-ink" d="M8.2 8.2l7.6 7.6M15.8 8.2l-7.6 7.6"/>',
};

export function statusGlyphSvg(klass: StockClass, size = 24): string {
  return `<svg class="map-pin map-pin-${klass}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${GLYPHS[klass]}</svg>`;
}
