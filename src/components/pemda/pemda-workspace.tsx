"use client";

import { JemberCorridorMap } from "@/components/maps/jember-corridor-map";
import { useWorkspace } from "@/components/shell/workspace-context";
import { SimClockBar } from "@/components/workspace/sim-clock-bar";
import { DecisionLog } from "./decision-log";
import { DecisionMatrix } from "./decision-matrix";
import { RegencyStatusCard } from "./regency-status-card";
import { StockOutlookChart } from "./stock-outlook-chart";
import { ViolationTable } from "./violation-table";

export function PemdaWorkspace({ speculatorTokens }: { speculatorTokens: readonly string[] }) {
  const { sim, anprEvents } = useWorkspace();
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <SimClockBar />
      <RegencyStatusCard sim={sim} />
      <JemberCorridorMap sim={sim} />
      <div className="grid gap-6 lg:grid-cols-2">
        <StockOutlookChart sim={sim} />
        <DecisionMatrix />
      </div>
      <ViolationTable sim={sim} tokens={speculatorTokens} anprEvents={anprEvents} />
      <DecisionLog sim={sim} />
    </div>
  );
}
