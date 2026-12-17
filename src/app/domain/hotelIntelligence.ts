/**
 * Pure deterministic domain module for Hotel Intelligence & nightly stay cost tiers.
 *
 * Models nightly stay tiers (`budget`, `three_star`, `four_star`, `overnight_transit`)
 * for core domestic and international destinations, with seasonality adjustments,
 * room-count scaling, and overnight transit hotel guidance.
 *
 * Invariants:
 * - Never fabricates live hotel availability, room inventory, or real-time booking quotes.
 * - Every rate is explicitly labeled as an assumed reference (`ASSUMED_REFERENCE`),
 *   with `isLiveAvailability: false` and explicit non-live disclosure text.
 * - Pure & deterministic: no side effects, no network calls, no Date.now().
 */

export type HotelStayTierId =
  | "budget"
  | "three_star"
  | "four_star"
  | "overnight_transit";

export type HotelSeason = "low" | "shoulder" | "peak";

export type HotelSeasonSource =
  | "explicit"
  | "inferred_from_date"
  | "default_shoulder";

export type HotelAssumptionEpistemic = "ASSUMED_REFERENCE";

export type TransitHotelStatus =
  | "NOT_NEEDED"
  | "CHECK_LAYOVER"
  | "RECOMMENDED";

export interface DestinationHotelReference {
  destinationCode: string;
  labelVi: string;
  isDomestic: boolean;
  isFallbackReference: boolean;
  budgetPerNightVnd: number;
  threeStarPerNightVnd: number;
  fourStarPerNightVnd: number;
  overnightTransitPerNightVnd: number;
  assumptionNoteVi: string;
}

export interface HotelSeasonAdjustment {
  season: HotelSeason;
  source: HotelSeasonSource;
  multiplier: number;
  labelVi: string;
  adjustmentLabelVi: string;
}

export interface HotelTierEstimate {
  tier: HotelStayTierId;
  labelVi: string;
  descriptionVi: string;
  baseNightlyVnd: number;
  seasonMultiplier: number;
  adjustedNightlyVnd: number;
  totalForNightsVnd: number;
  singleTransitNightVnd: number;
  epistemic: HotelAssumptionEpistemic;
  assumptionLabelVi: string;
  isLiveAvailability: false;
}

export interface OvernightTransitHotelGuidance {
  status: TransitHotelStatus;
  recommended: boolean;
  mayNeedTransitHotel: boolean;
  estimatedTransitNights: number;
  transitLocationLabel: string | null;
  estimatedTransitNightCostVnd: number;
  reasonVi: string;
  guidanceVi: string;
  assumptionLabelVi: string;
}

export interface HotelIntelligenceInput {
  destinationCode: string;
  isDomestic?: boolean;
  nights?: number;
  travelers?: number;
  season?: HotelSeason;
  departDate?: string | null;
  stops?: number;
  stopCity?: string | null;
  transitAirportCode?: string | null;
  layoverHours?: number;
  requiresOvernightTransit?: boolean;
}

export interface HotelIntelligenceResult {
  destinationCode: string;
  nights: number;
  travelers: number;
  rooms: number;
  roomsAssumptionVi: string;
  reference: DestinationHotelReference;
  seasonAdjustment: HotelSeasonAdjustment;
  tiers: HotelTierEstimate[];
  recommendedRegularTier: HotelStayTierId;
  overnightTransitGuidance: OvernightTransitHotelGuidance;
  isLiveAvailability: false;
  epistemic: HotelAssumptionEpistemic;
  nonLiveDisclosureVi: string;
}

export const NON_LIVE_HOTEL_DISCLOSURE_VI =
  "Lưu ý: Giá lưu trú là giả định tham chiếu theo hạng phòng để lập ngân sách, không phải dữ liệu tồn phòng trống hoặc báo giá khách sạn trực tiếp (non-live).";

export const HOTEL_ASSUMPTION_LABEL_VI =
  "Giả định tham chiếu · Không phải giá trực tiếp";

export const SEASON_MULTIPLIERS: Readonly<Record<HotelSeason, number>> =
  Object.freeze({
    low: 0.85,
    shoulder: 1.0,
    peak: 1.25,
  });

const SEASON_LABELS_VI: Readonly<
  Record<HotelSeason, { labelVi: string; adjustmentLabelVi: string }>
