import { describe, expect, it } from "vitest";
import { ANPR_PRESETS, maskPlate, toFrameVerdict } from "../anpr-presets";
import {
  BENCHMARK_VARIANTS,
  edgeAiEconomics,
  runBenchmark,
  sensitivityConfig,
} from "../benchmark";
import { DEFAULT_CONFIG } from "../config";
import { evaluateAnprFrame } from "../pos";
import { distanceKm, nextBulletinAt, publicStations, stationQueueMinutes } from "../public";
import { createScene } from "../scenes";
import { createSim } from "../sim";

describe("ANPR presets (Pump 3 gatekeeper)", () => {
  const lock = { active: true, quota: DEFAULT_CONFIG.quota };
  const verdictFor = (id: string) => {
    const preset = ANPR_PRESETS.find((p) => p.id === id);
    if (!preset) throw new Error(`missing preset ${id}`);
    return toFrameVerdict(evaluateAnprFrame(preset.frame, lock));
  };

  it("matches the golden demo verdicts", () => {
    const jerrycan = verdictFor("moto-jerrycan");
    expect(jerrycan.allowed).toBe(false);
    expect(jerrycan.reason).toBe("jerrycan-detected");
    expect(jerrycan.normalizedPlate).toBe("P 6104 RW");
    expect(jerrycan.plateToken).toMatch(/^plt_[a-f0-9]{12}$/);
    expect(jerrycan.mqttTopic).toBe("sitanggap/jbr/pos/violation-alert");

    expect(verdictFor("car-modified-tank").reason).toBe("modified-tank-detected");

    const car = verdictFor("car-clean");
    expect(car.allowed).toBe(true);
    expect(car.maxLiters).toBe(20);
    expect(car.dispenseLiters).toBe(20);
    expect(car.mqttTopic).toBe("sitanggap/jbr/pos/tx-approved");

    const exemption = verdictFor("exemption-letter");
    expect(exemption.allowed).toBe(true);
    expect(exemption.reason).toBe("exemption-approved");

    expect(verdictFor("moto-quota-used").reason).toBe("daily-quota-exhausted");
    expect(verdictFor("commercial-partial").dispenseLiters).toBe(40);
    expect(verdictFor("moto-low-ocr").requiresManualReview).toBe(true);
  });

  it("serializes uncapped verdicts without Infinity and masks plates", () => {
    const preset = ANPR_PRESETS[2];
    if (!preset) throw new Error("missing preset");
    const open = toFrameVerdict(
      evaluateAnprFrame(preset.frame, { active: false, quota: DEFAULT_CONFIG.quota }),
    );
    expect(open.maxLiters).toBeNull();
    expect(Number.isFinite(open.dispenseLiters)).toBe(true);
    expect(maskPlate("P 6104 RW")).toBe("P 6*** RW");
    expect(maskPlate(null)).toBe("Unreadable");
  });
});

describe("Public Risk Portal station views", () => {
  it("computes haversine distance and fixed bulletin slots", () => {
    expect(distanceKm({ lat: -8.1689, lng: 113.7022 }, { lat: -8.1689, lng: 113.7022 })).toBe(0);
    const km = distanceKm({ lat: -8.17, lng: 113.7 }, { lat: -8.17, lng: 113.8 });
    expect(km).toBeGreaterThan(10.9);
    expect(km).toBeLessThan(11.1);
    expect(nextBulletinAt(73.5)).toBe(75);
    expect(nextBulletinAt(75)).toBe(78);
  });

  it("never exposes tank volumes and sorts nearest first", () => {
    const sim = createScene("response");
    if (!sim) throw new Error("scene missing");
    const stations = publicStations(sim);
    expect(stations).toHaveLength(41);
    for (let i = 1; i < stations.length; i++) {
      expect(stations[i]?.distanceKm ?? 0).toBeGreaterThanOrEqual(stations[i - 1]?.distanceKm ?? 0);
    }
    const keys = Object.keys(stations[0] ?? {});
    expect(keys).not.toContain("stockKL");
    expect(keys).not.toContain("capacityKL");
    expect(keys).not.toContain("incomingKL");
  });

  it("estimates station queues from the shared M/M/1 model", () => {
    const { model } = DEFAULT_CONFIG;
    expect(stationQueueMinutes({ klass: "empty", windowSum: 10, baseRateKLh: 1 }, model)).toBeNull();
    expect(stationQueueMinutes({ klass: "safe", windowSum: 24 * 3, baseRateKLh: 1 }, model)).toBe(
      model.queueCapMinutes,
    );
    const normal = stationQueueMinutes({ klass: "safe", windowSum: 24, baseRateKLh: 1 }, model);
    expect(normal).toBeCloseTo((model.serviceMinutes * (1 / 2.2)) / (1 - 1 / 2.2), 6);
    const sim = createSim();
    expect(publicStations(sim).every((s) => (s.queueMinutes ?? 0) < 5)).toBe(true);
  });
});

describe("14-day benchmark & techno-economics", () => {
  it("applies sensitivity toggles without mutating defaults", () => {
    const cfg = sensitivityConfig({ reserveShare: 0.25, panicIncrease: 0.25 });
    expect(cfg.model.panicIncrease).toBe(0.25);
    expect(cfg.terminals.map((t) => t.spareKLday ?? 0)).toEqual([0, 45, 75]);
    expect(DEFAULT_CONFIG.terminals[1]?.spareKLday).toBe(180);
    expect(DEFAULT_CONFIG.model.panicIncrease).toBe(0.45);
  });

  it("runs three deterministic variants with impact versus baseline", () => {
    const options = { reserveShare: 1, panicIncrease: 0.45 };
    const a = runBenchmark(options);
    const b = runBenchmark(options);
    expect(a).toEqual(b);
    expect(a.reserveKLday).toBe(480);
    expect(a.variants.map((v) => v.id)).toEqual(BENCHMARK_VARIANTS.map((v) => v.id));
    const [baseline, v1, v2] = a.variants;
    expect(baseline?.impact).toBeNull();
    expect(v1?.impact?.avoidedBlackMarketCostIDR ?? 0).toBeGreaterThan(0);
    expect(v2?.metrics.hoardedKL ?? Infinity).toBeLessThan(baseline?.metrics.hoardedKL ?? 0);
    expect(v1?.metrics.policyResponseHours ?? Infinity).toBeLessThan(24);
    expect(baseline?.series).toHaveLength((14 * 24) / 2);
  });

  it("computes 41-SPBU Edge-AI CAPEX and payback", () => {
    const econ = edgeAiEconomics({
      avoidedBlackMarketCostIDR: 443_292_000,
      avoidedIdlingCo2Kg: 0,
      avoidedStockoutStations: 0,
      latencyReductionPct: 0,
    });
    expect(econ.stations).toBe(41);
    expect(econ.capexUSD).toBe(27_880);
    expect(econ.capexIDR).toBe(443_292_000);
    expect(econ.paybackEvents).toBe(1);
    expect(
      edgeAiEconomics({
        avoidedBlackMarketCostIDR: 0,
        avoidedIdlingCo2Kg: 0,
        avoidedStockoutStations: 0,
        latencyReductionPct: 0,
      }).paybackEvents,
    ).toBeNull();
  });
});
