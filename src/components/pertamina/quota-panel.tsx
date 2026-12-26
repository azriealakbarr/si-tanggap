"use client";

import { Lock, Radio, Unlock } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { canRunCommand, type DemoRole } from "@/components/shell/workspaces";
import { RoleGuardNotice } from "@/components/workspace/role-guard-notice";
import { setCrisisQuota, setLockOnWatch } from "@/lib/engine/sim";
import { QuotaConfigSchema, type QuotaConfig, type VehicleType } from "@/lib/engine/types";
import { formatSimClock } from "@/lib/telemetry/format";

const QUOTA_ROLES: readonly DemoRole[] = ["PERTAMINA"];
const MQTT_TOPIC = "sitanggap/jember/pos/quota";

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

function QuotaForm({ quota, allowed }: { quota: QuotaConfig; allowed: boolean }) {
  const { mutate } = useWorkspace();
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
    mutate((s) => {
      setCrisisQuota(s, parsed.data);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <fieldset disabled={!allowed} className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-semibold">Daily caps per plate</legend>
        {FIELDS.map(({ key, label }) => {
          const id = `quota-${key}`;
          const error = errors[key];
          return (
            <div key={key} className="flex flex-col gap-1">
              <label htmlFor={id} className="text-xs font-medium text-muted">
                {label} (L/day)
              </label>
              <input
                id={id}
                type="number"
                inputMode="numeric"
                min={1}
                max={200}
                step={1}
                value={draft[key]}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                onChange={(event) => setDraft((prev) => ({ ...prev, [key]: event.target.value }))}
                className="h-11 rounded-sm border border-line-strong bg-surface px-3 text-sm tabular-nums text-ink disabled:cursor-not-allowed disabled:bg-subtle md:h-10"
              />
              {error ? (
                <p id={`${id}-error`} className="text-xs font-medium text-crisis-fg">
                  {error}
                </p>
              ) : null}
            </div>
          );
        })}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={!allowed || !dirty}
          className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Radio className="h-4 w-4" aria-hidden="true" />
          Push Quota via MQTT
        </button>
        <span className="font-mono text-xs text-muted">{MQTT_TOPIC}</span>
      </div>
    </form>
  );
}

export function QuotaPanel() {
  const { sim, role, mutate, scene } = useWorkspace();
  const allowed = canRunCommand(role, QUOTA_ROLES);
  const quota = sim.crisisMode.quota;
  const lockOnWatch = sim.cfg.lockOnWatch;
  const lastPush = [...sim.log].reverse().find((entry) => entry.text.startsWith("POS quota updated"));
  const formKey = `${scene.id}-${quota.motorcycle}-${quota.car}-${quota.commercial}`;

  return (
    <section aria-labelledby="quota-panel-title" className="ws-sheet">
      <div className="ws-sheet-header">
        <h2 id="quota-panel-title" className="ws-sheet-title">
          Edge-AI POS Quota & MQTT Push
        </h2>
        <span
          className={`inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-semibold ${
            sim.crisisMode.active ? "bg-crisis-bg text-crisis-fg" : "bg-subtle text-muted"
          }`}
        >
          {sim.crisisMode.active ? (
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {sim.crisisMode.active ? `Lock active (${sim.crisisMode.triggerTier})` : "Lock on standby"}
        </span>
      </div>

      <div className="ws-sheet-body flex flex-col gap-5">
        {allowed ? null : <RoleGuardNotice allowed={QUOTA_ROLES} />}

        <QuotaForm key={formKey} quota={quota} allowed={allowed} />

        <p className="text-xs text-muted">
          Active caps {quota.motorcycle}L / {quota.car}L / {quota.commercial}L ·{" "}
          {lastPush ? `last push ${formatSimClock(lastPush.t)}` : "calibrated defaults"}
        </p>

        <div className="flex items-start justify-between gap-4 border-t border-line pt-4">
          <div className="min-w-0">
            <p id="lock-on-watch-label" className="text-sm font-semibold">
              Pre-emptive Lock on WATCH (v2)
            </p>
            <p id="lock-on-watch-detail" className="text-xs text-muted">
              {lockOnWatch
                ? "ANPR quota lock engages at WATCH and CRISIS"
                : "ANPR quota lock engages at CRISIS only (v1)"}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={lockOnWatch}
            aria-labelledby="lock-on-watch-label"
            aria-describedby="lock-on-watch-detail"
            disabled={!allowed}
            onClick={() =>
              mutate((s) => {
                setLockOnWatch(s, !lockOnWatch);
              })
            }
            className="group relative inline-flex h-11 w-[4.25rem] shrink-0 items-center rounded-pill border border-line-strong bg-subtle px-1 aria-checked:border-accent aria-checked:bg-accent disabled:cursor-not-allowed disabled:opacity-60 md:h-9"
          >
            <span
              aria-hidden="true"
              className="h-7 w-7 rounded-pill bg-surface shadow-sm transition-transform group-aria-checked:translate-x-[1.75rem]"
            />
          </button>
        </div>
      </div>
    </section>
  );
}