> = Object.freeze({
  low: {
    labelVi: "Mùa thấp điểm",
    adjustmentLabelVi: "-15% so với mức chuẩn",
  },
  shoulder: {
    labelVi: "Mùa trung bình",
    adjustmentLabelVi: "0% (mức chuẩn tham chiếu)",
  },
  peak: {
    labelVi: "Mùa cao điểm",
    adjustmentLabelVi: "+25% so với mức chuẩn",
  },
});

function freezeHotelRef(
  ref: DestinationHotelReference,
): DestinationHotelReference {
  return Object.freeze(ref);
}

export const DESTINATION_HOTEL_REFERENCES: Readonly<
  Record<string, DestinationHotelReference>
> = Object.freeze({
  // Domestic Vietnam
  HAN: freezeHotelRef({
    destinationCode: "HAN",
    labelVi: "Hà Nội (Việt Nam)",
    isDomestic: true,
    isFallbackReference: false,
    budgetPerNightVnd: 420_000,
    threeStarPerNightVnd: 850_000,
    fourStarPerNightVnd: 1_650_000,
    overnightTransitPerNightVnd: 650_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú tại khu trung tâm Hà Nội và khách sạn quá cảnh gần sân bay Nội Bài.",
  }),
  SGN: freezeHotelRef({
    destinationCode: "SGN",
    labelVi: "TP. Hồ Chí Minh (Việt Nam)",
    isDomestic: true,
    isFallbackReference: false,
    budgetPerNightVnd: 450_000,
    threeStarPerNightVnd: 900_000,
    fourStarPerNightVnd: 1_800_000,
    overnightTransitPerNightVnd: 700_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú tại TP.HCM và khách sạn quá cảnh khu vực Tân Sơn Nhất.",
  }),
  DAD: freezeHotelRef({
    destinationCode: "DAD",
    labelVi: "Đà Nẵng (Việt Nam)",
    isDomestic: true,
    isFallbackReference: false,
    budgetPerNightVnd: 400_000,
    threeStarPerNightVnd: 850_000,
    fourStarPerNightVnd: 1_700_000,
    overnightTransitPerNightVnd: 600_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú khu vực trung tâm/ven biển Đà Nẵng.",
  }),
  PQC: freezeHotelRef({
    destinationCode: "PQC",
    labelVi: "Phú Quốc (Việt Nam)",
    isDomestic: true,
    isFallbackReference: false,
    budgetPerNightVnd: 500_000,
    threeStarPerNightVnd: 1_100_000,
    fourStarPerNightVnd: 2_300_000,
    overnightTransitPerNightVnd: 750_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú nghỉ dưỡng và khách sạn tầm trung tại Phú Quốc.",
  }),
  CXR: freezeHotelRef({
    destinationCode: "CXR",
    labelVi: "Nha Trang (Việt Nam)",
    isDomestic: true,
    isFallbackReference: false,
    budgetPerNightVnd: 400_000,
    threeStarPerNightVnd: 850_000,
    fourStarPerNightVnd: 1_750_000,
    overnightTransitPerNightVnd: 620_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú tại Nha Trang và khu vực gần sân bay Cam Ranh.",
  }),
  HUI: freezeHotelRef({
    destinationCode: "HUI",
    labelVi: "Huế (Việt Nam)",
    isDomestic: true,
    isFallbackReference: false,
    budgetPerNightVnd: 350_000,
    threeStarPerNightVnd: 750_000,
    fourStarPerNightVnd: 1_450_000,
    overnightTransitPerNightVnd: 550_000,
    assumptionNoteVi: "Tham chiếu lưu trú phổ thông tại Huế.",
  }),
  DLI: freezeHotelRef({
    destinationCode: "DLI",
    labelVi: "Đà Lạt (Việt Nam)",
    isDomestic: true,
    isFallbackReference: false,
    budgetPerNightVnd: 380_000,
    threeStarPerNightVnd: 800_000,
    fourStarPerNightVnd: 1_600_000,
    overnightTransitPerNightVnd: 580_000,
    assumptionNoteVi: "Tham chiếu homestay/khách sạn tại Đà Lạt.",
  }),
  HPH: freezeHotelRef({
    destinationCode: "HPH",
    labelVi: "Hải Phòng (Việt Nam)",
    isDomestic: true,
    isFallbackReference: false,
    budgetPerNightVnd: 360_000,
    threeStarPerNightVnd: 750_000,
    fourStarPerNightVnd: 1_500_000,
    overnightTransitPerNightVnd: 550_000,
    assumptionNoteVi: "Tham chiếu lưu trú phổ thông tại Hải Phòng.",
  }),

  // Southeast Asia
  BKK: freezeHotelRef({
    destinationCode: "BKK",
    labelVi: "Bangkok (Thái Lan)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 550_000,
    threeStarPerNightVnd: 1_100_000,
    fourStarPerNightVnd: 2_200_000,
    overnightTransitPerNightVnd: 950_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Bangkok và khách sạn quá cảnh gần sân bay Suvarnabhumi.",
  }),
  DMK: freezeHotelRef({
    destinationCode: "DMK",
    labelVi: "Bangkok Don Mueang (Thái Lan)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 500_000,
    threeStarPerNightVnd: 950_000,
    fourStarPerNightVnd: 1_900_000,
    overnightTransitPerNightVnd: 800_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú khu vực Don Mueang & trung tâm Bangkok.",
  }),
  HKT: freezeHotelRef({
    destinationCode: "HKT",
    labelVi: "Phuket (Thái Lan)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 650_000,
    threeStarPerNightVnd: 1_350_000,
    fourStarPerNightVnd: 2_800_000,
    overnightTransitPerNightVnd: 1_050_000,
    assumptionNoteVi: "Tham chiếu lưu trú nghỉ dưỡng theo mùa tại Phuket.",
  }),
  SIN: freezeHotelRef({
    destinationCode: "SIN",
    labelVi: "Singapore",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_450_000,
    threeStarPerNightVnd: 2_900_000,
    fourStarPerNightVnd: 5_200_000,
    overnightTransitPerNightVnd: 2_400_000,
    assumptionNoteVi:
      "Tham chiếu phòng khách sạn Singapore và khu vực quá cảnh Changi.",
  }),
  KUL: freezeHotelRef({
    destinationCode: "KUL",
    labelVi: "Kuala Lumpur (Malaysia)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 500_000,
    threeStarPerNightVnd: 1_050_000,
    fourStarPerNightVnd: 2_100_000,
    overnightTransitPerNightVnd: 900_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Kuala Lumpur và khách sạn quá cảnh KLIA.",
  }),
  DPS: freezeHotelRef({
    destinationCode: "DPS",
    labelVi: "Bali (Indonesia)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 550_000,
    threeStarPerNightVnd: 1_200_000,
    fourStarPerNightVnd: 2_600_000,
    overnightTransitPerNightVnd: 950_000,
    assumptionNoteVi: "Tham chiếu lưu trú phổ thông & resort tầm trung tại Bali.",
  }),
  MNL: freezeHotelRef({
    destinationCode: "MNL",
    labelVi: "Manila (Philippines)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 580_000,
    threeStarPerNightVnd: 1_150_000,
    fourStarPerNightVnd: 2_300_000,
    overnightTransitPerNightVnd: 1_000_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú tại Manila và khu vực sân bay NAIA.",
  }),

  // Northeast Asia
  ICN: freezeHotelRef({
    destinationCode: "ICN",
    labelVi: "Seoul / Incheon (Hàn Quốc)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_050_000,
    threeStarPerNightVnd: 2_100_000,
    fourStarPerNightVnd: 3_800_000,
    overnightTransitPerNightVnd: 1_750_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Seoul và khách sạn quá cảnh gần sân bay Incheon.",
  }),
  PUS: freezeHotelRef({
    destinationCode: "PUS",
    labelVi: "Busan (Hàn Quốc)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 900_000,
    threeStarPerNightVnd: 1_800_000,
    fourStarPerNightVnd: 3_300_000,
    overnightTransitPerNightVnd: 1_450_000,
    assumptionNoteVi: "Tham chiếu lưu trú phổ thông tại Busan.",
  }),
  TPE: freezeHotelRef({
    destinationCode: "TPE",
    labelVi: "Đài Bắc (Đài Loan)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 950_000,
    threeStarPerNightVnd: 1_900_000,
    fourStarPerNightVnd: 3_500_000,
    overnightTransitPerNightVnd: 1_550_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Đài Bắc và khách sạn quá cảnh Đào Viên (TPE).",
  }),
  HKG: freezeHotelRef({
    destinationCode: "HKG",
    labelVi: "Hồng Kông",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_350_000,
    threeStarPerNightVnd: 2_700_000,
    fourStarPerNightVnd: 4_800_000,
    overnightTransitPerNightVnd: 2_200_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Hồng Kông và khu vực sân bay Chek Lap Kok.",
  }),
  NRT: freezeHotelRef({
    destinationCode: "NRT",
    labelVi: "Tokyo Narita (Nhật Bản)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_150_000,
    threeStarPerNightVnd: 2_300_000,
    fourStarPerNightVnd: 4_200_000,
    overnightTransitPerNightVnd: 1_650_000,
    assumptionNoteVi:
      "Tham chiếu khách sạn business Tokyo và khu vực quá cảnh Narita.",
  }),
  HND: freezeHotelRef({
    destinationCode: "HND",
    labelVi: "Tokyo Haneda (Nhật Bản)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_250_000,
    threeStarPerNightVnd: 2_500_000,
    fourStarPerNightVnd: 4_500_000,
    overnightTransitPerNightVnd: 1_950_000,
    assumptionNoteVi:
      "Tham chiếu khách sạn trung tâm Tokyo và khu vực sân bay Haneda.",
  }),
  KIX: freezeHotelRef({
    destinationCode: "KIX",
    labelVi: "Osaka (Nhật Bản)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_050_000,
    threeStarPerNightVnd: 2_100_000,
    fourStarPerNightVnd: 3_800_000,
    overnightTransitPerNightVnd: 1_600_000,
    assumptionNoteVi:
      "Tham chiếu khách sạn tại Osaka và khu vực sân bay Kansai.",
  }),

  // Oceania
  SYD: freezeHotelRef({
    destinationCode: "SYD",
    labelVi: "Sydney (Úc)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_650_000,
    threeStarPerNightVnd: 3_200_000,
    fourStarPerNightVnd: 5_600_000,
    overnightTransitPerNightVnd: 2_400_000,
    assumptionNoteVi: "Tham chiếu lưu trú tại Sydney và khu vực sân bay SYD.",
  }),
  MEL: freezeHotelRef({
    destinationCode: "MEL",
    labelVi: "Melbourne (Úc)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_550_000,
    threeStarPerNightVnd: 3_000_000,
    fourStarPerNightVnd: 5_200_000,
    overnightTransitPerNightVnd: 2_250_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú tại Melbourne và khu vực sân bay Tullamarine.",
  }),

  // Middle East & Europe
  DXB: freezeHotelRef({
    destinationCode: "DXB",
    labelVi: "Dubai (UAE)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_400_000,
    threeStarPerNightVnd: 2_800_000,
    fourStarPerNightVnd: 5_100_000,
    overnightTransitPerNightVnd: 2_300_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Dubai và khách sạn quá cảnh sân bay DXB.",
  }),
  DOH: freezeHotelRef({
    destinationCode: "DOH",
    labelVi: "Doha (Qatar)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_350_000,
    threeStarPerNightVnd: 2_600_000,
    fourStarPerNightVnd: 4_800_000,
    overnightTransitPerNightVnd: 2_150_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Doha và khách sạn quá cảnh Hamad (DOH).",
  }),
  IST: freezeHotelRef({
    destinationCode: "IST",
    labelVi: "Istanbul (Thổ Nhĩ Kỳ)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_050_000,
    threeStarPerNightVnd: 2_100_000,
    fourStarPerNightVnd: 3_900_000,
    overnightTransitPerNightVnd: 1_750_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Istanbul và khách sạn quá cảnh sân bay IST.",
  }),
  CDG: freezeHotelRef({
    destinationCode: "CDG",
    labelVi: "Paris (Pháp)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_800_000,
    threeStarPerNightVnd: 3_500_000,
    fourStarPerNightVnd: 6_400_000,
    overnightTransitPerNightVnd: 2_600_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Paris và khách sạn quá cảnh gần sân bay CDG.",
  }),
  AMS: freezeHotelRef({
    destinationCode: "AMS",
    labelVi: "Amsterdam (Hà Lan)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_750_000,
    threeStarPerNightVnd: 3_400_000,
    fourStarPerNightVnd: 6_100_000,
    overnightTransitPerNightVnd: 2_550_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Amsterdam và khu vực quá cảnh Schiphol.",
  }),
  LHR: freezeHotelRef({
    destinationCode: "LHR",
    labelVi: "London (Anh)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_950_000,
    threeStarPerNightVnd: 3_800_000,
    fourStarPerNightVnd: 6_900_000,
    overnightTransitPerNightVnd: 2_750_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú London và khu vực quá cảnh Heathrow (LHR).",
  }),
  FRA: freezeHotelRef({
    destinationCode: "FRA",
    labelVi: "Frankfurt (Đức)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_550_000,
    threeStarPerNightVnd: 3_100_000,
    fourStarPerNightVnd: 5_600_000,
    overnightTransitPerNightVnd: 2_300_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Frankfurt và khách sạn quá cảnh sân bay FRA.",
  }),

  // North America
  LAX: freezeHotelRef({
    destinationCode: "LAX",
    labelVi: "Los Angeles (Hoa Kỳ)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 1_900_000,
    threeStarPerNightVnd: 3_800_000,
    fourStarPerNightVnd: 6_800_000,
    overnightTransitPerNightVnd: 2_800_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú Los Angeles và khách sạn quá cảnh khu vực sân bay LAX.",
  }),
  SFO: freezeHotelRef({
    destinationCode: "SFO",
    labelVi: "San Francisco (Hoa Kỳ)",
    isDomestic: false,
    isFallbackReference: false,
    budgetPerNightVnd: 2_100_000,
    threeStarPerNightVnd: 4_100_000,
    fourStarPerNightVnd: 7_400_000,
    overnightTransitPerNightVnd: 3_000_000,
    assumptionNoteVi:
      "Tham chiếu lưu trú San Francisco và khách sạn quá cảnh khu vực sân bay SFO.",
  }),
});

