/**
 * Pure deterministic domain module for N-night total trip budget estimation.
 * Separates observed flight fare facts from explicit, user-adjustable
 * destination cost assumptions (lodging, daily meals/local transport,
 * visa/entry fee, travel insurance, and contingency buffer).
 *
 * Invariants:
 * - Never fabricates or mutates observed flight fares.
 * - Never silently treats unknown costs as zero (unknown items remain null with epistemic 'UNKNOWN').
 * - Pure & deterministic: no side effects, no network calls, no Date.now().
 */

export type TripBudgetEpistemic =
  | 'OBSERVED_FLIGHT'
  | 'ASSUMED_REFERENCE'
  | 'USER_ADJUSTED'
  | 'UNKNOWN';

export type TripBudgetCategory =
  | 'flight'
  | 'lodging'
  | 'daily_living'
  | 'visa_entry'
  | 'insurance'
  | 'contingency';

export interface DestinationCostReference {
  destinationCode: string;
  labelVi: string;
  isDomestic: boolean;
  isFallbackReference: boolean;
  accommodationPerNightVnd: number | null;
  dailyMealsAndTransportVnd: number | null;
  visaOrEntryFeeVnd: number | null;
  travelInsurancePerTripVnd: number | null;
  defaultContingencyPercent: number;
  assumptionNoteVi: string;
}

export interface TripBudgetAssumptionsInput {
  accommodationPerNightVnd?: number | null;
  dailyMealsAndTransportVnd?: number | null;
  visaOrEntryFeeVnd?: number | null;
  travelInsurancePerTripVnd?: number | null;
  contingencyPercent?: number;
}

export interface TripBudgetInput {
  flightFareVnd: number | null | undefined;
  destinationCode: string;
  isDomestic?: boolean;
  nights: number;
  travelers?: number;
  assumptions?: TripBudgetAssumptionsInput;
}

export interface TripBudgetLineItem {
  category: TripBudgetCategory;
  labelVi: string;
  detailVi: string;
  amountVnd: number | null;
  epistemic: TripBudgetEpistemic;
  isFlightFact: boolean;
}

export interface TripBudgetResult {
  destinationCode: string;
  nights: number;
  days: number;
  travelers: number;
  reference: DestinationCostReference;
  observedFlightTotalVnd: number | null;
  lodgingTotalVnd: number | null;
  dailyLivingTotalVnd: number | null;
  visaEntryTotalVnd: number | null;
  insuranceTotalVnd: number | null;
  destinationKnownSubtotalVnd: number | null;
  contingencyPercent: number;
  contingencyBufferVnd: number | null;
  estimatedDestinationTotalVnd: number | null;
  estimatedTotalTripBudgetVnd: number | null;
  hasUnknownFlightFare: boolean;
  hasUnknownAssumptions: boolean;
  unknownCategories: TripBudgetCategory[];
  isPartialEstimate: boolean;
  items: TripBudgetLineItem[];
  epistemicDisclaimerVi: string;
}

function freezeRef(ref: DestinationCostReference): DestinationCostReference {
  return Object.freeze(ref);
}

const DEFAULT_CONTINGENCY_PERCENT = 10;

