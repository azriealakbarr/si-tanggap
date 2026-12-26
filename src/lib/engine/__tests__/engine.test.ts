import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import {
  hoursOfStock,
  median,
  ratioR,
  recommendations,
  regionStatus,
  slaHours,
  stockClass,
} from "../ews";
import { checkTransaction, evaluateAnprFrame, parsePlate, pseudonymizePlate } from "../pos";
import { createScene, SCENE_LIST } from "../scenes";
import {
  addReport,
  approveDiversion,
  approvePolicy,
  computeImpactMetrics,
  createSim,
  demandRatio,
  isDisrupted,
  metrics,
  pendingPolicyStatus,
  planDiversion,
  pointAlong,
  projectStock,
  regionalDemandKLday,
  runScenario,
  setCrisisQuota,
  setLockOnWatch,
  slaCompliance,
  step,
  stockOutlook,
  truckPosition,
} from "../sim";

describe("Layer 1: Trigger Warning System (EWS)", () => {
  it("computes hoursOfStock and ratioR accurately including edge cases", () => {
    expect(hoursOfStock(24, 2)).toBe(12);
    expect(hoursOfStock(0, 0)).toBe(0);
    expect(hoursOfStock(10, 0)).toBe(Infinity);
    expect(ratioR(12, 8)).toBe(1.5);
    expect(ratioR(12, Infinity)).toBe(0);
    expect(ratioR(Infinity, Infinity)).toBe(Infinity);
  });

  it("classifies station stock tiers and regional governance statuses", () => {
    expect(stockClass(30)).toBe("safe");
    expect(stockClass(12)).toBe("watch");
    expect(stockClass(4)).toBe("critical");
    expect(stockClass(0)).toBe("empty");

    expect(regionStatus({ r: 1.8, criticalShare: 0.05, consumptionRatio: 1.0 })).toBe("NORMAL");
    expect(regionStatus({ r: 1.2, criticalShare: 0.1, consumptionRatio: 1.1 })).toBe("WATCH");
    expect(regionStatus({ r: 1.7, criticalShare: 0.05, consumptionRatio: 1.25 })).toBe("WATCH");
    expect(regionStatus({ r: 0.9, criticalShare: 0.1, consumptionRatio: 1.1 })).toBe("CRISIS");
    expect(regionStatus({ r: 1.4, criticalShare: 0.35, consumptionRatio: 1.1 })).toBe("CRISIS");
  });

  it("maps SLA windows, recommendations, and regional median", () => {
    expect(slaHours("NORMAL")).toBeNull();
    expect(slaHours("WATCH")).toBe(6);
    expect(slaHours("CRISIS")).toBe(24);
    expect(recommendations("NORMAL")).toHaveLength(0);
    expect(recommendations("WATCH").some((r) => r.id === "official-info")).toBe(true);
    expect(recommendations("CRISIS").some((r) => r.id === "supply-diversion")).toBe(true);
    expect(median([1.0, 2.0, 3.0])).toBe(2.0);
    expect(median([1.0, 2.0, 3.0, 4.0])).toBe(2.5);
  });
});

