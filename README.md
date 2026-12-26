# SI-TANGGAP v2

**AI-Driven Early Warning and Adaptive Quota Governance for Equitable Fuel Crisis Mitigation in Jember**

Built for **GIVA Innovation Challenge (GIC) 2026 — Track 3 (Digital Transformation & Social Equity)** by Team **ya allah please be nice** (Department of IT, Politeknik Negeri Jember, Indonesia).

> **Simulated Telemetry Sandbox:** Station-level fuel volumes, GPS tanker routes, and ANPR frames in this prototype are deterministic simulation outputs calibrated to public Jember Regency operational figures (41 SPBUs, 650 kL/day normal demand, 480 kL/day cross-terminal bridging reserve). This application is an academic research prototype, not an official service of PT Pertamina Patra Niaga or the Jember Regency Government.

## Quick Start

```bash
npm install
npm run dev
```

## Verification Gate

```bash
npm test          # Vitest deterministic engine & API contract tests
npm run typecheck # Strict TypeScript check (no any, no @ts-ignore)
npm run lint      # ESLint (Next.js core-web-vitals + TypeScript)
npm run knip      # Zero unused files, exports, or dependencies
npm run build     # Production Next.js build
```

## Architecture & Documentation
- [AGENTS.md](./AGENTS.md) — Compact AI coding index & lazy-load guide
- [DESIGN.md](./DESIGN.md) — Civic Dispatch & Energy Telemetry visual system
- [PROMPT-KIRO.md](./PROMPT-KIRO.md) — 5-stage sequential Kiro build playbook
- [docs/00-BRIEF.md](./docs/00-BRIEF.md) — Empirical Jember survey (`n = 128`) & GIC 2026 boundaries
- [docs/01-PRD.md](./docs/01-PRD.md) — Route map (`/`, `/pemda`, `/pertamina`, `/pos`, `/public`, `/simulation`) & Golden Demo Scenario
- [docs/03-ARCHITECTURE.md](./docs/03-ARCHITECTURE.md) — Three-tier deterministic engine & SSE sync
- [docs/09-API-CONTRACT.md](./docs/09-API-CONTRACT.md) — `/api/v1/*` contract, `403` role guard & CSV export
- Legacy v1 vanilla prototype preserved at git tag `v1-vanilla`.
