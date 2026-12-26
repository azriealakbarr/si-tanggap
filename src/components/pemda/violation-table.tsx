import { BLOCK_REASON_LABEL } from "@/lib/engine/anpr-presets";
import type { SimulationState, SpeculatorRecord } from "@/lib/engine/types";
import type { AnprEventRecord } from "@/lib/ledger";
import { formatSimClock } from "@/lib/telemetry/format";

const MAX_ROWS = 10;

const REASON_LABEL: Record<SpeculatorRecord["reason"], string> = {
  "jerrycan-detected": "Jerrycan",
  "modified-tank-detected": "Modified tank",
  "daily-quota-exhausted": "Daily limit used up",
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
    <>
      <p className="mb-2 text-muted">
        {rows.length + live.length} flagged plates, {Math.round(sim.totals.rejectedToday)} blocked tries today
      </p>
      {shown.length === 0 && live.length === 0 ? (
        <p>
          {sim.crisisMode.active
            ? "No blocked try since the daily reset."
            : "No blocked plate today. The pump lock is on standby."}
        </p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Plate</th>
              <th scope="col">Token</th>
              <th scope="col">Station</th>
              <th scope="col">Reason</th>
              <th scope="col" className="num">
                Tries
              </th>
            </tr>
          </thead>
          <tbody>
            {live.map((event) => (
              <tr key={event.id}>
                <td data-label="Plate" className="font-mono text-[13px]">
                  {event.plateMasked ?? "Unreadable"}
                </td>
                <td data-label="Token" className="font-mono text-[13px] text-muted">
                  {event.plateToken ?? "Not issued"}
                </td>
                <td data-label="Station">
                  {event.station}, pump {event.pump}
                </td>
                <td data-label="Reason">
                  {BLOCK_REASON_LABEL[event.reason]}, live {formatSimClock(event.simHour)}
                </td>
                <td data-label="Tries" className="num tabular-nums">
                  1
                </td>
              </tr>
            ))}
            {shown.map(({ record, token, index }) => (
              <tr key={index}>
                <td data-label="Plate" className="font-mono text-[13px]">
                  {record.plateMasked}
                </td>
                <td data-label="Token" className="font-mono text-[13px] text-muted">
                  {token}
                </td>
                <td data-label="Station">{sim.spbu[record.spbuId]?.name ?? "Unknown SPBU"}</td>
                <td data-label="Reason">{REASON_LABEL[record.reason]}</td>
                <td data-label="Tries" className="num tabular-nums">
                  {record.countToday}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="mt-4 text-sm text-muted">
        {rows.length > shown.length ? `Showing the top ${shown.length}. ` : ""}Salted SHA-256 tokens, UU PDP Law No. 27/2022.
      </p>
    </>
  );
}
