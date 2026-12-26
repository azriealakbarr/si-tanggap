import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { buildSceneSnapshots } from "@/lib/telemetry/snapshots";

export default function ApplicationLayout({ children }: { children: ReactNode }) {
  return <AppShell scenes={buildSceneSnapshots()}>{children}</AppShell>;
}
