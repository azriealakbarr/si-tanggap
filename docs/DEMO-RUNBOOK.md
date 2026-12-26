# DEMO RUNBOOK: GIC 2026 Product Video (1 to 3 minutes)

Rehearsal script for the live multi-tab demonstration in `GIC_Track3_YaAllahPleaseBeNice.mp4`, plus the screenshot checklist for the Full Research Paper and Scientific Poster. Every number on screen comes from the deterministic engine and is badged `Simulated Telemetry Sandbox`; only the survey figures in §5 may be narrated as empirical findings.

## 1. Setup (5 minutes before recording)

```bash
npm ci
npm run build
npm start                     # api mode, http://localhost:3000
```

- **Offline fallback:** `NEXT_PUBLIC_DATA_MODE=mock npm run build && npm start` runs the same ledger in the browser. Tabs still sync live through `localStorage` (the strip reads `Runs in this browser` instead of `Live`). If the API fails mid-take in api mode, the error panel offers **Continue in Offline Sandbox**.
- **Browser:** one Chromium window, 1440 x 900 viewport, 100% zoom, Light theme (toggle top right). Close other tabs on `localhost:3000`: browsers allow 6 HTTP/1.1 connections per host and every open workspace holds one SSE stream.
- **The role follows the desk.** A tab acts as the desk it shows (`/pemda` -> `PEMDA`, `/pertamina` -> `PERTAMINA`, `/pos` -> `POS_OPERATOR`, `/public` -> `PUBLIC`). There is no role picker.
- **Seed:** in any tab open **Demo controls** (bottom right) and click **Start over**. The bottom bar shows `Step 1 of 5 Sign the letter`.
- **One-tab tour:** the bottom bar always links to the next task (sign, send tankers, check a vehicle, citizens, two-week test). Follow it when a judge drives.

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
| 0:15 | A | Hold on the circular sheet, then the station map | `CRISIS`, `R < 1.0`, SLA countdown under 24 h, 41 stations |
| 0:30 | B (side by side with A) | Show **Request for extra fuel** at `None yet` | Baseline before the decision |
| 0:35 | A | Click **Sign and send 4 copies** | B shows `Waiting for your dispatch` without reload; the feed revision increments |
| 0:45 | D | Switch to D | `Also in force` now lists work from home and priority lanes |
| 1:05 | B | Click **Approve and send tankers**, flip **Start limits earlier, at Watch**, keep caps 5 / 20 / 60 and click **Send to 41 stations** only if you changed a cap | `Extra fuel sent`, TBBM Malang 180 kL/day + TBBM Surabaya Group |
| 1:20 | C | Click **Check this vehicle** (`P 6104 RW`, motorcycle + jerrycan) | `BLOCKED`, `Jerrycan detected`; the **Technical details** tab shows the `plt_...` token and MQTT topic `sitanggap/jbr/pos/violation-alert` |
| 1:30 | A | Switch to A, open the **Blocked plates** tab | New row `P 6*** RW ... live Day 2, 20:15` arrived via SSE |
| 1:35 | C | Click **Check** on `P 4001 SN` (clean car) | `APPROVED`, max `20 L` |
| 1:40 | C | Optional: **Test offline**, check one vehicle, **Go back online** | `1 waiting to sync`, then `1 synced now` |
| 1:50 | D | Click **Report a hoax**, type it, **Send report** | Receipt `RPT-001 Under verification` |
| 2:00 | `/simulation` | Show the three big figures, change the two values, then the results and savings tables | Without SI-TANGGAP vs Limits at Crisis vs Limits from Watch, avoided black-market cost (IDR), avoided idling CO2 (kg) |
| 2:20 | `/simulation` | Under **Your run so far**, click **Download the record (CSV)** | `sitanggap-audit-log.csv` downloads (policy, diversion, quota, POS violation, report, denied attempt, SLA rows) |
| 2:30 | any | Open **Demo controls**, click **Start over** | All tabs return to the seed on the next revision |

Narration cue for the SLA: the circular closes the SLA within the 24 h window in the sandbox; the Jul 2025 baseline circular arrived 120 hours late (survey and agency reports).

## 3. Recovery moves during a take

- **Strip shows `Reconnecting`:** the stream retries every 3 s and refetches state on reconnect. Wait for `Live`.
- **Stale scene:** open **Demo controls**, pick under **Jump to a moment** (works from every desk) or click **Start over** (any role).
- **Advance the clock:** **Skip 1 hour** in **Demo controls** (works from every desk) (`POST /api/v1/step`, 4 ticks).

## 4. Screenshot checklist (Full Paper and Poster)

Capture at 1440 x 900 with device scale factor 2 (`@2x`, close to 300 DPI at poster column width). Capture each in Light; capture items marked * in Dark as well.

- [ ] Landing hero with the 3D relief (closed road, detour, signed), and the two-week test table
- [ ] `/pemda` circular sheet + station map in `CRISIS` before approval *
- [ ] `/pemda` signed circular after **Sign and send 4 copies** (SLA closed)
- [ ] `/pertamina` inbox with pending request beside `/pemda` (two-window composite showing the same `rev`)
- [ ] `/pertamina` after dispatch with **Start limits earlier, at Watch** on *
- [ ] `/pos` `BLOCKED`, `Jerrycan detected`, with the lane camera *
- [ ] `/pos` `APPROVED`, `20 L`, for `P 4001 SN`
- [ ] `/public` bulletin with active directives at 375 px (mobile frame) *
- [ ] `/simulation` comparison table + techno-economic panel
- [ ] Exported CSV opened in a spreadsheet (header row `record_type,ref,sim_hour,role,action,outcome,detail,recorded_at`)

Check before export: the `Simulated Telemetry Sandbox` strip is visible in every application screenshot, no browser extensions or bookmarks bar, no raw plates outside the POS operator view.

## 5. Figures that may be narrated as findings

Only these (source: `docs/00-BRIEF.md`): `n = 128` Jember survey, `R² = 0.667`, `β = 0.705` (social influence), 3.1% official vs 55.5% social media, 82.0% black-market purchase, 72.7% earning under IDR 1M/month, 54.7% late for work or school, 120 h circular delay (Jul 2025), `3.97 / 5.00` acceptance, 41 SPBUs and 650 kL/day (Hiswana Migas / BPH Migas / BPS / ANTARA). Everything else on screen is sandbox output: say "in the deterministic sandbox".
