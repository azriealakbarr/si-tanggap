# SI-TANGGAP v2

**AI-Driven Early Warning and Adaptive Quota Governance for Equitable Fuel Crisis Mitigation in Jember**

Built for **GIVA Innovation Challenge (GIC) 2026, Track 3 (Digital Transformation & Social Equity)** by Team **ya allah please be nice** (Department of IT, Politeknik Negeri Jember, Indonesia).

> **Simulated Telemetry Sandbox:** Station-level fuel volumes, GPS tanker routes, and ANPR frames in this prototype are deterministic simulation outputs calibrated to public Jember Regency operational figures (41 SPBUs, 650 kL/day normal demand, 480 kL/day cross-terminal bridging reserve). This application is an academic research prototype, not an official service of PT Pertamina Patra Niaga or the Jember Regency Government.

> Station numbers and map positions are real; display names are short local labels (see [stations.ts](./src/lib/engine/stations.ts)). The stock, queue, and violation values shown for them are simulated and do not describe the actual stations.

## Quick Start

```bash
npm install
npm run dev                               # api mode (default): /api/v1/* + live SSE sync
NEXT_PUBLIC_DATA_MODE=mock npm run dev    # offline mode: same ledger runs in the browser
```

Open `/pemda` and `/pertamina` in two tabs, approve the CRISIS circular in the first, and the bridging request appears in the second without a reload. The full rehearsal script for the product video is in [docs/DEMO-RUNBOOK.md](./docs/DEMO-RUNBOOK.md).

## Architecture

```
 Field telemetry (simulated)          Deterministic engine (src/lib/engine)
 ATG tank sensors  ─┐                 ┌───────────────────────────────────────────┐
 POS sales rates   ─┼── 15-min tick ─▶│ Layer 1  EWS ratio R = Th / T_ETA (41 SPBU)│
 Tanker GPS ETA    ─┘                 │ Layer 2  Edge-AI ANPR quota lock + SHA-256 │
                                      │ Layer 3  SLA circulars, bridging dispatch, │
                                      │          single-source public bulletin     │
                                      └──────────────────┬────────────────────────┘
                                                         │ shared command ledger (src/lib/ledger.ts)
                         ┌───────────────────────────────┴───────────────────────────────┐
                         │ api mode (default)                                             │ mock mode
                         ▼                                                                ▼
   /api/v1/* Route Handlers (Zod, 403 role guard, audit log)            Browser ledger (localStorage)
   Repository: atomic JSON state file (.sitanggap-state.json)           same guard, same audit, same CSV
   GET /api/v1/events  (SSE: policy.approved, diversion.approved, ...)  tabs sync via `storage` events
                         │                                                                │
                         └───────────────┬────────────────────────────────────────────────┘
                                         ▼
                 Client store (src/lib/store.tsx): role of the open desk (X-Demo-Role),
                 Loading / Error / Empty states, command failure notice
                                         │
     ┌──────────────┬──────────────┬─────┴────────┬──────────────┬──────────────┐
     ▼              ▼              ▼              ▼              ▼
  /pemda       /pertamina        /pos          /public       /simulation
  Regency      Patra Niaga       Edge-AI       Public Risk   14-day benchmark,
  Command      Dispatch          ANPR POS      Portal        impact, audit CSV
```

- **One command path, two transports.** Every mutation (`policy.approve`, `diversion.approve`, `quota.update`, `pos.evaluate`, `report.submit`, `scene.load`, `sim.step`, `demo.reset`) is implemented once in `src/lib/ledger.ts`. The API routes and the offline store both call it, and `src/lib/__tests__/dual-mode.test.ts` asserts that both modes produce byte-identical engine state, audit trail, and CSV for the Golden Demo flow.
- **Live sync.** In api mode each tab subscribes to `EventSource("/api/v1/events")`. Events carry the store `revision`; a tab refetches `GET /api/v1/state?encoding=tagged` (lossless engine snapshot with `Infinity` and `Set` preserved) whenever the revision differs, and again after every reconnect.
- **Role guard.** `src/lib/access.ts` is the single role table used by the server (`403 FORBIDDEN_ROLE`, denied attempts audited) and the offline store. The UI has no role picker: each desk sends its own role as `X-Demo-Role`.
- **Privacy.** Plates are normalized, pseudonymized with salted SHA-256 (`plt_<12 hex>`, pure TypeScript implementation in `src/lib/engine/sha256.ts`, verified against `node:crypto`), and stored only masked (`P 6*** RW`). The public portal shows categorical availability and queue estimates, never tank volumes.