export const DESTINATION_COST_REFERENCES: Readonly<Record<string, DestinationCostReference>> = Object.freeze({
  // Domestic Vietnam
  HAN: freezeRef({
    destinationCode: 'HAN',
    labelVi: 'Hà Nội (Việt Nam)',
    isDomestic: true,
    isFallbackReference: false,
    accommodationPerNightVnd: 850_000,
    dailyMealsAndTransportVnd: 550_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 80_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Tham chiếu khách sạn 3 sao & ăn uống/di chuyển nội địa phổ thông.',
  }),
  SGN: freezeRef({
    destinationCode: 'SGN',
    labelVi: 'TP. Hồ Chí Minh (Việt Nam)',
    isDomestic: true,
    isFallbackReference: false,
    accommodationPerNightVnd: 900_000,
    dailyMealsAndTransportVnd: 600_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 80_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Tham chiếu khách sạn 3 sao & ăn uống/di chuyển nội địa phổ thông.',
  }),
  DAD: freezeRef({
    destinationCode: 'DAD',
    labelVi: 'Đà Nẵng (Việt Nam)',
    isDomestic: true,
    isFallbackReference: false,
    accommodationPerNightVnd: 850_000,
    dailyMealsAndTransportVnd: 550_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 80_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Tham chiếu lưu trú & ăn uống phổ thông tại Đà Nẵng.',
  }),
  PQC: freezeRef({
    destinationCode: 'PQC',
    labelVi: 'Phú Quốc (Việt Nam)',
    isDomestic: true,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_100_000,
    dailyMealsAndTransportVnd: 650_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 80_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Tham chiếu lưu trú nghỉ dưỡng tầm trung & ăn uống tại Phú Quốc.',
  }),
  CXR: freezeRef({
    destinationCode: 'CXR',
    labelVi: 'Nha Trang (Việt Nam)',
    isDomestic: true,
    isFallbackReference: false,
    accommodationPerNightVnd: 850_000,
    dailyMealsAndTransportVnd: 550_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 80_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Tham chiếu lưu trú & ăn uống phổ thông tại Nha Trang.',
  }),
  HUI: freezeRef({
    destinationCode: 'HUI',
    labelVi: 'Huế (Việt Nam)',
    isDomestic: true,
    isFallbackReference: false,
    accommodationPerNightVnd: 750_000,
    dailyMealsAndTransportVnd: 450_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 80_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Tham chiếu lưu trú & ăn uống phổ thông tại Huế.',
  }),
  DLI: freezeRef({
    destinationCode: 'DLI',
    labelVi: 'Đà Lạt (Việt Nam)',
    isDomestic: true,
    isFallbackReference: false,
    accommodationPerNightVnd: 800_000,
    dailyMealsAndTransportVnd: 500_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 80_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Tham chiếu lưu trú & ăn uống phổ thông tại Đà Lạt.',
  }),
  HPH: freezeRef({
    destinationCode: 'HPH',
    labelVi: 'Hải Phòng (Việt Nam)',
    isDomestic: true,
    isFallbackReference: false,
    accommodationPerNightVnd: 750_000,
    dailyMealsAndTransportVnd: 450_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 80_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Tham chiếu lưu trú & ăn uống phổ thông tại Hải Phòng.',
  }),

  // Southeast Asia (visa-exempt for Vietnamese passport)
  BKK: freezeRef({
    destinationCode: 'BKK',
    labelVi: 'Bangkok (Thái Lan)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_100_000,
    dailyMealsAndTransportVnd: 700_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 220_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Miễn thị thực ngắn ngày (hộ chiếu VN); chi phí khách sạn 3 sao & ăn uống tại Bangkok.',
  }),
  DMK: freezeRef({
    destinationCode: 'DMK',
    labelVi: 'Bangkok - Don Mueang (Thái Lan)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_100_000,
    dailyMealsAndTransportVnd: 700_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 220_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Miễn thị thực ngắn ngày (hộ chiếu VN); chi phí khách sạn 3 sao & ăn uống tại Bangkok.',
  }),
  HKT: freezeRef({
    destinationCode: 'HKT',
    labelVi: 'Phuket (Thái Lan)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_300_000,
    dailyMealsAndTransportVnd: 800_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 220_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Miễn thị thực ngắn ngày (hộ chiếu VN); chi phí lưu trú & ăn uống tại Phuket.',
  }),
  SIN: freezeRef({
    destinationCode: 'SIN',
    labelVi: 'Singapore',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_600_000,
    dailyMealsAndTransportVnd: 1_100_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 250_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Miễn thị thực ngắn ngày (hộ chiếu VN); mặt bằng lưu trú & ăn uống tại Singapore.',
  }),
  KUL: freezeRef({
    destinationCode: 'KUL',
    labelVi: 'Kuala Lumpur (Malaysia)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_100_000,
    dailyMealsAndTransportVnd: 650_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 220_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Miễn thị thực ngắn ngày (hộ chiếu VN); lưu trú 3 sao & ăn uống tại Kuala Lumpur.',
  }),
  DPS: freezeRef({
    destinationCode: 'DPS',
    labelVi: 'Bali (Indonesia)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_200_000,
    dailyMealsAndTransportVnd: 700_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 240_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Miễn thị thực ngắn ngày (hộ chiếu VN); chưa gồm thuế du lịch địa phương nếu có thay đổi.',
  }),
  MNL: freezeRef({
    destinationCode: 'MNL',
    labelVi: 'Manila (Philippines)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_100_000,
    dailyMealsAndTransportVnd: 650_000,
    visaOrEntryFeeVnd: 0,
    travelInsurancePerTripVnd: 220_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Miễn thị thực ngắn ngày (hộ chiếu VN); lưu trú & ăn uống phổ thông tại Manila.',
  }),

  // Northeast Asia
  ICN: freezeRef({
    destinationCode: 'ICN',
    labelVi: 'Seoul (Hàn Quốc)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_900_000,
    dailyMealsAndTransportVnd: 1_000_000,
    visaOrEntryFeeVnd: 1_100_000,
    travelInsurancePerTripVnd: 320_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa du lịch Hàn Quốc (~1,1 triệu VND) & chi phí lưu trú tầm trung tại Seoul.',
  }),
  PUS: freezeRef({
    destinationCode: 'PUS',
    labelVi: 'Busan (Hàn Quốc)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_650_000,
    dailyMealsAndTransportVnd: 900_000,
    visaOrEntryFeeVnd: 1_100_000,
    travelInsurancePerTripVnd: 320_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa du lịch Hàn Quốc (~1,1 triệu VND) & chi phí lưu trú tại Busan.',
  }),
  TPE: freezeRef({
    destinationCode: 'TPE',
    labelVi: 'Đài Bắc (Đài Loan)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 1_750_000,
    dailyMealsAndTransportVnd: 850_000,
    visaOrEntryFeeVnd: 1_300_000,
    travelInsurancePerTripVnd: 300_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Đài Loan (có thể 0 VND nếu đủ điều kiện e-visa miễn phí) & lưu trú tại Đài Bắc.',
  }),
  HKG: freezeRef({
    destinationCode: 'HKG',
    labelVi: 'Hồng Kông',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_500_000,
    dailyMealsAndTransportVnd: 1_100_000,
    visaOrEntryFeeVnd: 750_000,
    travelInsurancePerTripVnd: 280_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí e-visa Hồng Kông & mặt bằng lưu trú tại trung tâm.',
  }),
  NRT: freezeRef({
    destinationCode: 'NRT',
    labelVi: 'Tokyo (Nhật Bản)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_300_000,
    dailyMealsAndTransportVnd: 1_200_000,
    visaOrEntryFeeVnd: 650_000,
    travelInsurancePerTripVnd: 350_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Nhật Bản & chi phí lưu trú/di chuyển nội đô tại Tokyo.',
  }),
  HND: freezeRef({
    destinationCode: 'HND',
    labelVi: 'Tokyo - Haneda (Nhật Bản)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_300_000,
    dailyMealsAndTransportVnd: 1_200_000,
    visaOrEntryFeeVnd: 650_000,
    travelInsurancePerTripVnd: 350_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Nhật Bản & chi phí lưu trú/di chuyển nội đô tại Tokyo.',
  }),
  KIX: freezeRef({
    destinationCode: 'KIX',
    labelVi: 'Osaka (Nhật Bản)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_000_000,
    dailyMealsAndTransportVnd: 1_100_000,
    visaOrEntryFeeVnd: 650_000,
    travelInsurancePerTripVnd: 350_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Nhật Bản & chi phí lưu trú/ăn uống tại Osaka.',
  }),

  // Oceania, Middle East, Europe
  SYD: freezeRef({
    destinationCode: 'SYD',
    labelVi: 'Sydney (Úc)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 3_100_000,
    dailyMealsAndTransportVnd: 1_500_000,
    visaOrEntryFeeVnd: 3_300_000,
    travelInsurancePerTripVnd: 550_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính phí visa Úc (subclass 600) & chi phí lưu trú, ăn uống tại Sydney.',
  }),
  MEL: freezeRef({
    destinationCode: 'MEL',
    labelVi: 'Melbourne (Úc)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_900_000,
    dailyMealsAndTransportVnd: 1_400_000,
    visaOrEntryFeeVnd: 3_300_000,
    travelInsurancePerTripVnd: 550_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính phí visa Úc (subclass 600) & chi phí lưu trú, ăn uống tại Melbourne.',
  }),
  DXB: freezeRef({
    destinationCode: 'DXB',
    labelVi: 'Dubai (UAE)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_700_000,
    dailyMealsAndTransportVnd: 1_300_000,
    visaOrEntryFeeVnd: 2_400_000,
    travelInsurancePerTripVnd: 450_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính phí visa UAE ngắn hạn & chi phí lưu trú tại Dubai.',
  }),
  DOH: freezeRef({
    destinationCode: 'DOH',
    labelVi: 'Doha (Qatar)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_500_000,
    dailyMealsAndTransportVnd: 1_200_000,
    visaOrEntryFeeVnd: 700_000,
    travelInsurancePerTripVnd: 450_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính phí nhập cảnh/visa Hayya & chi phí lưu trú tại Doha.',
  }),
  IST: freezeRef({
    destinationCode: 'IST',
    labelVi: 'Istanbul (Thổ Nhĩ Kỳ)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 2_100_000,
    dailyMealsAndTransportVnd: 1_000_000,
    visaOrEntryFeeVnd: 1_600_000,
    travelInsurancePerTripVnd: 450_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính phí visa Thổ Nhĩ Kỳ & chi phí lưu trú tại Istanbul.',
  }),
  CDG: freezeRef({
    destinationCode: 'CDG',
    labelVi: 'Paris (Pháp)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 3_600_000,
    dailyMealsAndTransportVnd: 1_600_000,
    visaOrEntryFeeVnd: 2_600_000,
    travelInsurancePerTripVnd: 650_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Schengen + bảo hiểm du lịch bắt buộc & lưu trú tại Paris.',
  }),
  AMS: freezeRef({
    destinationCode: 'AMS',
    labelVi: 'Amsterdam (Hà Lan)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 3_500_000,
    dailyMealsAndTransportVnd: 1_550_000,
    visaOrEntryFeeVnd: 2_600_000,
    travelInsurancePerTripVnd: 650_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Schengen + bảo hiểm du lịch bắt buộc & lưu trú tại Amsterdam.',
  }),
  LHR: freezeRef({
    destinationCode: 'LHR',
    labelVi: 'London (Anh)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 3_800_000,
    dailyMealsAndTransportVnd: 1_700_000,
    visaOrEntryFeeVnd: 3_900_000,
    travelInsurancePerTripVnd: 650_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Anh (Standard Visitor) & lưu trú tại London.',
  }),
  FRA: freezeRef({
    destinationCode: 'FRA',
    labelVi: 'Frankfurt (Đức)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 3_100_000,
    dailyMealsAndTransportVnd: 1_450_000,
    visaOrEntryFeeVnd: 2_600_000,
    travelInsurancePerTripVnd: 650_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Schengen + bảo hiểm du lịch bắt buộc & lưu trú tại Frankfurt.',
  }),

  // North America
  LAX: freezeRef({
    destinationCode: 'LAX',
    labelVi: 'Los Angeles (Hoa Kỳ)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 3_800_000,
    dailyMealsAndTransportVnd: 1_750_000,
    visaOrEntryFeeVnd: 4_700_000,
    travelInsurancePerTripVnd: 750_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Mỹ (B1/B2 ~185 USD), bảo hiểm du lịch & chi phí lưu trú, ăn uống tại Los Angeles.',
  }),
  SFO: freezeRef({
    destinationCode: 'SFO',
    labelVi: 'San Francisco (Hoa Kỳ)',
    isDomestic: false,
    isFallbackReference: false,
    accommodationPerNightVnd: 4_100_000,
    dailyMealsAndTransportVnd: 1_850_000,
    visaOrEntryFeeVnd: 4_700_000,
    travelInsurancePerTripVnd: 750_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Ước tính lệ phí visa Mỹ (B1/B2 ~185 USD), bảo hiểm du lịch & chi phí lưu trú, ăn uống tại San Francisco.',
  }),
});

