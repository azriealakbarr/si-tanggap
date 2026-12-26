# DESIGN.md — SI-TANGGAP Visual Identity, Tokens & Anti-Slop System

> Single source of truth for SI-TANGGAP v2's visual language (**Civic Dispatch & Energy Telemetry Desk**).
> This design system is intentionally authored from scratch for regional energy infrastructure and public crisis command.

## 1. Design Read & Liveliness Dials

### Area 1: Civic Overview & Architecture Showcase (`/`)
> **Reading this as:** International competition overview for GIC 2026 judges evaluating digital governance and social equity impact, in a **Civic Telemetry & Infrastructure Editorial** language, dial **`ENERGY 2 / RHYTHM 3 / MOTION 2`**.

### Area 2: Operational Command Workspaces (`/pemda`, `/pertamina`, `/pos`, `/public`, `/simulation`)
> **Reading this as:** Multi-agency crisis dispatch consoles for Jember Regency Government, Pertamina Patra Niaga, SPBU Edge-AI POS operators, and Jember commuters, in a **Calm Civic Dispatch Desk** language, dial **`ENERGY 1 / RHYTHM 2 / MOTION 1`**.

### Identity Motif (Swap-the-Logo Test)
**The Corridor Ratio `R` Telemetry Ribbon & Escalation Strip:** Operational screens anchor on a crisp top telemetry ribbon showing regional resilience ratio (`R = Th / T_ETA`), active alert tier (`NORMAL` / `WATCH` / `CRISIS`), SLA countdown (`< 24h`), and Edge MQTT sync state (`41/41 NODES ONLINE`), paired with an interactive SVG **Supply Corridor & Escalation Flow Diagram** (`TBBM Tanjungwangi / Malang / Surabaya -> 41 Jember SPBUs -> Edge ANPR POS -> Pemda SLA -> Public Portal`).

---

## 2. Color Tokens (WCAG AA Verified in Light & Dark Modes)

Active palette uses **2 core cool-slate neutrals + 1 Civic Dispatch Navy/Cobalt accent + 3 semantic alert tier tokens**. Never imitate Pertamina's corporate red-blue-green logo chrome; SI-TANGGAP is an independent civic governance layer.

| CSS Variable | Light Mode (Cool Slate Mist) | Dark Mode (Deep Maritime Slate) | Purpose (`R-31`) |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F1F4F8` | `#0B1219` | Cool neutral dispatch canvas separating data sheets without glare |
| `--bg-surface` | `#FFFFFF` | `#131D28` | Clean foreground telemetry sheet for tables, maps, and SLA queues |
| `--bg-subtle` | `#E5EBF3` | `#1B2836` | Inset well for table headers, telemetry strips, and MQTT logs |
| `--bg-inverse` | `#0F172A` | `#F1F5F9` | High-contrast inverse focal card (1 per workspace view) for active regional status |
| `--text-primary` | `#0F172A` | `#F1F5F9` | >= 14:1 contrast for dense operational tables and numeric readouts |
| `--text-muted` | `#475569` | `#94A3B8` | >= 5.5:1 contrast for timestamps, station codes, and metadata |
| `--border-subtle` | `#CBD5E1` | `#253447` | Hairline dividers inside sheets; no heavy nested box borders |
| `--border-strong` | `#64748B` | `#64748B` | >= 3.0:1 non-text contrast for form inputs, controls, and active outlines |
| `--accent-primary` | `#1D4ED8` | `#60A5FA` | Civic Dispatch Cobalt reserved for primary CTA, active nav, and corridor links |
| `--accent-hover` | `#1E40AF` | `#93C5FD` | Distinct interactive hover paired with subtle border/state feedback |
| `--accent-on-primary` | `#FFFFFF` | `#0B1219` | >= 7.0:1 foreground text on primary buttons |
| `--accent-soft` | `#DBEAFE` | `#172554` | Active sidebar pill and selected station row highlight |
| `--accent-on-soft` | `#1E3A8A` | `#BFDBFE` | >= 7.5:1 label ink inside active pills and corridor tags |
| `--status-normal-bg` / `-fg` | `#DCFCE7` / `#047857` | `#052E16` / `#6EE7B7` | `NORMAL` / Safe (>24h stock) paired with `ShieldCheck` icon + text |
| `--status-watch-bg` / `-fg` | `#FEF3C7` / `#B45309` | `#451A03` / `#FCD34D` | `WATCH` (6-24h stock) & Sandbox badge paired with `AlertTriangle` icon + text |
| `--status-crisis-bg` / `-fg` | `#FEE2E2` / `#B91C1C` | `#450A0A` / `#FCA5A5` | `CRISIS` (<6h stock / blocked) paired with `OctagonAlert` icon + text |
| `--focus-ring` | `#1D4ED8` | `#60A5FA` | `2px solid` with `2px` offset on `:focus-visible` across all interactive controls |

