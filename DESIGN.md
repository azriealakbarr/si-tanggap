# DESIGN.md: SI-TANGGAP Visual Identity, Tokens & Anti-Slop System

> Single source of truth for SI-TANGGAP v2's visual language: **One Letter, Four Copies**.

## 1. The idea

The 2025 circular reached Jember residents 120 hours late. The product exists to get that one letter signed and into four hands at once, so the interface is a carbon-copy form set: the Regency signs the white sheet, Pertamina holds the pink copy, the pumps the yellow one, citizens the blue one.

- **Colour means recipient.** Pink, yellow and blue always name whose copy it is: tabs, first sheet of each workspace, recipient chips, landing panels. Never use them as decoration.
- **Cobalt means signature.** `--accent-primary` is the ink of carbon paper: use it for the primary action, the word "Signed" on a signed record, links on a map route and the "with SI-TANGGAP" series.
- **Red means trouble.** `--status-crisis-fg` marks crisis state and stations that run dry before their tanker.
- **Paper, not cards.** Flat sheets with 16 px corners on a warm grey desk, hairline rules, a 3 px ink rule under a sheet's heading line. No gradients, glass panels or eyebrow labels. Shadows belong only to things that really float: the 3D relief, menus, popups, toasts.

Motifs: the letter folded in four (logo), the paper relief of eastern East Java, lifted out along its coastline with the four coloured copies as its strata (landing 3D scene; never on a rectangular board), tally marks for survey respondents. No tilted badges or rubber stamps: a signed record says so in plain type.

---

## 2. Color Tokens (WCAG AA verified in Light & Dark, `src/app/__tests__/contrast.test.ts`)

Never imitate Pertamina's corporate red-blue-green chrome; SI-TANGGAP is an independent civic governance layer.

| CSS Variable | Light | Dark | Purpose |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#ECEDE8` | `#0E1018` | The desk under the sheets, landing page ground |
| `--bg-surface` | `#FFFFFF` | `#181B27` | White copy, data sheets, floating header |
| `--bg-subtle` | `#F4F5F1` | `#242838` | Segmented controls, chart readouts, map ground |
| `--text-primary` | `#14161F` | `#ECEEF6` | Ink: text, 3 px rules, primary corridor |
| `--text-muted` | `#565A69` | `#A8ADC0` | Owners, timestamps, metadata |
| `--border-subtle` | `#D5D7D2` | `#31364A` | Hairline dividers |
| `--border-strong` | `#70747F` | `#7C839A` | Inputs, secondary buttons (>= 3:1) |
| `--accent-primary` | `#2F43E8` | `#9AA8FF` | Carbon cobalt |
| `--accent-hover` | `#1B2AA8` | `#BAC4FF` | Hover on the primary action |
| `--accent-on-primary` | `#FFFFFF` | `#0C1030` | Label on the primary action |
| `--accent-soft` / `--accent-on-soft` | `#E4E8FF` / `#1B2AA8` | `#262F6B` / `#DCE1FF` | Selected row, chart area, highlighted option |
| `--status-normal-bg` / `-fg` | `#DCEFE3` / `#17633E` | `#143526` / `#8FD8AF` | `NORMAL` / Safe, with icon + text |
| `--status-watch-bg` / `-fg` | `#FCE8C4` / `#854800` | `#3D2B0B` / `#F3C66E` | `WATCH`, with icon + text |
| `--status-crisis-bg` / `-fg` | `#FCDDD8` / `#B8200F` | `#4A1712` / `#FFA99C` | `CRISIS` / blocked, with icon + text |
| `--ply-pertamina` | `#FFD3DC` | `#F2B9C6` | Pink copy |
| `--ply-pumps` | `#FFE79A` | `#EBD077` | Yellow copy |
| `--ply-citizens` | `#CFD9FF` | `#B4C1FA` | Blue copy |
| `--ply-ink` / `--ply-muted` | `#14161F` / `#444856` | `#14161F` / `#363A48` | Text on a coloured copy (dark ink in both modes) |
| `--ply-normal` | `#17633E` | `#0F4A2D` | Green verdict on a coloured copy |
| `--ply-accent` / `--ply-crisis` | `#1B2AA8` / `#8F1810` | `#17238C` / `#7D130C` | Cobalt and red on a coloured copy |
| `--brand-fold` | `#2F43E8` | `#8FA0FF` | Logo: outer folds |
| `--brand-shade` | `#1B2AA8` | `#4C60F2` | Logo: folds in shade |
| `--brand-tip` | `#8FA0FF` | `#D5DBFF` | Logo: last fold |
| `--map-water` | `#D3DAF8` | `#1B2350` | Sea and rivers on the vector basemap |
| `--relief-focus` | `#FFFFFF` | `#CFD6F5` | Relief: Jember Regency |
| `--relief-land` | `#CDCEC4` | `#4A5274` | Relief: neighbouring regencies |
| `--relief-road` | `#14161F` | `#FFE08A` | Relief: open detour road |
| `--focus-ring` | `#2F43E8` | `#9AA8FF` | `2px solid`, `2px` offset on `:focus-visible` |

`data-ply="regency | pertamina | pumps | citizens | test"` sets `--sheet-bg`, `--sheet-ink`, `--sheet-muted` and `--sheet-accent`. Use the `bg-sheet` / `text-on-sheet` utilities inside it.

