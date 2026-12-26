# SI-TANGGAP v2

> Instructions for all AI coding assistants (Kiro, Antigravity, Claude Code, Codex).
> Single source of truth lives in `docs/` and `DESIGN.md`. Load this file first, then lazy-load only the doc required for your current task.

## Product Summary
**SI-TANGGAP** is a three-tier digital fuel crisis governance platform for Jember Regency, East Java, Indonesia, built for **GIVA Innovation Challenge (GIC) 2026 — Track 3 (Digital Transformation & Social Equity)** by Team **ya allah please be nice** (Politeknik Negeri Jember).

It connects existing fuel telemetry into one real-time crisis timeline across three deterministic layers:
1. **Layer 1 — Trigger Warning System (EWS):** Computes 15-minute stock-to-arrival resilience ratio `R = Th / T_ETA` across **41 Jember SPBUs** (650 kL/day baseline) from ATG tank sensors, POS sales rates, and tanker GPS telemetry.
2. **Layer 2 — Edge-AI Automated Anti-Hoarding Lock:** Infrared ANPR cameras (YOLO + OCR) with offline-first Redis and MQTT synchronization enforce daily license-plate quotas (`5L` motorcycle / `20L` car / `60L` commercial), pseudonymize plates via SHA-256 (UU PDP Law No. 27/2022), and block jerrycans and modified tanks automatically (with configurable `WATCH` pre-emptive lock).
3. **Layer 3 — Inter-Agency SLA & Single-Source Risk Communication:** Unifies Jember Regency Government (Pemda) one-click circulars (WFH, remote schooling, essential worker priority lanes), Pertamina Patra Niaga cross-terminal bridging dispatch (`TBBM Malang` + `TBBM Surabaya Group`, 480 kL/day reserve), and a single-source Public Risk Portal that breaks social panic-buying cascades.

**Out of scope:** Live writes to Pertamina Digital Hub production servers, storing raw PII license plates permanently, unverified commercial claims.

## Tech Stack & Verification Commands
- **Stack:** Next.js 15 (App Router) + TypeScript (`strict: true`) + Tailwind CSS v4 + Zod + Vitest + Knip + ESLint.
- **Test:** `npm test`
- **Typecheck:** `npm run typecheck`
- **Lint:** `npm run lint`
- **Dead code:** `npm run knip`
- **Build:** `npm run build`

## Mandatory Rules
- Finish every stage end-to-end with verified evidence recorded in `docs/04-TODO.md`.
- Every code change must pass `test`, `typecheck`, `lint`, `knip`, and `build`. Never use `any`, `@ts-ignore`, `eslint-disable`, or debug `console.log`.
- Honest data rule: cite only verified empirical findings (`n = 128` Jember survey, `R² = 0.667`, `β = 0.705`, `3.97/5.00` acceptance, Hiswana Migas / BPH Migas / BPS / ANTARA reports) and label all live station telemetry with `Simulated Telemetry Sandbox`.
- Zero em-dashes in UI copy. All UI, code, and documentation must be in **English**.
- All UI work must follow `DESIGN.md` (`docs/08-DESIGN.md`) and pass WCAG AA in both Light and Dark modes.

## Lazy-Load Guide ("When to Read Docs")
- Visual identity, palette, typography, Area Map, AppShell -> `DESIGN.md` (mirror: `docs/08-DESIGN.md`)
- Curated external component & map references -> `docs/DESIGN-RESOURCES.md`
- Problem brief, empirical survey findings, GIVA Track 3 boundaries -> `docs/00-BRIEF.md`
- Routes (`/`, `/pemda`, `/pertamina`, `/pos`, `/public`, `/simulation`) & Golden Demo Scenario -> `docs/01-PRD.md`
- System architecture & deterministic engine invariants -> `docs/03-ARCHITECTURE.md`
- Backend `/api/v1/*` endpoints, Role Guard `403`, CSV & SSE contract -> `docs/09-API-CONTRACT.md`
- Task progress & verification proof -> `docs/04-TODO.md`
- Sequential Kiro stage prompts -> `PROMPT-KIRO.md`
