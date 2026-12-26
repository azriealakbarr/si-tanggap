import { Ban, OctagonAlert, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import type { StockClass } from "@/lib/engine/types";

export const STOCK_CLASSES: readonly StockClass[] = ["safe", "watch", "critical", "empty"];

export const STOCK_CLASS_META: Record<
  StockClass,
  { label: string; detail: string; badge: string; ink: string; Icon: LucideIcon }
> = {
  safe: {
    label: "Safe",
    detail: "> 24 h stock",
    badge: "bg-normal-bg text-normal-fg",
    ink: "var(--status-normal-fg)",
    Icon: ShieldCheck,
  },
  watch: {
    label: "Watch",
    detail: "6 to 24 h stock",
    badge: "bg-watch-bg text-watch-fg",
    ink: "var(--status-watch-fg)",
    Icon: TriangleAlert,
  },
  critical: {
    label: "Critical",
    detail: "< 6 h stock",
    badge: "bg-crisis-bg text-crisis-fg",
    ink: "var(--status-crisis-fg)",
    Icon: OctagonAlert,
  },
  empty: {
    label: "Empty",
    detail: "Tank dry",
    badge: "bg-crisis-fg text-surface",
    ink: "var(--text-primary)",
    Icon: Ban,
  },
};

export function StockClassBadge({ klass }: { klass: StockClass }) {
  const { label, badge, Icon } = STOCK_CLASS_META[klass];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-pill px-2 py-0.5 text-xs font-semibold ${badge}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}
