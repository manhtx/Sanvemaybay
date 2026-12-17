export interface DestinationVisualMeta {
  code: string;
  city: string;
  country: string;
  flag: string;
  hasWebp: boolean;
  accentFrom: string;
  accentTo: string;
}

export const HOSTED_DESTINATION_WEBPS = new Set<string>([
  "HAN",
  "SGN",
  "DAD",
  "PQC",
  "CXR",
  "HUI",
  "DLI",
  "HPH",
  "BKK",
  "DMK",
  "HKT",
  "SIN",
  "KUL",
  "DPS",
  "MNL",
  "ICN",
  "PUS",
  "TPE",
  "HKG",
  "NRT",
  "HND",
  "KIX",
  "SYD",
  "MEL",
  "DXB",
]);

const AIRPORT_META: Record<string, { city: string; country: string; flag: string; accentFrom: string; accentTo: string }> = {
  HAN: { city: "Hà Nội", country: "Việt Nam", flag: "🇻🇳", accentFrom: "#0c4a6e", accentTo: "#0284c7" },
  SGN: { city: "TP. Hồ Chí Minh", country: "Việt Nam", flag: "🇻🇳", accentFrom: "#1e3a8a", accentTo: "#2563eb" },
  DAD: { city: "Đà Nẵng", country: "Việt Nam", flag: "🇻🇳", accentFrom: "#0369a1", accentTo: "#0ea5e9" },
  PQC: { city: "Phú Quốc", country: "Việt Nam", flag: "🇻🇳", accentFrom: "#0f766e", accentTo: "#14b8a6" },
  CXR: { city: "Nha Trang", country: "Việt Nam", flag: "🇻🇳", accentFrom: "#155e75", accentTo: "#06b6d4" },
  HUI: { city: "Huế", country: "Việt Nam", flag: "🇻🇳", accentFrom: "#312e81", accentTo: "#4f46e5" },
  DLI: { city: "Đà Lạt", country: "Việt Nam", flag: "🇻🇳", accentFrom: "#065f46", accentTo: "#10b981" },
  HPH: { city: "Hải Phòng", country: "Việt Nam", flag: "🇻🇳", accentFrom: "#1e40af", accentTo: "#3b82f6" },
  BKK: { city: "Bangkok", country: "Thái Lan", flag: "🇹🇭", accentFrom: "#7c2d12", accentTo: "#ea580c" },
  DMK: { city: "Bangkok (Don Mueang)", country: "Thái Lan", flag: "🇹🇭", accentFrom: "#9a3412", accentTo: "#f97316" },
  HKT: { city: "Phuket", country: "Thái Lan", flag: "🇹🇭", accentFrom: "#115e59", accentTo: "#0d9488" },
  SIN: { city: "Singapore", country: "Singapore", flag: "🇸🇬", accentFrom: "#0f172a", accentTo: "#0284c7" },
  KUL: { city: "Kuala Lumpur", country: "Malaysia", flag: "🇲🇾", accentFrom: "#1e3a8a", accentTo: "#0369a1" },
  DPS: { city: "Bali", country: "Indonesia", flag: "🇮🇩", accentFrom: "#065f46", accentTo: "#059669" },
  MNL: { city: "Manila", country: "Philippines", flag: "🇵🇭", accentFrom: "#1d4ed8", accentTo: "#0284c7" },
  ICN: { city: "Seoul", country: "Hàn Quốc", flag: "🇰🇷", accentFrom: "#1e293b", accentTo: "#3b82f6" },
  PUS: { city: "Busan", country: "Hàn Quốc", flag: "🇰🇷", accentFrom: "#0c4a6e", accentTo: "#38bdf8" },
  TPE: { city: "Đài Bắc", country: "Đài Loan", flag: "🇹🇼", accentFrom: "#134e4a", accentTo: "#0ea5e9" },
  HKG: { city: "Hồng Kông", country: "Hồng Kông", flag: "🇭🇰", accentFrom: "#1e1b4b", accentTo: "#2563eb" },
  NRT: { city: "Tokyo (Narita)", country: "Nhật Bản", flag: "🇯🇵", accentFrom: "#1e293b", accentTo: "#006ec4" },
  HND: { city: "Tokyo (Haneda)", country: "Nhật Bản", flag: "🇯🇵", accentFrom: "#0f172a", accentTo: "#0284c7" },
  KIX: { city: "Osaka", country: "Nhật Bản", flag: "🇯🇵", accentFrom: "#312e81", accentTo: "#0284c7" },
  SYD: { city: "Sydney", country: "Úc", flag: "🇦🇺", accentFrom: "#0c4a6e", accentTo: "#0284c7" },
  MEL: { city: "Melbourne", country: "Úc", flag: "🇦🇺", accentFrom: "#1e293b", accentTo: "#0369a1" },
  BNE: { city: "Brisbane", country: "Úc", flag: "🇦🇺", accentFrom: "#0f766e", accentTo: "#0ea5e9" },
  DXB: { city: "Dubai", country: "UAE", flag: "🇦🇪", accentFrom: "#78350f", accentTo: "#d97706" },
  AUH: { city: "Abu Dhabi", country: "UAE", flag: "🇦🇪", accentFrom: "#92400e", accentTo: "#f59e0b" },
  DOH: { city: "Doha", country: "Qatar", flag: "🇶🇦", accentFrom: "#4c0519", accentTo: "#9f1239" },
  IST: { city: "Istanbul", country: "Thổ Nhĩ Kỳ", flag: "🇹🇷", accentFrom: "#7f1d1d", accentTo: "#dc2626" },
  CDG: { city: "Paris", country: "Pháp", flag: "🇫🇷", accentFrom: "#1e3a8a", accentTo: "#2563eb" },
  AMS: { city: "Amsterdam", country: "Hà Lan", flag: "🇳🇱", accentFrom: "#1e40af", accentTo: "#0284c7" },
  LHR: { city: "London", country: "Anh", flag: "🇬🇧", accentFrom: "#1e293b", accentTo: "#1d4ed8" },
  FRA: { city: "Frankfurt", country: "Đức", flag: "🇩🇪", accentFrom: "#1f2937", accentTo: "#374151" },
  LAX: { city: "Los Angeles", country: "Hoa Kỳ", flag: "🇺🇸", accentFrom: "#1e3a8a", accentTo: "#3b82f6" },
  SFO: { city: "San Francisco", country: "Hoa Kỳ", flag: "🇺🇸", accentFrom: "#7c2d12", accentTo: "#ea580c" },
  JFK: { city: "New York", country: "Hoa Kỳ", flag: "🇺🇸", accentFrom: "#1e293b", accentTo: "#1d4ed8" },
};

