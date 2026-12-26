import { Activity, Camera, MapPin, Truck, Users, type LucideIcon } from "lucide-react";
import type { DemoRole } from "@/lib/access";

/** Golden Demo Scenario starts at the CRISIS scene (docs/01-PRD.md §2). */
export const DEFAULT_SCENE_ID = "crisis";

export interface Workspace {
  href: string;
  navLabel: string;
  title: string;
  operator: string;
  Icon: LucideIcon;
  /** Role a fresh browser tab opens this workspace with (per-tab, switchable). */
  defaultRole: DemoRole;
}

export const WORKSPACES: readonly Workspace[] = [
  {
    href: "/pemda",
    navLabel: "Regency Command",
    title: "Regency Command Desk",
    operator: "Jember Regency Government (Pemda)",
    Icon: MapPin,
    defaultRole: "PEMDA",
  },
  {
    href: "/pertamina",
    navLabel: "Patra Niaga Dispatch",
    title: "Patra Niaga Dispatch Desk",
    operator: "Pertamina Patra Niaga Regional Jatimbalinus",
    Icon: Truck,
    defaultRole: "PERTAMINA",
  },
  {
    href: "/pos",
    navLabel: "Edge-AI ANPR POS",
    title: "Edge-AI ANPR Gatekeeper",
    operator: "SPBU Tawang Alun, Pump 3",
    Icon: Camera,
    defaultRole: "POS_OPERATOR",
  },
  {
    href: "/public",
    navLabel: "Public Risk Portal",
    title: "Public Risk Portal",
    operator: "Jember commuters",
    Icon: Users,
    defaultRole: "PUBLIC",
  },
  {
    href: "/simulation",
    navLabel: "Simulation Lab",
    title: "Simulation Lab",
    operator: "Analysts and GIC 2026 judges",
    Icon: Activity,
    defaultRole: "PEMDA",
  },
];

export function findWorkspace(pathname: string): Workspace {
  const match = WORKSPACES.find(
    (w) => pathname === w.href || pathname.startsWith(`${w.href}/`),
  );
  return match ?? (WORKSPACES[0] as Workspace);
}
