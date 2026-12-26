import type { StationSite } from "./types";

/**
 * The 41 fuel stations of Jember Regency: 40 SPBUs plus the Puger fishermen station (SPBUN).
 * Numbers follow the ESDM Migas distributor list, Semester I 2026 (54.681.05 does not exist).
 * Positions are public map listings, spot-checked against OpenStreetMap `amenity=fuel`.
 * Order matters: core urban districts come first, and the seeded demand sequence follows it.
 */
export const JEMBER_STATIONS: readonly StationSite[] = [
  { code: "54.681.04", name: "SPBU Gajah Mada", district: "Kaliwates", lat: -8.17871, lng: 113.67949 },
  { code: "54.681.06", name: "SPBU Baratan", district: "Patrang", lat: -8.1351, lng: 113.73772 },
  { code: "54.681.10", name: "SPBU Mangli Brawijaya", district: "Kaliwates", lat: -8.1918, lng: 113.6466 },
  { code: "54.681.11", name: "SPBU Kebonsari", district: "Sumbersari", lat: -8.19099, lng: 113.69383 },
  { code: "54.681.12", name: "SPBU Mangli Otista", district: "Kaliwates", lat: -8.19679, lng: 113.65207 },
  { code: "54.681.13", name: "SPBU Cendrawasih", district: "Patrang", lat: -8.15595, lng: 113.70078 },
  { code: "54.681.18", name: "SPBU Mastrip", district: "Sumbersari", lat: -8.16004, lng: 113.71997 },
  { code: "54.681.19", name: "SPBU Kranjingan", district: "Sumbersari", lat: -8.21037, lng: 113.70074 },
  { code: "51.681.23", name: "SPBU Kenanga", district: "Kaliwates", lat: -8.16885, lng: 113.69304 },
  { code: "54.681.25", name: "SPBU Ahmad Yani", district: "Kaliwates", lat: -8.17361, lng: 113.70389 },
  { code: "53.681.35", name: "SPBU Basuki Rahmat", district: "Kaliwates", lat: -8.19369, lng: 113.70141 },
  { code: "54.681.01", name: "SPBU Ambulu Manggar", district: "Ambulu", lat: -8.3438, lng: 113.59475 },
  { code: "54.681.02", name: "SPBU Tawang Alun", district: "Sukorambi", lat: -8.19718, lng: 113.63473 },
  { code: "54.681.03", name: "SPBU Wonorejo", district: "Kencong", lat: -8.28663, lng: 113.38435 },
  { code: "54.681.07", name: "SPBU Pecoro", district: "Rambipuji", lat: -8.20751, lng: 113.59684 },
  { code: "54.681.08", name: "SPBU Tanggul", district: "Tanggul", lat: -8.15659, lng: 113.43918 },
  { code: "54.681.09", name: "SPBU Mayang", district: "Pakusari", lat: -8.17113, lng: 113.79337 },
  { code: "54.681.14", name: "SPBU Kalisat", district: "Kalisat", lat: -8.133, lng: 113.80699 },
  { code: "54.681.15", name: "SPBU Jambearum", district: "Puger", lat: -8.30603, lng: 113.4962 },
  { code: "54.681.16", name: "SPBU Puger", district: "Puger", lat: -8.35911, lng: 113.47212 },
  { code: "54.681.17", name: "SPBU Bangsalsari", district: "Bangsalsari", lat: -8.20165, lng: 113.54421 },
  { code: "54.681.20", name: "SPBU Jenggawah", district: "Jenggawah", lat: -8.27729, lng: 113.6407 },
  { code: "54.681.21", name: "SPBU Sempolan", district: "Silo", lat: -8.18012, lng: 113.86475 },
  { code: "54.681.22", name: "SPBU Pakusari", district: "Pakusari", lat: -8.18857, lng: 113.7537 },
  { code: "54.681.24", name: "SPBU Balung Ambulu", district: "Balung", lat: -8.28471, lng: 113.54028 },
  { code: "54.681.26", name: "SPBU Sukowono", district: "Sukowono", lat: -8.05112, lng: 113.83284 },
  { code: "54.681.27", name: "SPBU Bagorejo", district: "Gumukmas", lat: -8.30728, lng: 113.43873 },
  { code: "54.681.28", name: "SPBU Arjasa", district: "Arjasa", lat: -8.11612, lng: 113.74886 },
  { code: "54.681.29", name: "SPBU Padomasan", district: "Jombang", lat: -8.2483, lng: 113.32584 },
  { code: "54.681.30", name: "SPBU Balung Rambipuji", district: "Balung", lat: -8.26288, lng: 113.54475 },
  { code: "54.681.31", name: "SPBU Tempurejo", district: "Tempurejo", lat: -8.29323, lng: 113.69185 },
  { code: "54.681.32", name: "SPBU Sumberbaru", district: "Sumberbaru", lat: -8.12613, lng: 113.37731 },
  { code: "54.681.33", name: "SPBU Klatakan", district: "Tanggul", lat: -8.18965, lng: 113.49662 },
  { code: "54.681.34", name: "SPBU Wuluhan", district: "Wuluhan", lat: -8.32019, lng: 113.54627 },
  { code: "53.681.36", name: "SPBU Ambulu Ahmad Yani", district: "Ambulu", lat: -8.34938, lng: 113.6115 },
  { code: "54.681.37", name: "SPBU Kencong", district: "Kencong", lat: -8.26594, lng: 113.35497 },
  { code: "54.681.38", name: "SPBU Semboro", district: "Semboro", lat: -8.1895, lng: 113.44402 },
  { code: "54.681.39", name: "SPBU Rowotamtu", district: "Rambipuji", lat: -8.23394, lng: 113.57681 },
  { code: "54.681.40", name: "SPBU Sumberjambe", district: "Sumberjambe", lat: -8.07523, lng: 113.89831 },
  { code: "54.681.41", name: "SPBU Garahan", district: "Silo", lat: -8.20494, lng: 113.89075 },
  { code: "58.681.01", name: "SPBUN Puger", district: "Puger", lat: -8.37733, lng: 113.47604 },
];
