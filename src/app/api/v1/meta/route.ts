import { DEFAULT_CONFIG } from "@/lib/engine/config";
import { SCENE_LIST } from "@/lib/engine/scenes";
import { ok } from "@/lib/server/http";
import { SEED_SCENE } from "@/lib/server/repository";
import { DemoRoleSchema } from "@/lib/server/roles";

export const dynamic = "force-dynamic";

export function GET(): Response {
  const cfg = DEFAULT_CONFIG;
  return ok({
    name: "SI-TANGGAP",
    version: "2.0.0",
    apiVersion: "v1",
    dataLabel: "Simulated Telemetry Sandbox",
    region: "Jember Regency, East Java",
    constants: {
      spbuCount: cfg.districts.reduce((total, district) => total + district.count, 0),
      dailyDemandKL: cfg.spbuProfile.targetDailyDemandKL,
      bridgingReserveKLday: cfg.terminals.reduce((total, terminal) => total + (terminal.spareKLday ?? 0), 0),
      tickHours: cfg.tickHours,
      seed: cfg.seed,
      ews: cfg.ews,
      slaHours: cfg.slaHours,
      quota: cfg.quota,
      lockOnWatch: cfg.lockOnWatch,
      terminals: cfg.terminals.map(({ id, name, primary, spareKLday, leadHours, costPct }) => ({
        id,
        name,
        primary: primary ?? false,
        spareKLday: spareKLday ?? 0,
        leadHours: leadHours ?? null,
        costPct: costPct ?? 0,
      })),
    },
    roles: DemoRoleSchema.options,
    seedScene: SEED_SCENE,
    scenes: SCENE_LIST,
  });
}
