"use client";

import { useWorkspace } from "@/components/shell/workspace-context";
import { BridgingInbox } from "./bridging-inbox";
import { QuotaPanel } from "./quota-panel";
import { SupplyFocalCard } from "./supply-focal-card";
import { TerminalReserve } from "./terminal-reserve";

export function PertaminaWorkspace() {
  const { sim } = useWorkspace();
  return (
    <div className="flex flex-col gap-6">
      <SupplyFocalCard sim={sim} />
      <TerminalReserve sim={sim} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,25fr)_minmax(0,43fr)]">
        <BridgingInbox />
        <QuotaPanel />
      </div>
    </div>
  );
}
