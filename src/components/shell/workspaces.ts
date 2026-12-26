import type { DemoRole } from "@/lib/access";

/** Golden Demo Scenario starts at the CRISIS scene (docs/01-PRD.md §2). */
export const DEFAULT_SCENE_ID = "crisis";

export interface Workspace {
  href: string;
  navLabel: string;
  /** What this office does here, shown under its name on the tab. */
  job: string;
  title: string;
  operator: string;
  /** Copy of the circular this desk works on; sets the sheet colour (globals.css). */
  ply: "regency" | "pertamina" | "pumps" | "citizens" | "test";
  /** Role this desk signs its commands with. */
  defaultRole: DemoRole;
}

export const WORKSPACES: readonly Workspace[] = [
  {
    href: "/pemda",
    navLabel: "Regency",
    job: "Signs letter",
    ply: "regency",
    title: "Regency Command Desk",
    operator: "Jember Regency Government (Pemda)",
    defaultRole: "PEMDA",
  },
  {
    href: "/pertamina",
    navLabel: "Pertamina",
    job: "Sends fuel",
    ply: "pertamina",
    title: "Patra Niaga Dispatch Desk",
    operator: "Pertamina Patra Niaga Regional Jatimbalinus",
    defaultRole: "PERTAMINA",
  },
  {
    href: "/pos",
    navLabel: "Pumps",
    job: "Checks plates",
    ply: "pumps",
    title: "Edge-AI ANPR Gatekeeper",
    operator: "SPBU Tawang Alun, Pump 3",
    defaultRole: "POS_OPERATOR",
  },
  {
    href: "/public",
    navLabel: "Citizens",
    job: "Get news",
    ply: "citizens",
    title: "Public Risk Portal",
    operator: "Jember commuters",
    defaultRole: "PUBLIC",
  },
  {
    href: "/simulation",
    navLabel: "Two-week test",
    job: "Compares results",
    ply: "test",
    title: "Simulation Lab",
    operator: "Analysts and GIC 2026 judges",
    defaultRole: "PEMDA",
  },
];

export function findWorkspace(pathname: string): Workspace {
  const match = WORKSPACES.find(
    (w) => pathname === w.href || pathname.startsWith(`${w.href}/`),
  );
  return match ?? (WORKSPACES[0] as Workspace);
}
