import { StockClassBadge } from "@/components/workspace/stock-class";
import { buildTerminalBars } from "@/lib/charts/terminals";
import { isDisrupted } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import { formatKL } from "@/lib/telemetry/format";

const BRIDGING_ROAD: Record<string, string> = {
  malang: "Through Lumajang",
  surabaya: "Through Probolinggo, Lumajang",
};

/** The three terminals in one table; the bar shows how many days each one lasts. */
export function TerminalReserve({ sim }: { sim: SimulationState }) {
  const { rows, maxDays } = buildTerminalBars(sim);
  const { crisis, low } = sim.cfg.terminalDays;
  const primaryRoad = isDisrupted(sim) ? "Northern detour, Gumitir closed" : "Over Mount Gumitir";
  return (
    <section aria-labelledby="terminal-reserve-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="terminal-reserve-title" className="ws-sheet-title">
          Where fuel can come from
        </h2>
        <p className="text-sm text-muted">
          Critical under {crisis} days (red line). Watch under {low} days.
        </p>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Terminal and road</th>
            <th scope="col">Drive</th>
            <th scope="col">Stock</th>
            <th scope="col">Lasts</th>
            <th scope="col">Stock change</th>
            <th scope="col">Sending now</th>
            <th scope="col">Can still add</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const terminal = sim.terminals.find((t) => t.id === row.id);
            const source = sim.sources.find((s) => s.id === row.id && s.active);
            const base = sim.cfg.terminals.find((t) => t.id === row.id);
            const leadHours = source?.leadHours ?? base?.leadHours ?? sim.cfg.supply.leadNormalHours;
            return (
              <tr key={row.id}>
                <th scope="row" data-label="Terminal and road">
                  <span>
                    <span className="block text-base font-semibold">{row.name}</span>
                    <span className="block text-sm font-normal text-muted">
                      {row.primary ? primaryRoad : BRIDGING_ROAD[row.id]}
                    </span>
                  </span>
                </th>
                <td data-label="Drive" className="font-semibold">
                  {leadHours} h
                </td>
                <td data-label="Stock">{formatKL(terminal?.stockKL ?? 0)}</td>
                <td data-label="Lasts">
                  <span className="block w-40 md:w-28 xl:w-50">
                    <span className="relative block h-2.5 bg-subtle" aria-hidden="true">
                      <span
                        className={`absolute inset-y-0 left-0 ${row.primary ? "bg-accent" : "bg-muted"}`}
                        style={{ width: `${(row.enduranceDays / maxDays) * 100}%` }}
                      />
                      <span
                        className="absolute -inset-y-1 w-0.5 bg-crisis-fg"
                        style={{ left: `${(crisis / maxDays) * 100}%` }}
                      />
                    </span>
                    <span className="mt-1.5 block font-semibold">{row.enduranceDays.toFixed(2)} days</span>
                  </span>
                </td>
                <td data-label="Stock change">{formatKL(terminal?.netKLday ?? 0)} a day</td>
                <td data-label="Sending now" className="font-semibold">
                  {formatKL(row.dispatchKLday)} a day
                </td>
                <td data-label="Can still add" className="font-semibold text-normal-fg">
                  {row.primary ? "Regular supply" : `${formatKL(row.reserveKLday)} a day`}
                </td>
                <td data-label="Status">
                  <StockClassBadge klass={row.klass} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
