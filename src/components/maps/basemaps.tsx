export type BasemapId = "street" | "terrain" | "satellite";

const OPTIONS: readonly { id: BasemapId; label: string }[] = [
  { id: "street", label: "Street" },
  { id: "terrain", label: "Terrain" },
  { id: "satellite", label: "Satellite" },
];

/** Street / Terrain / Satellite segmented basemap control (44px targets). */
export function BasemapSwitcher({
  value,
  onChange,
  controls,
}: {
  value: BasemapId;
  onChange: (id: BasemapId) => void;
  controls: string;
}) {
  return (
    <div className="seg" role="group" aria-label="Basemap">
      {OPTIONS.map((option) => (
        <button
          key={option.id}
          type="button"
          className="seg-btn"
          aria-pressed={option.id === value}
          aria-controls={controls}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function OfflineBasemapNote({ offline }: { offline: boolean }) {
  if (!offline) return null;
  return (
    <p className="text-xs text-muted" role="status">
      Tile server unreachable: offline grid basemap active, road geometry from the East Java arterial fallback.
    </p>
  );
}