---

## 3. Typography & Radius

Self-hosted via `next/font/local` from `@fontsource-variable` packages (OFL-1.1; no build-time network fetch):
1. **`Darker Grotesque` (`--font-display`):** headlines and key figures at weight 800, leading 0.82 to 1.1, tracking -0.02em. Weight 500 for reference figures and the "without" run. `size-adjust: 118%` compensates its small x-height.
2. **`Golos Text` (`--font-sans`):** body, labels, tables, controls; tabular numerals.
3. **`Sometype Mono` (`--font-mono`):** machine values only: clocks, station codes, plates, UU PDP tokens, MQTT topics.

Sentence case everywhere except engine enums (`CRISIS`, `BLOCKED`). Radii: `--radius-xs: 4px` for chips, `--radius-sm: 8px` for controls, `--radius-md: 16px` for sheets, `12px` on the top corners of sheet tabs and on menus. Fully round shapes only for switches and map marks.

---

## 4. Area Map

| Area | Routes | Chrome |
| :--- | :--- | :--- |
| **Area Landing** | `/` | Floating header, three-act 3D relief driven by scroll (road closed, detour, signed), then evidence sections on the open desk, footer |
| **Area Application** | `/pemda`, `/pertamina`, `/pos`, `/public`, `/simulation` | Sheet tabs on top, each with the office name and its one job below it (one row from `1024px`; brand row plus four full-width tabs below that), Sandbox strip at the bottom |

- **First sheet:** `.focal-card` in the colour of its copy: one `.sheet-headline` that states the situation, then the few figures behind it. One per workspace. All other panels are white `.ws-sheet`s.
- **One screen, one question:** the first screen holds the decision and its evidence. Supporting tables, logs and technical values sit one click away in a `TabSheet`, with the count on the tab. Nothing is removed, only layered.
- **Lists show the few that matter:** four stations that run dry first (Regency), four nearest plus the nearest Safe one (Citizens), then a button for all 41.
- **Regency desk:** the first sheet is the circular itself: finding, SLA, four readouts, directives with recipient chips, signature. Beside it the map with the stations that run dry before their tanker. Below, tabs for the 48 h outlook, decision log, blocked plates and all stations.
- **Pump lane pictures:** `public/lane/*.webp` are Blender renders of one forecourt, one camera. Box positions in `LANE_LAYOUT` come from the same renders, so a new picture needs new boxes.
- **Sandbox strip:** a slim sticky bar with the `Simulated Telemetry Sandbox` label, clock and sync state. It also holds the **step link** (`Step 2 of 5 Send the tankers`), read from the live run by `next-step.ts`: a first-time visitor can finish the whole story by following that one button. Every demo-only control lives in the **Demo controls** panel and nowhere else, in plain words: Start over, Jump to a moment, Skip 1 hour (with the demo clock above it). They work from every desk.
- **No roles in the UI:** each desk signs its commands with its own role. There is no role picker and no role warning; the `403` guard lives in the API.
- **An action must visibly change something:** the pump camera starts at `READY` with nothing marked; the verdict and boxes appear only after **Check this vehicle**.
- **Map marks:** hollow = supplied until the next tanker, filled red = runs dry first, plus shape and glyph per stock class. The vector basemap uses the theme's own ground and water so marks carry the colour. Terrain tilts the camera over real SRTM elevation.

---

## 5. Hard Anti-Slop Rules
- **Zero em-dashes** in UI text; use commas, colons, or parentheses.
- **Zero tutorial/meta-copy** inside workspaces. Buttons say what happens (`Sign and send 4 copies`, `Approve and send tankers`, `Check next vehicle`).
- **Responsive `.data-table`:** stacks into `data-label` rows below `768px` with zero horizontal overflow; touch targets `>= 44px` on mobile/tablet.
- **All 3 UI states:** every API-backed workspace implements explicit Loading, Empty, and Error states.
- **Motion:** the landing relief camera and the signature follow the reader's scroll; only the tankers move by themselves, slowly; readout digits roll only when a value changes; replays start only on request. `prefers-reduced-motion` shows the whole relief as a still and stacks the three acts.
- **No fabricated claims:** display only cited Jember survey/agency data and tag simulation numbers with `Simulated Telemetry Sandbox` or "in simulation".

---

## 6. Component Libraries

| Job | Library | Rule |
| :--- | :--- | :--- |
| 3D relief | `three` (GLTFLoader, meshopt) | One scene, `src/components/landing/relief-scene.ts`, loaded on demand. Model and light are baked in Blender (`public/landing-relief.glb`, `landing-relief.webp`, `landing-shadow.webp`); station colours come from the simulation. |
| Scroll timeline, smooth scroll | `gsap` ScrollTrigger, `lenis` | Landing only. |
| Maps | `maplibre-gl` with OpenFreeMap vector tiles | All map code goes through `src/components/maps/map-kit.ts`. Offline grid when tiles fail. |
| Select, tabs, popover | `radix-ui` | Use `SelectField`, `TabSheet` and `PopoverButton` from `src/components/ui/`, never a native `<select>`. |
| Moving digits | `@number-flow/react` | Regency readouts. |
| Toasts | `sonner` | Only events caused by another desk (`src/components/shell/live-toasts.tsx`). |
