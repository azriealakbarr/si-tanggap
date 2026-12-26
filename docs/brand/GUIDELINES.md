# SI-TANGGAP Brand Guidelines

SI-TANGGAP is an independent civic governance layer for Jember Regency. Its mark must never resemble Pertamina's corporate identity: no red-blue-green triad, no stylized "P", no arrow-wing shapes.

## Files

| File | Use |
| :--- | :--- |
| `sitanggap-symbol.svg` | Square symbol (64 × 64 grid). Favicons, headers, avatars, poster corners. |
| `sitanggap-horizontal.svg` | Symbol + wordmark lockup (320 × 64). Paper headers, poster title band, video lower thirds. |
| `src/app/icon.svg` | Browser favicon served by Next.js. Same geometry as the symbol. |
| `src/components/brand/brand-mark.tsx` | In-app React symbol that follows theme tokens (Light and Dark). |

## The mark

One letter folded in four, seen from the side. The four folds are the four copies of the circular (Regency, Pertamina, pumps, citizens) and together they read as an S.

The in-app lockup sets the name in Darker Grotesque next to the symbol. The horizontal SVG carries the same name as outlines, so it renders without any installed font.

## Color

| Token | Light | Dark | Role in the mark |
| :--- | :--- | :--- | :--- |
| `--brand-fold` | `#2F43E8` | `#8FA0FF` | First and third fold |
| `--brand-shade` | `#1B2AA8` | `#4C60F2` | Second fold, in shade |
| `--brand-tip` | `#8FA0FF` | `#D5DBFF` | Last fold |
| `--text-primary` | `#14161F` | `#ECEEF6` | Wordmark letters |

Use the static SVG files (Light values) on light backgrounds. In the app, `BrandSymbol` switches automatically through CSS variables.

## Clear space and minimum size

- Clear space on every side: one quarter of the symbol height (16 units on the 64 grid).
- Minimum symbol size: 16 px on screen, 5 mm in print.
- Minimum lockup width: 120 px on screen, 30 mm in print.
- For 300 DPI paper and poster figures, export from the SVG directly. Do not upscale a raster.

## Do not

- Recolor the folds in red, green, or any Pertamina brand color.
- Add gradients, glows, drop shadows, sparkles, or 3D effects.
- Rotate, skew, outline, or place the mark inside another badge shape.
- Rebuild the wordmark in a different typeface or change its letter spacing.
- Flatten the folds to one color, or drop one of the four.

## Typography pairing

Product typography stays in the UI system (DESIGN.md §3): Darker Grotesque for display and key figures, Golos Text for body, Sometype Mono for machine values only.
