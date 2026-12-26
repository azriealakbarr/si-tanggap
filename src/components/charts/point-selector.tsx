"use client";

import { useRef, type KeyboardEvent } from "react";

interface PointOption<T extends string | number> {
  value: T;
  label: string;
  /** Accessible name when the visible label is terse (e.g. "Day 3"). */
  ariaLabel?: string;
}

/**
 * Keyboard-focusable data point selector paired with a chart. Each option is a
 * 44px pressed/unpressed button controlling the chart readout (`aria-controls`).
 * Arrow keys, Home and End move between points.
 */
export function PointSelector<T extends string | number>({
  label,
  options,
  value,
  onChange,
  controls,
}: {
  label: string;
  options: readonly PointOption<T>[];
  value: T;
  onChange: (value: T) => void;
  controls: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: options.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = (next + options.length) % options.length;
    const option = options[target];
    if (!option) return;
    onChange(option.value);
    refs.current[target]?.focus();
  }

  return (
    <div role="group" aria-label={label} className="seg">
      {options.map((option, index) => (
        <button
          key={String(option.value)}
          ref={(node) => {
            refs.current[index] = node;
          }}
          type="button"
          className="seg-btn tabular-nums"
          aria-pressed={option.value === value}
          aria-controls={controls}
          aria-label={option.ariaLabel}
          onClick={() => onChange(option.value)}
          onKeyDown={(event) => onKeyDown(event, index)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