export function getDestinationCostReference(
  destinationCode: string,
  isDomestic = false,
): DestinationCostReference {
  const normalizedCode = (destinationCode || '').trim().toUpperCase();
  const known = DESTINATION_COST_REFERENCES[normalizedCode];
  if (known) {
    return known;
  }

  if (isDomestic) {
    return freezeRef({
      destinationCode: normalizedCode || 'DOMESTIC',
      labelVi: normalizedCode ? `${normalizedCode} (Nội địa)` : 'Điểm đến nội địa',
      isDomestic: true,
      isFallbackReference: true,
      accommodationPerNightVnd: 850_000,
      dailyMealsAndTransportVnd: 550_000,
      visaOrEntryFeeVnd: 0,
      travelInsurancePerTripVnd: 80_000,
      defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
      assumptionNoteVi: 'Chưa có bảng tham chiếu riêng cho sân bay này; đang dùng mức giả định nội địa phổ thông.',
    });
  }

  return freezeRef({
    destinationCode: normalizedCode || 'UNKNOWN',
    labelVi: normalizedCode ? `${normalizedCode} (Quốc tế)` : 'Điểm đến quốc tế',
    isDomestic: false,
    isFallbackReference: true,
    accommodationPerNightVnd: 1_800_000,
    dailyMealsAndTransportVnd: 950_000,
    visaOrEntryFeeVnd: null, // Explicitly unknown: visa rules vary by country
    travelInsurancePerTripVnd: 350_000,
    defaultContingencyPercent: DEFAULT_CONTINGENCY_PERCENT,
    assumptionNoteVi: 'Chưa có dữ liệu tham chiếu riêng cho điểm đến này; phí visa/nhập cảnh được đánh dấu Chưa rõ để bạn tự nhập.',
  });
}

