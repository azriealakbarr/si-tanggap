import { Activity, Camera, MapPin, Truck, Users, type LucideIcon } from "lucide-react";

export const DEMO_ROLES = ["PEMDA", "PERTAMINA", "POS_OPERATOR", "PUBLIC", "ADMIN"] as const;
export type DemoRole = (typeof DEMO_ROLES)[number];

/** Role guard mirrored from docs/09-API-CONTRACT.md: ADMIN may run every command. */
export function canRunCommand(role: DemoRole, allowed: readonly DemoRole[]): boolean {
  return role === "ADMIN" || allowed.includes(role);
}

export const DEFAULT_ROLE: DemoRole = "PEMDA";
/** Golden Demo Scenario starts at the CRISIS scene (docs/01-PRD.md §2). */
export const DEFAULT_SCENE_ID = "crisis";

export interface WorkspaceModule {
  name: string;
  detail: string;
}

export interface Workspace {
  href: string;
  navLabel: string;
  title: string;
  operator: string;
  Icon: LucideIcon;
  /** Role allowed to run command actions; null means open to every role. */
  commandRole: DemoRole | null;
  /** Modules still scheduled for a later build stage (placeholder view only). */
  pending?: { stage: "T3"; modules: WorkspaceModule[] };
}

export const WORKSPACES: readonly Workspace[] = [
  {
    href: "/pemda",
    navLabel: "Regency Command",
    title: "Regency Command Desk",
    operator: "Jember Regency Government (Pemda)",
    Icon: MapPin,
    commandRole: "PEMDA",
  },
  {
    href: "/pertamina",
    navLabel: "Patra Niaga Dispatch",
    title: "Patra Niaga Dispatch Desk",
    operator: "Pertamina Patra Niaga Regional Jatimbalinus",
    Icon: Truck,
    commandRole: "PERTAMINA",
  },
  {
    href: "/pos",
    navLabel: "Edge-AI ANPR POS",
    title: "Edge-AI ANPR Gatekeeper",
    operator: "SPBU Tawang Alun, Pump 3",
    Icon: Camera,
    commandRole: "POS_OPERATOR",
    pending: {
      stage: "T3",
      modules: [
        { name: "ANPR Camera HUD", detail: "Infrared plate crop, YOLO and OCR confidence" },
        { name: "Offline-First Sync", detail: "Local Redis queue and MQTT uplink state" },
        { name: "Frame Evaluator", detail: "Plate, jerrycan, modified tank, exemption letter" },
        { name: "Station Rejection Log", detail: "Today's blocked transactions" },
      ],
    },
  },
  {
    href: "/public",
    navLabel: "Public Risk Portal",
    title: "Public Risk Portal",
    operator: "Jember commuters",
    Icon: Users,
    commandRole: null,
    pending: {
      stage: "T3",
      modules: [
        { name: "Official Regional Bulletin", detail: "Single-source status and recovery estimate" },
        { name: "Station Availability", detail: "Safe, Watch, Critical, Empty with queue estimate" },
        { name: "Active Directives", detail: "WFH, priority lanes, queue windows" },
        { name: "Hoax & Hoarding Reports", detail: "Citizen reports with verified clarification" },
      ],
    },
  },
  {
    href: "/simulation",
    navLabel: "Simulation Lab",
    title: "Simulation Lab",
    operator: "Analysts and GIC 2026 judges",
    Icon: Activity,
    commandRole: null,
    pending: {
      stage: "T3",
      modules: [
        { name: "14-Day Arm Comparison", detail: "No System, v1 Crisis Lock, v2 Watch + Crisis Lock" },
        { name: "Sensitivity Analysis", detail: "Lead time, panic share, reserve capacity" },
        { name: "Techno-Economic & CO2", detail: "Avoided black-market cost and idling emissions" },
        { name: "Audit CSV Export", detail: "Deterministic run ledger" },
      ],
    },
  },
];

export function findWorkspace(pathname: string): Workspace {
  const match = WORKSPACES.find(
    (w) => pathname === w.href || pathname.startsWith(`${w.href}/`),
  );
  return match ?? (WORKSPACES[0] as Workspace);
}
