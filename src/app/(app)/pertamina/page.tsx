import type { Metadata } from "next";
import { PertaminaWorkspace } from "@/components/pertamina/pertamina-workspace";

export const metadata: Metadata = { title: "Patra Niaga Dispatch Desk | SI-TANGGAP" };

export default function Page() {
  return <PertaminaWorkspace />;
}