export function inferTripNights(
  departDate?: string | null,
  returnDate?: string | null,
  fallbackNights = 3,
): number {
  const safeFallback = Number.isFinite(fallbackNights) && fallbackNights >= 1
    ? Math.min(30, Math.round(fallbackNights))
    : 3;

  if (!departDate || !returnDate) {
    return safeFallback;
  }

  const departMs = Date.parse(departDate);
  const returnMs = Date.parse(returnDate);
  if (!Number.isFinite(departMs) || !Number.isFinite(returnMs) || returnMs <= departMs) {
    return safeFallback;
  }

  const diffDays = Math.round((returnMs - departMs) / (1000 * 60 * 60 * 24));
  if (diffDays < 1) {
    return safeFallback;
  }
  return Math.min(30, diffDays);
}

function resolveAssumptionValue(
  overrideValue: number | null | undefined,
  hasOverrideKey: boolean,
  referenceValue: number | null,
): { value: number | null; epistemic: TripBudgetEpistemic } {
  if (hasOverrideKey) {
    if (overrideValue === null) {
      return { value: null, epistemic: 'UNKNOWN' };
    }
    if (typeof overrideValue === 'number' && Number.isFinite(overrideValue) && overrideValue >= 0) {
      return { value: Math.round(overrideValue), epistemic: 'USER_ADJUSTED' };
    }
    return { value: null, epistemic: 'UNKNOWN' };
  }

  if (referenceValue === null) {
    return { value: null, epistemic: 'UNKNOWN' };
  }

  return { value: referenceValue, epistemic: 'ASSUMED_REFERENCE' };
}

