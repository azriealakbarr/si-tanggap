export type LegendSwatch = "line" | "dashed" | "area" | "bar" | "dot";

export interface LegendItem {
  id: string;
  label: string;
  color: string;
  swatch: LegendSwatch;
  /** SVG dash pattern for line swatches. */
  dash?: string;
  /** Optional value shown after the label (e.g. a count). */
  detail?: string;
}

export function LegendSwatchIcon({ item }: { item: Pick<LegendItem, "color" | "swatch" | "dash"> }) {
  switch (item.swatch) {
    case "area":
      return (
        <svg viewBox="0 0 28 12" className="h-3 w-7 shrink-0" aria-hidden="true">
          <rect x={0} y={4} width={28} height={8} fill="var(--accent-soft)" />
          <line x1={0} x2={28} y1={4} y2={4} stroke={item.color} strokeWidth={2.5} />
        </svg>
      );
    case "bar":
      return <span className="inline-block h-3 w-5 shrink-0 rounded-[3px]" style={{ backgroundColor: item.color }} aria-hidden="true" />;
    case "dot":
      return (
        <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0" aria-hidden="true">
          <circle cx={6} cy={6} r={5} fill={item.color} />
        </svg>
      );
    case "dashed":
    case "line":
      return (
        <svg viewBox="0 0 28 8" className="h-2 w-7 shrink-0" aria-hidden="true">
          <line
            x1={0}
            x2={28}
            y1={4}
            y2={4}
            stroke={item.color}
            strokeWidth={2.5}
            strokeDasharray={item.swatch === "dashed" ? (item.dash ?? "6 4") : item.dash}
          />
        </svg>
      );
  }
}

/**
 * Explicit color-coded legend placed above a chart. With `toggles`, each entry becomes
 * a pressed/unpressed button that shows or hides its series in the chart it controls.
 */
export function ChartLegend({
  label,
  items,
  toggles,
}: {
  label: string;
  items: readonly LegendItem[];
  toggles?: {
    visible: ReadonlySet<string>;
    onToggle: (id: string) => void;
    controls: string;
  };
}) {
  if (toggles) {
    return (
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {items.map((item) => {
          const on = toggles.visible.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={on}
              aria-controls={toggles.controls}
              onClick={() => toggles.onToggle(item.id)}
              className={`legend-toggle ${on ? "" : "legend-toggle-off"}`}
            >
              <LegendSwatchIcon item={item} />
              <span>{item.label}</span>
              <span className="sr-only">{on ? " (shown)" : " (hidden)"}</span>
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs" aria-label={label}>
      {items.map((item) => (
        <li key={item.id} className="inline-flex items-center gap-2">
          <LegendSwatchIcon item={item} />
          <span className="font-medium text-ink">{item.label}</span>
          {item.detail ? <span className="text-muted tabular-nums">{item.detail}</span> : null}
        </li>
      ))}
    </ul>
  );
}
