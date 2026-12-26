# 01 - PRD: Product Scope, Route Map & Golden Demo Scenario

## 1. Route Map (Strict Area Separation)

| Route | Area | Role / User | Primary Operational Job |
| :--- | :--- | :--- | :--- |
| `/` | Area Landing | GIC 2026 Judges & Stakeholders | Communicate Jember bottleneck evidence (`n = 128`), 3-tier governance flow, interactive live scenario preview, and SDG 9/10 + techno-economic impact. |
| `/pemda` | Area Application | `PEMDA` (Jember Regency Govt) | Monitor 41-SPBU stock map, ratio `R`, 48h stock projection, approve `WATCH`/`CRISIS` SLA circulars (< 24h), review Edge-AI violation logs, and audit decision timeline. |
| `/pertamina` | Area Application | `PERTAMINA` (Patra Niaga Dispatch) | Monitor 3 terminal reserves (`Tanjungwangi`, `Malang`, `Surabaya Group`), approve cross-terminal bridging dispatch (480 kL/day reserve), configure POS quotas (`5L / 20L / 60L`) and v2 `Lock on WATCH` policy. |
| `/pos` | Area Application | `POS_OPERATOR` (SPBU Tawang Alun) | Operate Edge-AI ANPR (YOLO + OCR) dispenser gatekeeper, inspect offline-first Redis/MQTT sync status, test live plate/jerrycan/modified-tank/exemption frames, and log violations. |
| `/public` | Area Application | `PUBLIC` (Jember Commuters) | View single-source official regional status, recovery ETA, categorical station availability & queue estimates (no secret tank volumes), active directives, and submit hoax/hoarding reports. |
| `/simulation` | Area Application | Analysts & Judges | Run deterministic 14-day side-by-side comparison (`No System` vs `SI-TANGGAP v1 Crisis Lock` vs `SI-TANGGAP v2 Watch+Crisis Lock`), sensitivity analysis, and Techno-Economic / CO2 idling calculator. |

## 2. Golden Demo Scenario (Synchronized for Video Pitching & Paper)
1. **Start at Scene `crisis` (Day 3, Mount Gumitir & Ketapang bottleneck active):**
   - `TBBM Tanjungwangi` inflow drops to 50%, lead time doubles from `7h` to `12h`, regional ratio `R < 1.0`, status escalates to `CRISIS`, and `< 24h` SLA countdown starts.
2. **Tab A (`/pemda`, role `PEMDA`):**
   - Inspect circular sheet (`CRISIS`, `R < 1.0`, SLA countdown) and 41-SPBU Jember corridor map.
   - Click **`Sign and send 4 copies`** (WFH ASN + remote schooling, essential worker priority lanes, bridging request to Pertamina). SLA closes in **< 3 hours** (vs 120h baseline).
3. **Tab B (`/pertamina`, role `PERTAMINA` — updates live via SSE!):**
   - The request for extra fuel appears immediately. Click **`Approve and send tankers`** (`TBBM Malang` 180 kL/day + `TBBM Surabaya Group` 300 kL/day). Toggle **`Start limits earlier, at Watch`** and send the MQTT quota update (`5L / 20L / 60L`).
4. **Tab C (`/pos`, role `POS_OPERATOR`):**
   - Incoming ANPR frame `P 6104 RW` (Motorcycle + Jerrycan, YOLO `94%`, OCR `96%`) waits at `READY`. Click **`Check this vehicle`**: it is **`BLOCKED (jerrycan-detected)`**, pseudonymized as `plt_...`, queued via local Redis, and synced to Pemda violation log via MQTT.
   - Switch to `P 4001 SN` (Car, clean, 0L used) -> **`APPROVED (20L cap)`**.
5. **Tab D (`/public`, role `PUBLIC` — updates live via SSE!):**
   - Commuters immediately see single-source official status, nearby `Safe` SPBUs (`SPBU Mastrip`, `SPBU Gajah Mada`, `SPBU Ahmad Yani`), active directives, and submit a hoax report that receives verified clarification.
6. **Evidence Wrap (`/simulation`):**
   - Display 14-day deterministic comparison table + avoided black-market cost (IDR) + avoided idling CO2 (kg) + `Download the record (CSV)`.
