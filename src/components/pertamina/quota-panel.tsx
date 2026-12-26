"use client";

import { useState, type FormEvent } from "react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { QuotaConfigSchema, type QuotaConfig, type VehicleType } from "@/lib/engine/types";
import { formatSimClock } from "@/lib/telemetry/format";

/** Topic returned by POST /api/v1/pertamina/quota. */
const FIELDS: { key: VehicleType; label: string }[] = [
  { key: "motorcycle", label: "Motorcycle" },
  { key: "car", label: "Car" },
  { key: "commercial", label: "Commercial" },
];

type Draft = Record<VehicleType, string>;

function toDraft(quota: QuotaConfig): Draft {
  return {
    motorcycle: String(quota.motorcycle),
    car: String(quota.car),
    commercial: String(quota.commercial),
  };
}

function QuotaForm({ quota, stations }: { quota: QuotaConfig; stations: number }) {
  const { commands, pending } = useWorkspace();
  const busy = pending === "quota.update";
  const [draft, setDraft] = useState<Draft>(() => toDraft(quota));
  const [errors, setErrors] = useState<Partial<Record<VehicleType, string>>>({});

  const dirty = FIELDS.some(({ key }) => draft[key] !== String(quota[key]));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = QuotaConfigSchema.safeParse({
      motorcycle: Number(draft.motorcycle),
      car: Number(draft.car),
      commercial: Number(draft.commercial),
    });
    if (!parsed.success) {
      const next: Partial<Record<VehicleType, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "motorcycle" || key === "car" || key === "commercial") {
          next[key] = "Whole litres from 1 to 200";
        }
      }
      setErrors(next);
      return;
    }
    setErrors({});
    void commands.updateQuota(parsed.data);
  }

  return (
    <form onSubmit={submit} noValidate className="grid items-end gap-3.5 md:grid-cols-[minmax(0,3fr)_auto]">
      <fieldset disabled={busy} className="grid items-start gap-3.5 sm:grid-cols-3">
        <legend className="sr-only">Litres per plate per day</legend>
        {FIELDS.map(({ key, label }) => {
          const id = `quota-${key}`;
          const error = errors[key];
          return (
            <div key={key} className="grid min-w-0 gap-1.5">
              <label htmlFor={id} className="text-sm font-semibold">
                {label}
              </label>
              <span className="relative">
                <input
                  id={id}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={200}
                  step={1}
                  value={draft[key]}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${id}-unit ${id}-error` : `${id}-unit`}
                  onChange={(event) => setDraft((prev) => ({ ...prev, [key]: event.target.value }))}
                  className="ctl min-h-12 pr-16 text-base! font-semibold"
                />
                <span
                  id={`${id}-unit`}
                  className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-muted"
                >
                  L a day
                </span>
              </span>
              {error ? (
                <p id={`${id}-error`} className="text-sm font-medium text-crisis-fg">
                  {error}
                </p>
              ) : null}
            </div>
          );
        })}
      </fieldset>
      <button type="submit" disabled={busy || !dirty} aria-busy={busy} className="btn-primary min-h-12">
        {busy ? "Sending" : `Send to ${stations} stations`}
      </button>
    </form>
  );
}

export function QuotaPanel() {
  const { sim, commands, pending } = useWorkspace();
  const quota = sim.crisisMode.quota;
  const lockOnWatch = sim.cfg.lockOnWatch;
  const lastPush = [...sim.log].reverse().find((entry) => entry.text.startsWith("Daily limits sent"));
  const formKey = `${sim.scene ?? "seed"}-${quota.motorcycle}-${quota.car}-${quota.commercial}`;

  return (
    <section aria-labelledby="quota-panel-title" className="ws-sheet ws-sheet-pad flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="quota-panel-title" className="ws-sheet-title">
          Daily limit per plate
        </h2>
        <span className={`tag ${sim.crisisMode.active ? "bg-crisis-bg text-crisis-fg" : "bg-subtle text-muted"}`}>
          {sim.crisisMode.active ? `Limits on, ${sim.crisisMode.triggerTier?.toLowerCase()}` : "Limits off"}
        </span>
      </div>
      <div>
        <QuotaForm key={formKey} quota={quota} stations={sim.spbu.length} />
        <p className="mt-3 text-sm text-muted">
          {lastPush ? `Last sent ${formatSimClock(lastPush.t)}` : "Default limits"}.
        </p>
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
        <p className="min-w-0">
          <span id="lock-on-watch-label" className="font-semibold">
            Start limits earlier, at Watch
          </span>{" "}
          <span id="lock-on-watch-detail" className="text-sm text-muted">
            {lockOnWatch ? "On. Pumps limit litres from Watch." : "Off. Pumps limit litres at Crisis only."}
          </span>
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={lockOnWatch}
          aria-labelledby="lock-on-watch-label"
          aria-describedby="lock-on-watch-detail"
          disabled={pending === "quota.update"}
          onClick={() => void commands.updateQuota(quota, !lockOnWatch)}
          className="group relative inline-flex h-11 w-[4.25rem] shrink-0 items-center rounded-full border border-line-strong bg-surface px-1 aria-checked:border-accent aria-checked:bg-accent disabled:cursor-not-allowed disabled:opacity-60 md:h-9"
        >
          <span
            aria-hidden="true"
            className="h-7 w-7 rounded-full bg-muted transition-transform group-aria-checked:bg-on-accent group-aria-checked:translate-x-[1.75rem]"
          />
        </button>
      </div>
    </section>
  );
}
