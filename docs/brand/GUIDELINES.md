# SI-TANGGAP Brand Guidelines

SI-TANGGAP is an independent civic governance layer for Jember Regency. Its mark must never resemble Pertamina's corporate identity: no red-blue-green triad, no stylized "P", no arrow-wing shapes.

## Files

| File | Use |
| :--- | :--- |
| `sitanggap-symbol.svg` | Square symbol (64 × 64 grid). Favicons, app rail, avatars, poster corners. |
| `sitanggap-horizontal.svg` | Symbol + wordmark lockup (320 × 64). Paper headers, poster title band, video lower thirds. |
| `src/app/icon.svg` | Browser favicon served by Next.js. Same geometry as the symbol. |
| `src/components/brand/brand-mark.tsx` | In-app React symbol that follows theme tokens (Light and Dark). |

## The mark

The symbol is built from three geometric parts on a 64-unit grid:

1. **Civic shield** (`M32 4 L54 11 V29 ... Z`): public-sector protection of the fuel supply.
2. **Fuel drop** (white, centered on x = 32): the commodity being governed.
3. **Corridor ribbon** (polyline with an end node): the resilience ratio `R = Th / T_ETA` recovering along the supply corridor from TBBM to the 41 SPBUs.

The wordmark is hand-drawn monoline geometry (3.5-unit stroke, square terminals, miter limit 1.5), outlined so it renders identically without any installed font. The hyphen carries the accent color.

## Color

| Token | Light | Dark | Role in the mark |
| :--- | :--- | :--- | :--- |
| Civic Dispatch Cobalt | `#1D4ED8` | `#60A5FA` | Shield, ribbon, wordmark hyphen |
| On-accent | `#FFFFFF` | `#0B1219` | Fuel drop |
| Ink | `#0F172A` | `#F1F5F9` | Wordmark letters |

Use the static SVG files (Light values) on light or mid backgrounds. On dark backgrounds the static symbol still holds (cobalt shield, white drop). For a dark lockup, swap the wordmark ink to `#F1F5F9`. In the app, `BrandSymbol` switches automatically through CSS variables.

## Clear space and minimum size

- Clear space on every side: one quarter of the symbol height (16 units on the 64 grid).
- Minimum symbol size: 16 px on screen, 5 mm in print.
- Minimum lockup width: 120 px on screen, 30 mm in print.
- For 300 DPI paper and poster figures, export from the SVG directly. Do not upscale a raster.

## Do not

- Recolor the shield in red, green, or any Pertamina brand color.
- Add gradients, glows, drop shadows, sparkles, or 3D effects.
- Rotate, skew, outline, or place the mark inside another badge shape.
- Rebuild the wordmark in a different typeface or change its letter spacing.
- Separate the corridor ribbon from the drop or use the drop alone as the logo.

## Typography pairing

Product typography stays in the UI system (DESIGN.md §3): Space Grotesk for display, IBM Plex Sans for body and figures, JetBrains Mono for 12 to 13 px telemetry only.
