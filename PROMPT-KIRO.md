# Step-by-Step Kiro Build Playbook (`T1` to `T5`)

> Run these 5 prompts **sequentially** in **Kiro** with a **New Chat per Stage** to maximize token efficiency.
> `.kiro/steering/si-tanggap.md` is auto-loaded every session. Never ask Kiro to read all docs at once; each prompt points only to the exact files needed.
> After every stage: verify `npm test`, `npm run typecheck`, `npm run lint`, `npm run knip`, and `npm run build` are 100% green, then commit cleanly.

---

## Stage 1 (`T1`): Civic Dispatch `AppShell`, Brand Kit & Crafted Landing Page (`/`)

```text
Execute Task T1 from docs/04-TODO.md.
Read AGENTS.md, DESIGN.md, docs/DESIGN-RESOURCES.md, and docs/01-PRD.md (§1).

Build:
1. SVG Brand Kit in docs/brand/ (sitanggap-symbol.svg, sitanggap-horizontal.svg, GUIDELINES.md) + src/app/icon.svg using an original geometric civic-corridor & fuel-shield mark in Civic Dispatch Cobalt (#1D4ED8), never imitating Pertamina's logo.
2. Strict Area Landing vs Area Application split:
   - Create src/components/shell/app-shell.tsx for Area Application (/pemda, /pertamina, /pos, /public, /simulation): collapsible left sidebar (264px -> 76px circular icon rail on >=1200px, rail default 768-1199px, focus-trapped <dialog> drawer on <768px) + operational top bar (page h1, static context pill "Jember Regency · 41 SPBUs · 650 kL/day", Scene preset selector, Role Switcher, Simulated Telemetry Sandbox pill, Reset button, Light/Dark ThemeToggle).
   - Add persistent Light/Dark theme toggle with pre-paint boot script and WCAG AA contrast in both modes.
3. Upgrade `/` (Area Landing, ENERGY 2 / RHYTHM 3 / MOTION 2) into a human-crafted civic editorial showcase:
   - Asymmetric hero with live Corridor Ratio R telemetry preview & interactive Before/After (No System vs SI-TANGGAP v2) impact toggle.
   - 3-Tier Architecture Pipeline strip (Layer 1 EWS -> Layer 2 Edge-AI ANPR -> Layer 3 SLA & Public Portal).
   - Cited Jember empirical evidence ledger (n=128, R²=0.667, β=0.705, 3.1% official vs 55.5% social media, 82.0% black-market, 3.97/5.00 acceptance) and SDG 9/10 attribution colophon.
   - Zero em-dashes, zero tutorial meta-copy, zero fake testimonials.
4. Create placeholder route shells for /pemda, /pertamina, /pos, /public, /simulation inside the AppShell so every nav link works (zero dead links).
5. Run npm test, npm run typecheck, npm run lint, npm run knip, and npm run build until 100% green, then mark T1 ✅ Done in docs/04-TODO.md.
```

---

## Stage 2 (`T2`): Pemda Command (`/pemda`) & Pertamina Dispatch (`/pertamina`) Workspaces