Details: [docs/03-ARCHITECTURE.md](./docs/03-ARCHITECTURE.md) and [docs/09-API-CONTRACT.md](./docs/09-API-CONTRACT.md).

## Empirical Findings (Jember, 2025-2026)

Survey of `n = 128` Jember fuel users and public agency reports (full detail in [docs/00-BRIEF.md](./docs/00-BRIEF.md)):

| Finding | Value |
| :--- | :--- |
| Regression fit of panic-buying behaviour | `R² = 0.667` (Adj. `R² = 0.656`, `F(4, 123) = 61.645`, `p < 0.001`) |
| Social influence, dominant direct driver | `β = 0.705` (`t = 11.330`, `p < 0.001`) |
| First heard of shortages from official channels | 3.1% (vs 55.5% social media, 29.7% word of mouth) |
| Bought black-market retail fuel | 82.0% (median IDR 15,000/L; 10.9% hoarded at home) |
| Earn under IDR 1M per month | 72.7% |
| Late or unable to attend work or school | 54.7% |
| Delay of the Jul 2025 WFH / remote-schooling circular | 5 days (120 h) |
| Public acceptance of SI-TANGGAP | 3.97 / 5.00 |
| Regional baseline | 41 stations (40 SPBUs + 1 SPBUN), about 650 kL/day, TBBM Tanjungwangi lead time 7 h rising to 12 h+ during the Mount Gumitir closure |

Simulation outputs (No System vs v1 CRISIS lock vs v2 WATCH + CRISIS lock, avoided black-market cost, avoided idling CO2) are deterministic sandbox results, reproducible with `npm test` and visible in `/simulation`.

## Verification Gate

```bash
npm test                                   # Vitest: engine, API contract, dual-mode parity, WCAG token contrast
npm run typecheck                          # strict TypeScript (no any, no @ts-ignore)
npm run lint                               # ESLint (next/core-web-vitals + next/typescript)
npm run knip                               # zero unused files, exports, or dependencies
npm run build                              # production build, api mode
NEXT_PUBLIC_DATA_MODE=mock npm run build   # production build, offline mock mode
```

CI (`.github/workflows/ci.yml`) runs the same six steps on every push and pull request.

