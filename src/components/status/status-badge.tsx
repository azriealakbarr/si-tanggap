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
      className={`inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-xs font-semibold tracking-wide ${className}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {status}
    </span>
  );
}

/** "responsive" shows the short label below 1536px and the full label above it. */
export function SandboxPill({ variant = "full" }: { variant?: "full" | "compact" | "responsive" }) {
  const short = variant === "compact" ? "" : variant === "responsive" ? "2xl:hidden" : "hidden";
  const full = variant === "full" ? "" : variant === "responsive" ? "sr-only 2xl:not-sr-only" : "sr-only";
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill bg-watch-bg px-2.5 py-1 text-xs font-semibold text-watch-fg"
      title="Simulated Telemetry Sandbox"
    >
      <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
      <span aria-hidden="true" className={short}>
        Sandbox
      </span>
      <span className={full}>Simulated Telemetry Sandbox</span>
    </span>
  );
}
