# DEMO RUNBOOK: GIC 2026 Product Video (1 to 3 minutes)

Rehearsal script for the live multi-tab demonstration in `GIC_Track3_YaAllahPleaseBeNice.mp4`, plus the screenshot checklist for the Full Research Paper and Scientific Poster. Every number on screen comes from the deterministic engine and is badged `Simulated Telemetry Sandbox`; only the survey figures in §5 may be narrated as empirical findings.

## 1. Setup (5 minutes before recording)

```bash
npm ci
npm run build
npm start                     # api mode, http://localhost:3000
```

- **Offline fallback:** `NEXT_PUBLIC_DATA_MODE=mock npm run build && npm start` runs the same ledger in the browser. Tabs still sync live through `localStorage` (the pill reads `Offline sandbox` instead of `SSE live`). If the API fails mid-take in api mode, the error panel offers **Continue in Offline Sandbox**.
- **Browser:** one Chromium window, 1440 x 900 viewport, 100% zoom, Light theme (toggle top right). Close other tabs on `localhost:3000`: browsers allow 6 HTTP/1.1 connections per host and every open workspace holds one SSE stream.
- **Roles are pinned per tab.** A fresh tab takes the role of the first workspace it opens (`/pemda` -> `PEMDA`, `/pertamina` -> `PERTAMINA`, `/pos` -> `POS_OPERATOR`, `/public` -> `PUBLIC`) and keeps it while navigating. Open each tab directly on its workspace URL.
- **Seed:** in any tab click **Reset Seed**. The header shows Scene `CRISIS awaiting SLA` and the pill `SSE live rev N`.

| Tab | URL | Role | Purpose |
| :--- | :--- | :--- | :--- |
| A | `/pemda` | `PEMDA` | Approve the CRISIS circular |
| B | `/pertamina` | `PERTAMINA` | Receives the bridging request live, dispatches, pushes quota |
| C | `/pos` | `POS_OPERATOR` | Edge-AI ANPR verdicts |
| D | `/public` | `PUBLIC` | Single-source bulletin updates live |

## 2. Shot list and choreography

| Time | Tab | Action | What the viewer must see |
| :--- | :--- | :--- | :--- |
| 0:00 | Landing `/` | Scroll hero and evidence ledger | Problem framing: `n = 128`, 3.1% official vs 55.5% social media |
| 0:15 | A | Hold on the inverse focal card, then the corridor map | `CRISIS`, `R < 1.0`, SLA countdown under 24 h, 41 stations |
| 0:30 | B (side by side with A) | Show `Bridging Dispatch Inbox: Empty` | Baseline before the decision |
| 0:35 | A | Click **Approve CRISIS Circular** | B inbox switches to `1 pending` in under 1 s without reload; B pill revision increments |
| 0:45 | D | Switch to D | `Active directives` now show WFH and priority lanes as active, same revision |
| 0:55 | A | Navigate to Patra Niaga Dispatch inside Tab A (still `PEMDA`), click **Approve & Dispatch Bridging Fleet** | Red `Role restricted. 403 FORBIDDEN_ROLE` banner under the header with **Switch to PERTAMINA and retry**. Dismiss it and go back to Regency Command (do not retry here, Tab B dispatches) |
| 1:05 | B | Click **Approve & Dispatch Bridging Fleet**, flip **Pre-emptive Lock on WATCH (v2)**, keep caps 5 / 20 / 60 and click **Push Quota via MQTT** only if you changed a cap | `Fleet dispatched`, TBBM Malang 180 kL/day + TBBM Surabaya Group |
| 1:20 | C | Click **Evaluate Next Frame** (`P 6104 RW`, motorcycle + jerrycan) | `BLOCKED`, `jerrycan-detected`, `plt_...` token, MQTT topic `sitanggap/jbr/pos/violation-alert` |
| 1:30 | A | Switch to A, scroll to Edge-AI Speculator Violations | New row `P 6*** RW ... live Day 2, 20:15` arrived via SSE |
| 1:35 | C | Click **Evaluate** on `P 4001 SN` (clean car) | `APPROVED`, max `20 L` |
| 1:40 | C | Optional: **Cut MQTT Uplink**, evaluate one frame, **Restore MQTT Uplink** | `Redis queued` row, then flushed and synced |
| 1:50 | D | Type a hoax report, **Submit Report** | Receipt `RPT-001 Under verification` |
| 2:00 | `/simulation` | Show focal card, sensitivity toggles, comparison table, impact panel | No System vs v1 vs v2, avoided black-market cost (IDR), avoided idling CO2 (kg) |
| 2:20 | `/simulation` | Click **Export Audit CSV** | `sitanggap-audit-log.csv` downloads (policy, diversion, quota, POS violation, report, denied attempt, SLA rows) |
| 2:30 | any | Click **Reset Seed** | All tabs return to the seed on the next revision |

Narration cue for the SLA: the circular closes the SLA within the 24 h window in the sandbox; the Jul 2025 baseline circular arrived 120 hours late (survey and agency reports).

## 3. Recovery moves during a take

- **Wrong role in a tab:** use the inline **Switch to ...** button or the Role selector; the banner button re-runs the denied command.
- **Pill shows `SSE reconnecting`:** the stream retries every 3 s and refetches state on reconnect. Wait for `SSE live`.
- **Stale scene:** pick a Scene preset (requires `PEMDA` or `PERTAMINA`) or click **Reset Seed** (any role).
- **Advance the clock:** **Advance 1 h** on Regency Command or Patra Niaga Dispatch (`POST /api/v1/step`, 4 ticks).

## 4. Screenshot checklist (Full Paper and Poster)

Capture at 1440 x 900 with device scale factor 2 (`@2x`, close to 300 DPI at poster column width). Capture each in Light; capture items marked * in Dark as well.

- [ ] Landing hero with Before/After toggle on `SI-TANGGAP v2`
- [ ] `/pemda` focal card + corridor map in `CRISIS` before approval *
- [ ] `/pemda` decision matrix after **Approve CRISIS Circular** (SLA closed)
- [ ] `/pertamina` inbox with pending request beside `/pemda` (two-window composite showing the same `rev`)
- [ ] `/pertamina` after dispatch with Lock on WATCH enabled *
- [ ] `403 FORBIDDEN_ROLE` banner with one-click role switch
- [ ] `/pos` `BLOCKED (jerrycan-detected)` with camera HUD *
- [ ] `/pos` `APPROVED (20L cap)` for `P 4001 SN`
- [ ] `/public` bulletin with active directives at 375 px (mobile frame) *
- [ ] `/simulation` comparison table + techno-economic panel
- [ ] Exported CSV opened in a spreadsheet (header row `record_type,ref,sim_hour,role,action,outcome,detail,recorded_at`)

Check before export: the `Simulated Telemetry Sandbox` pill is visible in every application screenshot, no browser extensions or bookmarks bar, no raw plates outside the POS operator view.

## 5. Figures that may be narrated as findings

Only these (source: `docs/00-BRIEF.md`): `n = 128` Jember survey, `R² = 0.667`, `β = 0.705` (social influence), 3.1% official vs 55.5% social media, 82.0% black-market purchase, 72.7% earning under IDR 1M/month, 54.7% late for work or school, 120 h circular delay (Jul 2025), `3.97 / 5.00` acceptance, 41 SPBUs and 650 kL/day (Hiswana Migas / BPH Migas / BPS / ANTARA). Everything else on screen is sandbox output: say "in the deterministic sandbox".
