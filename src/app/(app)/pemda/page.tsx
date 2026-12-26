import type { Metadata } from "next";
import { PemdaWorkspace } from "@/components/pemda/pemda-workspace";
import { buildSpeculatorTokens } from "@/lib/telemetry/plate-tokens";

export const metadata: Metadata = { title: "Regency Command Desk | SI-TANGGAP" };

export default function Page() {
  return <PemdaWorkspace speculatorTokens={buildSpeculatorTokens()} />;
}