```text
Execute Task T2 from docs/04-TODO.md.
Read AGENTS.md, DESIGN.md (§2-5), docs/01-PRD.md, and src/lib/engine/sim.ts.

Build using borderless .ws-sheet panels on --bg-canvas, exactly ONE high-contrast inverse focal card per view, and responsive .data-table tables (stacking cleanly with data-label below 768px):
1. `/pemda` (Jember Regency Government Command):
   - Inverse focal status card: Regional status (NORMAL / WATCH / CRISIS), median ratio R = Th / T_ETA, critical SPBU count (x/41), average queue time, and active SLA countdown (< 24h).
   - Interactive SVG Jember 41-SPBU Corridor & Station Map (clickable/focusable stations colored + badged by Safe/Watch/Critical/Empty, showing TBBM Tanjungwangi/Malang/Surabaya corridors and active tanker markers).
   - 48-hour regional stock outlook SVG chart with critical threshold line.
   - Decision Matrix checklist with one-click "Approve WATCH/CRISIS Circular" button (respecting role guard notice if active role is not PEMDA/ADMIN), Edge-AI speculator violation table (masked plates + UU PDP tokens), and governance decision log.
2. `/pertamina` (Pertamina Patra Niaga Dispatch):
   - Inverse focal supply card: active bridging status, in-transit tanker fleet count, regional daily demand vs primary inflow.
   - 3-Terminal Reserve & Endurance table (`TBBM Tanjungwangi`, `TBBM Malang`, `TBBM Surabaya Group`) with SVG corridor flow diagram.
   - Bridging Dispatch Inbox: one-click "Approve & Dispatch Bridging Fleet" (Malang 180 kL/day + Surabaya 300 kL/day).
   - Edge-AI POS Quota & MQTT Push panel: editable daily caps (Motorcycle 5L / Car 20L / Commercial 60L) + v2 "Pre-emptive Lock on WATCH" toggle.
3. Run npm test, npm run typecheck, npm run lint, npm run knip, and npm run build until 100% green, then mark T2 ✅ Done in docs/04-TODO.md.
```

---

## Stage 3 (`T3`): Edge-AI ANPR POS (`/pos`), Public Risk Portal (`/public`) & Simulation Lab (`/simulation`)

```text
Execute Task T3 from docs/04-TODO.md.
Read AGENTS.md, DESIGN.md, docs/01-PRD.md, src/lib/engine/pos.ts, and src/lib/engine/sim.ts.

Build:
1. `/pos` (SPBU Tawang Alun — Pump 3 Edge-AI ANPR Gatekeeper):
   - Inverse focal decision banner: APPROVED / BLOCKED verdict, max allowed liters, normalized plate, UU PDP SHA-256 token (`plt_...`), and MQTT topic.
   - Edge-AI Camera HUD simulation card (SVG bounding-box overlay showing IR ANPR plate crop, YOLO jerrycan/modified-tank confidence, OCR confidence, and Offline-First Redis Local Queue + MQTT Sync status badge).
   - Interactive vehicle preset & custom frame tester (e.g., `P 6104 RW` Motorcycle + Jerrycan -> BLOCKED; `P 7412 ZM` Modified Tank -> BLOCKED; `P 4001 SN` Car Clean -> APPROVED 20L; Official Exemption Letter -> APPROVED) backed by `evaluateAnprFrame()`.
   - Upcoming queue & today's station rejection log table.
2. `/public` (Single-Source Official Public Risk Portal — mobile-first + desktop clean layout):
   - Inverse focal official bulletin: Regional status, recovery estimate, fixed update schedule, active directives (WFH / Priority Lanes / Queue Window).
   - Categorical Nearest-Station Availability list & map (`Safe`, `Watch`, `Critical`, `Empty` + queue estimate only — NEVER expose raw commercial tank liters).
   - Citizen Hoax & Hoarding Report form (validated with Zod) + Official Hoax Clarification feed.
3. `/simulation` (Deterministic 14-Day Benchmark & Impact Lab):
   - Side-by-side comparison table & SVG multi-line stock/queue chart: `No System (Baseline)` vs `SI-TANGGAP v1 (Crisis Lock)` vs `SI-TANGGAP v2 (Watch + Crisis Pre-emptive Lock)`.
   - Sensitivity toggles (Bridging reserve 100%/50%/25%, Panic surge 25%/45%).
   - Techno-Economic & Environmental Impact panel: 41-SPBU Edge-AI BOM CAPEX (USD/IDR), avoided black-market cost (IDR), avoided idling CO2 (kg), payback estimate, and SDG 9/10 mapping.
4. Run npm test, npm run typecheck, npm run lint, npm run knip, and npm run build until 100% green, then mark T3 ✅ Done in docs/04-TODO.md.
```

---

