import type { SimLogEntry, SimulationState } from "@/lib/engine/types";
import { formatSimClock } from "@/lib/telemetry/format";

const MAX_ROWS = 12;

const CHANNEL_LABEL: Record<SimLogEntry["kind"], string> = {
  status: "Status",
  sla: "Deadline",
  policy: "Letter",
  supply: "Supply",
  pos: "Pumps",
  info: "Bulletin",
  report: "Citizen report",
  clarify: "Clarification",
};

/** Append-only governance timeline, newest first. */
export function DecisionLog({ sim }: { sim: SimulationState }) {
  const entries = sim.log.slice(-MAX_ROWS).reverse();
  if (entries.length === 0) return <p className="text-muted">No decision recorded yet.</p>;
  return (
    <>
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
              <td data-label="Time" className="whitespace-nowrap font-semibold">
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
      {sim.log.length > entries.length ? (
        <p className="mt-4 text-sm text-muted">
          Latest {entries.length} of {sim.log.length}. The audit CSV holds them all.
        </p>
      ) : null}
    </>
  );
}
