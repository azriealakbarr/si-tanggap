import type { ReactNode } from "react";

interface BarValue {
  seriesId: string;
  color: string;
  value: number;
  /** Axis maximum for this series (series may use different units). */
  max: number;
  /** Inline numeric label rendered beside the bar. */
  display: string;
}

interface BarGroup {
  id: string;
  label: string;
  meta?: ReactNode;
  bars: readonly BarValue[];
}

/**
 * Grouped horizontal bar chart drawn with CSS. Each group is a pressed/unpressed
 * button (44px+ target) that drives the chart readout through `aria-controls`.
 */
export function GroupedBarChart({
  label,
  groups,
  selected,
  onSelect,
  controls,
}: {
  label: string;
  groups: readonly BarGroup[];
  selected: string;
  onSelect: (id: string) => void;
  controls: string;
}) {
  return (
    <div role="group" aria-label={label} className="grid gap-2">
      {groups.map((group) => {
        const isSelected = group.id === selected;
        return (
          <button
            key={group.id}
            type="button"
            aria-pressed={isSelected}
            aria-controls={controls}
            onClick={() => onSelect(group.id)}
            className={`bar-group ${isSelected ? "bar-group-selected" : ""}`}
          >
            <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <span className="text-sm font-semibold">{group.label}</span>
              {group.meta}
            </span>
            <span className="mt-2 grid gap-1.5">
              {group.bars.map((bar) => {
                const pct = bar.max > 0 ? Math.min(100, (bar.value / bar.max) * 100) : 0;
                return (
                  <span key={bar.seriesId} className="flex items-center gap-2">
                    <span className="bar-track">
                      <span
                        className="bar-fill"
                        style={{ width: `${pct.toFixed(2)}%`, backgroundColor: bar.color }}
                      />
                    </span>
                    <span className="w-28 shrink-0 text-right font-mono text-xs tabular-nums sm:w-32">
                      {bar.display}
                    </span>
                  </span>
                );
              })}
            </span>
          </button>
        );
      })}
    </div>
  );
}