export function calculateTripBudget(input: TripBudgetInput): TripBudgetResult {
  const nights = Number.isFinite(input.nights) && input.nights >= 1
    ? Math.min(60, Math.round(input.nights))
    : 1;
  const days = nights + 1;
  const travelers = input.travelers !== undefined && Number.isFinite(input.travelers) && input.travelers >= 1
    ? Math.min(20, Math.round(input.travelers))
    : 1;

  const reference = getDestinationCostReference(input.destinationCode, input.isDomestic);
  const assumptions = input.assumptions;

  const hasValidFlightFare =
    typeof input.flightFareVnd === 'number' &&
    Number.isFinite(input.flightFareVnd) &&
    input.flightFareVnd > 0;

  const observedFlightTotalVnd = hasValidFlightFare
    ? Math.round((input.flightFareVnd as number) * travelers)
    : null;
  const hasUnknownFlightFare = observedFlightTotalVnd === null;

  const lodgingUnit = resolveAssumptionValue(
    assumptions?.accommodationPerNightVnd,
    Boolean(assumptions && 'accommodationPerNightVnd' in assumptions && assumptions.accommodationPerNightVnd !== undefined),
    reference.accommodationPerNightVnd,
  );
  const dailyLivingUnit = resolveAssumptionValue(
    assumptions?.dailyMealsAndTransportVnd,
    Boolean(assumptions && 'dailyMealsAndTransportVnd' in assumptions && assumptions.dailyMealsAndTransportVnd !== undefined),
    reference.dailyMealsAndTransportVnd,
  );
  const visaUnit = resolveAssumptionValue(
    assumptions?.visaOrEntryFeeVnd,
    Boolean(assumptions && 'visaOrEntryFeeVnd' in assumptions && assumptions.visaOrEntryFeeVnd !== undefined),
    reference.visaOrEntryFeeVnd,
  );
  const insuranceUnit = resolveAssumptionValue(
    assumptions?.travelInsurancePerTripVnd,
    Boolean(assumptions && 'travelInsurancePerTripVnd' in assumptions && assumptions.travelInsurancePerTripVnd !== undefined),
    reference.travelInsurancePerTripVnd,
  );

  const hasContingencyOverride =
    assumptions !== undefined &&
    typeof assumptions.contingencyPercent === 'number' &&
    Number.isFinite(assumptions.contingencyPercent) &&
    assumptions.contingencyPercent >= 0;

  const contingencyPercent = hasContingencyOverride
    ? Math.min(100, Math.round((assumptions!.contingencyPercent as number) * 10) / 10)
    : reference.defaultContingencyPercent;
  const contingencyEpistemic: TripBudgetEpistemic = hasContingencyOverride
    ? 'USER_ADJUSTED'
    : 'ASSUMED_REFERENCE';

  const lodgingTotalVnd = lodgingUnit.value !== null ? Math.round(lodgingUnit.value * nights) : null;
  const dailyLivingTotalVnd = dailyLivingUnit.value !== null ? Math.round(dailyLivingUnit.value * days * travelers) : null;
  const visaEntryTotalVnd = visaUnit.value !== null ? Math.round(visaUnit.value * travelers) : null;
  const insuranceTotalVnd = insuranceUnit.value !== null ? Math.round(insuranceUnit.value * travelers) : null;

  const unknownCategories: TripBudgetCategory[] = [];
  if (hasUnknownFlightFare) unknownCategories.push('flight');
  if (lodgingTotalVnd === null) unknownCategories.push('lodging');
  if (dailyLivingTotalVnd === null) unknownCategories.push('daily_living');
  if (visaEntryTotalVnd === null) unknownCategories.push('visa_entry');
  if (insuranceTotalVnd === null) unknownCategories.push('insurance');

  const knownDestinationParts = [
    lodgingTotalVnd,
    dailyLivingTotalVnd,
    visaEntryTotalVnd,
    insuranceTotalVnd,
  ].filter((v): v is number => v !== null);

  const destinationKnownSubtotalVnd =
    knownDestinationParts.length > 0
      ? knownDestinationParts.reduce((sum, val) => sum + val, 0)
      : null;

  const contingencyBufferVnd =
    destinationKnownSubtotalVnd !== null
      ? Math.round(destinationKnownSubtotalVnd * (contingencyPercent / 100))
      : null;

  const estimatedDestinationTotalVnd =
    destinationKnownSubtotalVnd !== null && contingencyBufferVnd !== null
      ? destinationKnownSubtotalVnd + contingencyBufferVnd
      : null;

  const estimatedTotalTripBudgetVnd =
    observedFlightTotalVnd !== null && estimatedDestinationTotalVnd !== null
      ? observedFlightTotalVnd + estimatedDestinationTotalVnd
      : null;

  const hasUnknownAssumptions = unknownCategories.some((c) => c !== 'flight');
  const isPartialEstimate = unknownCategories.length > 0;

  const items: TripBudgetLineItem[] = [
    {
      category: 'flight',
      labelVi: 'Vé máy bay quan sát',
      detailVi: hasUnknownFlightFare
        ? 'Chưa có giá vé quan sát hợp lệ'
        : `${travelers} khách (dữ liệu vé quan sát)`,
      amountVnd: observedFlightTotalVnd,
      epistemic: hasUnknownFlightFare ? 'UNKNOWN' : 'OBSERVED_FLIGHT',
      isFlightFact: true,
    },
    {
      category: 'lodging',
      labelVi: 'Lưu trú (khách sạn)',
      detailVi: `${nights} đêm (1 phòng tiêu chuẩn)`,
      amountVnd: lodgingTotalVnd,
      epistemic: lodgingUnit.epistemic,
      isFlightFact: false,
    },
    {
      category: 'daily_living',
      labelVi: 'Ăn uống & di chuyển nội địa',
      detailVi: `${days} ngày × ${travelers} khách`,
      amountVnd: dailyLivingTotalVnd,
      epistemic: dailyLivingUnit.epistemic,
      isFlightFact: false,
    },
    {
      category: 'visa_entry',
      labelVi: 'Visa / phí nhập cảnh',
      detailVi: `${travelers} khách`,
      amountVnd: visaEntryTotalVnd,
      epistemic: visaUnit.epistemic,
      isFlightFact: false,
    },
    {
      category: 'insurance',
      labelVi: 'Bảo hiểm du lịch',
      detailVi: `${travelers} khách`,
      amountVnd: insuranceTotalVnd,
      epistemic: insuranceUnit.epistemic,
      isFlightFact: false,
    },
    {
      category: 'contingency',
      labelVi: `Dự phòng phát sinh (${contingencyPercent}%)`,
      detailVi: 'Tính trên tổng chi phí giả định tại điểm đến',
      amountVnd: contingencyBufferVnd,
      epistemic: contingencyBufferVnd === null ? 'UNKNOWN' : contingencyEpistemic,
      isFlightFact: false,
    },
  ];

  const epistemicDisclaimerVi = isPartialEstimate
    ? 'Giá vé máy bay là dữ liệu quan sát thực tế; chi phí tại điểm đến là mức tham chiếu giả định có thể chỉnh sửa. Các mục "Chưa rõ" không bị ép về 0 đ.'
    : 'Giá vé máy bay là dữ liệu quan sát thực tế; các khoản chi phí tại điểm đến là giả định tham chiếu để bạn tự điều chỉnh theo nhu cầu.';

  return {
    destinationCode: reference.destinationCode,
    nights,
    days,
    travelers,
    reference,
    observedFlightTotalVnd,
    lodgingTotalVnd,
    dailyLivingTotalVnd,
    visaEntryTotalVnd,
    insuranceTotalVnd,
    destinationKnownSubtotalVnd,
    contingencyPercent,
    contingencyBufferVnd,
    estimatedDestinationTotalVnd,
    estimatedTotalTripBudgetVnd,
    hasUnknownFlightFare,
    hasUnknownAssumptions,
    unknownCategories,
    isPartialEstimate,
    items,
    epistemicDisclaimerVi,
  };
}
