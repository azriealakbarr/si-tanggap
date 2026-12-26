import { z } from "zod";

export const RegionStatusSchema = z.enum(["NORMAL", "WATCH", "CRISIS"]);
export type RegionStatus = z.infer<typeof RegionStatusSchema>;

export const StockClassSchema = z.enum(["safe", "watch", "critical", "empty"]);
export type StockClass = z.infer<typeof StockClassSchema>;

export const VehicleTypeSchema = z.enum(["motorcycle", "car", "commercial"]);
export type VehicleType = z.infer<typeof VehicleTypeSchema>;

export const QuotaConfigSchema = z.object({
  motorcycle: z.number().int().min(1).max(200),
  car: z.number().int().min(1).max(200),
  commercial: z.number().int().min(1).max(200),
});
export type QuotaConfig = z.infer<typeof QuotaConfigSchema>;

const CitizenReportTypeSchema = z.enum(["hoarding", "hoax"]);
type CitizenReportType = z.infer<typeof CitizenReportTypeSchema>;

export const CitizenReportInputSchema = z.object({
  type: CitizenReportTypeSchema,
  text: z.string().trim().min(1).max(200),
});
export type CitizenReportInput = z.infer<typeof CitizenReportInputSchema>;

export const AnprFrameInputSchema = z.object({
  plateRaw: z.string().min(1),
  vehicleType: VehicleTypeSchema,
  jerrycanDetected: z.boolean(),
  modifiedTankDetected: z.boolean(),
  officialExemptionLetter: z.boolean().default(false),
  ocrConfidence: z.number().min(0).max(1),
  yoloConfidence: z.number().min(0).max(1),
  litersUsedToday: z.number().min(0),
  requestedLiters: z.number().min(0).default(5),
});
export type AnprFrameInput = z.infer<typeof AnprFrameInputSchema>;

export type BlockReason =
  | "ok"
  | "exemption-approved"
  | "jerrycan-detected"
  | "modified-tank-detected"
  | "daily-quota-exhausted"
  | "invalid-plate"
  | "unknown-vehicle";

export interface PosDecision {
  allowed: boolean;
  maxLiters: number;
  reason: BlockReason;
  normalizedPlate: string | null;
  plateToken: string | null;
}

export interface PolicyRecommendation {
  id: string;
  label: string;
  owner: string;
  auto?: boolean;
}

export interface TerminalConfig {
  id: string;
  name: string;
  lat: number;
  lng: number;
  stockKL: number;
  inKLday: number;
  outKLday: number;
  primary?: boolean;
  spareKLday?: number;
  leadHours?: number;
  costPct?: number;
}

export interface StationSite {
  /** Pertamina station number, e.g. "54.681.04". */
  code: string;
  name: string;
  /** Kecamatan. */
  district: string;
  lat: number;
  lng: number;
}

export interface SimConfig {
  seed: number;
  tickHours: number;
  ews: {
    rNormal: number;
    rCrisis: number;
    consumptionWatch: number;
    criticalShareCrisis: number;
    stockSafeHours: number;
    stockCriticalHours: number;
    recoveryHoldHours: number;
  };
  slaHours: Record<"WATCH" | "CRISIS", number>;
  recommendations: Record<"WATCH" | "CRISIS", PolicyRecommendation[]>;
  quota: QuotaConfig;
  lockOnWatch: boolean;
  model: {
    panicIncrease: number;
    panicTriggerShare: number;
    panicRiseHours: number;
    panicFallHours: number;
    hoardShare: number;
    riskCommCut: number;
    quotaPanicCut: number;
    lockEffectiveness: number;
    wfhDemandCut: number;
    serviceHeadroom: number;
    serviceMinutes: number;
    queueCapMinutes: number;
    avgHoardLiters: number;
    speculatorPool: number;
  };
  supply: {
    truckKL: number;
    headroom: number;
    leadNormalHours: number;
    leadDisruptedHours: number;
    bucketCapHours: number;
    reorderHours: number;
    catchUpFactor: number;
    catchUpBelowShare: number;
  };
  scenario: {
    days: number;
    disruptionStartHour: number;
    disruptionEndHour: number;
    supplyFactorDisrupted: number;
    tankerInflowFactor: number;
    tankerCatchUpFactor: number;
    watchDelayHours: number;
    policyDelayHours: number;
    hoaxClarifyHours: number;
    dispatchDelayHours: number;
    baselinePolicyDelayHours: number;
  };
  terminalDays: {
    crisis: number;
    low: number;
    high: number;
  };
  terminals: TerminalConfig[];
  hub: [number, number];
  routes: Record<string, [number, number][]>;
  spbuProfile: {
    targetDailyDemandKL: number;
    urbanWeight: number;
    ruralWeight: number;
    capacityDays: number;
    initialFillMin: number;
    initialFillSpread: number;
  };
  userLocation: { name: string; lat: number; lng: number };
  posStation: { spbuName: string; pump: number };
  diurnal: number[];
  stations: readonly StationSite[];
  /** Districts whose stations carry the higher urban demand weight. */
  urbanDistricts: readonly string[];
}

