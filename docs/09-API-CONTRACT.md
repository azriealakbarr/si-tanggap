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

## Implementation Notes (T4)
- **Role resolution:** `X-Demo-Role` header, then `sitanggap_role` cookie, then `PUBLIC`. Unknown values are ignored. Denied attempts are written to the audit log with outcome `denied`.
- **Error codes:** `400 INVALID_JSON`, `400 VALIDATION_ERROR` (unknown fields are rejected), `403 FORBIDDEN_ROLE`, `409 NO_PENDING_POLICY`, `409 NO_PENDING_DIVERSION`, `413 PAYLOAD_TOO_LARGE` (bodies over 16 KiB).
- **JSON numbers:** non-finite engine values (for example `r` with no consumption) serialize as `null`; `everEmpty` serializes as a sorted array.
- **`GET /api/v1/state`:** `{ revision, dataLabel, snapshot, metrics, stockOutlook, slaCompliance, pending: { policy, recommendations, diversion }, anprEvents }`. `revision` increases on every applied mutation, including reset.
- **`POST /api/v1/pos/evaluate`:** raw plates are never persisted or broadcast. Stored ANPR events keep only the masked plate (`P 6*** RW`) and the salted SHA-256 token.
- **CSV columns:** `record_type,ref,sim_hour,role,action,outcome,detail,recorded_at` with CRLF line endings. Rows are `audit` entries, one `sla` row per SLA record (`on-time`, `late`, `breached`, `superseded`, `pending`), and one `sla_summary` row. Fields starting with `=`, `+`, `-`, `@`, tab or CR are prefixed with `'`.
- **SSE:** each message is `id: <n>`, `event: <type>`, `data: <json>`. Payloads carry `revision` so tabs can refetch `/api/v1/state`. A `: heartbeat` comment is sent every 15 s.
- **Persistence:** `SITANGGAP_STATE_PATH` (default `.sitanggap-state.json`) is written atomically (temp file + rename). A corrupt file is moved to `<path>.corrupt` and the `crisis` seed is restored. `SITANGGAP_DATA_MODE=memory` (set by Vitest) keeps state in memory only. Reset clears the audit log and records a single `demo.reset` entry.

## Client Integration Notes (T5)
- **`GET /api/v1/state?encoding=tagged`:** same store state, but the body is encoded with the lossless codec in `src/lib/state-codec.ts` (`Infinity` as `{ "$num": "Infinity" }`, `Set` as `{ "$set": [...] }`) and `data` carries only `{ revision, dataLabel, snapshot, anprEvents }`. The client store decodes it and recomputes metrics with the same engine. Without the query the plain JSON view above is unchanged.
- **Shared command core:** route handlers and the offline `mock` store both call `src/lib/ledger.ts`; the role table lives in `src/lib/access.ts`. `POST /api/v1/pertamina/quota` applies `lockOnWatch` through the engine toggle `setLockOnWatch` (logs the policy push and engages the lock immediately when the region is already in `WATCH`).
- **Role per desk:** the store sends `X-Demo-Role` on every mutation (header wins over the cookie): the role of the open desk, or `ADMIN` for the sandbox controls (`/scene`, `/step`), which belong to no desk. The UI has no role picker; `POST /api/v1/session/role` remains for API clients.
- **SSE consumption:** the store listens to all six event types, refetches state when the payload `revision` differs from its own, and refetches on every (re)connect. Each open tab holds one stream; HTTP/1.1 browsers allow 6 connections per host.

## Hosting Notes (Vercel)
- On Vercel (`VERCEL=1`) the default state file is `<os.tmpdir()>/sitanggap-state.json`, because the project directory is read-only. If the file cannot be written at all, the repository keeps serving from memory instead of answering `500`.
- Serverless state is per function instance and resets on cold start. SSE events only reach tabs connected to the same instance, so live multi-tab sync on Vercel is best effort. For a reliable live demo, run `npm start` on one machine, or add shared storage (for example Upstash Redis) as a follow-up.
