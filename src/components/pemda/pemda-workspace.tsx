"use client";

import { useState } from "react";
import { JemberCorridorMap } from "@/components/maps/jember-corridor-map";
import { StationExplorer } from "@/components/maps/station-explorer";
import { useCorridorRoutes } from "@/components/maps/use-corridor-routes";
import { useWorkspace } from "@/components/shell/workspace-context";
import { TabSheet } from "@/components/ui/tab-sheet";
import { buildOutlookChart } from "@/lib/charts/outlook";
import { CircularSheet } from "./circular-sheet";
import { DecisionLog } from "./decision-log";
import { outlookVerdict, StockOutlookChart } from "./stock-outlook-chart";
import { ViolationTable } from "./violation-table";

export function PemdaWorkspace({ speculatorTokens }: { speculatorTokens: readonly string[] }) {
  const { sim, anprEvents } = useWorkspace();
  const routes = useCorridorRoutes();
  const [pickedId, setPickedId] = useState<number | null>(null);
  const lowest = sim.spbu.reduce((low, s) => (s.hoursLeft < low.hoursLeft ? s : low));
  const selectedId = pickedId ?? lowest.id;
  const outlook = buildOutlookChart(sim);
  const verdict = outlookVerdict(outlook);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,97fr)_minmax(0,72fr)]">
        <CircularSheet sim={sim} />
        <JemberCorridorMap sim={sim} routes={routes} selectedId={selectedId} onSelect={setPickedId} />
      </div>
      <TabSheet
        label="Regency records"
        tabs={[
          {
            id: "outlook",
            label: "Next 48 hours",
            badge: verdict.badge,
            tone: verdict.tone,
            content: <StockOutlookChart sim={sim} data={outlook} />,
          },
          { id: "log", label: "Decision log", badge: String(sim.log.length), content: <DecisionLog sim={sim} /> },
          {
            id: "plates",
            label: "Blocked plates",
            badge: `${Math.round(sim.totals.rejectedToday)} today`,
            content: <ViolationTable sim={sim} tokens={speculatorTokens} anprEvents={anprEvents} />,
          },
          {
            id: "stations",
            label: "All stations, tankers and roads",
            badge: String(sim.spbu.length),
            content: <StationExplorer sim={sim} routes={routes} selectedId={selectedId} onSelect={setPickedId} />,
          },
        ]}
      />
    </div>
  );
}
