/**
 * Deterministic East Java arterial road graph used when the OSRM public router is
 * unreachable (offline demos, tests, rate limits). Nodes sit on the national and
 * provincial roads that link TBBM Tanjungwangi, TBBM Malang and TBBM Surabaya Group
 * to Jember Regency, plus the Jember urban and district arterials. Coordinates are
 * approximate town-centre positions on those roads ([lat, lng], WGS84).
 */
export type LatLng = readonly [number, number];

interface RoadNode {
  id: string;
  label: string;
  at: LatLng;
}

interface RoadChain {
  /** Average free-flow driving speed used for fallback ETAs (km/h). */
  speedKmh: number;
  nodes: readonly string[];
}

const NODE_LIST: readonly RoadNode[] = [
  // Eastern corridor: TBBM Tanjungwangi -> Mount Gumitir -> Jember
  { id: "tbbm-tanjungwangi", label: "TBBM Tanjungwangi", at: [-8.126, 114.399] },
  { id: "banyuwangi", label: "Banyuwangi", at: [-8.2192, 114.3691] },
  { id: "rogojampi", label: "Rogojampi", at: [-8.3082, 114.2886] },
  { id: "genteng", label: "Genteng", at: [-8.3667, 114.15] },
  { id: "glenmore", label: "Glenmore", at: [-8.3478, 114.0645] },
  { id: "kalibaru", label: "Kalibaru", at: [-8.293, 113.98] },
  { id: "gumitir", label: "Mount Gumitir", at: [-8.247, 113.938] },
  { id: "garahan", label: "Garahan", at: [-8.229, 113.908] },
  { id: "silo", label: "Silo (Sempolan)", at: [-8.22, 113.87] },
  { id: "mayang", label: "Mayang", at: [-8.19, 113.8] },
  { id: "pakusari", label: "Pakusari", at: [-8.17, 113.76] },
  // Northern detour: Situbondo -> Bondowoso -> Jember
  { id: "bajulmati", label: "Bajulmati", at: [-7.95, 114.383] },
  { id: "asembagus", label: "Asembagus", at: [-7.753, 114.223] },
  { id: "situbondo", label: "Situbondo", at: [-7.706, 114.009] },
  { id: "arak-arak", label: "Arak-Arak Pass", at: [-7.835, 113.895] },
  { id: "bondowoso", label: "Bondowoso", at: [-7.913, 113.821] },
  { id: "grujugan", label: "Grujugan", at: [-7.97, 113.79] },
  { id: "arjasa", label: "Arjasa", at: [-8.11, 113.74] },
  // Western corridors: TBBM Surabaya Group / TBBM Malang -> Probolinggo -> Lumajang -> Jember
  { id: "tbbm-surabaya", label: "TBBM Surabaya Group", at: [-7.21, 112.73] },
  { id: "sidoarjo", label: "Sidoarjo", at: [-7.4478, 112.7183] },
  { id: "porong", label: "Porong", at: [-7.542, 112.697] },
  { id: "bangil", label: "Bangil", at: [-7.599, 112.78] },
  { id: "tbbm-malang", label: "TBBM Malang", at: [-7.93, 112.65] },
  { id: "lawang", label: "Lawang", at: [-7.835, 112.695] },
  { id: "purwosari", label: "Purwosari", at: [-7.772, 112.738] },
  { id: "pasuruan", label: "Pasuruan", at: [-7.6453, 112.9075] },
  { id: "probolinggo", label: "Probolinggo", at: [-7.7543, 113.2159] },
  { id: "klakah", label: "Klakah", at: [-7.993, 113.25] },
  { id: "lumajang", label: "Lumajang", at: [-8.1335, 113.224] },
  { id: "jatiroto", label: "Jatiroto", at: [-8.118, 113.353] },
  { id: "tanggul", label: "Tanggul", at: [-8.16, 113.45] },
  { id: "bangsalsari", label: "Bangsalsari", at: [-8.2, 113.53] },
  { id: "rambipuji", label: "Rambipuji", at: [-8.205, 113.612] },
  // Jember urban arterials
  { id: "terminal-tawang-alun", label: "Terminal Tawang Alun", at: [-8.1935, 113.6365] },
  { id: "mangli", label: "Mangli", at: [-8.179, 113.656] },
  { id: "kaliwates", label: "Kaliwates", at: [-8.1845, 113.668] },
  { id: "alun-alun", label: "Alun-Alun Jember", at: [-8.1689, 113.7022] },
  { id: "sumbersari", label: "Sumbersari", at: [-8.17, 113.723] },
  { id: "polije", label: "Politeknik Negeri Jember", at: [-8.1596, 113.7228] },
  { id: "patrang", label: "Patrang", at: [-8.145, 113.705] },
  { id: "sukorambi", label: "Sukorambi", at: [-8.15, 113.64] },
  // Jember district arterials
  { id: "ajung", label: "Ajung", at: [-8.245, 113.653] },
  { id: "jenggawah", label: "Jenggawah", at: [-8.27, 113.65] },
  { id: "tempurejo", label: "Tempurejo", at: [-8.29, 113.7] },
  { id: "ambulu", label: "Ambulu", at: [-8.345, 113.605] },
  { id: "balung", label: "Balung", at: [-8.26, 113.54] },
  { id: "wuluhan", label: "Wuluhan", at: [-8.33, 113.53] },
  { id: "puger", label: "Puger", at: [-8.37, 113.47] },
  { id: "gumukmas", label: "Gumukmas", at: [-8.32, 113.42] },
  { id: "kencong", label: "Kencong", at: [-8.28, 113.37] },
  { id: "semboro", label: "Semboro", at: [-8.2, 113.44] },
  { id: "kalisat", label: "Kalisat", at: [-8.13, 113.81] },
];