describe("Layer 2: Edge-AI ANPR & Anti-Hoarding POS Lock", () => {
  const activeMode = { active: true, quota: DEFAULT_CONFIG.quota };
  const inactiveMode = { active: false, quota: DEFAULT_CONFIG.quota };

  it("normalizes Indonesian plates and creates deterministic UU PDP pseudonyms", () => {
    expect(parsePlate("p6104rw")).toBe("P 6104 RW");
    expect(parsePlate("  N 12 AB  ")).toBe("N 12 AB");
    expect(parsePlate("INVALID-99999")).toBeNull();
    const token1 = pseudonymizePlate("P 6104 RW");
    const token2 = pseudonymizePlate("P 6104 RW");
    expect(token1).toMatch(/^plt_[a-f0-9]{12}$/);
    expect(token1).toBe(token2);
  });

  it("enforces daily quotas, blocks jerrycans/modified tanks, and honors official exemptions", () => {
    expect(
      checkTransaction({ type: "motorcycle", jerrycan: false, modifiedTank: false }, 0, activeMode),
    ).toMatchObject({ allowed: true, maxLiters: 5, reason: "ok" });

    expect(
      checkTransaction({ type: "motorcycle", jerrycan: false, modifiedTank: false }, 3, activeMode),
    ).toMatchObject({ allowed: true, maxLiters: 2, reason: "ok" });

    expect(
      checkTransaction({ type: "motorcycle", jerrycan: false, modifiedTank: false }, 5, activeMode),
    ).toMatchObject({ allowed: false, maxLiters: 0, reason: "daily-quota-exhausted" });

    expect(
      checkTransaction({ type: "car", jerrycan: true, modifiedTank: false }, 0, activeMode),
    ).toMatchObject({ allowed: false, reason: "jerrycan-detected" });

    expect(
      checkTransaction(
        { type: "commercial", jerrycan: true, modifiedTank: false, officialExemptionLetter: true },
        0,
        activeMode,
      ),
    ).toMatchObject({ allowed: true, reason: "exemption-approved" });

    expect(
      checkTransaction({ type: "motorcycle", jerrycan: false, modifiedTank: true }, 0, activeMode),
    ).toMatchObject({ allowed: false, reason: "modified-tank-detected" });

    expect(
      checkTransaction({ type: "motorcycle", jerrycan: true, modifiedTank: false }, 0, inactiveMode),
    ).toMatchObject({ allowed: true, maxLiters: Infinity });
  });

  it("evaluates Edge-AI YOLO+OCR camera frames with MQTT routing and confidence review flags", () => {
    const blocked = evaluateAnprFrame(
      {
        plateRaw: "P 6104 RW",
        vehicleType: "motorcycle",
        jerrycanDetected: true,
        modifiedTankDetected: false,
        officialExemptionLetter: false,
        ocrConfidence: 0.96,
        yoloConfidence: 0.94,
        litersUsedToday: 0,
        requestedLiters: 5,
      },
      activeMode,
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.dispenseLiters).toBe(0);
    expect(blocked.requiresManualReview).toBe(false);
    expect(blocked.mqttTopic).toBe("sitanggap/jbr/pos/violation-alert");

    const lowConf = evaluateAnprFrame(
      {
        plateRaw: "P 4001 SN",
        vehicleType: "car",
        jerrycanDetected: false,
        modifiedTankDetected: false,
        officialExemptionLetter: false,
        ocrConfidence: 0.72,
        yoloConfidence: 0.91,
        litersUsedToday: 5,
        requestedLiters: 10,
      },
      activeMode,
    );
    expect(lowConf.allowed).toBe(true);
    expect(lowConf.dispenseLiters).toBe(10);
    expect(lowConf.requiresManualReview).toBe(true);
  });
});

