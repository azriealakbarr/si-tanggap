"use client";

import { useWorkspace } from "@/components/shell/workspace-context";
import { SimClockBar } from "@/components/workspace/sim-clock-bar";
import { regionalDemandKLday } from "@/lib/engine/sim";
import { BridgingInbox } from "./bridging-inbox";
import { QuotaPanel } from "./quota-panel";
import { SupplyFocalCard } from "./supply-focal-card";
import { TerminalReserve } from "./terminal-reserve";

export function PertaminaWorkspace() {
  const { sim } = useWorkspace();
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <SimClockBar />
      <SupplyFocalCard sim={sim} />
      <TerminalReserve sim={sim} demandKLday={regionalDemandKLday(sim)} />
      <div className="grid gap-6 lg:grid-cols-2">
        <BridgingInbox />
        <QuotaPanel />
      </div>
    </div>
  );
}