## Configuration

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_DATA_MODE` | `api` (`mock` on Vercel) | `api` uses `/api/v1/*` + SSE; `mock` runs the ledger in the browser (build-time) |
| `SITANGGAP_STATE_PATH` | `.sitanggap-state.json` | Persistent server state file (written atomically) |
| `SITANGGAP_DATA_MODE` | unset | `memory` keeps server state in memory (set by Vitest) |

## Documentation

- [AGENTS.md](./AGENTS.md): AI coding index and lazy-load guide
- [DESIGN.md](./DESIGN.md): One Letter, Four Copies visual system
- [PROMPT-KIRO.md](./PROMPT-KIRO.md): 5-stage Kiro build playbook
- [docs/00-BRIEF.md](./docs/00-BRIEF.md): empirical survey and GIC 2026 boundaries
- [docs/01-PRD.md](./docs/01-PRD.md): route map and Golden Demo Scenario
- [docs/03-ARCHITECTURE.md](./docs/03-ARCHITECTURE.md): three-tier engine and SSE sync
- [docs/09-API-CONTRACT.md](./docs/09-API-CONTRACT.md): `/api/v1/*`, `403` role guard, CSV and SSE
- [docs/DEMO-RUNBOOK.md](./docs/DEMO-RUNBOOK.md): product video rehearsal and screenshot checklist
- [docs/04-TODO.md](./docs/04-TODO.md): build progress and verification ledger
- Legacy v1 vanilla prototype preserved at git tag `v1-vanilla`.

## Attributions

### Open-source software

| Project | Use | License |
| :--- | :--- | :--- |
| [Next.js](https://nextjs.org/) | App Router, Route Handlers, `next/font` | MIT |
| [React](https://react.dev/) | UI runtime | MIT |
| [TypeScript](https://www.typescriptlang.org/) | Strict typing | Apache-2.0 |
| [Tailwind CSS](https://tailwindcss.com/) v4 | Design tokens and utilities | MIT |
| [Zod](https://zod.dev/) | Input validation at every trust boundary | MIT |
| [Lucide](https://lucide.dev/) (`lucide-react`) | Operational icons | ISC |
| [three.js](https://threejs.org/) | 3D relief on the landing page | MIT |
| [Blender](https://www.blender.org/), [gltfpack](https://meshoptimizer.org/gltf/) | Modelling, light baking and compression of the relief (build-time only) | GPL-3.0, MIT |
| [GSAP](https://gsap.com/) + ScrollTrigger | Scroll timeline on the landing page | [GSAP Standard License](https://gsap.com/standard-license) (free, not open source) |
| [Lenis](https://lenis.dev/) | Smooth scroll on the landing page | MIT |
| [MapLibre GL JS](https://maplibre.org/) | Vector maps and 3D terrain | BSD-3-Clause |
| [Radix UI](https://www.radix-ui.com/) | Accessible select | MIT |
| [NumberFlow](https://number-flow.barvian.me/) | Animated readouts | MIT |
| [Sonner](https://sonner.emilkowal.ski/) | Cross-desk toasts | MIT |
| [Vitest](https://vitest.dev/) | Unit and contract tests | MIT |
| [Knip](https://knip.dev/) | Dead-code gate | ISC |
| [ESLint](https://eslint.org/) + `eslint-config-next` | Linting | MIT |
| [Darker Grotesque](https://fonts.google.com/specimen/Darker+Grotesque), [Golos Text](https://fonts.google.com/specimen/Golos+Text), [Sometype Mono](https://fonts.google.com/specimen/Sometype+Mono) | Typography via Google Fonts | SIL OFL 1.1 |

Design pattern references (no code copied): [shadcn/ui](https://ui.shadcn.com/) accessible primitives, [React Bits](https://www.reactbits.dev/) restrained motion. Map geography grounded in [OpenStreetMap](https://www.openstreetmap.org/copyright) (`amenity=fuel`, Kabupaten Jember, ODbL) and BPS Kabupaten Jember. Map tiles: [OpenFreeMap](https://openfreemap.org/) and OpenMapTiles; elevation: Mapzen Terrain Tiles (SRTM); satellite imagery: Esri World Imagery.

### Standards, methods, and data sources

- NIST FIPS 180-4, *Secure Hash Standard* (SHA-256 plate pseudonyms).
- IETF RFC 4180, *Common Format and MIME Type for CSV Files* (audit export).
- WHATWG HTML Living Standard, *Server-sent events* (live multi-tab sync).
- Redmon, J., Divvala, S., Girshick, R., Farhadi, A. (2016). *You Only Look Once: Unified, Real-Time Object Detection.* CVPR (YOLO payload detection concept for the Edge-AI ANPR layer).
- IPCC (2006). *Guidelines for National Greenhouse Gas Inventories, Vol. 2 Energy* (gasoline emission factor used for idling CO2, 2.31 kg CO2/L).
- Law of the Republic of Indonesia No. 27 of 2022 on Personal Data Protection (UU PDP).
- Hiswana Migas, BPH Migas, BPS Kabupaten Jember, and ANTARA news reports (regional SPBU count, demand, and the Jul 2025 Mount Gumitir and Sep 2026 Ketapang disruptions).
- Ministry of Energy and Mineral Resources (ESDM), Directorate General of Oil and Gas, *Data Lembaga Penyalur BBM (KBLI 47301) PT Pertamina Patra Niaga, Semester I 2026* (numbers of the 41 Jember stations). Station positions: public Google Maps listings; the 25 stations also mapped in OpenStreetMap agree within 100 m.
- W3C WCAG 2.2 (AA contrast in Light and Dark modes, asserted in `src/app/__tests__/contrast.test.ts`).
- United Nations Sustainable Development Goals 9 and 10.