describe("Layer 3 & Simulation Core (41 SPBUs, 650 kL/day Jember Calibration)", () => {
  it("calibrates exactly 41 SPBUs summing to 650 kL/day normal demand", () => {
    const sim = createSim(DEFAULT_CONFIG, { withSystem: true });
    expect(sim.spbu).toHaveLength(41);
    expect(Math.round(sim.dailyDemandKL)).toBe(650);
  });

  it("is 100% deterministic and conserves closed fuel volume balance", () => {
    const run1 = runScenario(DEFAULT_CONFIG, { withSystem: true });
    const run2 = runScenario(DEFAULT_CONFIG, { withSystem: true });
    expect(metrics(run1)).toEqual(metrics(run2));

    const endStock = run1.spbu.reduce((acc, s) => acc + s.stockKL, 0);
    const balanceDiff = Math.abs(
      run1.initialStockKL + run1.totals.deliveredKL - run1.totals.soldKL - endStock,
    );
    expect(balanceDiff).toBeLessThan(1e-6);
  });

  it("outperforms no-system baseline and reduces hoarding further with v2 lockOnWatch", () => {
    const baseline = metrics(runScenario(DEFAULT_CONFIG, { withSystem: false }));
    const v1CrisisLock = metrics(runScenario(DEFAULT_CONFIG, { withSystem: true }));
    const v2WatchLock = metrics(
      runScenario({ ...DEFAULT_CONFIG, lockOnWatch: true }, { withSystem: true }),
    );

    expect(v1CrisisLock.stockoutHours).toBeLessThan(baseline.stockoutHours);
    expect(v1CrisisLock.unservedKL).toBeLessThan(baseline.unservedKL);
    expect(v2WatchLock.hoardedKL).toBeLessThan(v1CrisisLock.hoardedKL);
    expect(v2WatchLock.blockedKL).toBeGreaterThan(0);

    const impact = computeImpactMetrics(baseline, v2WatchLock);
    expect(impact.avoidedBlackMarketCostIDR).toBeGreaterThan(0);
    expect(impact.avoidedIdlingCo2Kg).toBeGreaterThan(0);
    expect(impact.latencyReductionPct).toBeGreaterThan(50);
  });

  it("supports policy approval, diversion planning, quota validation, reports, projection, and scenes", () => {
    const plan = planDiversion(300, DEFAULT_CONFIG.terminals);
    expect(plan[0]?.terminalId).toBe("malang");
    expect(plan[0]?.kLday).toBe(180);
    expect(plan[1]?.terminalId).toBe("surabaya");
    expect(plan[1]?.kLday).toBe(120);

    const sim = createScene("diversion");
    expect(sim).not.toBeNull();
    if (!sim) return;
    expect(sim.diversion).not.toBeNull();
    expect(approveDiversion(sim)).toBe(true);
    expect(setCrisisQuota(sim, { motorcycle: 4, car: 15, commercial: 50 })).toBe(true);
    expect(setCrisisQuota(sim, { motorcycle: 0, car: 15, commercial: 50 })).toBe(false);
    expect(addReport(sim, { type: "hoax", text: "Test rumor" })).toBe(true);
    expect(addReport(sim, { type: "hoax", text: "   " })).toBe(false);
    expect(demandRatio(sim)).toBeGreaterThan(0);

    const outlook = stockOutlook(sim, 24);
    expect(outlook.points).toHaveLength(25);
    expect(projectStock({ stockKL: 100, demandKLh: 10, arrivals: [], inflows: [] }, 5)[5]?.stockKL).toBe(50);

    const compliance = slaCompliance(sim);
    expect(compliance.onTime).toBeGreaterThanOrEqual(1);

    const pt = pointAlong([[0, 0], [0, 10]], 0.5);
    expect(pt[1]).toBeCloseTo(5);

    step(sim);
    if (sim.trucks[0]) {
      const pos = truckPosition(sim, sim.trucks[0]);
      expect(pos).toHaveLength(2);
    }

    expect(SCENE_LIST.length).toBe(7);
    expect(createScene("unknown-scene")).toBeNull();
    const freshSim = createSim(DEFAULT_CONFIG, { withSystem: true });
    expect(isDisrupted(freshSim)).toBe(false);
    expect(pendingPolicyStatus(freshSim)).toBeNull();
    expect(approvePolicy(freshSim)).toBe(false);
  });
});

describe("v2 Pre-emptive Lock on WATCH and demand readouts", () => {
  it("activates the POS lock immediately when enabled during WATCH", () => {
    const sim = createScene("watch");
    expect(sim?.region.status).toBe("WATCH");
    if (!sim) return;
    expect(sim.crisisMode.active).toBe(false);

    setLockOnWatch(sim, true);
    expect(sim.cfg.lockOnWatch).toBe(true);
    expect(sim.crisisMode.active).toBe(true);
    expect(sim.crisisMode.triggerTier).toBe("WATCH");
    expect(DEFAULT_CONFIG.lockOnWatch).toBe(false);

    setLockOnWatch(sim, false);
    expect(sim.cfg.lockOnWatch).toBe(false);
    expect(sim.crisisMode.active).toBe(true);
  });

  it("only records the policy change during NORMAL", () => {
    const sim = createScene("normal");
    if (!sim) return;
    const logLength = sim.log.length;
    setLockOnWatch(sim, true);
    setLockOnWatch(sim, true);
    expect(sim.crisisMode.active).toBe(false);
    expect(sim.log).toHaveLength(logLength + 1);
  });

  it("reports served regional demand near the 650 kL/day baseline when calm", () => {
    const sim = createSim(DEFAULT_CONFIG, { withSystem: true });
    expect(regionalDemandKLday(sim)).toBeCloseTo(sim.dailyDemandKL);
    expect(sim.dailyDemandKL).toBeGreaterThan(600);
    expect(sim.dailyDemandKL).toBeLessThan(700);
  });
});
