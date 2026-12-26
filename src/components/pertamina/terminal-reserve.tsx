import { StockClassBadge } from "@/components/workspace/stock-class";
import { enduranceClass } from "@/lib/charts/terminals";
import { isDisrupted } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";
import { formatKL } from "@/lib/telemetry/format";
import { TerminalEnduranceChart } from "./terminal-endurance-chart";

const FLOW = { width: 720, height: 250, nodeW: 190, nodeH: 58, sinkX: 520 };

interface TerminalRow {
  id: string;
  name: string;
  stockKL: number;
  days: number;
  netKLday: number;
  flowKLday: number;
  spareKLday: number | null;
  leadHours: number;
  corridor: string;
  state: "active" | "standby" | "disrupted";
}

function terminalRows(sim: SimulationState): TerminalRow[] {
  const disrupted = isDisrupted(sim);
  return sim.terminals.map((terminal) => {
    const base = sim.cfg.terminals.find((t) => t.id === terminal.id);
    const source = sim.sources.find((s) => s.id === terminal.id && s.active);
    const primary = base?.primary === true;
    return {
      id: terminal.id,
      name: terminal.name,
      stockKL: terminal.stockKL,
      days: terminal.days,
      netKLday: terminal.netKLday,
      flowKLday: (source?.rateKLh ?? 0) * 24,
      spareKLday: base?.spareKLday ?? null,
      leadHours: source?.leadHours ?? base?.leadHours ?? sim.cfg.supply.leadNormalHours,
      corridor: primary
        ? disrupted
          ? "Northern detour (Gumitir disrupted)"
          : "Mount Gumitir"
        : terminal.id === "malang"
          ? "Lumajang"
          : "Probolinggo, Lumajang",
      state: primary ? (disrupted ? "disrupted" : "active") : source ? "active" : "standby",
    };
  });
}

function FlowDiagram({ rows, demandKLday }: { rows: TerminalRow[]; demandKLday: number }) {
  const maxFlow = Math.max(...rows.map((r) => r.flowKLday), 1);
  const gapY = (FLOW.height - rows.length * FLOW.nodeH) / (rows.length + 1);
  const sinkY = FLOW.height / 2;
  const sinkH = 96;
  const description = rows
    .map((r) => `${r.name} ${Math.round(r.flowKLday)} kL/day (${r.state})`)
    .join(", ");

  return (
    <svg
      viewBox={`0 0 ${FLOW.width} ${FLOW.height}`}
      className="mx-auto h-auto w-full max-w-3xl"
      role="img"
      aria-label={`Corridor flow into Jember: ${description}. Regional demand ${Math.round(demandKLday)} kL/day.`}
    >
      {rows.map((row, i) => {
        const y = gapY + i * (FLOW.nodeH + gapY);
        const cy = y + FLOW.nodeH / 2;
        const x1 = FLOW.nodeW;
        const x2 = FLOW.sinkX;
        const ty = sinkY - sinkH / 2 + ((i + 1) * sinkH) / (rows.length + 1);
        const width = row.flowKLday > 0 ? 2 + (row.flowKLday / maxFlow) * 14 : 1.5;
        const stroke =
          row.state === "disrupted"
            ? "var(--status-watch-fg)"
            : row.state === "active"
              ? "var(--accent-primary)"
              : "var(--border-strong)";
        const mid = (x1 + x2) / 2;
        return (
          <g key={row.id}>
            <path
              d={`M${x1} ${cy} C${mid} ${cy}, ${mid} ${ty}, ${x2} ${ty}`}
              fill="none"
              stroke={stroke}
              strokeWidth={width}
              strokeDasharray={row.state === "standby" ? "6 5" : undefined}
              strokeLinecap="round"
            />
            <text x={mid} y={(cy + ty) / 2 - 10} fontSize={12} textAnchor="middle" fill="var(--text-muted)">
              {row.flowKLday > 0 ? `${Math.round(row.flowKLday)} kL/day · ${row.leadHours} h` : `standby · ${row.leadHours} h`}
            </text>
            <rect x={0} y={y} width={FLOW.nodeW} height={FLOW.nodeH} rx={10} fill="var(--bg-subtle)" />
            <text x={12} y={y + 23} fontSize={13} fontWeight={600} fill="var(--text-primary)">
              {row.name}
            </text>
            <text x={12} y={y + 42} fontSize={12} fill="var(--text-muted)">
              {formatKL(row.stockKL)} · {row.days.toFixed(1)} days
            </text>
          </g>
        );
      })}
      <rect
        x={FLOW.sinkX}
        y={sinkY - sinkH / 2}
        width={FLOW.width - FLOW.sinkX}
        height={sinkH}
        rx={12}
        fill="var(--accent-soft)"
      />
      <text x={FLOW.sinkX + 16} y={sinkY - 12} fontSize={14} fontWeight={600} fill="var(--accent-on-soft)">
        Jember 41 SPBUs
      </text>
      <text x={FLOW.sinkX + 16} y={sinkY + 8} fontSize={12} fill="var(--accent-on-soft)">
        Demand {Math.round(demandKLday)} kL/day
      </text>
      <text x={FLOW.sinkX + 16} y={sinkY + 26} fontSize={12} fill="var(--accent-on-soft)">
        via Jember city hub
      </text>
    </svg>
  );
}

export function TerminalReserve({ sim, demandKLday }: { sim: SimulationState; demandKLday: number }) {
  const rows = terminalRows(sim);
  const thresholds = sim.cfg.terminalDays;
  return (
    <section aria-labelledby="terminal-reserve-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="terminal-reserve-title" className="ws-sheet-title">
          3-Terminal Reserve & Endurance
        </h2>
        <p className="text-xs text-muted">
          Critical &lt; {thresholds.crisis} days · Watch &lt; {thresholds.low} days
        </p>
      </div>
      <div className="ws-sheet-body">
        <TerminalEnduranceChart sim={sim} />
      </div>
      <div className="ws-sheet-body border-t border-line">
        <FlowDiagram rows={rows} demandKLday={demandKLday} />
      </div>
      <table className="data-table border-t border-line">
        <thead>
          <tr>
            <th scope="col">Terminal</th>
            <th scope="col" className="num">
              Stock
            </th>
            <th scope="col" className="num">
              Endurance
            </th>
            <th scope="col" className="num">
              Net flow
            </th>
            <th scope="col" className="num">
              To Jember
            </th>
            <th scope="col" className="num">
              Bridging reserve
            </th>
            <th scope="col">Corridor</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row" data-label="Terminal">
                {row.name}
              </th>
              <td data-label="Stock" className="num tabular-nums">
                {formatKL(row.stockKL)}
              </td>
              <td data-label="Endurance" className="num tabular-nums">
                {row.days.toFixed(2)} days
              </td>
              <td data-label="Net flow" className="num tabular-nums">
                {row.netKLday >= 0 ? "+" : ""}
                {Math.round(row.netKLday)} kL/day
              </td>
              <td data-label="To Jember" className="num tabular-nums">
                {Math.round(row.flowKLday)} kL/day
              </td>
              <td data-label="Bridging reserve" className="num tabular-nums">
                {row.spareKLday === null ? "Primary" : `${row.spareKLday} kL/day`}
              </td>
              <td data-label="Corridor">
                {row.corridor} · {row.leadHours} h
              </td>
              <td data-label="Status">
                <StockClassBadge klass={enduranceClass(row.days, thresholds)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
