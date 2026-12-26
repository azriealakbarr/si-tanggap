import { pendingPolicyStatus } from "@/lib/engine/sim";
import type { SimulationState } from "@/lib/engine/types";

interface DemoStep {
  number: number;
  label: string;
  href: string;
}

export const DEMO_STEPS = 5;

/** Next open task of the demo story, read from the live run. Null before a crisis and after the last step. */
export function nextStep(sim: SimulationState, vehiclesChecked: number, pathname: string): DemoStep | null {
  if (pendingPolicyStatus(sim)) return { number: 1, label: "Sign the letter", href: "/pemda#sign" };
  if (!sim.sla) return null;
  if (sim.diversion?.approvedAt === null) return { number: 2, label: "Send the tankers", href: "/pertamina#bridging" };
  if (vehiclesChecked === 0) return { number: 3, label: "Check a vehicle", href: "/pos" };
  if (pathname === "/simulation") return null;
  if (pathname === "/public") return { number: 5, label: "Compare the two weeks", href: "/simulation" };
  return { number: 4, label: "See what citizens see", href: "/public" };
}
