# 03 - ARCHITECTURE: Deterministic Three-Tier Engine & Dual-Mode API

## 1. Architectural Separation
SI-TANGGAP v2 strictly separates pure deterministic computation from UI rendering and persistence:
- **Deterministic Core (`src/lib/engine/`):**
  - `stations.ts`: Registry of the 41 real Jember stations (number, name, district, position).
  - `config.ts`: Calibrated Jember Regency dataset (41 SPBUs, 650 kL/day, 3 terminals, 480 kL/day reserve, empirical impact constants).
  - `ews.ts`: Layer 1 formulas `Th = S / q`, `R = Th / T_ETA`, station stock classification, regional decision matrix (`NORMAL` / `WATCH` / `CRISIS`), SLA deadlines.
  - `pos.ts`: Layer 2 Edge-AI ANPR frame evaluator (`parsePlate`, UU PDP SHA-256 `pseudonymizePlate`, `checkTransaction`, `evaluateAnprFrame`, MQTT topic routing).
  - `sim.ts`: 15-minute tick discrete-time simulator (`mulberry32` seeded PRNG, closed volume balance, 48h projection, corridor truck interpolation, `runScenario`, `computeImpactMetrics`).
  - `scenes.ts`: 7 deterministic preset scenes (`normal`, `watch`, `crisis`, `anpr-block`, `diversion`, `response`, `recovered`) for reproducible paper screenshots and video demos.
- **Persistent Server & SSE Layer (`src/lib/server/` — Stage 3):**
  - Atomic JSON/in-memory repository storing active `SimulationState`, active `DemoRole`, append-only governance audit log, and ANPR event stream.
  - Role Guard (`403 FORBIDDEN`) preventing unauthorized cross-agency actions (e.g., `PUBLIC` or `POS_OPERATOR` cannot approve Pemda CRISIS circulars or Pertamina bridging dispatch).
  - Server-Sent Events (`GET /api/v1/events`) broadcasting `sim.updated`, `policy.approved`, `diversion.approved`, `pos.evaluated`, `report.submitted`, and `demo.reset` to all open browser tabs.
- **Dual-Mode Frontend Data Layer (`NEXT_PUBLIC_DATA_MODE=api|mock` — Stage 4):**
  - Defaults to `api` mode against `/api/v1/*` with live `EventSource` sync. Vercel builds default to `mock`, because serverless instances do not share the state file.
  - Preserves `mock` mode running the exact same TypeScript engine client-side so offline/static demos never fail.
