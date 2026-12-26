import type { SimConfig } from "./types";

/**
 * Calibrated Jember Regency Simulation Configuration (SI-TANGGAP v2).
 * Grounded in public operational figures cited in the GIVA 2026 study:
 * - 41 SPBUs in Jember Regency, ~650 kL/day normal daily demand (ANTARA / Hiswana Migas 2026)
 * - 7h normal lead time from TBBM Tanjungwangi -> 12h disrupted via Gumitir/Ketapang (BPH Migas)
 * - 10h bridging lead time from TBBM Surabaya Group, 6h from TBBM Malang (480 kL/day reserve)
 * - +45% panic demand surge (952 kL/day realized vs 650 kL/day normal, Hiswana Migas Sep 2026)
 * All station-level telemetry and plate identifiers are simulated (Simulated Telemetry Sandbox).
 */
export const DEFAULT_CONFIG: SimConfig = {
  seed: 20261,
  tickHours: 0.25, // 15-minute ATG + POS + GPS ingestion cycle

  ews: {
    rNormal: 1.5,
    rCrisis: 1.0,
    consumptionWatch: 1.2,
    criticalShareCrisis: 0.3,
    stockSafeHours: 24,
    stockCriticalHours: 6,
    recoveryHoldHours: 24,
  },

  slaHours: {
    WATCH: 6,
    CRISIS: 24,
  },

  recommendations: {
    WATCH: [
      {
        id: "official-info",
        label: "Publish single-source official status & station map",
        owner: "Jember Regency Govt & Pertamina Patra Niaga",
      },
      {
        id: "field-standby",
        label: "Place Dishub, Satpol PP & Polres on standby",
        owner: "Dishub / Satpol PP / Polres Jember",
      },
      {
        id: "reserve-prep",
        label: "Stage bridging fleet from TBBM Malang & Surabaya Group",
        owner: "Pertamina Patra Niaga Regional Jatimbalinus",
      },
    ],
    CRISIS: [
      {
        id: "wfh",
        label: "Issue ASN WFH & remote schooling circular",
        owner: "Regent / BKPSDM / Education Office",
      },
      {
        id: "priority-lane",
        label: "Activate essential worker priority fueling lanes",
        owner: "Dishub & Polres Jember",
      },
      {
        id: "service-hours",
        label: "Enforce queue operating window 05:00-22:00 WIB",
        owner: "Dishub / Satpol PP",
      },
      {
        id: "pos-lock",
        label: "Enforce Edge-AI ANPR quota lock & jerrycan block",
        owner: "Pertamina POS Edge Sync (automatic)",
        auto: true,
      },
      {
        id: "supply-diversion",
        label: "Request cross-terminal bridging dispatch (Malang & Surabaya)",
        owner: "Jember Regency Govt -> Pertamina Patra Niaga",
      },
    ],
  },

  quota: {
    motorcycle: 5,
    car: 20,
    commercial: 60,
  },

  // v2 enhancement from IKMS conclusion: optionally activate Edge-AI POS lock at WATCH tier
  lockOnWatch: false,

  model: {
    panicIncrease: 0.45,
    panicTriggerShare: 0.1,
    panicRiseHours: 6,
    panicFallHours: 24,
    hoardShare: 0.08,
    riskCommCut: 0.4,
    quotaPanicCut: 0.8,
    lockEffectiveness: 0.9,
    wfhDemandCut: 0.1,
    serviceHeadroom: 2.2,
    serviceMinutes: 4,
    queueCapMinutes: 210, // 3.5 hours max observed queue
    avgHoardLiters: 30,
    speculatorPool: 400,
  },

  supply: {
    truckKL: 16,
    headroom: 1.15,
    leadNormalHours: 7,
    leadDisruptedHours: 12,
    bucketCapHours: 6,
    reorderHours: 36,
    catchUpFactor: 1.466, // 146.6% recovery supply factor (ANTARA Sep 2026)
    catchUpBelowShare: 0.9,
  },

  scenario: {
    days: 14,
    disruptionStartHour: 30, // Day 2, 06:00 WIB
    disruptionEndHour: 174, // 144h (6-day) bottleneck disruption
    supplyFactorDisrupted: 0.5,
    tankerInflowFactor: 0.6,
    tankerCatchUpFactor: 1.25,
    watchDelayHours: 1,
    policyDelayHours: 3,
    hoaxClarifyHours: 2,
    dispatchDelayHours: 1,
    baselinePolicyDelayHours: 120, // 5-day reactive delay observed in Jul 2025
  },

  terminalDays: {
    crisis: 1.5,
    low: 2.0,
    high: 5.0,
  },

  terminals: [
    {
      id: "tanjungwangi",
      name: "TBBM Tanjungwangi",
      lat: -8.126,
      lng: 114.399,
      stockKL: 9000,
      inKLday: 3000,
      outKLday: 3000,
      primary: true,
    },
    {
      id: "malang",
      name: "TBBM Malang",
      lat: -7.93,
      lng: 112.65,
      stockKL: 4100,
      inKLday: 1000,
      outKLday: 1000,
      spareKLday: 180,
      leadHours: 6,
      costPct: 5,
    },
    {
      id: "surabaya",
      name: "TBBM Surabaya Group",
      lat: -7.21,
      lng: 112.73,
      stockKL: 65000,
      inKLday: 10000,
      outKLday: 10000,
      spareKLday: 300,
      leadHours: 10,
      costPct: 8,
    },
  ],

  hub: [-8.17, 113.7],

  routes: {
    gumitir: [
      [-8.126, 114.399],
      [-8.219, 114.369],
      [-8.367, 114.15],
      [-8.29, 113.99],
      [-8.27, 113.93],
      [-8.22, 113.87],
      [-8.19, 113.8],
    ],
    alternatif: [
      [-8.126, 114.399],
      [-7.706, 114.009],
      [-7.913, 113.821],
      [-8.11, 113.74],
    ],
    malang: [
      [-7.93, 112.65],
      [-8.133, 113.224],
      [-8.16, 113.45],
    ],
    surabaya: [
      [-7.21, 112.73],
      [-7.645, 112.907],
      [-7.754, 113.215],
      [-8.133, 113.224],
      [-8.16, 113.45],
    ],
  },

  spbuProfile: {
    targetDailyDemandKL: 650,
    urbanWeight: 1.25,
    ruralWeight: 0.92,
    capacityDays: 2.4,
    initialFillMin: 0.6,
    initialFillSpread: 0.25,
    jitterDeg: 0.025,
  },

  userLocation: { name: "Alun-Alun Jember", lat: -8.1689, lng: 113.7022 },
  posStation: { spbuName: "SPBU Tawang Alun", pump: 3 },

  diurnal: [
    0.25, 0.2, 0.2, 0.2, 0.3, 0.6, 1.1, 1.5, 1.5, 1.3, 1.1, 1.1, 1.2, 1.1,
    1.0, 1.1, 1.4, 1.6, 1.5, 1.3, 1.1, 0.9, 0.6, 0.4,
  ],

  // 41 SPBUs in Jember Regency (10 in core urban districts Kaliwates/Sumbersari/Patrang + 31 across surrounding districts)
  districts: [
    {
      name: "Kaliwates",
      lat: -8.1845,
      lng: 113.668,
      count: 4,
      urban: true,
      names: ["SPBU Gajah Mada", "SPBU Mangli", "SPBU Kaliwates", "SPBU Hayam Wuruk"],
    },
    {
      name: "Sumbersari",
      lat: -8.17,
      lng: 113.723,
      count: 3,
      urban: true,
      names: ["SPBU Mastrip", "SPBU Sumbersari", "SPBU Karimata"],
    },
    {
      name: "Patrang",
      lat: -8.145,
      lng: 113.705,
      count: 3,
      urban: true,
      names: ["SPBU Ahmad Yani", "SPBU Patrang", "SPBU Gebang"],
    },
    {
      name: "Rambipuji",
      lat: -8.205,
      lng: 113.612,
      count: 3,
      names: ["SPBU Tawang Alun", "SPBU Rambipuji", "SPBU Pecoro"],
    },
    { name: "Ajung", lat: -8.245, lng: 113.653, count: 2, names: ["SPBU Ajung", "SPBU Wirowongso"] },
    { name: "Jenggawah", lat: -8.27, lng: 113.65, count: 2 },
    { name: "Ambulu", lat: -8.345, lng: 113.605, count: 2 },
    { name: "Wuluhan", lat: -8.33, lng: 113.53, count: 2 },
    { name: "Balung", lat: -8.26, lng: 113.54, count: 2 },
    { name: "Puger", lat: -8.37, lng: 113.47, count: 2 },
    { name: "Kencong", lat: -8.28, lng: 113.37, count: 2 },
    { name: "Tanggul", lat: -8.16, lng: 113.45, count: 2 },
    { name: "Bangsalsari", lat: -8.2, lng: 113.53, count: 2 },
    { name: "Kalisat", lat: -8.13, lng: 113.81, count: 2 },
    { name: "Arjasa", lat: -8.11, lng: 113.74, count: 1 },
    { name: "Pakusari", lat: -8.16, lng: 113.76, count: 1 },
    { name: "Mayang", lat: -8.19, lng: 113.8, count: 1 },
    { name: "Silo", lat: -8.22, lng: 113.87, count: 1 },
    { name: "Tempurejo", lat: -8.29, lng: 113.7, count: 1 },
    { name: "Semboro", lat: -8.2, lng: 113.44, count: 1 },
    { name: "Gumukmas", lat: -8.32, lng: 113.42, count: 1 },
    { name: "Sukorambi", lat: -8.15, lng: 113.64, count: 1 },
  ],
};

export const IMPACT_CONSTANTS = {
  blackMarketPremiumIDRPerLiter: 5000, // Median IDR 15,000 vs Pertalite IDR 10,000
  avgIdlingLitersPerVehicleHour: 0.65, // Weighted 96.9% motorcycle (0.6 L/h) + 3.1% car (1.2 L/h)
  co2KgPerLiterGasoline: 2.31, // IPCC standard gasoline emission factor
  edgeNodeCapexUSDPerSpbu: 680, // IR ANPR camera + Edge Mini-PC + UPS + MQTT/Redis setup
  usdToIdrRate: 15900,
};
