import type { SimLogEntry, SimulationState } from "@/lib/engine/types";
import { formatSimClock } from "@/lib/telemetry/format";

const MAX_ROWS = 12;

const CHANNEL_LABEL: Record<SimLogEntry["kind"], string> = {
  status: "EWS status",
  sla: "SLA",
  policy: "Circular",
  supply: "Supply",
  pos: "Edge-AI POS",
  info: "Bulletin",
  report: "Citizen report",
  clarify: "Clarification",
};

/** Append-only governance timeline, newest first. */
export function DecisionLog({ sim }: { sim: SimulationState }) {
  const entries = sim.log.slice(-MAX_ROWS).reverse();
  return (
    <section aria-labelledby="decision-log-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="decision-log-title" className="ws-sheet-title">
          Governance Decision Log
        </h2>
        <p className="text-xs text-muted">Latest {entries.length} of {sim.log.length} entries</p>
      </div>
      {entries.length === 0 ? (
        <p className="ws-sheet-body text-sm text-muted">No governance events recorded yet.</p>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Channel</th>
              <th scope="col">Entry</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry, i) => (
              <tr key={`${entry.t}-${sim.log.length - i}`}>
                <td data-label="Time" className="whitespace-nowrap font-mono text-[13px]">
                  {formatSimClock(entry.t)}
                </td>
                <td data-label="Channel" className="whitespace-nowrap text-muted">
                  {CHANNEL_LABEL[entry.kind]}
                </td>
                <td data-label="Entry">{entry.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