export interface SpbuState {
  id: number;
  code: string;
  name: string;
  district: string;
  urban: boolean;
  lat: number;
  lng: number;
  baseRateKLh: number;
  capacityKL: number;
  stockKL: number;
  incomingKL: number;
  window: number[];
  windowSum: number;
  waitRank: number;
  projHours: number;
  hoursLeft: number;
  etaHours: number;
  r: number;
  klass: StockClass;
  rejectedToday: number;
}

export interface TruckState {
  id: number;
  from: string;
  to: number;
  route: string;
  volumeKL: number;
  departAt: number;
  etaAt: number;
}

export interface SupplySourceState {
  id: string;
  name: string;
  primary: boolean;
  active: boolean;
  rateKLh: number;
  leadHours: number;
  bucketKL: number;
}

export interface TerminalState {
  id: string;
  name: string;
  stockKL: number;
  days: number;
  netKLday: number;
  divertKLday: number;
}

export interface SlaRecord {
  status: "WATCH" | "CRISIS";
  startAt: number;
  deadlineAt: number;
  doneAt: number | null;
  closedAt?: number | null;
}

export interface DiversionAllocation {
  terminalId: string;
  name: string;
  kLday: number;
  leadHours: number;
  costPct: number;
}

export interface DiversionState {
  requestedAt: number;
  approvedAt: number | null;
  deficitKLday: number;
  plan: DiversionAllocation[];
  trucks: number;
}

export interface PolicyApproval {
  at: number;
  items: string[];
}

export interface SimLogEntry {
  t: number;
  kind: "status" | "sla" | "pos" | "info" | "policy" | "supply" | "report" | "clarify";
  text: string;
}

export interface CitizenReportRecord {
  id: string;
  t: number;
  type: CitizenReportType;
  text: string;
  clarifiedAt: number | null;
}

export interface SpeculatorRecord {
  plateMasked: string;
  spbuId: number;
  reason: "jerrycan-detected" | "modified-tank-detected" | "daily-quota-exhausted";
  countToday: number;
}

export interface SeriesPoint {
  t: number;
  stockKL: number;
  coverHours: number;
  emptyCount: number;
  criticalCount: number;
  r: number;
  status: RegionStatus;
  queueMinutes: number;
  inTransit: number;
  consumptionRatio: number;
  rejectedToday: number;
  /** Cumulative unserved demand since t = 0 (kL). */
  unservedKL: number;
}

export interface SimulationState {
  cfg: SimConfig;
  withSystem: boolean;
  scene: string | null;
  t: number;
  tick: number;
  windowIndex: number;
  spbu: SpbuState[];
  trucks: TruckState[];
  nextTruckId: number;
  dailyDemandKL: number;
  capacityKL: number;
  initialStockKL: number;
  diurnal: number[];
  sources: SupplySourceState[];
  terminals: TerminalState[];
  region: {
    status: RegionStatus;
    r: number;
    criticalShare: number;
    criticalCount: number;
    emptyCount: number;
    consumptionRatio: number;
    coverHours: number;
    stockKL: number;
    queueMinutes: number;
    calmSince: Record<"NORMAL" | "WATCH", number | null>;
  };
  panic: number;
  crisisMode: {
    active: boolean;
    since: number | null;
    triggerTier: "WATCH" | "CRISIS" | null;
    quota: QuotaConfig;
  };
  policy: Record<"WATCH" | "CRISIS", PolicyApproval | null>;
  infoPublished: boolean;
  wfhActive: boolean;
  diversion: DiversionState | null;
  sla: SlaRecord | null;
  log: SimLogEntry[];
  reports: CitizenReportRecord[];
  slaHistory: SlaRecord[];
  speculators: SpeculatorRecord[];
  attemptAcc: number;
  series: SeriesPoint[];
  transitions: { t: number; status: RegionStatus }[];
  everEmpty: Set<number>;
  crisisModeEverActive: boolean;
  marks: {
    watchAt: number | null;
    crisisAt: number | null;
    firstEmptyAt: number | null;
    infoPublishedAt: number | null;
    policyIssuedAt: number | null;
    normalAgainAt: number | null;
  };
  totals: {
    soldKL: number;
    deliveredKL: number;
    unservedKL: number;
    hoardedKL: number;
    blockedKL: number;
    rejectedTx: number;
    rejectedToday: number;
    stockoutHours: number;
    nonNormalHours: number;
    peakQueueMinutes: number;
    minCoverHours: number;
  };
}

export interface SimulationMetrics {
  watchAt: number | null;
  crisisAt: number | null;
  firstEmptyAt: number | null;
  infoPublishedAt: number | null;
  policyIssuedAt: number | null;
  normalAgainAt: number | null;
  infoLatencyHours: number | null;
  policyResponseHours: number | null;
  spbuEverEmpty: number;
  totalSpbu: number;
  stockoutHours: number;
  nonNormalHours: number;
  unservedKL: number;
  hoardedKL: number;
  blockedKL: number;
  rejectedTx: number;
  peakQueueMinutes: number;
  minCoverHours: number;
  soldKL: number;
  deliveredKL: number;
  crisisModeEverActive: boolean;
  highestStatus: RegionStatus;
}

export interface ImpactMetrics {
  avoidedBlackMarketCostIDR: number;
  avoidedIdlingCo2Kg: number;
  avoidedStockoutStations: number;
  latencyReductionPct: number;
}
