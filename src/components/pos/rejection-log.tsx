import { BLOCK_REASON_LABEL } from "@/lib/engine/anpr-presets";
import type { BlockReason } from "@/lib/engine/types";

export interface Rejection {
  id: string;
  time: string;
  plate: string;
  token: string | null;
  reason: BlockReason;
  tries: number;
  synced: boolean;
}

export function RejectionLog({ rows, stationName }: { rows: readonly Rejection[]; stationName: string }) {
  if (rows.length === 0) return <p className="text-muted">No vehicle rejected at {stationName} today.</p>;
  return (
    <>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Plate</th>
            <th scope="col">Reason</th>
            <th scope="col">Tries</th>
            <th scope="col">Time</th>
            <th scope="col">Sent</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td data-label="Plate" className="font-mono text-sm">
                <span>
                  <span className="block whitespace-nowrap">{row.plate}</span>
                  {row.token ? <span className="block text-muted">{row.token}</span> : null}
                </span>
              </td>
              <td data-label="Reason">{BLOCK_REASON_LABEL[row.reason]}</td>
              <td data-label="Tries">{row.tries}</td>
              <td data-label="Time" className="whitespace-nowrap text-muted">
                {row.time}
              </td>
              <td data-label="Sent" className={row.synced ? "text-muted" : "font-semibold text-watch-fg"}>
                {row.synced ? "Synced" : "Waiting"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-sm text-muted">Plates are masked under UU PDP Law No. 27/2022.</p>
    </>
  );
}