---

## 3. Typography & Radius Hierarchy

All fonts are self-hosted via `next/font/local` from `@fontsource-variable` packages (OFL-1.1; zero render-blocking stylesheets, no build-time network fetch):
1. **`Space Grotesk` (`--font-display`):** Hero headline, section titles, and focal status headers. Geometric civic-engineering authority.
2. **`IBM Plex Sans` (`--font-sans`):** Primary UI body, labels, tables, and KPI figures with `font-variant-numeric: tabular-nums`.
3. **`JetBrains Mono` (`--font-mono`):** Restricted to `12px-13px` machine telemetry: station codes (`54.681.04`), normalized plates (`P 6104 RW`), UU PDP tokens (`plt_9a4c...`), ratio `R`, SLA clock (`22:15:00`), and MQTT topics. Never used for large headings.

### Radius System
- `--radius-xs: 6px` -> Station codes, plate tags, MQTT topic badges.
- `--radius-sm: 10px` -> Inputs, buttons, selects, segmented scene controls.
- `--radius-md: 14px` -> Borderless `.ws-sheet` panels, focal status card, dialogs.
- `--radius-pill: 9999px` -> Reserved for status badges (`NORMAL` / `WATCH` / `CRISIS`), `Simulated Telemetry Sandbox` pill, and AppShell nav rail circles.

---

## 4. Area Map & Collapsible AppShell

| Area | Routes | Chrome | Dials |
| :--- | :--- | :--- | :--- |
| **Area Landing** | `/` | Clean editorial top header + GIC 2026 attribution footer | `ENERGY 2 / RHYTHM 3 / MOTION 2` |
| **Area Application** | `/pemda`, `/pertamina`, `/pos`, `/public`, `/simulation` | Collapsible left sidebar AppShell (`264px` -> `76px` circular icon rail on `>=1200px`, rail default on `768-1199px`, focus-trapped `<dialog>` drawer on `<768px`) | `ENERGY 1 / RHYTHM 2 / MOTION 1` |

### Top Operational Utility Bar (Area Application)
- Left: Sidebar toggle + concise page `h1` + static context pill (`Jember Regency · 41 SPBUs · 650 kL/day`).
- Right: Scene Preset selector (`normal` / `watch` / `crisis` / `anpr-block` / `diversion` / `response` / `recovered`), Role Switcher (`PEMDA` / `PERTAMINA` / `POS_OPERATOR` / `PUBLIC`), `Simulated Telemetry Sandbox` badge, `Reset` button, and Light/Dark toggle.

---

## 5. Hard Anti-Slop Rules
- **Zero em-dashes** in UI text; use commas, colons, or parentheses.
- **Zero tutorial/meta-copy** inside workspaces (never write "Click below to simulate..."). Use authentic command labels (`Approve CRISIS Circular`, `Dispatch Bridging Fleet`, `Evaluate ANPR Frame`, `Publish Official Bulletin`).
- **One inverse focal card per workspace view**; remaining panels are clean borderless `--bg-surface` sheets on `--bg-canvas` with hairline `--border-subtle` dividers.
- **Responsive `.data-table`:** Transforms cleanly into stacked `data-label` rows below `768px` with zero horizontal overflow; all touch targets `>= 44px` on mobile/tablet.
- **All 3 UI States:** Every API-backed workspace implements explicit Loading, Empty, and Error states.
- **No fabricated claims:** Display only cited Jember survey/agency data and clearly tag live simulation numbers with `Simulated Telemetry Sandbox`.
