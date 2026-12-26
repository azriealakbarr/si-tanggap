# 09 - API CONTRACT (`/api/v1/*`)

All responses use the envelope `{ success: boolean, data?: T, error?: { code: string, message: string } }` and validate inputs with Zod.

## Roles (`X-Demo-Role` header or `sitanggap_role` `httpOnly` cookie)
- `PEMDA`: May approve `WATCH`/`CRISIS` SLA circulars, advance simulation, switch scenes, reset.
- `PERTAMINA`: May approve cross-terminal bridging dispatch, update POS quotas & `lockOnWatch` toggle.
- `POS_OPERATOR`: May evaluate Edge-AI ANPR frames & log station violations.
- `PUBLIC`: May view categorical public availability and submit citizen hoax/hoarding reports.
- `ADMIN`: Permitted for all endpoints (demo reset & full rehearsal).

Unauthorized mutations MUST return **HTTP `403 FORBIDDEN`** with `{ success: false, error: { code: "FORBIDDEN_ROLE", message: "..." } }`.

## Endpoints

| Method | Path | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/meta` | Any | Returns version, calibrated Jember constants (41 SPBUs, 650 kL/day), and scene list. |
| `GET` | `/api/v1/session` | Any | Returns active role (`PEMDA`, `PERTAMINA`, `POS_OPERATOR`, `PUBLIC`, `ADMIN`). |
| `POST` | `/api/v1/session/role` | Any | Switches active role (`{ role }`), sets `httpOnly` cookie. |
| `GET` | `/api/v1/state` | Any | Returns serialized current `SimulationState` snapshot + `metrics` + `stockOutlook` + `slaCompliance`. |
| `POST` | `/api/v1/scene` | `PEMDA`, `PERTAMINA`, `ADMIN` | Loads deterministic preset scene (`{ sceneId, lockOnWatch? }`) and broadcasts `sim.updated`. |
| `POST` | `/api/v1/step` | `PEMDA`, `PERTAMINA`, `ADMIN` | Advances simulation by `ticks` (1-96) and broadcasts `sim.updated`. |
| `POST` | `/api/v1/pemda/approve` | `PEMDA`, `ADMIN` | Approves pending `WATCH`/`CRISIS` SLA circular (`{ itemIds? }`), broadcasts `policy.approved`. Returns `403` for other roles. |
| `POST` | `/api/v1/pertamina/diversion` | `PERTAMINA`, `ADMIN` | Approves pending cross-terminal bridging dispatch, broadcasts `diversion.approved`. Returns `403` for other roles. |
| `POST` | `/api/v1/pertamina/quota` | `PERTAMINA`, `ADMIN` | Updates crisis quota `{ motorcycle, car, commercial, lockOnWatch? }` via MQTT push, broadcasts `sim.updated`. Returns `403` for other roles. |
| `POST` | `/api/v1/pos/evaluate` | `POS_OPERATOR`, `ADMIN` | Evaluates an Edge-AI ANPR frame (`AnprFrameInputSchema`), appends violation log if blocked, broadcasts `pos.evaluated`. |
| `POST` | `/api/v1/public/report` | `PUBLIC`, `PEMDA`, `ADMIN` | Submits citizen hoax/hoarding report (`CitizenReportInputSchema`), broadcasts `report.submitted`. |
| `GET` | `/api/v1/simulation/compare` | Any | Runs deterministic 14-day comparison (`baseline` vs `v1CrisisLock` vs `v2WatchLock`) + `impactMetrics`. |
| `GET` | `/api/v1/audit-logs.csv` | Any | Exports governance decision log & SLA compliance as RFC-4180 CSV (`text/csv`). |
| `POST` | `/api/v1/demo/reset` | Any | Restores deterministic `crisis` Golden Seed and broadcasts `demo.reset`. |
| `GET` | `/api/v1/events` | Any | Server-Sent Events (`text/event-stream`) broadcasting real-time state updates across open browser tabs. |
