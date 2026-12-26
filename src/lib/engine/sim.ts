import { DEFAULT_CONFIG, IMPACT_CONSTANTS } from "./config";
import {
  hoursOfStock,
  median,
  ratioR,
  recommendations,
  regionStatus,
  slaHours,
  STATUS_RANK,
  stockClass,
} from "./ews";
import {
  CitizenReportInputSchema,
  QuotaConfigSchema,
  type CitizenReportInput,
  type DiversionAllocation,
  type ImpactMetrics,
  type QuotaConfig,
  type RegionStatus,
  type SimConfig,
  type SimLogEntry,
  type SimulationMetrics,
  type SimulationState,
  type SpbuState,
  type SpeculatorRecord,
  type SupplySourceState,
  type TerminalConfig,
  type TruckState,
} from "./types";

const CALM_LEVELS: readonly ("NORMAL" | "WATCH")[] = ["NORMAL", "WATCH"];
const OFFENDER_REASONS: readonly SpeculatorRecord["reason"][] = [
  "jerrycan-detected",
  "modified-tank-detected",
  "daily-quota-exhausted",
];
const MAX_LOG = 200;

function sum<T>(items: readonly T[], pick: (item: T) => number): number {
  return items.reduce((total, item) => total + pick(item), 0);
}

/** Deterministic seeded PRNG (Mulberry32) so simulation figures are 100% reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildSpbu(cfg: SimConfig, rnd: () => number): SpbuState[] {
  const profile = cfg.spbuProfile;
  const rawList: {
    name: string;
    district: string;
    urban: boolean;
    lat: number;
    lng: number;
    weight: number;
  }[] = [];

  for (const dist of cfg.districts) {
    for (let i = 0; i < dist.count; i++) {
      const weight =
        (dist.urban ? profile.urbanWeight : profile.ruralWeight) *
        (0.9 + rnd() * 0.2);
      rawList.push({
        name: dist.names?.[i] ?? `SPBU ${dist.name} ${i + 1}`,
        district: dist.name,
        urban: Boolean(dist.urban),
        lat: dist.lat + (rnd() - 0.5) * profile.jitterDeg,
        lng: dist.lng + (rnd() - 0.5) * profile.jitterDeg,
        weight,
      });
    }
  }

  const totalWeight = sum(rawList, (item) => item.weight);

  return rawList.map((item, idx) => {
    const dailyKL = (item.weight / totalWeight) * profile.targetDailyDemandKL;
    const capacityKL = dailyKL * profile.capacityDays;
    const initialFill =
      profile.initialFillMin + rnd() * profile.initialFillSpread;
    return {
      id: idx,
      code: `54.681.${String(idx + 1).padStart(2, "0")}`,
      name: item.name,
      district: item.district,
      urban: item.urban,
      lat: item.lat,
      lng: item.lng,
      baseRateKLh: dailyKL / 24,
      capacityKL,
      stockKL: capacityKL * initialFill,
      incomingKL: 0,
      window: [],
      windowSum: 0,
      waitRank: 0,
      projHours: 0,
      hoursLeft: 0,
      etaHours: 0,
      r: Infinity,
      klass: "safe",
      rejectedToday: 0,
    };
  });
}

function buildSpeculators(
  cfg: SimConfig,
  spbuCount: number,
  rnd: () => number,
): SpeculatorRecord[] {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const letter = (): string => letters[Math.floor(rnd() * letters.length)] ?? "A";
  return Array.from({ length: cfg.model.speculatorPool }, () => ({
    plateMasked: `P ${1 + Math.floor(rnd() * 9)}*** ${letter()}${letter()}`,
    spbuId: Math.floor(rnd() * spbuCount),
    reason:
      OFFENDER_REASONS[Math.floor(rnd() * OFFENDER_REASONS.length)] ??
      "jerrycan-detected",
    countToday: 0,
  }));
}

export function createSim(
  cfg: SimConfig = DEFAULT_CONFIG,
  options: { withSystem: boolean } = { withSystem: true },
): SimulationState {
  const rnd = mulberry32(cfg.seed);
  const spbu = buildSpbu(cfg, rnd);
  const windowSize = Math.round(24 / cfg.tickHours);
  for (const s of spbu) {
    s.window = new Array<number>(windowSize).fill(s.baseRateKLh * cfg.tickHours);
    s.windowSum = s.baseRateKLh * 24;
  }

  const dailyDemandKL = sum(spbu, (s) => s.baseRateKLh * 24);
  const diurnalMean = sum(cfg.diurnal, (v) => v) / cfg.diurnal.length;
  const primary = cfg.terminals.find((t) => t.primary) ?? cfg.terminals[0];
  if (!primary) {
    throw new Error("Simulation requires at least one terminal in config");
  }
  const primaryRate = (dailyDemandKL / 24) * cfg.supply.headroom;

  const sim: SimulationState = {
    cfg,
    withSystem: options.withSystem,
    scene: null,
    t: 0,
    tick: 0,
    windowIndex: 0,
    spbu,
    trucks: [],
    nextTruckId: 1,
    dailyDemandKL,
    capacityKL: sum(spbu, (s) => s.capacityKL),
    initialStockKL: sum(spbu, (s) => s.stockKL),
    diurnal: cfg.diurnal.map((v) => v / diurnalMean),
    sources: [
      {
        id: primary.id,
        name: primary.name,
        primary: true,
        active: true,
        rateKLh: primaryRate,
        leadHours: cfg.supply.leadNormalHours,
        bucketKL: primaryRate * cfg.supply.bucketCapHours,
      },
    ],
    terminals: cfg.terminals.map((terminal) => ({
      id: terminal.id,
      name: terminal.name,
      stockKL: terminal.stockKL,
      days: terminal.stockKL / terminal.outKLday,
      netKLday: 0,
      divertKLday: 0,
    })),
    region: {
      status: "NORMAL",
      r: Infinity,
      criticalShare: 0,
      criticalCount: 0,
      emptyCount: 0,
      consumptionRatio: 1,
      coverHours: 0,
      stockKL: 0,
      queueMinutes: 0,
      calmSince: { NORMAL: null, WATCH: null },
    },
    panic: 0,
    crisisMode: {
      active: false,
      since: null,
      triggerTier: null,
      quota: { ...cfg.quota },
    },
    policy: { WATCH: null, CRISIS: null },
    infoPublished: false,
    wfhActive: false,
    diversion: null,
    sla: null,
    log: [],
    reports: [],
    slaHistory: [],
    speculators: buildSpeculators(cfg, spbu.length, mulberry32(cfg.seed + 1)),
    attemptAcc: 0,
    series: [],
    transitions: [],
    everEmpty: new Set<number>(),
    crisisModeEverActive: false,
    marks: {
      watchAt: null,
      crisisAt: null,
      firstEmptyAt: null,
      infoPublishedAt: null,
      policyIssuedAt: null,
      normalAgainAt: null,
    },
    totals: {
      soldKL: 0,
      deliveredKL: 0,
      unservedKL: 0,
      hoardedKL: 0,
      blockedKL: 0,
      rejectedTx: 0,
      rejectedToday: 0,
      stockoutHours: 0,
      nonNormalHours: 0,
      peakQueueMinutes: 0,
      minCoverHours: Infinity,
    },
  };

  evaluate(sim);
  return sim;
}

function addLog(
  sim: SimulationState,
  kind: SimLogEntry["kind"],
  text: string,
): void {
  sim.log.push({ t: sim.t, kind, text });
  if (sim.log.length > MAX_LOG) sim.log.shift();
}

export function isDisrupted(sim: SimulationState): boolean {
  const { disruptionStartHour, disruptionEndHour } = sim.cfg.scenario;
  return sim.t >= disruptionStartHour && sim.t < disruptionEndHour;
}

function salesRate(s: SpbuState): number {
  return Math.max(s.windowSum / 24, s.baseRateKLh);
}

interface DemandFactors {
  normal: number;
  panicServed: number;
  panicBlocked: number;
  hoardServed: number;
  hoardBlocked: number;
}

function demandFactors(sim: SimulationState): DemandFactors {
  const model = sim.cfg.model;
  const surge =
    model.panicIncrease *
    sim.panic *
    (sim.infoPublished ? 1 - model.riskCommCut : 1);
  const quotaCut = sim.crisisMode.active ? model.quotaPanicCut : 0;
  const hoard = model.hoardShare * sim.panic;
  const lock = sim.crisisMode.active ? model.lockEffectiveness : 0;
  return {
    normal: 1 - (sim.wfhActive ? model.wfhDemandCut : 0),
    panicServed: surge * (1 - quotaCut),
    panicBlocked: surge * quotaCut,
    hoardServed: hoard * (1 - lock),
    hoardBlocked: hoard * lock,
  };
}

function servedFactor(f: DemandFactors): number {
  return f.normal + f.panicServed + f.hoardServed;
}

export function demandRatio(sim: SimulationState): number {
  const f = demandFactors(sim);
  return f.normal + f.panicServed + f.panicBlocked + f.hoardServed + f.hoardBlocked;
}

function updateSources(sim: SimulationState): void {
  const { supply, scenario } = sim.cfg;
  const disrupted = isDisrupted(sim);
  for (const source of sim.sources) {
    if (source.primary) {
      const normalRate = (sim.dailyDemandKL / 24) * supply.headroom;
      const depleted =
        sim.region.stockKL < sim.initialStockKL * supply.catchUpBelowShare;
      const recovering = depleted ? supply.catchUpFactor : 1;
      source.rateKLh =
        normalRate * (disrupted ? scenario.supplyFactorDisrupted : recovering);
      source.leadHours = disrupted
        ? supply.leadDisruptedHours
        : supply.leadNormalHours;
    }
    const cap = source.rateKLh * supply.bucketCapHours;
    if (source.bucketKL < cap) {
      source.bucketKL = Math.min(
        cap,
        source.bucketKL + source.rateKLh * sim.cfg.tickHours,
      );
    }
  }
}

function deliver(sim: SimulationState): void {
  sim.trucks = sim.trucks.filter((truck) => {
    if (truck.etaAt > sim.t) return true;
    const s = sim.spbu[truck.to];
    if (s) {
      s.stockKL += truck.volumeKL;
      s.incomingKL -= truck.volumeKL;
      sim.totals.deliveredKL += truck.volumeKL;
    }
    return false;
  });
}

function recordOffenders(sim: SimulationState, attempts: number): void {
  sim.attemptAcc += attempts;
  const rnd = mulberry32(sim.cfg.seed + 2 + sim.tick);
  while (sim.attemptAcc >= 1) {
    sim.attemptAcc -= 1;
    const idx = Math.floor(rnd() * sim.speculators.length);
    const target = sim.speculators[idx];
    if (target) target.countToday += 1;
  }
}

function resetDailyCounters(sim: SimulationState): void {
  sim.totals.rejectedToday = 0;
  for (const s of sim.spbu) s.rejectedToday = 0;
  for (const spec of sim.speculators) spec.countToday = 0;
}

function queueMinutes(rho: number, model: SimConfig["model"]): number {
  if (rho >= 1) return model.queueCapMinutes;
  return Math.min(
    model.queueCapMinutes,
    (model.serviceMinutes * rho) / (1 - rho),
  );
}

function sell(sim: SimulationState): void {
  const { model, tickHours: dt } = sim.cfg;
  const f = demandFactors(sim);
  const served = servedFactor(f);
  const hourOfDay = Math.floor(sim.t % 24);
  if (sim.t > 0 && sim.t % 24 === 0) resetDailyCounters(sim);

  let wantRate = 0;
  let openBaseRate = 0;
  let hoardAttempts = 0;
  const diurnalFactor = sim.diurnal[hourOfDay] ?? 1;

  for (const s of sim.spbu) {
    const base = s.baseRateKLh * diurnalFactor * dt;
    const want = base * served;
    const sold = Math.min(s.stockKL, want);
    s.stockKL -= sold;

    const prevSlot = s.window[sim.windowIndex] ?? 0;
    s.windowSum += sold - prevSlot;
    s.window[sim.windowIndex] = sold;

    const blockedKL = base * (f.hoardBlocked + f.panicBlocked);
    const rejected = (base * f.hoardBlocked * 1000) / model.avgHoardLiters;
    s.rejectedToday += rejected;
    hoardAttempts += rejected;

    sim.totals.soldKL += sold;
    sim.totals.unservedKL += want - sold;
    sim.totals.hoardedKL += want > 0 ? base * f.hoardServed * (sold / want) : 0;
    sim.totals.blockedKL += blockedKL;
    sim.totals.rejectedTx += rejected;
    sim.totals.rejectedToday += rejected;

    if (s.stockKL <= 0) {
      sim.totals.stockoutHours += dt;
      sim.everEmpty.add(s.id);
      if (sim.marks.firstEmptyAt === null) sim.marks.firstEmptyAt = sim.t;
    } else {
      openBaseRate += s.baseRateKLh;
    }
    wantRate += want / dt;
  }

  const windowLen = sim.spbu[0]?.window.length ?? 96;
  sim.windowIndex = (sim.windowIndex + 1) % windowLen;
  recordOffenders(sim, hoardAttempts);

  const rho =
    openBaseRate > 0 ? wantRate / (openBaseRate * model.serviceHeadroom) : Infinity;
  sim.region.queueMinutes = queueMinutes(rho, model);
}

function truckRoute(sim: SimulationState, source: SupplySourceState): string {
  if (!source.primary) return source.id;
  return isDisrupted(sim) ? "alternatif" : "gumitir";
}

function dispatch(sim: SimulationState): void {
  const { truckKL, reorderHours } = sim.cfg.supply;
  const waiting: SpbuState[] = [];
  for (const s of sim.spbu) {
    s.waitRank = 0;
    const committed = s.stockKL + s.incomingKL;
    s.projHours = committed / salesRate(s);
    if (committed <= s.capacityKL - truckKL && s.projHours < reorderHours) {
      waiting.push(s);
    }
  }
  waiting.sort((a, b) => a.projHours - b.projHours || a.id - b.id);

  let rank = 0;
  for (const s of waiting) {
    const source = sim.sources
      .filter((candidate) => candidate.active && candidate.bucketKL >= truckKL)
      .sort((a, b) => a.leadHours - b.leadHours)[0];
    if (!source) {
      rank += 1;
      s.waitRank = rank;
      continue;
    }
    source.bucketKL -= truckKL;
    s.incomingKL += truckKL;
    sim.trucks.push({
      id: sim.nextTruckId++,
      from: source.id,
      to: s.id,
      route: truckRoute(sim, source),
      volumeKL: truckKL,
      departAt: sim.t,
      etaAt: sim.t + source.leadHours,
    });
  }
}

function evaluate(sim: SimulationState): void {
  const { cfg } = sim;
  const truckKL = cfg.supply.truckKL;
  const active = sim.sources.filter((source) => source.active);
  const supplyRate = sum(active, (source) => source.rateKLh);
  const buckets = sum(active, (source) => source.bucketKL);
  const minLead =
    active.length > 0 ? Math.min(...active.map((source) => source.leadHours)) : Infinity;

  const nextEta = new Map<number, number>();
  for (const truck of sim.trucks) {
    nextEta.set(
      truck.to,
      Math.min(nextEta.get(truck.to) ?? Infinity, truck.etaAt),
    );
  }

  let stock = 0;
  let rate = 0;
  let sold24 = 0;
  let critical = 0;
  let empty = 0;
  const ratios: number[] = [];

  for (const s of sim.spbu) {
    const perHour = salesRate(s);
    s.hoursLeft = hoursOfStock(s.stockKL, perHour);
    const truckEta = nextEta.get(s.id);
    if (truckEta !== undefined) {
      s.etaHours = Math.max(truckEta - sim.t, 0);
    } else if (s.waitRank > 0) {
      const allocationWait =
        supplyRate > 0
          ? Math.max(0, (s.waitRank * truckKL - buckets) / supplyRate)
          : Infinity;
      s.etaHours = minLead + allocationWait;
    } else {
      s.etaHours = minLead;
    }
    s.r = ratioR(s.hoursLeft, s.etaHours);
    s.klass = s.stockKL <= 0 ? "empty" : stockClass(s.hoursLeft, cfg.ews);

    ratios.push(s.r);
    stock += s.stockKL;
    rate += perHour;
    sold24 += s.windowSum;
    if (s.klass === "empty") empty += 1;
    if (s.klass === "empty" || s.klass === "critical") critical += 1;
  }

  sim.region.r = median(ratios);
  sim.region.criticalCount = critical;
  sim.region.emptyCount = empty;
  sim.region.criticalShare = critical / sim.spbu.length;
  sim.region.consumptionRatio = sold24 / sim.dailyDemandKL;
  sim.region.stockKL = stock;
  sim.region.coverHours = rate > 0 ? stock / rate : 0;

  updateStatus(sim, regionStatus(sim.region, cfg.ews));
}

function updateStatus(sim: SimulationState, raw: RegionStatus): void {
  const region = sim.region;
  const current = region.status;
  const floor: RegionStatus =
    current !== "NORMAL" && isDisrupted(sim) ? "WATCH" : "NORMAL";
  const target = STATUS_RANK[raw] >= STATUS_RANK[floor] ? raw : floor;

  for (const level of CALM_LEVELS) {
    if (STATUS_RANK[target] > STATUS_RANK[level]) {
      region.calmSince[level] = null;
    } else if (region.calmSince[level] === null) {
      region.calmSince[level] = sim.t;
    }
  }

  if (STATUS_RANK[target] > STATUS_RANK[current]) {
    setStatus(sim, target);
    return;
  }

  const hold = sim.cfg.ews.recoveryHoldHours;
  const calmEnough = CALM_LEVELS.find((level) => {
    const since = region.calmSince[level];
    return (
      STATUS_RANK[level] < STATUS_RANK[current] &&
      since !== null &&
      sim.t - since >= hold
    );
  });

  if (calmEnough) setStatus(sim, calmEnough);
}

function closeSla(sim: SimulationState): void {
  if (sim.sla) {
    sim.slaHistory.push({ ...sim.sla, closedAt: sim.t });
  }
}

function publishInfo(sim: SimulationState): void {
  if (sim.infoPublished) return;
  sim.infoPublished = true;
  if (sim.marks.infoPublishedAt === null) sim.marks.infoPublishedAt = sim.t;
  addLog(
    sim,
    "info",
    "Official Bulletin #1 published to Public Portal, WhatsApp, and Regency channels",
  );
}

function activatePosLock(sim: SimulationState, tier: "WATCH" | "CRISIS"): void {
  if (sim.crisisMode.active) return;
  sim.crisisMode.active = true;
  sim.crisisMode.since = sim.t;
  sim.crisisMode.triggerTier = tier;
  sim.crisisModeEverActive = true;
  addLog(
    sim,
    "pos",
    `Edge-AI Anti-Hoarding Lock pushed via MQTT to all ${sim.spbu.length} SPBUs (${tier} trigger)`,
  );
}

function setStatus(sim: SimulationState, next: RegionStatus): void {
  const previous = sim.region.status;
  sim.region.status = next;
  sim.transitions.push({ t: sim.t, status: next });
  addLog(sim, "status", `Regional status escalated/updated to ${next}`);

  if (STATUS_RANK[next] > STATUS_RANK[previous] && next !== "NORMAL") {
    if (sim.marks.watchAt === null) sim.marks.watchAt = sim.t;
    if (next === "CRISIS" && sim.marks.crisisAt === null) {
      sim.marks.crisisAt = sim.t;
    }
    closeSla(sim);
    const hours = slaHours(next, sim.cfg) ?? 24;
    sim.sla = {
      status: next,
      startAt: sim.t,
      deadlineAt: sim.t + hours,
      doneAt: sim.policy[next] ? sim.t : null,
    };

    if (!sim.withSystem) return;
    addLog(sim, "sla", `${next} recommendations dispatched to Pemda & Pertamina`);

    if (next === "WATCH" && sim.cfg.lockOnWatch) {
      activatePosLock(sim, "WATCH");
    }
    if (next === "CRISIS") {
      activatePosLock(sim, "CRISIS");
      publishInfo(sim);
    }
    return;
  }

  if (next === "NORMAL") {
    sim.marks.normalAgainAt = sim.t;
    sim.crisisMode.active = false;
    sim.crisisMode.since = null;
    sim.crisisMode.triggerTier = null;
    sim.policy = { WATCH: null, CRISIS: null };
    sim.infoPublished = false;
    sim.wfhActive = false;
    sim.diversion = null;
    closeSla(sim);
    sim.sla = null;
    sim.sources = sim.sources.filter((source) => source.primary);
    for (const terminal of sim.terminals) terminal.divertKLday = 0;
    addLog(sim, "status", "Crisis mode lifted automatically; governance report archived");
  }
}

function updatePanic(sim: SimulationState): void {
  const { model, tickHours: dt } = sim.cfg;
  const triggered =
    sim.region.status === "CRISIS" ||
    sim.region.criticalShare >= model.panicTriggerShare ||
    isDisrupted(sim);
  sim.panic = triggered
    ? Math.min(1, sim.panic + dt / model.panicRiseHours)
    : Math.max(0, sim.panic - dt / model.panicFallHours);
}

function updateTerminals(sim: SimulationState): void {
  const { scenario, tickHours: dt } = sim.cfg;
  const disrupted = isDisrupted(sim);
  sim.terminals.forEach((terminal, index) => {
    const base = sim.cfg.terminals[index];
    if (!base) return;
    let inflow = base.inKLday;
    if (base.primary && disrupted) inflow *= scenario.tankerInflowFactor;
    else if (terminal.stockKL < base.stockKL) {
      inflow *= scenario.tankerCatchUpFactor;
    }
    terminal.netKLday = inflow - base.outKLday - terminal.divertKLday;
    terminal.stockKL = Math.max(
      0,
      terminal.stockKL + (terminal.netKLday * dt) / 24,
    );
    terminal.days = terminal.stockKL / base.outKLday;
  });
}

export function pendingPolicyStatus(sim: SimulationState): "WATCH" | "CRISIS" | null {
  return sim.sla && sim.sla.doneAt === null ? sim.sla.status : null;
}

export function planDiversion(
  deficitKLday: number,
  terminals: readonly TerminalConfig[],
): DiversionAllocation[] {
  const plan: DiversionAllocation[] = [];
  let remaining = deficitKLday;
  const candidates = terminals
    .filter((t) => (t.spareKLday ?? 0) > 0)
    .sort((a, b) => (a.leadHours ?? 99) - (b.leadHours ?? 99));

  for (const terminal of candidates) {
    if (remaining <= 0) break;
    const spare = terminal.spareKLday ?? 0;
    const kLday = Math.min(spare, remaining);
    plan.push({
      terminalId: terminal.id,
      name: terminal.name,
      kLday,
      leadHours: terminal.leadHours ?? 10,
      costPct: terminal.costPct ?? 0,
    });
    remaining -= kLday;
  }
  return plan;
}

function requestDiversion(sim: SimulationState): void {
  const { supply } = sim.cfg;
  const demandKLday = sim.dailyDemandKL * servedFactor(demandFactors(sim));
  const primary = sim.sources.find((source) => source.primary);
  const primaryKLday = (primary?.rateKLh ?? 0) * 24;
  const deficitKLday = Math.ceil(Math.max(0, demandKLday - primaryKLday) / 10) * 10;
  const plan = planDiversion(deficitKLday, sim.cfg.terminals);
  const trucks = sum(plan, (item) =>
    Math.ceil(((item.kLday / supply.truckKL) * item.leadHours * 2) / 24),
  );
  sim.diversion = {
    requestedAt: sim.t,
    approvedAt: null,
    deficitKLday,
    plan,
    trucks,
  };
  addLog(
    sim,
    "supply",
    `Cross-terminal bridging request (${deficitKLday} kL/day) sent to Pertamina Patra Niaga`,
  );
}

export function approvePolicy(sim: SimulationState, itemIds?: string[]): boolean {
  const status = pendingPolicyStatus(sim);
  if (!status || !sim.sla) return false;

  const items = recommendations(status, sim.cfg)
    .filter((item) =>
      item.auto ? sim.withSystem : !itemIds || itemIds.includes(item.id),
    )
    .map((item) => item.id);

  sim.policy[status] = { at: sim.t, items };
  sim.sla.doneAt = sim.t;
  if (status === "CRISIS" && sim.marks.policyIssuedAt === null) {
    sim.marks.policyIssuedAt = sim.t;
  }

  addLog(
    sim,
    "policy",
    status === "CRISIS"
      ? "CRISIS directives approved; emergency circular issued within SLA"
      : "WATCH directives approved; public bulletin & standby active",
  );

  if (items.includes("official-info")) publishInfo(sim);
  if (items.includes("wfh")) sim.wfhActive = true;
  if (items.includes("supply-diversion") && !sim.diversion) {
    requestDiversion(sim);
  }
  return true;
}

export function approveDiversion(sim: SimulationState): boolean {
  const diversion = sim.diversion;
  if (!diversion || diversion.approvedAt !== null) return false;
  diversion.approvedAt = sim.t;

  for (const item of diversion.plan) {
    sim.sources.push({
      id: item.terminalId,
      name: item.name,
      primary: false,
      active: true,
      rateKLh: item.kLday / 24,
      leadHours: item.leadHours,
      bucketKL: 0,
    });
    const terminal = sim.terminals.find((t) => t.id === item.terminalId);
    if (terminal) terminal.divertKLday = item.kLday;
  }

  addLog(
    sim,
    "supply",
    "Pertamina approved bridging diversion; tanker fleet dispatched from Malang & Surabaya",
  );
  return true;
}

export function autoRespond(sim: SimulationState): void {
  const { scenario } = sim.cfg;
  const pending = pendingPolicyStatus(sim);
  if (pending && sim.sla) {
    const delay =
      pending === "CRISIS" ? scenario.policyDelayHours : scenario.watchDelayHours;
    if (sim.t - sim.sla.startAt >= delay) {
      approvePolicy(sim);
    }
  }
  const diversion = sim.diversion;
  if (
    diversion &&
    diversion.approvedAt === null &&
    sim.t - diversion.requestedAt >= scenario.dispatchDelayHours
  ) {
    approveDiversion(sim);
  }
}

function baselineResponse(sim: SimulationState): void {
  const krisisAt = sim.marks.crisisAt;
  if (krisisAt === null || pendingPolicyStatus(sim) !== "CRISIS") return;
  if (sim.t - krisisAt < sim.cfg.scenario.baselinePolicyDelayHours) return;
  approvePolicy(sim);
  approveDiversion(sim);
}

function clarifyHoaxes(sim: SimulationState): void {
  for (const report of sim.reports) {
    if (report.type !== "hoax" || report.clarifiedAt !== null) continue;
    if (sim.t - report.t < sim.cfg.scenario.hoaxClarifyHours) continue;
    report.clarifiedAt = sim.t;
    addLog(sim, "clarify", "Official hoax clarification published on Public Portal");
  }
}

function record(sim: SimulationState): void {
  sim.series.push({
    t: sim.t,
    stockKL: sim.region.stockKL,
    coverHours: sim.region.coverHours,
    emptyCount: sim.region.emptyCount,
    criticalCount: sim.region.criticalCount,
    r: sim.region.r,
    status: sim.region.status,
    queueMinutes: sim.region.queueMinutes,
    inTransit: sim.trucks.length,
    consumptionRatio: sim.region.consumptionRatio,
    rejectedToday: sim.totals.rejectedToday,
    unservedKL: sim.totals.unservedKL,
  });
}

export function step(sim: SimulationState): void {
  const dt = sim.cfg.tickHours;
  updateSources(sim);
  deliver(sim);
  sell(sim);
  dispatch(sim);
  evaluate(sim);
  updatePanic(sim);
  updateTerminals(sim);
  if (sim.withSystem) clarifyHoaxes(sim);
  if (!sim.withSystem) baselineResponse(sim);

  if (sim.region.status !== "NORMAL") sim.totals.nonNormalHours += dt;
  sim.totals.peakQueueMinutes = Math.max(
    sim.totals.peakQueueMinutes,
    sim.region.queueMinutes,
  );
  sim.totals.minCoverHours = Math.min(
    sim.totals.minCoverHours,
    sim.region.coverHours,
  );

  if (sim.tick % Math.round(1 / dt) === 0) record(sim);

  sim.tick += 1;
  sim.t = sim.tick * dt;
}

export function runScenario(
  cfg: SimConfig = DEFAULT_CONFIG,
  options: { withSystem: boolean } = { withSystem: true },
): SimulationState {
  const sim = createSim(cfg, options);
  const ticks = Math.round((cfg.scenario.days * 24) / cfg.tickHours);
  for (let i = 0; i < ticks; i++) {
    step(sim);
    if (options.withSystem) autoRespond(sim);
  }
  return sim;
}

export function metrics(sim: SimulationState): SimulationMetrics {
  const { marks, totals } = sim;
  const responded = marks.policyIssuedAt !== null && marks.crisisAt !== null;
  const highestStatus: RegionStatus =
    marks.crisisAt !== null
      ? "CRISIS"
      : marks.watchAt !== null
        ? "WATCH"
        : "NORMAL";

  return {
    watchAt: marks.watchAt,
    crisisAt: marks.crisisAt,
    firstEmptyAt: marks.firstEmptyAt,
    infoPublishedAt: marks.infoPublishedAt,
    policyIssuedAt: marks.policyIssuedAt,
    normalAgainAt: marks.normalAgainAt,
    infoLatencyHours:
      marks.infoPublishedAt !== null
        ? Math.max(0, marks.infoPublishedAt - sim.cfg.scenario.disruptionStartHour)
        : null,
    policyResponseHours: responded
      ? (marks.policyIssuedAt ?? 0) - (marks.crisisAt ?? 0)
      : null,
    spbuEverEmpty: sim.everEmpty.size,
    totalSpbu: sim.spbu.length,
    stockoutHours: totals.stockoutHours,
    nonNormalHours: totals.nonNormalHours,
    unservedKL: totals.unservedKL,
    hoardedKL: totals.hoardedKL,
    blockedKL: totals.blockedKL,
    rejectedTx: Math.round(totals.rejectedTx),
    peakQueueMinutes: totals.peakQueueMinutes,
    minCoverHours: totals.minCoverHours,
    soldKL: totals.soldKL,
    deliveredKL: totals.deliveredKL,
    crisisModeEverActive: sim.crisisModeEverActive,
    highestStatus,
  };
}

export function computeImpactMetrics(
  baseline: SimulationMetrics,
  withSystem: SimulationMetrics,
): ImpactMetrics {
  const avoidedUnservedLiters = Math.max(0, baseline.unservedKL - withSystem.unservedKL) * 1000;
  const avoidedHoardedLiters = Math.max(0, baseline.hoardedKL - withSystem.hoardedKL) * 1000;
  const avoidedBlackMarketCostIDR =
    (avoidedUnservedLiters + avoidedHoardedLiters) *
    IMPACT_CONSTANTS.blackMarketPremiumIDRPerLiter;

  const avoidedStockoutHours = Math.max(0, baseline.stockoutHours - withSystem.stockoutHours);
  const avgQueuedVehiclesPerStockoutHour = 18;
  const avoidedIdlingLiters =
    avoidedStockoutHours *
    avgQueuedVehiclesPerStockoutHour *
    IMPACT_CONSTANTS.avgIdlingLitersPerVehicleHour;
  const avoidedIdlingCo2Kg = avoidedIdlingLiters * IMPACT_CONSTANTS.co2KgPerLiterGasoline;

  const baseLatency = baseline.policyResponseHours ?? 120;
  const sysLatency = withSystem.infoLatencyHours ?? withSystem.policyResponseHours ?? 24;
  const latencyReductionPct =
    baseLatency > 0 ? Math.max(0, ((baseLatency - sysLatency) / baseLatency) * 100) : 0;

  return {
    avoidedBlackMarketCostIDR: Math.round(avoidedBlackMarketCostIDR),
    avoidedIdlingCo2Kg: Math.round(avoidedIdlingCo2Kg),
    avoidedStockoutStations: Math.max(0, baseline.spbuEverEmpty - withSystem.spbuEverEmpty),
    latencyReductionPct: Number(latencyReductionPct.toFixed(1)),
  };
}

export function projectStock(
  input: {
    stockKL: number;
    demandKLh: number;
    arrivals: { inHours: number; volumeKL: number }[];
    inflows: { afterHours: number; rateKLh: number }[];
    capKL?: number;
  },
  hours: number,
): { h: number; stockKL: number }[] {
  const cap = input.capKL ?? Infinity;
  const points = [{ h: 0, stockKL: input.stockKL }];
  let stock = input.stockKL;

  for (let h = 1; h <= hours; h++) {
    const arriving = sum(
      input.arrivals.filter((a) => a.inHours > h - 1 && a.inHours <= h),
      (a) => a.volumeKL,
    );
    const inflow = sum(
      input.inflows.filter((s) => h - 1 >= s.afterHours),
      (s) => s.rateKLh,
    );
    stock = Math.min(cap, Math.max(0, stock - input.demandKLh + arriving + inflow));
    points.push({ h, stockKL: stock });
  }
  return points;
}

export function stockOutlook(sim: SimulationState, hours = 48): {
  critical: number;
  points: { h: number; stockKL: number }[];
  criticalIn: number | null;
  emptyIn: number | null;
} {
  const demandKLh = (sim.dailyDemandKL / 24) * servedFactor(demandFactors(sim));
  const critical = demandKLh * sim.cfg.ews.stockCriticalHours;
  const points = projectStock(
    {
      stockKL: sim.region.stockKL,
      demandKLh,
      capKL: sim.capacityKL,
      arrivals: sim.trucks.map((truck) => ({
        inHours: truck.etaAt - sim.t,
        volumeKL: truck.volumeKL,
      })),
      inflows: sim.sources
        .filter((s) => s.active)
        .map((s) => ({ afterHours: s.leadHours, rateKLh: s.rateKLh })),
    },
    hours,
  );
  const crossing = points.find((p) => p.stockKL < critical);
  const empty = points.find((p) => p.stockKL <= 0);
  return {
    critical,
    points,
    criticalIn: crossing ? crossing.h : null,
    emptyIn: empty ? empty.h : null,
  };
}

export function pointAlong(
  path: readonly [number, number][],
  fraction: number,
): [number, number] {
  const first = path[0] ?? [0, 0];
  const last = path[path.length - 1] ?? first;
  if (path.length < 2) return [first[0], first[1]];

  const clamped = Math.min(1, Math.max(0, fraction));
  const lengths: number[] = [];
  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1] ?? first;
    const curr = path[i] ?? last;
    lengths.push(Math.hypot(curr[0] - prev[0], curr[1] - prev[1]));
  }

  let remaining = clamped * sum(lengths, (len) => len);
  for (let i = 0; i < lengths.length; i++) {
    const segLen = lengths[i] ?? 0;
    const start = path[i] ?? first;
    const end = path[i + 1] ?? last;
    if (remaining <= segLen && segLen > 0) {
      const ratio = remaining / segLen;
      return [
        start[0] + (end[0] - start[0]) * ratio,
        start[1] + (end[1] - start[1]) * ratio,
      ];
    }
    remaining -= segLen;
  }
  return [last[0], last[1]];
}

export function truckPosition(
  sim: SimulationState,
  truck: TruckState,
): [number, number] {
  const target = sim.spbu[truck.to];
  const routeCoords = sim.cfg.routes[truck.route] ?? [];
  const path: [number, number][] = [
    ...routeCoords,
    sim.cfg.hub,
    target ? [target.lat, target.lng] : sim.cfg.hub,
  ];
  const duration = Math.max(0.01, truck.etaAt - truck.departAt);
  return pointAlong(path, (sim.t - truck.departAt) / duration);
}

export function slaCompliance(sim: SimulationState): {
  onTime: number;
  total: number;
  pending: number;
} {
  const all = sim.sla
    ? [...sim.slaHistory, { ...sim.sla, closedAt: null }]
    : sim.slaHistory;
  const result = { onTime: 0, total: 0, pending: 0 };
  for (const sla of all) {
    if (sla.doneAt !== null) {
      result.total += 1;
      if (sla.doneAt <= sla.deadlineAt) result.onTime += 1;
    } else if ((sla.closedAt ?? sim.t) > sla.deadlineAt) {
      result.total += 1;
    } else if (sla.closedAt === null) {
      result.pending += 1;
    }
  }
  return result;
}

export function addReport(sim: SimulationState, raw: CitizenReportInput): boolean {
  const parsed = CitizenReportInputSchema.safeParse(raw);
  if (!parsed.success) return false;
  sim.reports.push({
    id: `RPT-${String(sim.reports.length + 1).padStart(3, "0")}`,
    t: sim.t,
    type: parsed.data.type,
    text: parsed.data.text,
    clarifiedAt: null,
  });
  addLog(sim, "report", `Citizen report received (${parsed.data.type})`);
  return true;
}

export function setCrisisQuota(sim: SimulationState, raw: QuotaConfig): boolean {
  const parsed = QuotaConfigSchema.safeParse(raw);
  if (!parsed.success) return false;
  sim.crisisMode.quota = { ...parsed.data };
  addLog(
    sim,
    "pos",
    `POS quota updated via MQTT (Motorcycle ${parsed.data.motorcycle}L / Car ${parsed.data.car}L / Commercial ${parsed.data.commercial}L)`,
  );
  return true;
}

/** Served regional demand in kL/day under current panic, WFH, and lock factors. */
export function regionalDemandKLday(sim: SimulationState): number {
  return sim.dailyDemandKL * servedFactor(demandFactors(sim));
}

/**
 * v2 policy toggle: pre-emptive Edge-AI POS lock on WATCH. Enabling it while the
 * region is already in WATCH activates the lock immediately; disabling it never
 * lifts an active lock (the lock lifts only on recovery to NORMAL).
 */
export function setLockOnWatch(sim: SimulationState, enabled: boolean): void {
  if (sim.cfg.lockOnWatch === enabled) return;
  sim.cfg = { ...sim.cfg, lockOnWatch: enabled };
  addLog(
    sim,
    "pos",
    enabled
      ? "Pre-emptive Lock on WATCH (v2) enabled via MQTT policy push"
      : "Pre-emptive Lock on WATCH (v2) disabled; lock engages at CRISIS only",
  );
  if (enabled && sim.withSystem && sim.region.status === "WATCH") {
    activatePosLock(sim, "WATCH");
  }
}
