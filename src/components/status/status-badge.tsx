import { OctagonAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import type { RegionStatus } from "@/lib/engine/types";

const STATUS_STYLE: Record<RegionStatus, { className: string; Icon: typeof ShieldCheck }> = {
  NORMAL: { className: "bg-normal-bg text-normal-fg", Icon: ShieldCheck },
  WATCH: { className: "bg-watch-bg text-watch-fg", Icon: TriangleAlert },
  CRISIS: { className: "bg-crisis-bg text-crisis-fg", Icon: OctagonAlert },
};

export function StatusBadge({ status }: { status: RegionStatus }) {
  const { className, Icon } = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xs px-2.5 py-1 text-xs font-semibold tracking-wide ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {status}
    </span>
  );
}