export function getDestinationHotelReference(
  destinationCode: string,
  isDomestic = false,
): DestinationHotelReference {
  const normalizedCode = (destinationCode || "").trim().toUpperCase();
  const known = DESTINATION_HOTEL_REFERENCES[normalizedCode];
  if (known) {
    return known;
  }

  if (isDomestic) {
    return freezeHotelRef({
      destinationCode: normalizedCode || "DOMESTIC",
      labelVi: normalizedCode
        ? `${normalizedCode} (Nội địa)`
        : "Điểm đến nội địa",
      isDomestic: true,
      isFallbackReference: true,
      budgetPerNightVnd: 400_000,
      threeStarPerNightVnd: 850_000,
      fourStarPerNightVnd: 1_650_000,
      overnightTransitPerNightVnd: 600_000,
      assumptionNoteVi:
        "Chưa có bảng lưu trú riêng cho sân bay này; đang dùng mức giả định nội địa phổ thông.",
    });
  }

  return freezeHotelRef({
    destinationCode: normalizedCode || "UNKNOWN",
    labelVi: normalizedCode
      ? `${normalizedCode} (Quốc tế)`
      : "Điểm đến quốc tế",
    isDomestic: false,
    isFallbackReference: true,
    budgetPerNightVnd: 950_000,
    threeStarPerNightVnd: 1_800_000,
    fourStarPerNightVnd: 3_400_000,
    overnightTransitPerNightVnd: 1_500_000,
    assumptionNoteVi:
      "Chưa có bảng lưu trú riêng cho điểm đến này; đang dùng mức giả định quốc tế phổ thông.",
  });
}

