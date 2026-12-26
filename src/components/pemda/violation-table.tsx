import { BLOCK_REASON_LABEL } from "@/lib/engine/anpr-presets";
import type { SimulationState, SpeculatorRecord } from "@/lib/engine/types";
import type { AnprEventRecord } from "@/lib/ledger";
import { formatSimClock } from "@/lib/telemetry/format";

const MAX_ROWS = 10;

const REASON_LABEL: Record<SpeculatorRecord["reason"], string> = {
  "jerrycan-detected": "Jerrycan detected (YOLO)",
  "modified-tank-detected": "Modified tank (YOLO)",
  "daily-quota-exhausted": "Daily quota exhausted",
};

/** Edge-AI speculator log: masked plates with UU PDP pseudonym tokens. */
export function ViolationTable({
  sim,
  tokens,
  anprEvents,
}: {
  sim: SimulationState;
  tokens: readonly string[];
  /** Live Edge-AI POS verdicts synced via MQTT (POST /api/v1/pos/evaluate). */
  anprEvents: readonly AnprEventRecord[];
}) {
  const live = anprEvents.filter((event) => !event.allowed).reverse().slice(0, MAX_ROWS);
  const rows = sim.speculators
    .map((record, index) => ({ record, token: tokens[index] ?? "plt_pending", index }))
    .filter(({ record }) => record.countToday > 0)
    .sort((a, b) => b.record.countToday - a.record.countToday || a.index - b.index);
  const shown = rows.slice(0, MAX_ROWS);

  return (
    <section aria-labelledby="violations-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="violations-title" className="ws-sheet-title">
          Edge-AI Speculator Violations
        </h2>
        <p className="text-xs text-muted">
          {rows.length + live.length} flagged plates · {Math.round(sim.totals.rejectedToday)} blocked attempts today
        </p>
      </div>
      {shown.length === 0 && live.length === 0 ? (
        <p className="ws-sheet-body text-sm text-muted">
          {sim.crisisMode.active
            ? "No blocked attempts recorded since the daily reset."
            : "No violations today. Edge-AI ANPR lock on standby."}
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Masked plate</th>
              <th scope="col">UU PDP token</th>
              <th scope="col">Station</th>
              <th scope="col">Detection</th>
              <th scope="col" className="num">
                Attempts
              </th>
            </tr>
          </thead>
          <tbody>
            {live.map((event) => (
              <tr key={event.id}>
                <td data-label="Masked plate" className="font-mono text-[13px]">
                  {event.plateMasked ?? "Unreadable"}
                </td>
                <td data-label="UU PDP token" className="font-mono text-[13px] text-muted">
                  {event.plateToken ?? "Not issued"}
                </td>
                <td data-label="Station">
                  {event.station} · Pump {event.pump}
                </td>
                <td data-label="Detection">
                  {BLOCK_REASON_LABEL[event.reason]} · live {formatSimClock(event.simHour)}
                </td>
                <td data-label="Attempts" className="num tabular-nums">
                  1
                </td>
              </tr>
            ))}
            {shown.map(({ record, token, index }) => (
              <tr key={index}>
                <td data-label="Masked plate" className="font-mono text-[13px]">
                  {record.plateMasked}
                </td>
                <td data-label="UU PDP token" className="font-mono text-[13px] text-muted">
                  {token}
                </td>
                <td data-label="Station">{sim.spbu[record.spbuId]?.name ?? "Unknown SPBU"}</td>
                <td data-label="Detection">{REASON_LABEL[record.reason]}</td>
                <td data-label="Attempts" className="num tabular-nums">
                  {record.countToday}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="ws-sheet-footer">
        Plates pseudonymized with salted SHA-256 under UU PDP Law No. 27/2022. Simulated Telemetry Sandbox.
      </p>
    </section>
  );
}