const CHAINS: readonly RoadChain[] = [
  {
    speedKmh: 40,
    nodes: [
      "tbbm-tanjungwangi",
      "banyuwangi",
      "rogojampi",
      "genteng",
      "glenmore",
      "kalibaru",
      "gumitir",
      "garahan",
      "silo",
      "mayang",
      "pakusari",
      "sumbersari",
      "alun-alun",
    ],
  },
  {
    speedKmh: 45,
    nodes: [
      "tbbm-tanjungwangi",
      "bajulmati",
      "asembagus",
      "situbondo",
      "arak-arak",
      "bondowoso",
      "grujugan",
      "arjasa",
      "patrang",
      "alun-alun",
    ],
  },
  { speedKmh: 50, nodes: ["tbbm-surabaya", "sidoarjo", "porong", "bangil", "pasuruan"] },
  { speedKmh: 45, nodes: ["tbbm-malang", "lawang", "purwosari", "pasuruan"] },
  {
    speedKmh: 45,
    nodes: [
      "pasuruan",
      "probolinggo",
      "klakah",
      "lumajang",
      "jatiroto",
      "tanggul",
      "bangsalsari",
      "rambipuji",
      "terminal-tawang-alun",
      "mangli",
      "kaliwates",
      "alun-alun",
    ],
  },
  { speedKmh: 25, nodes: ["sumbersari", "polije", "patrang"] },
  { speedKmh: 25, nodes: ["alun-alun", "patrang"] },
  { speedKmh: 25, nodes: ["mangli", "sukorambi", "patrang"] },
  { speedKmh: 35, nodes: ["kaliwates", "ajung", "jenggawah", "ambulu"] },
  { speedKmh: 35, nodes: ["ajung", "tempurejo"] },
  { speedKmh: 35, nodes: ["rambipuji", "balung", "wuluhan", "ambulu"] },
  { speedKmh: 35, nodes: ["balung", "puger", "gumukmas", "kencong", "semboro", "tanggul"] },
  { speedKmh: 35, nodes: ["wuluhan", "puger"] },
  { speedKmh: 35, nodes: ["pakusari", "kalisat", "arjasa"] },
];

export const ROAD_NODES: ReadonlyMap<string, RoadNode> = new Map(NODE_LIST.map((n) => [n.id, n]));

interface RoadEdge {
  to: string;
  km: number;
  speedKmh: number;
}

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance between two [lat, lng] points in kilometres. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

function buildAdjacency(): ReadonlyMap<string, readonly RoadEdge[]> {
  const adjacency = new Map<string, RoadEdge[]>();
  const link = (from: string, to: string, speedKmh: number) => {
    const a = ROAD_NODES.get(from);
    const b = ROAD_NODES.get(to);
    if (!a || !b) throw new Error(`Unknown road node ${a ? to : from}`);
    const km = haversineKm(a.at, b.at);
    adjacency.set(from, [...(adjacency.get(from) ?? []), { to, km, speedKmh }]);
    adjacency.set(to, [...(adjacency.get(to) ?? []), { to: from, km, speedKmh }]);
  };
  for (const chain of CHAINS) {
    for (let i = 1; i < chain.nodes.length; i++) {
      const from = chain.nodes[i - 1];
      const to = chain.nodes[i];
      if (from && to) link(from, to, chain.speedKmh);
    }
  }
  return adjacency;
}

export const ROAD_ADJACENCY = buildAdjacency();
