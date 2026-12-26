import { AlertTriangle, CircleSlash, OctagonAlert, ShieldCheck } from "lucide-react";
import type { RegionStatus, StockClass } from "@/lib/engine/types";

type Tier = "normal" | "watch" | "crisis";

const TIER_ICON = {
  normal: ShieldCheck,
  watch: AlertTriangle,
  crisis: OctagonAlert,
} as const;

const REGION_TIER: Record<RegionStatus, Tier> = {
  NORMAL: "normal",
  WATCH: "watch",
  CRISIS: "crisis",
};

export const STOCK_CLASS_LABEL: Record<StockClass, string> = {
  safe: "Safe",
  watch: "Watch",
  critical: "Critical",
  empty: "Empty",
};

const STOCK_TIER: Record<StockClass, Tier> = {
  safe: "normal",
  watch: "watch",
  critical: "crisis",
  empty: "crisis",
};

function Badge({
  tier,
  label,
  empty = false,
}: {
  tier: Tier;
  label: string;
  empty?: boolean;
}) {
  const Icon = empty ? CircleSlash : TIER_ICON[tier];
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{
        backgroundColor: `var(--status-${tier}-bg)`,
        color: `var(--status-${tier}-fg)`,
      }}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

export function RegionStatusBadge({ status }: { status: RegionStatus }) {
  return <Badge tier={REGION_TIER[status]} label={status} />;
}

export function StockClassBadge({ klass }: { klass: StockClass }) {
  return (
    <Badge
      tier={STOCK_TIER[klass]}
      label={STOCK_CLASS_LABEL[klass]}
      empty={klass === "empty"}
    />
  );
}