function extractMonthFromDate(dateStr: string | null | undefined): number | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
  if (isoMatch) {
    const month = Number(isoMatch[2]);
    if (Number.isInteger(month) && month >= 1 && month <= 12) {
      return month;
    }
  }

  const parsedMs = Date.parse(trimmed);
  if (!Number.isFinite(parsedMs)) return null;
  return new Date(parsedMs).getUTCMonth() + 1;
}

/**
 * Deterministic seasonality inference from departure date month:
 * - Peak (cao điểm): Jun, Jul, Aug (summer), Dec, Jan, Feb (year-end / Lunar New Year)
 * - Shoulder (trung bình): Mar, Apr, May, Oct
 * - Low (thấp điểm): Sep, Nov
 */
export function inferSeasonFromDate(
  departDate?: string | null,
): HotelSeason | null {
  const month = extractMonthFromDate(departDate);
  if (month === null) return null;

  if (
    month === 1 ||
    month === 2 ||
    month === 6 ||
    month === 7 ||
    month === 8 ||
    month === 12
  ) {
    return "peak";
  }
  if (month === 9 || month === 11) {
    return "low";
  }
  return "shoulder";
}

export function resolveSeasonAdjustment(
  season?: HotelSeason,
  departDate?: string | null,
): HotelSeasonAdjustment {
  if (season === "low" || season === "shoulder" || season === "peak") {
    return {
      season,
      source: "explicit",
      multiplier: SEASON_MULTIPLIERS[season],
      ...SEASON_LABELS_VI[season],
    };
  }

  const inferred = inferSeasonFromDate(departDate);
  if (inferred !== null) {
    return {
      season: inferred,
      source: "inferred_from_date",
      multiplier: SEASON_MULTIPLIERS[inferred],
      ...SEASON_LABELS_VI[inferred],
    };
  }

  return {
    season: "shoulder",
    source: "default_shoulder",
    multiplier: SEASON_MULTIPLIERS.shoulder,
    ...SEASON_LABELS_VI.shoulder,
  };
}

