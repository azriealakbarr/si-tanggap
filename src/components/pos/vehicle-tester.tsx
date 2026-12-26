"use client";

import { useState, type FormEvent } from "react";
import { SelectField } from "@/components/ui/select-field";
import { AnprFrameInputSchema, type AnprFrameInput, type VehicleType } from "@/lib/engine/types";
import { LANE_PRESETS, presetCapture, VEHICLE_LABEL, type LaneCapture } from "@/lib/pos/anpr-simulator";

interface CustomFields {
  plateRaw: string;
  vehicleType: VehicleType;
  jerrycanDetected: boolean;
  modifiedTankDetected: boolean;
  officialExemptionLetter: boolean;
  ocrPct: string;
  yoloPct: string;
  litersUsedToday: string;
  requestedLiters: string;
}

const INITIAL_CUSTOM: CustomFields = {
  plateRaw: "P 3318 JH",
  vehicleType: "motorcycle",
  jerrycanDetected: false,
  modifiedTankDetected: false,
  officialExemptionLetter: false,
  ocrPct: "92",
  yoloPct: "90",
  litersUsedToday: "2",
  requestedLiters: "5",
};

const VEHICLES = (["motorcycle", "car", "commercial"] as const).map((value) => ({ value, label: VEHICLE_LABEL[value] }));

const NUMBER_FIELDS = [
  { key: "litersUsedToday", label: "Used today (L)" },
  { key: "requestedLiters", label: "Asked (L)" },
  { key: "ocrPct", label: "Plate confidence (%)", max: 100 },
  { key: "yoloPct", label: "Object confidence (%)", max: 100 },
] as const;

const LOAD_FIELDS = [
  { key: "jerrycanDetected", label: "Jerrycan" },
  { key: "modifiedTankDetected", label: "Modified tank" },
  { key: "officialExemptionLetter", label: "Exemption letter" },
] as const;

/** Field name in the schema -> name the user sees. */
const FIELD_LABEL: Record<string, string> = {
  plateRaw: "Plate",
  ocrConfidence: "Plate confidence",
  yoloConfidence: "Object confidence",
  litersUsedToday: "Used today",
  requestedLiters: "Asked",
};

/** Form state of the custom vehicle; it outlives the tab because uploaded photos use it too. */
export function useCustomVehicle() {
  const [fields, setFields] = useState(INITIAL_CUSTOM);
  const [error, setError] = useState<string | null>(null);

  function parse(): { ok: true; frame: AnprFrameInput } | { ok: false; message: string } {
    const parsed = AnprFrameInputSchema.safeParse({
      plateRaw: fields.plateRaw,
      vehicleType: fields.vehicleType,
      jerrycanDetected: fields.jerrycanDetected,
      modifiedTankDetected: fields.modifiedTankDetected,
      officialExemptionLetter: fields.officialExemptionLetter,
      ocrConfidence: Number(fields.ocrPct) / 100,
      yoloConfidence: Number(fields.yoloPct) / 100,
      litersUsedToday: Number(fields.litersUsedToday),
      requestedLiters: Number(fields.requestedLiters),
    });
    if (parsed.success) {
      setError(null);
      return { ok: true, frame: parsed.data };
    }
    const issue = parsed.error.issues[0];
    const key = String(issue?.path[0] ?? "");
    const message = issue ? `${FIELD_LABEL[key] ?? "Vehicle"}: ${issue.message}` : "Check the vehicle form.";
    setError(message);
    return { ok: false, message: `Try a vehicle. ${message}` };
  }

  return { fields, setFields, error, parse };
}

export function VehicleTester({
  custom: { fields, setFields, error },
  disabled,
  onCapture,
  onCheck,
}: {
  custom: ReturnType<typeof useCustomVehicle>;
  disabled: boolean;
  onCapture: (capture: LaneCapture) => void;
  onCheck: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onCheck();
  }

  return (
    <div className="grid gap-6">
      <div>
        <h3 className="mb-2 font-semibold">Sample vehicles, with limits on</h3>
        <ul className="border-b border-line">
          {LANE_PRESETS.map((preset) => (
            <li key={preset.id} className="border-t border-line">
              <button
                type="button"
                disabled={disabled}
                onClick={() => onCapture(presetCapture(preset))}
                className="flex min-h-12 w-full items-center justify-between gap-4 py-1.5 text-left hover:bg-subtle disabled:opacity-60"
              >
                <span className="min-w-0">
                  {preset.label}, <span className="whitespace-nowrap font-mono text-sm">{preset.frame.plateRaw}</span>
                </span>
                <span className={`shrink-0 font-semibold ${preset.expected === "Blocked" ? "text-crisis-fg" : "text-normal-fg"}`}>
                  {preset.expected}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <form onSubmit={submit} noValidate>
        <h3 className="font-semibold">Your own vehicle</h3>
        <p className="mb-3 text-sm text-muted">An uploaded photo uses this plate and load.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className="grid gap-1.5 text-sm font-semibold">
            Plate
            <input
              className="ctl"
              value={fields.plateRaw}
              maxLength={16}
              onChange={(e) => setFields({ ...fields, plateRaw: e.target.value })}
              required
            />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            Vehicle
            <SelectField
              value={fields.vehicleType}
              onChange={(value) => {
                const next = VEHICLES.find((v) => v.value === value);
                if (next) setFields({ ...fields, vehicleType: next.value });
              }}
              options={VEHICLES}
            />
          </label>
          {NUMBER_FIELDS.map((field) => (
            <label key={field.key} className="grid gap-1.5 text-sm font-semibold">
              {field.label}
              <input
                className="ctl"
                type="number"
                min={0}
                max={"max" in field ? field.max : undefined}
                step={1}
                value={fields[field.key]}
                onChange={(e) => setFields({ ...fields, [field.key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
          <fieldset className="flex flex-wrap gap-x-5">
            <legend className="sr-only">What the camera sees</legend>
            {LOAD_FIELDS.map(({ key, label }) => (
              <label key={key} className="inline-flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-accent"
                  checked={fields[key]}
                  onChange={(e) => setFields({ ...fields, [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </fieldset>
          <button type="submit" className="btn-primary min-h-12" disabled={disabled}>
            Check vehicle
          </button>
        </div>
        {error ? (
          <p className="mt-3 text-sm font-medium text-crisis-fg" role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </div>
  );
}
