# SI-TANGGAP v2 (Kiro Steering)

Keep token usage low: read `AGENTS.md` and `docs/04-TODO.md` first, then load ONLY the specific docs required for your active stage (`DESIGN.md`, `docs/08-DESIGN.md`, `docs/09-API-CONTRACT.md`, `docs/01-PRD.md`).

## Project Identity
**SI-TANGGAP** (*AI-Driven Early Warning and Adaptive Quota Governance for Equitable Fuel Crisis Mitigation in Jember*) is built for **GIVA Innovation Challenge (GIC) 2026 — Track 3 (Digital Transformation & Social Equity)** by Team **ya allah please be nice** (Politeknik Negeri Jember). All UI copy, code, and docs MUST be in **English** while preserving real Jember geographic names (*SPBU Tawang Alun*, *SPBU Mastrip*, *TBBM Tanjungwangi*, *Mount Gumitir*, *Ketapang Port*).

## Core Invariants
1. **Civic Dispatch Operational Voice (Zero AI Slop / Zero Meta-Copy):**
   - Never write tutorial or demo explainer prose inside workspace UI. Write terse regional energy command labels (`Regency Command Desk`, `R = Th / T_ETA`, `Edge-AI ANPR Lock`, `SLA < 24h`, `Simulated Telemetry Sandbox`).
   - Strictly separate `Area Landing` (`/`) from `Area Application` (`/pemda`, `/pertamina`, `/pos`, `/public`, `/simulation` inside a collapsible left sidebar `AppShell`).
   - Follow `DESIGN.md` (**Civic Dispatch & Energy Telemetry Desk**: Cool Slate Mist `#F1F4F8` / Deep Maritime Slate `#0B1219`, Civic Dispatch Navy `#1D4ED8`, `Space Grotesk` + `IBM Plex Sans` + `JetBrains Mono`).
   - Zero em-dashes, zero fabricated statistics, zero fictional testimonials, zero dead controls.
2. **Deterministic-First Engine:**
   - All EWS ratio `R`, Edge-AI ANPR quota lock, 41-SPBU discrete-time simulation, and techno-economic/CO2 calculations live exclusively in `src/lib/engine/` tested with Vitest.
   - All `/api/v1/*` inputs validate via Zod (`no any`, `no @ts-ignore`).
3. **Verification Gate:**
   - Every stage must pass `npm test`, `npm run typecheck`, `npm run lint`, `npm run knip` (0 unused exports/files), and `npm run build`, then update `docs/04-TODO.md`.