function roundToTenThousandVnd(amount: number): number {
  return Math.round(amount / 10_000) * 10_000;
}

function buildTierEstimate(
  tier: HotelStayTierId,
  labelVi: string,
  descriptionVi: string,
  baseNightlyVnd: number,
  seasonMultiplier: number,
  nights: number,
  rooms: number,
): HotelTierEstimate {
  const adjustedNightlyVnd = roundToTenThousandVnd(
    baseNightlyVnd * seasonMultiplier,
  );
  return {
    tier,
    labelVi,
    descriptionVi,
    baseNightlyVnd,
    seasonMultiplier,
    adjustedNightlyVnd,
    totalForNightsVnd: adjustedNightlyVnd * nights * rooms,
    singleTransitNightVnd: adjustedNightlyVnd * rooms,
    epistemic: "ASSUMED_REFERENCE",
    assumptionLabelVi: HOTEL_ASSUMPTION_LABEL_VI,
    isLiveAvailability: false,
  };
}

function buildOvernightTransitGuidance(
  input: HotelIntelligenceInput,
  rooms: number,
  seasonMultiplier: number,
  destinationRef: DestinationHotelReference,
): OvernightTransitHotelGuidance {
  const stops =
    typeof input.stops === "number" && Number.isFinite(input.stops)
      ? Math.max(0, Math.round(input.stops))
      : 0;
  const layoverHours =
    typeof input.layoverHours === "number" && Number.isFinite(input.layoverHours)
      ? Math.max(0, input.layoverHours)
      : undefined;
  const transitLocationLabel =
    (input.stopCity && input.stopCity.trim()) ||
    (input.transitAirportCode && input.transitAirportCode.trim().toUpperCase()) ||
    null;

  const transitRef = input.transitAirportCode
    ? getDestinationHotelReference(
        input.transitAirportCode,
        destinationRef.isDomestic,
      )
    : destinationRef;

  const estimatedTransitNightCostVnd =
    roundToTenThousandVnd(
      transitRef.overnightTransitPerNightVnd * seasonMultiplier,
    ) * rooms;

  if (
    input.requiresOvernightTransit === true ||
    (layoverHours !== undefined && layoverHours >= 8)
  ) {
    const locationSuffix = transitLocationLabel
      ? ` tại ${transitLocationLabel}`
      : "";
    const hoursNote =
      layoverHours !== undefined ? ` (${layoverHours} giờ)` : "";
    return {
      status: "RECOMMENDED",
      recommended: true,
      mayNeedTransitHotel: true,
      estimatedTransitNights: 1,
      transitLocationLabel,
      estimatedTransitNightCostVnd,
      reasonVi: `Quá cảnh dài${hoursNote}${locationSuffix} — nên dự trù 1 đêm khách sạn quá cảnh.`,
      guidanceVi:
        "Kiểm tra điều kiện visa quá cảnh nếu rời khu vực cách ly (airside) để nhận phòng ngoài sân bay.",
      assumptionLabelVi: HOTEL_ASSUMPTION_LABEL_VI,
    };
  }

  if (stops > 0) {
    const locationSuffix = transitLocationLabel
      ? ` qua ${transitLocationLabel}`
      : "";
    return {
      status: "CHECK_LAYOVER",
      recommended: false,
      mayNeedTransitHotel: true,
      estimatedTransitNights: 0,
      transitLocationLabel,
      estimatedTransitNightCostVnd,
      reasonVi: `Chuyến bay có ${stops} điểm dừng${locationSuffix}; cần kiểm tra giờ quá cảnh thực tế.`,
      guidanceVi:
        "Nếu thời gian nối chuyến qua đêm hoặc ≥ 8 giờ, cân nhắc cộng thêm 1 đêm khách sạn quá cảnh vào tổng ngân sách.",
      assumptionLabelVi: HOTEL_ASSUMPTION_LABEL_VI,
    };
  }

  return {
    status: "NOT_NEEDED",
    recommended: false,
    mayNeedTransitHotel: false,
    estimatedTransitNights: 0,
    transitLocationLabel: null,
    estimatedTransitNightCostVnd,
    reasonVi: "Bay thẳng — không cần khách sạn quá cảnh qua đêm.",
    guidanceVi:
      "Mức giá quá cảnh chỉ mang tính tham khảo nếu bạn tự tách chặng bay nối chuyến.",
    assumptionLabelVi: HOTEL_ASSUMPTION_LABEL_VI,
  };
}