const COUNTRY_TO_FLAG: Record<string, string> = {
  "việt nam": "🇻🇳",
  "vietnam": "🇻🇳",
  "vn": "🇻🇳",
  "thái lan": "🇹🇭",
  "thailand": "🇹🇭",
  "singapore": "🇸🇬",
  "malaysia": "🇲🇾",
  "indonesia": "🇮🇩",
  "philippines": "🇵🇭",
  "hàn quốc": "🇰🇷",
  "south korea": "🇰🇷",
  "đài loan": "🇹🇼",
  "taiwan": "🇹🇼",
  "hồng kông": "🇭🇰",
  "hong kong": "🇭🇰",
  "nhật bản": "🇯🇵",
  "japan": "🇯🇵",
  "úc": "🇦🇺",
  "australia": "🇦🇺",
  "uae": "🇦🇪",
  "qatar": "🇶🇦",
  "thổ nhĩ kỳ": "🇹🇷",
  "turkey": "🇹🇷",
  "pháp": "🇫🇷",
  "france": "🇫🇷",
  "hà lan": "🇳🇱",
  "netherlands": "🇳🇱",
  "anh": "🇬🇧",
  "đức": "🇩🇪",
  "mỹ": "🇺🇸",
  "hoa kỳ": "🇺🇸",
};

export function getDestinationVisual(
  toCode: string,
  toCity?: string,
  country?: string,
): DestinationVisualMeta {
  const code = String(toCode || "").trim().toUpperCase();
  const known = AIRPORT_META[code];
  const countryKey = String(country || "").trim().toLowerCase();
  const flag = known?.flag ?? COUNTRY_TO_FLAG[countryKey] ?? "✈️";

  return {
    code: code || "FLY",
    city: toCity?.trim() || known?.city || code || "Điểm đến",
    country: country?.trim() || known?.country || "",
    flag,
    hasWebp: HOSTED_DESTINATION_WEBPS.has(code),
    accentFrom: known?.accentFrom ?? "#0c4a6e",
    accentTo: known?.accentTo ?? "#006ec4",
  };
}

export function getDestinationWebpPath(toCode: string): string | null {
  const code = String(toCode || "").trim().toUpperCase();
  if (!HOSTED_DESTINATION_WEBPS.has(code)) return null;
  return `/destinations/${code}.webp`;
}
