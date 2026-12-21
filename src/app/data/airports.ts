import type { Locale } from "../domain/i18n";

interface Airport {
  city: { vi: string; en: string };
  country: { vi: string; en: string };
  lon: number;
  lat: number;
}

const VN = { vi: "Việt Nam", en: "Vietnam" };
const TH = { vi: "Thái Lan", en: "Thailand" };
const KR = { vi: "Hàn Quốc", en: "South Korea" };
const JP = { vi: "Nhật Bản", en: "Japan" };
const AU = { vi: "Úc", en: "Australia" };
const US = { vi: "Hoa Kỳ", en: "United States" };
const AE = { vi: "UAE", en: "UAE" };

const same = (name: string) => ({ vi: name, en: name });

export const AIRPORTS: Readonly<Record<string, Airport>> = {
  HAN: { city: { vi: "Hà Nội", en: "Hanoi" }, country: VN, lon: 105.8, lat: 21.2 },
  SGN: { city: { vi: "TP. Hồ Chí Minh", en: "Ho Chi Minh City" }, country: VN, lon: 106.65, lat: 10.82 },
  DAD: { city: { vi: "Đà Nẵng", en: "Da Nang" }, country: VN, lon: 108.2, lat: 16.04 },
  PQC: { city: { vi: "Phú Quốc", en: "Phu Quoc" }, country: VN, lon: 103.99, lat: 10.17 },
  CXR: { city: { vi: "Nha Trang", en: "Nha Trang" }, country: VN, lon: 109.22, lat: 11.99 },
  HUI: { city: { vi: "Huế", en: "Hue" }, country: VN, lon: 107.7, lat: 16.4 },
  DLI: { city: { vi: "Đà Lạt", en: "Da Lat" }, country: VN, lon: 108.37, lat: 11.75 },
  HPH: { city: { vi: "Hải Phòng", en: "Hai Phong" }, country: VN, lon: 106.72, lat: 20.82 },
  VDO: { city: { vi: "Hạ Long", en: "Ha Long" }, country: VN, lon: 107.41, lat: 21.12 },
  VCA: { city: { vi: "Cần Thơ", en: "Can Tho" }, country: VN, lon: 105.71, lat: 10.08 },
  BKK: { city: same("Bangkok"), country: TH, lon: 100.75, lat: 13.69 },
  DMK: { city: same("Bangkok (Don Mueang)"), country: TH, lon: 100.6, lat: 13.91 },
  HKT: { city: same("Phuket"), country: TH, lon: 98.31, lat: 8.11 },
  SIN: { city: same("Singapore"), country: same("Singapore"), lon: 103.99, lat: 1.36 },
  KUL: { city: same("Kuala Lumpur"), country: same("Malaysia"), lon: 101.71, lat: 2.75 },
  DPS: { city: same("Bali"), country: same("Indonesia"), lon: 115.17, lat: -8.75 },
  MNL: { city: same("Manila"), country: same("Philippines"), lon: 121.02, lat: 14.51 },
  ICN: { city: same("Seoul"), country: KR, lon: 126.44, lat: 37.46 },
  PUS: { city: same("Busan"), country: KR, lon: 128.94, lat: 35.18 },
  TPE: { city: { vi: "Đài Bắc", en: "Taipei" }, country: { vi: "Đài Loan", en: "Taiwan" }, lon: 121.23, lat: 25.08 },
  HKG: { city: { vi: "Hồng Kông", en: "Hong Kong" }, country: { vi: "Hồng Kông", en: "Hong Kong" }, lon: 113.91, lat: 22.31 },
  NRT: { city: same("Tokyo"), country: JP, lon: 140.39, lat: 35.77 },
  HND: { city: same("Tokyo (Haneda)"), country: JP, lon: 139.78, lat: 35.55 },
  KIX: { city: same("Osaka"), country: JP, lon: 135.24, lat: 34.43 },
  SYD: { city: same("Sydney"), country: AU, lon: 151.18, lat: -33.95 },
  MEL: { city: same("Melbourne"), country: AU, lon: 144.84, lat: -37.67 },
  BNE: { city: same("Brisbane"), country: AU, lon: 153.12, lat: -27.38 },
  DXB: { city: same("Dubai"), country: AE, lon: 55.36, lat: 25.25 },
  AUH: { city: same("Abu Dhabi"), country: AE, lon: 54.65, lat: 24.43 },
  DOH: { city: same("Doha"), country: same("Qatar"), lon: 51.61, lat: 25.27 },
  IST: { city: same("Istanbul"), country: { vi: "Thổ Nhĩ Kỳ", en: "Türkiye" }, lon: 28.75, lat: 41.26 },
  CDG: { city: same("Paris"), country: { vi: "Pháp", en: "France" }, lon: 2.55, lat: 49.01 },
  AMS: { city: same("Amsterdam"), country: { vi: "Hà Lan", en: "Netherlands" }, lon: 4.76, lat: 52.31 },
  LHR: { city: same("London"), country: { vi: "Anh", en: "United Kingdom" }, lon: -0.45, lat: 51.47 },
  FRA: { city: same("Frankfurt"), country: { vi: "Đức", en: "Germany" }, lon: 8.56, lat: 50.04 },
  LAX: { city: same("Los Angeles"), country: US, lon: -118.41, lat: 33.94 },
  SFO: { city: same("San Francisco"), country: US, lon: -122.38, lat: 37.62 },
  JFK: { city: same("New York"), country: US, lon: -73.78, lat: 40.64 },
  MUC: { city: same("Munich"), country: { vi: "Đức", en: "Germany" }, lon: 11.79, lat: 48.35 },
  FCO: { city: same("Rome"), country: { vi: "Ý", en: "Italy" }, lon: 12.25, lat: 41.8 },
  MAD: { city: same("Madrid"), country: { vi: "Tây Ban Nha", en: "Spain" }, lon: -3.57, lat: 40.47 },
  BCN: { city: same("Barcelona"), country: { vi: "Tây Ban Nha", en: "Spain" }, lon: 2.08, lat: 41.3 },
  ZRH: { city: same("Zurich"), country: { vi: "Thụy Sĩ", en: "Switzerland" }, lon: 8.55, lat: 47.46 },
  VIE: { city: same("Vienna"), country: { vi: "Áo", en: "Austria" }, lon: 16.57, lat: 48.11 },
  YVR: { city: same("Vancouver"), country: { vi: "Canada", en: "Canada" }, lon: -123.18, lat: 49.19 },
  GRU: { city: same("São Paulo"), country: { vi: "Brazil", en: "Brazil" }, lon: -46.47, lat: -23.43 },
  MEX: { city: same("Mexico City"), country: { vi: "Mexico", en: "Mexico" }, lon: -99.07, lat: 19.44 },
  AKL: { city: same("Auckland"), country: { vi: "New Zealand", en: "New Zealand" }, lon: 174.79, lat: -37.01 },
  CAI: { city: same("Cairo"), country: { vi: "Ai Cập", en: "Egypt" }, lon: 31.41, lat: 30.12 },
  JNB: { city: same("Johannesburg"), country: { vi: "Nam Phi", en: "South Africa" }, lon: 28.25, lat: -26.14 },
  NBO: { city: same("Nairobi"), country: { vi: "Kenya", en: "Kenya" }, lon: 36.93, lat: -1.32 },
  DEL: { city: same("New Delhi"), country: { vi: "Ấn Độ", en: "India" }, lon: 77.1, lat: 28.56 },
  BOM: { city: same("Mumbai"), country: { vi: "Ấn Độ", en: "India" }, lon: 72.87, lat: 19.09 },
  CGK: { city: same("Jakarta"), country: { vi: "Indonesia", en: "Indonesia" }, lon: 106.66, lat: -6.13 },
  PEK: { city: { vi: "Bắc Kinh", en: "Beijing" }, country: { vi: "Trung Quốc", en: "China" }, lon: 116.59, lat: 40.08 },
  PVG: { city: { vi: "Thượng Hải", en: "Shanghai" }, country: { vi: "Trung Quốc", en: "China" }, lon: 121.81, lat: 31.14 },
  CAN: { city: { vi: "Quảng Châu", en: "Guangzhou" }, country: { vi: "Trung Quốc", en: "China" }, lon: 113.3, lat: 23.39 },
};

export function cityName(code: string, locale: Locale, fallback?: string): string {
  return AIRPORTS[code]?.city[locale] ?? fallback ?? code;
}

export function countryName(code: string, locale: Locale, fallback?: string): string {
  return AIRPORTS[code]?.country[locale] ?? fallback ?? "";
}