export function estimateHotelIntelligence(
  input: HotelIntelligenceInput,
): HotelIntelligenceResult {
  const nights =
    typeof input.nights === "number" && Number.isFinite(input.nights)
      ? Math.min(30, Math.max(1, Math.round(input.nights)))
      : 3;
  const travelers =
    typeof input.travelers === "number" && Number.isFinite(input.travelers)
      ? Math.min(20, Math.max(1, Math.round(input.travelers)))
      : 1;
  const rooms = Math.max(1, Math.ceil(travelers / 2));

  const reference = getDestinationHotelReference(
    input.destinationCode,
    Boolean(input.isDomestic),
  );
  const seasonAdjustment = resolveSeasonAdjustment(
    input.season,
    input.departDate,
  );

  const tiers: HotelTierEstimate[] = [
    buildTierEstimate(
      "budget",
      "Tiết kiệm (Budget / Hostel)",
      "Phòng cơ bản hoặc hostel sạch sẽ, phù hợp tối ưu chi phí.",
      reference.budgetPerNightVnd,
      seasonAdjustment.multiplier,
      nights,
      rooms,
    ),
    buildTierEstimate(
      "three_star",
      "Tiêu chuẩn 3 sao",
      "Khách sạn 3 sao trung tâm/thuận tiện di chuyển — mức cân bằng phổ thông.",
      reference.threeStarPerNightVnd,
      seasonAdjustment.multiplier,
      nights,
      rooms,
    ),
    buildTierEstimate(
      "four_star",
      "Tiện nghi 4 sao",
      "Khách sạn 4 sao đầy đủ tiện ích, phù hợp gia đình hoặc nghỉ dưỡng.",
      reference.fourStarPerNightVnd,
      seasonAdjustment.multiplier,
      nights,
      rooms,
    ),
    buildTierEstimate(
      "overnight_transit",
      "Khách sạn quá cảnh qua đêm",
      "Phòng gần sân bay hoặc airside cho chặng nối chuyến qua đêm.",
      reference.overnightTransitPerNightVnd,
      seasonAdjustment.multiplier,
      nights,
      rooms,
    ),
  ];

  const overnightTransitGuidance = buildOvernightTransitGuidance(
    input,
    rooms,
    seasonAdjustment.multiplier,
    reference,
  );

  return {
    destinationCode: reference.destinationCode,
    nights,
    travelers,
    rooms,
    roomsAssumptionVi: `Giả định ${rooms} phòng cho ${travelers} khách (tối đa 2 khách/phòng).`,
    reference,
    seasonAdjustment,
    tiers,
    recommendedRegularTier: "three_star",
    overnightTransitGuidance,
    isLiveAvailability: false,
    epistemic: "ASSUMED_REFERENCE",
    nonLiveDisclosureVi: NON_LIVE_HOTEL_DISCLOSURE_VI,
  };
}