## Stage 4 (`T4`): Persistent `/api/v1/*` Backend, `403` Role Guard, CSV Export & SSE Stream

```text
Execute Task T4 from docs/04-TODO.md.
Read AGENTS.md, docs/03-ARCHITECTURE.md, and docs/09-API-CONTRACT.md.

Build using Node.js built-ins + Zod (zero unapproved npm dependencies):
1. Persistent server repository in `src/lib/server/` (atomic JSON state file with in-memory isolation during Vitest runs, seeded deterministically to the `crisis` scene) plus an SSE event hub (`src/lib/server/events.ts`).
2. Implement ALL `/api/v1/*` Route Handlers defined in `docs/09-API-CONTRACT.md`:
   - `GET /api/v1/meta`, `GET /api/v1/session`, `POST /api/v1/session/role` (`httpOnly` cookie + `X-Demo-Role` header)
   - `GET /api/v1/state`, `POST /api/v1/scene`, `POST /api/v1/step`
   - `POST /api/v1/pemda/approve` (strict `403 FORBIDDEN` if role is not `PEMDA`/`ADMIN`)
   - `POST /api/v1/pertamina/diversion` & `POST /api/v1/pertamina/quota` (strict `403 FORBIDDEN` if role is not `PERTAMINA`/`ADMIN`)
   - `POST /api/v1/pos/evaluate` (strict `403 FORBIDDEN` if role is not `POS_OPERATOR`/`ADMIN`)
   - `POST /api/v1/public/report`
   - `GET /api/v1/simulation/compare`
   - `GET /api/v1/audit-logs.csv` (RFC-4180 CSV download)
   - `POST /api/v1/demo/reset`
   - `GET /api/v1/events` (SSE stream)
3. Add comprehensive Vitest API & contract tests in `src/lib/server/__tests__/api-v1.test.ts` verifying role guards (`403`), full multi-agency flow (`pemda -> pertamina -> pos -> public -> csv -> reset`), and deterministic metrics.
4. Run npm test, npm run typecheck, npm run lint, npm run knip, and npm run build until 100% green, then mark T4 ✅ Done in docs/04-TODO.md.
```

---

## Stage 5 (`T5`): Dual-Mode (`api|mock`) Live 2-Tab SSE Integration, Runbook & Final Polish

```text
Execute Task T5 from docs/04-TODO.md.
Read AGENTS.md, docs/09-API-CONTRACT.md, DESIGN.md, and docs/01-PRD.md (§2).

Execute end-to-end:
1. Wire a unified client store (`src/lib/store.tsx`) supporting `NEXT_PUBLIC_DATA_MODE=api|mock` (default `api` against `/api/v1/*`, with full offline `mock` fallback):
   - Subscribe to `EventSource("/api/v1/events")` in `api` mode so approving a circular in Tab A (`/pemda`) updates Tab B (`/pertamina`) and Tab C (`/public`) live without reload.
   - Surface clear `403` role-restricted notices with 1-click role switch when attempting cross-agency actions.
   - Wire `Export Audit CSV`, `Reset Seed`, Scene Preset selector, and complete Loading/Empty/Error states across all 5 workspaces.
2. Create `docs/DEMO-RUNBOOK.md` with step-by-step live demo rehearsal for the GIC 2026 1-3 minute Product Video (multi-tab SSE choreography + screenshot checklist for the Full Paper & Poster).
3. Update `README.md` with architecture diagram, empirical findings summary, verification commands, and full open-source/academic attributions.
4. Audit the entire codebase: 0 em-dashes in UI copy, 0 fabricated stats, 0 `console.log`, 0 `any`, 0 knip findings, Light & Dark contrast verified, and 375px/768px/1440px responsive.
5. Run npm test, npm run typecheck, npm run lint, npm run knip, and npm run build (both default `api` and `NEXT_PUBLIC_DATA_MODE=mock`) until 100% green, then mark T5 ✅ Done in docs/04-TODO.md.
```
