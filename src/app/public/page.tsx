import type { Metadata } from "next";
import { CalendarClock, CheckCircle2, CircleDashed } from "lucide-react";
import { WorkspaceHeader } from "@/components/workspace-header";
import { nextBulletinAt, publicStations } from "@/lib/engine/public";
import { createScene } from "@/lib/engine/scenes";
import { formatSimClock } from "@/lib/ui/format";
import { CitizenReports, type ClarificationItem } from "./citizen-reports";
import { StationAvailability } from "./station-availability";

export const metadata: Metadata = {
  title: "Public Risk Portal | SI-TANGGAP",
};

const BULLETIN_INTERVAL_HOURS = 3;

const STATUS_HEADLINE = {
  NORMAL: "Fuel supply is normal across Jember Regency",
  WATCH: "Supply is recovering. Buy only what you need.",
  CRISIS: "Fuel supply disruption. Daily plate quotas apply.",
} as const;

export default function PublicPortalPage() {
  const sim = createScene("response");
  const recovered = createScene("recovered");
  if (!sim || !recovered) throw new Error("Public portal scenes are not defined");

  const { quota } = sim.crisisMode;
  const crisisItems = sim.policy.CRISIS?.items ?? [];
  const directives = [
    {
      id: "wfh",
      label: "ASN work from home & remote schooling",
      active: sim.wfhActive,
    },
    {
      id: "priority-lane",
      label: "Essential worker priority fueling lanes",
      active: crisisItems.includes("priority-lane"),
    },
    {
      id: "service-hours",
      label: "Queue operating window 05:00 to 22:00 WIB",
      active: crisisItems.includes("service-hours"),
    },
    {
      id: "pos-lock",
      label: `Plate quota ${quota.motorcycle}L motorcycle / ${quota.car}L car / ${quota.commercial}L commercial, jerrycans refused`,
      active: sim.crisisMode.active,
    },
  ];

  const stations = publicStations(sim);
  const openCount = stations.filter((s) => s.klass !== "empty").length;
  const normalAt = recovered.marks.normalAgainAt;
  const nextBulletin = nextBulletinAt(sim.t, BULLETIN_INTERVAL_HOURS);

  const clarifications: ClarificationItem[] = sim.reports
    .filter((r) => r.type === "hoax" && r.clarifiedAt !== null)
    .map((r) => ({
      id: r.id,
      claim: r.text,
      receivedAt: formatSimClock(r.t),
      clarifiedAt: formatSimClock(r.clarifiedAt ?? r.t),
      verdict: `${openCount} of ${stations.length} SPBUs in Jember are open and serving under the official plate quota. Check station availability on this portal before travelling.`,
    }));

  return (
    <>
      <WorkspaceHeader
        title="Public Risk Portal"
        current="/public"
        status={sim.region.status}
        clock={formatSimClock(sim.t)}
      />
      <main className="mx-auto grid max-w-7xl gap-4 px-4 py-6 sm:px-6">
        <section className="focal-card" aria-labelledby="bulletin-title">
          <p className="focal-muted text-xs font-medium uppercase tracking-wide">
            Official Bulletin · Jember Regency Govt & Pertamina Patra Niaga
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span
              className="inline-flex items-center rounded-full px-3 py-1 text-sm font-bold"
              style={{
                backgroundColor: `var(--status-${sim.region.status.toLowerCase()}-bg)`,
                color: `var(--status-${sim.region.status.toLowerCase()}-fg)`,
              }}
            >
              {sim.region.status}
            </span>
            <h2 id="bulletin-title" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {STATUS_HEADLINE[sim.region.status]}
            </h2>
          </div>

          <dl className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="focal-muted text-xs">Projected return to NORMAL</dt>
              <dd className="mt-0.5 font-mono text-sm">
                {normalAt !== null ? formatSimClock(normalAt) : "Under assessment"}
              </dd>
            </div>
            <div>
              <dt className="focal-muted text-xs">Stations open</dt>
              <dd className="mt-0.5 font-mono text-sm tabular-nums">
                {openCount} / {stations.length}
              </dd>
            </div>
            <div>
              <dt className="focal-muted inline-flex items-center gap-1 text-xs">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                Fixed update schedule
              </dt>
              <dd className="mt-0.5 text-sm">
                Every {BULLETIN_INTERVAL_HOURS}h · next{" "}
                <span className="font-mono">{formatSimClock(nextBulletin)}</span>
              </dd>
            </div>
          </dl>

          <div className="mt-5 border-t border-[var(--text-on-inverse-muted)]/30 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide">Active directives</h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {directives.map((d) => (
                <li key={d.id} className="flex items-start gap-2 text-sm">
                  {d.active ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <CircleDashed className="focal-muted mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className={d.active ? undefined : "focal-muted"}>
                    {d.label}
                    <span className="sr-only">{d.active ? " (active)" : " (not active)"}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <StationAvailability
          stations={stations}
          origin={{
            name: sim.cfg.userLocation.name,
            lat: sim.cfg.userLocation.lat,
            lng: sim.cfg.userLocation.lng,
          }}
        />

        <CitizenReports
          clarifications={clarifications}
          clarifyHours={sim.cfg.scenario.hoaxClarifyHours}
        />
      </main>
    </>
  );
}
