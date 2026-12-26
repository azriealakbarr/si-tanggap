"use client";

import { useMemo, useState } from "react";
import { useWorkspace } from "@/components/shell/workspace-context";
import { RegionStatusBadge } from "@/components/status-badge";
import { COMMUTER_ORIGINS, nextBulletinAt, projectNormalAt, publicStations } from "@/lib/engine/public";
import { formatSimClock } from "@/lib/ui/format";
import { CitizenReports, type ClarificationItem } from "./citizen-reports";
import { StationAvailability } from "./station-availability";

const BULLETIN_INTERVAL_HOURS = 3;

const STATUS_HEADLINE = {
  NORMAL: ["Fuel supply is normal", "across Jember."],
  WATCH: ["Supply is under watch.", "Buy only what you need."],
  CRISIS: ["Fuel is short.", "Daily limits apply."],
} as const;

export function PublicPortal() {
  const { sim } = useWorkspace();
  const { status } = sim.region;
  const normalAt = useMemo(() => projectNormalAt(sim), [sim]);
  const [originId, setOriginId] = useState(COMMUTER_ORIGINS[0]?.id ?? "alun-alun");
  const origin = COMMUTER_ORIGINS.find((o) => o.id === originId) ?? {
    id: "config",
    name: sim.cfg.userLocation.name,
    lat: sim.cfg.userLocation.lat,
    lng: sim.cfg.userLocation.lng,
  };

  const { quota, active: limitsOn } = sim.crisisMode;
  const limits = [
    [quota.motorcycle, "motorcycle"],
    [quota.car, "car"],
    [quota.commercial, "commercial"],
  ] as const;

  const crisisItems = sim.policy.CRISIS?.items ?? [];
  const directives = [
    { text: "Work and school from home.", active: sim.wfhActive },
    { text: "Priority lanes for essential workers.", active: crisisItems.includes("priority-lane") },
    { text: "Fuel sold 05:00 to 22:00 only.", active: crisisItems.includes("service-hours") },
  ];
  const directiveGroups = [
    { title: "Also in force", items: directives.filter((d) => d.active) },
    { title: status === "CRISIS" ? "Not in force yet" : "Not in force", items: directives.filter((d) => !d.active) },
  ].filter((group) => group.items.length > 0);

  const stations = publicStations(sim, origin);
  const openCount = stations.filter((s) => s.klass !== "empty").length;
  const normalText =
    status === "NORMAL" ? "Normal now" : normalAt === null ? "Under assessment" : formatSimClock(normalAt);
  const schedule = [
    { label: "Stations open", value: `${openCount} of ${stations.length}` },
    { label: "Back to normal", value: normalText },
    { label: "Next update", value: formatSimClock(nextBulletinAt(sim.t, BULLETIN_INTERVAL_HOURS)) },
    { label: "Updated", value: `Every ${BULLETIN_INTERVAL_HOURS} h` },
  ];

  const clarifications: ClarificationItem[] = sim.reports
    .filter((r) => r.type === "hoax" && r.clarifiedAt !== null)
    .map((r) => ({
      id: r.id,
      claim: r.text,
      receivedAt: formatSimClock(r.t),
      clarifiedAt: formatSimClock(r.clarifiedAt ?? r.t),
      verdict: `${openCount} of ${stations.length} stations in Jember are open under the official plate limit. Check the list on this page before you travel.`,
    }));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <section className="focal-card" aria-labelledby="bulletin-title">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
          <div>
            <RegionStatusBadge status={status} />
            <h2 id="bulletin-title" className="sheet-headline mt-3.5">
              {STATUS_HEADLINE[status].map((line) => (
                <span key={line} className="block">
                  {line}{" "}
                </span>
              ))}
            </h2>
            <p className="mt-4">Official bulletin, Jember Regency and Pertamina Patra Niaga</p>
          </div>
          <div className="lg:w-[35rem] lg:shrink-0">
            <h3 className="font-semibold">
              {limitsOn ? "What one plate can buy per day" : "No daily limit now. In a crisis, one plate can buy"}
            </h3>
            <dl className="mt-3 grid grid-cols-3 divide-x divide-on-sheet/25">
              {limits.map(([liters, vehicle]) => (
                <div key={vehicle} className="flex flex-col pl-3 first:pl-0 sm:pl-6">
                  <dt className="order-2 mt-2 max-sm:text-sm">{vehicle}</dt>
                  <dd className={`figure whitespace-nowrap text-[2.5rem] sm:text-6xl ${limitsOn ? "" : "text-on-sheet-muted"}`}>{liters} L</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 font-semibold">{limitsOn ? "Jerrycans are refused." : "Jerrycans are refused in a crisis."}</p>
          </div>
        </div>
        <dl className="mt-7 grid gap-x-8 gap-y-2 border-t border-on-sheet/25 pt-5 md:grid-cols-2 xl:grid-cols-4">
          {schedule.map(({ label, value }) => (
            <div key={label} className="flex justify-between gap-3 md:justify-start md:gap-2">
              <dt>{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <StationAvailability stations={stations} origin={origin} origins={COMMUTER_ORIGINS} onOriginChange={setOriginId} />

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="ws-sheet ws-sheet-pad grid content-start gap-5">
          {directiveGroups.map((group) => (
            <div key={group.title}>
              <h2 className="text-lg font-semibold">{group.title}</h2>
              <p className="mt-2 text-muted">{group.items.map((d) => d.text).join(" ")}</p>
            </div>
          ))}
        </section>
        <CitizenReports clarifications={clarifications} clarifyHours={sim.cfg.scenario.hoaxClarifyHours} />
      </div>
    </div>
  );
}
