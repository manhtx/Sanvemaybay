/**
 * Farely Pure Domain Kernel — True Cost & Epistemics
 * REQ-COST-001, REQ-COST-002, REQ-COST-003, REQ-COST-004, REQ-COST-005, NC-033, NODE TK-08
 * One Semantic Authority for all cost epistemic evaluations.
 */

export type CostEpistemicState = 'KNOWN' | 'ESTIMATED' | 'OPTIONAL' | 'UNKNOWN';
export type CostEpistemicStatus = CostEpistemicState;

export interface CostComponent {
  category: 'fare' | 'taxes_fees' | 'checked_baggage' | 'carry_on' | 'seat_selection' | 'payment_fee';
  label: string;
  amount: number | null;
  state: CostEpistemicState;
  note?: string;
}

export interface FeeItem {
  id: string;
  name: string;
  amount: number | null;
  status: CostEpistemicStatus;
  mandatory: boolean;
  explanation: string;
}

export interface TrueCostEvaluation {
  basePrice: number;
  knownMandatoryTotal: number;
  estimatedMandatoryTotal: number;
  estimatedOptionalTotal: number;
  hasUnknownMandatoryCost: boolean;
  minVerifiableTotal: number;
  itemizedFees: FeeItem[];
  pricingTransparencyDisclaimer: string;

  // Unified compatibility fields for UI and legacy tests
  components: CostComponent[];
  knownTotal: number;
  estimatedAdditional: number;
  estimatedTotal: number;
  hasUnknownMandatory: boolean;
  totalLabel: string;
  isBaggageIncluded: boolean;
  baggageState: CostEpistemicState;
}

export interface CarrierBaggage20kgTariff {
  carrierCode: string;
  carrierName: string;
  carrierGroup: 'vietjet' | 'airasia' | 'scoot' | 'vietnam_airlines';
  domestic20kgVnd: number;
  international20kgVnd: number;
  includedKgStandardEconomy: number;
  sourceName: string;
  sourceUrl: string;
  updatedAt: string;
  note: string;
}

export interface FairAirlineComparison {
  candidateCarrierCode: string;
  candidateCarrierName: string;
  candidateBaseFareVnd: number;
  candidateBaggage20kgVnd: number;
  candidateAllInWith20kgVnd: number;
  tariffSourceName: string;
  tariffSourceUrl: string;
  tariffUpdatedAt: string;
  tariffNote: string;
  vietnamAirlinesReferenceFareVnd: number | null;
  vietnamAirlinesAllInWith20kgVnd: number | null;
  deltaVsVietnamAirlinesVnd: number | null;
  cheaperOption: 'candidate' | 'vietnam_airlines' | 'tie' | null;
}

export const CARRIER_20KG_BAGGAGE_TARIFFS: Readonly<Record<string, CarrierBaggage20kgTariff>> = Object.freeze({
  VJ: Object.freeze({
    carrierCode: 'VJ',
    carrierName: 'Vietjet Air',
    carrierGroup: 'vietjet',
    domestic20kgVnd: 216_000,
    international20kgVnd: 430_000,
    includedKgStandardEconomy: 0,
    sourceName: 'Vietjet Air — Biểu phí hành lý ký gửi mua trước trực tuyến',
    sourceUrl: 'https://www.vietjetair.com/vi/pages/bang-phi-dich-vu-1608106830633',
    updatedAt: '2026-12-03',
    note: 'Hạng Eco chưa gồm ký gửi; gói 20kg mua trước online (đã gồm VAT nội địa)',
  }),
  VZ: Object.freeze({
    carrierCode: 'VZ',
    carrierName: 'Thai Vietjet Air',
    carrierGroup: 'vietjet',
    domestic20kgVnd: 216_000,
    international20kgVnd: 430_000,
    includedKgStandardEconomy: 0,
    sourceName: 'Vietjet Air — Biểu phí hành lý ký gửi mua trước trực tuyến',
    sourceUrl: 'https://www.vietjetair.com/vi/pages/bang-phi-dich-vu-1608106830633',
    updatedAt: '2026-12-03',
    note: 'Hạng Eco chưa gồm ký gửi; gói 20kg mua trước online',
  }),
  AK: Object.freeze({
    carrierCode: 'AK',
    carrierName: 'AirAsia',
    carrierGroup: 'airasia',
    domestic20kgVnd: 260_000,
    international20kgVnd: 490_000,
    includedKgStandardEconomy: 0,
    sourceName: 'AirAsia — Biểu phí hành lý ký gửi 20kg mua khi đặt vé',
    sourceUrl: 'https://support.airasia.com/s/article/What-are-the-charges-for-checked-baggage',
    updatedAt: '2026-12-03',
    note: 'Vé tiêu chuẩn chỉ gồm 7kg xách tay; kiện ký gửi 20kg mua trước online',
  }),
  FD: Object.freeze({
    carrierCode: 'FD',
    carrierName: 'Thai AirAsia',
    carrierGroup: 'airasia',
    domestic20kgVnd: 260_000,
    international20kgVnd: 490_000,
    includedKgStandardEconomy: 0,
    sourceName: 'AirAsia — Biểu phí hành lý ký gửi 20kg mua khi đặt vé',
    sourceUrl: 'https://support.airasia.com/s/article/What-are-the-charges-for-checked-baggage',
    updatedAt: '2026-12-03',
    note: 'Vé tiêu chuẩn chỉ gồm 7kg xách tay; kiện ký gửi 20kg mua trước online',
  }),
  Z2: Object.freeze({
    carrierCode: 'Z2',
    carrierName: 'Philippines AirAsia',
    carrierGroup: 'airasia',
    domestic20kgVnd: 260_000,
    international20kgVnd: 490_000,
    includedKgStandardEconomy: 0,
    sourceName: 'AirAsia — Biểu phí hành lý ký gửi 20kg mua khi đặt vé',
    sourceUrl: 'https://support.airasia.com/s/article/What-are-the-charges-for-checked-baggage',
    updatedAt: '2026-12-03',
    note: 'Vé tiêu chuẩn chỉ gồm 7kg xách tay; kiện ký gửi 20kg mua trước online',
  }),
  QZ: Object.freeze({
    carrierCode: 'QZ',
    carrierName: 'Indonesia AirAsia',
    carrierGroup: 'airasia',
    domestic20kgVnd: 260_000,
    international20kgVnd: 490_000,
    includedKgStandardEconomy: 0,
    sourceName: 'AirAsia — Biểu phí hành lý ký gửi 20kg mua khi đặt vé',
    sourceUrl: 'https://support.airasia.com/s/article/What-are-the-charges-for-checked-baggage',
    updatedAt: '2026-12-03',
    note: 'Vé tiêu chuẩn chỉ gồm 7kg xách tay; kiện ký gửi 20kg mua trước online',
  }),
  TR: Object.freeze({
    carrierCode: 'TR',
    carrierName: 'Scoot',
    carrierGroup: 'scoot',
    domestic20kgVnd: 320_000,
    international20kgVnd: 580_000,
    includedKgStandardEconomy: 0,
    sourceName: 'Scoot — Scoot Fees Chart (Checked Baggage 20kg)',
    sourceUrl: 'https://www.flyscoot.com/en/plan/booking-your-flight/scoot-fees-chart',
    updatedAt: '2026-12-03',
    note: 'Hạng Scoot Basic chỉ gồm 10kg xách tay; gói ký gửi 20kg chặng Đông Nam Á',
  }),
  VN: Object.freeze({
    carrierCode: 'VN',
    carrierName: 'Vietnam Airlines',
    carrierGroup: 'vietnam_airlines',
    domestic20kgVnd: 0,
    international20kgVnd: 0,
    includedKgStandardEconomy: 23,
    sourceName: 'Vietnam Airlines — Chính sách hành lý ký gửi miễn cước (Phổ thông Tiêu chuẩn/Tiết kiệm)',
    sourceUrl: 'https://www.vietnamairlines.com/vn/vi/travel-information/baggage/baggage-allowance-checked',
    updatedAt: '2026-12-03',
    note: 'Phổ thông Tiêu chuẩn/Tiết kiệm gồm sẵn 1 kiện 23kg (lưu ý: riêng hạng Phổ thông Siêu tiết kiệm/Lite nội địa chưa gồm ký gửi)',
  }),
});

export function getCarrier20kgBaggageTariff(
  airlineOrCode?: string,
): CarrierBaggage20kgTariff | null {
  if (!airlineOrCode) return null;
  const upper = airlineOrCode.trim().toUpperCase();
  if (CARRIER_20KG_BAGGAGE_TARIFFS[upper]) {
    return CARRIER_20KG_BAGGAGE_TARIFFS[upper];
  }
  if (upper.includes('VIETJET')) return CARRIER_20KG_BAGGAGE_TARIFFS.VJ;
  if (upper.includes('AIRASIA')) return CARRIER_20KG_BAGGAGE_TARIFFS.AK;
  if (upper.includes('SCOOT')) return CARRIER_20KG_BAGGAGE_TARIFFS.TR;
  if (upper.includes('VIETNAM AIRLINES')) return CARRIER_20KG_BAGGAGE_TARIFFS.VN;
  // Multi-carrier string e.g. "VJ, AK" -> take first listed code if matched
  const firstToken = upper.split(/[,/\s]+/)[0];
  return CARRIER_20KG_BAGGAGE_TARIFFS[firstToken] ?? null;
}

export function compareTrueCostWithVietnamAirlines(input: {
  basePrice: number;
  airlineCode?: string;
  airline?: string;
  isInternational: boolean;
  tripLegs?: 1 | 2;
  vietnamAirlinesReferenceFareVnd?: number | null;
}): FairAirlineComparison {
  const legs = input.tripLegs ?? 1;
  const tariff = getCarrier20kgBaggageTariff(input.airlineCode || input.airline);
  const perLegFee = tariff
    ? (input.isInternational ? tariff.international20kgVnd : tariff.domestic20kgVnd)
    : (isBudgetCarrier((input.airlineCode || input.airline || '').toUpperCase())
      ? (input.isInternational ? 450_000 : 280_000)
      : 0);
  const baggage20kgFee = perLegFee * legs;
  const candidateAllIn = input.basePrice + baggage20kgFee;

  const vnRef =
    input.vietnamAirlinesReferenceFareVnd != null &&
    Number.isFinite(input.vietnamAirlinesReferenceFareVnd) &&
    input.vietnamAirlinesReferenceFareVnd > 0
      ? Math.round(input.vietnamAirlinesReferenceFareVnd)
      : null;

  const delta = vnRef !== null ? candidateAllIn - vnRef : null;
  const cheaperOption =
    delta === null
      ? null
      : delta < 0
        ? 'candidate'
        : delta > 0
          ? 'vietnam_airlines'
          : 'tie';

  return {
    candidateCarrierCode: tariff?.carrierCode ?? (input.airlineCode || 'UNKNOWN').toUpperCase(),
    candidateCarrierName: tariff?.carrierName ?? (input.airline || input.airlineCode || 'Hãng khai thác'),
    candidateBaseFareVnd: input.basePrice,
    candidateBaggage20kgVnd: baggage20kgFee,
    candidateAllInWith20kgVnd: candidateAllIn,
    tariffSourceName: tariff?.sourceName ?? 'Ước tính nhóm hãng giá rẻ Farely',
    tariffSourceUrl: tariff?.sourceUrl ?? '',
    tariffUpdatedAt: tariff?.updatedAt ?? '2026-12-03',
    tariffNote:
      tariff?.note ??
      'Chưa có biểu phí tĩnh riêng cho hãng này — cần kiểm tra kiện ký gửi tại bước đặt vé',
    vietnamAirlinesReferenceFareVnd: vnRef,
    vietnamAirlinesAllInWith20kgVnd: vnRef,
    deltaVsVietnamAirlinesVnd: delta,
    cheaperOption,
  };
}

export interface TrueCostInput {
  basePrice: number;
  airline?: string;
  airlineCode?: string;
  isInternational?: boolean;
  region?: string;
  providedHiddenCosts?:
    | {
        baggageFee?: number;
        paymentFee?: number;
        airportTaxes?: number;
      }
    | Array<{ label: string; amount: number; note?: string }>;
  providerVerifiedAllIn?: boolean;
  isBaggageExplicitlyIncluded?: boolean;
}

const BUDGET_CARRIER_CODES = new Set(['VJ', 'AK', 'FD', 'TR', '5J', 'SL', 'VU']);
const LEGACY_CARRIER_CODES = new Set([
  'VN', 'QH', 'SQ', 'TG', 'JL', 'NH', 'KE', 'OZ', 'CX', 'BR', 'CI', 'EK', 'QR', 'TK'
]);

const DISCLAIMER_UNKNOWN = 'Giá vé cơ bản có thể chưa bao gồm đầy đủ phụ phí xuất vé hoặc thuế địa phương tuỳ kênh đặt vé.';
const DISCLAIMER_CONFIRMED = 'Giá hiển thị đã xác nhận bao gồm thuế và các loại phí bắt buộc.';

const SEAT_SELECTION_COMPONENT: CostComponent = Object.freeze({
  category: 'seat_selection',
  label: 'Chọn chỗ ngồi',
  amount: null,
  state: 'OPTIONAL',
  note: 'Không bắt buộc; tùy chọn thêm tại bước làm thủ tục'
});

const BAGGAGE_INCLUDED_FEE: FeeItem = Object.freeze({
  id: 'baggage_fee',
  name: 'Hành lý ký gửi 20kg',
  amount: 0,
  status: 'KNOWN',
  mandatory: false,
  explanation: 'Đã xác nhận bao gồm trong giá vé'
});

const BAGGAGE_INCLUDED_COMPONENT: CostComponent = Object.freeze({
  category: 'checked_baggage',
  label: 'Hành lý ký gửi',
  amount: 0,
  state: 'KNOWN',
  note: 'Đã xác nhận bao gồm trong giá vé'
});

const BAGGAGE_BUDGET_DOM_FEE: FeeItem = Object.freeze({
  id: 'baggage_fee',
  name: 'Hành lý ký gửi 20kg (Ước tính)',
  amount: 280000,
  status: 'ESTIMATED',
  mandatory: false,
  explanation: 'Hãng giá rẻ thường không bao gồm hành lý ký gửi'
});

const BAGGAGE_BUDGET_DOM_COMPONENT: CostComponent = Object.freeze({
  category: 'checked_baggage',
  label: 'Hành lý ký gửi 20kg (ước tính)',
  amount: 280000,
  state: 'ESTIMATED',
  note: 'Hãng bay giá rẻ thường chưa bao gồm kiện ký gửi tiêu chuẩn'
});

const BAGGAGE_BUDGET_INTL_FEE: FeeItem = Object.freeze({
  id: 'baggage_fee',
  name: 'Hành lý ký gửi 20kg (Ước tính)',
  amount: 450000,
  status: 'ESTIMATED',
  mandatory: false,
  explanation: 'Hãng giá rẻ thường không bao gồm hành lý ký gửi'
});

const BAGGAGE_BUDGET_INTL_COMPONENT: CostComponent = Object.freeze({
  category: 'checked_baggage',
  label: 'Hành lý ký gửi 20kg (ước tính)',
  amount: 450000,
  state: 'ESTIMATED',
  note: 'Hãng bay giá rẻ thường chưa bao gồm kiện ký gửi tiêu chuẩn'
});

const BAGGAGE_LEGACY_FEE: FeeItem = Object.freeze({
  id: 'baggage_fee',
  name: 'Hành lý ký gửi',
  amount: null,
  status: 'UNKNOWN',
  mandatory: false,
  explanation: 'Tùy hạng vé của hãng (hạng Tiết kiệm/Lite có thể chưa bao gồm kiện ký gửi)'
});

const BAGGAGE_LEGACY_COMPONENT: CostComponent = Object.freeze({
  category: 'checked_baggage',
  label: 'Hành lý ký gửi',
  amount: null,
  state: 'UNKNOWN',
  note: 'Tùy hạng vé của hãng (hạng Tiết kiệm/Lite có thể chưa bao gồm kiện ký gửi)'
});

const BAGGAGE_UNKNOWN_FEE: FeeItem = Object.freeze({
  id: 'baggage_fee',
  name: 'Hành lý ký gửi',
  amount: null,
  status: 'UNKNOWN',
  mandatory: false,
  explanation: 'Chưa có thông tin kiện ký gửi từ nhà cung cấp — cần kiểm tra khi đặt'
});

const BAGGAGE_UNKNOWN_COMPONENT: CostComponent = Object.freeze({
  category: 'checked_baggage',
  label: 'Hành lý ký gửi',
  amount: null,
  state: 'UNKNOWN',
  note: 'Chưa có thông tin kiện ký gửi từ nhà cung cấp — cần kiểm tra khi đặt'
});

const TAXES_ALL_IN_FEE: FeeItem = Object.freeze({
  id: 'taxes_and_fees',
  name: 'Thuế & phí sân bay',
  amount: 0,
  status: 'KNOWN',
  mandatory: true,
  explanation: 'Đã bao gồm trong giá vé quan sát theo hợp đồng nhà cung cấp'
});

const TAXES_ALL_IN_COMPONENT: CostComponent = Object.freeze({
  category: 'taxes_fees',
  label: 'Thuế & phụ phí sân bay',
  amount: 0,
  state: 'KNOWN',
  note: 'Đã bao gồm trong giá vé quan sát theo nhà cung cấp'
});

const TAXES_UNKNOWN_FEE: FeeItem = Object.freeze({
  id: 'taxes_and_fees',
  name: 'Thuế & phụ phí sân bay',
  amount: null,
  status: 'UNKNOWN',
  mandatory: true,
  explanation: 'Chưa có dữ liệu xác nhận thuế phí đã bao gồm hoàn toàn trong giá hiển thị hay chưa'
});

const PAYMENT_UNKNOWN_FEE: FeeItem = Object.freeze({
  id: 'payment_fee',
  name: 'Phí thanh toán',
  amount: null,
  status: 'UNKNOWN',
  mandatory: true,
  explanation: 'Tùy phương thức thanh toán (thẻ quốc tế / thẻ nội địa)'
});

const PAYMENT_UNKNOWN_COMPONENT: CostComponent = Object.freeze({
  category: 'payment_fee',
  label: 'Phụ phí thanh toán',
  amount: null,
  state: 'UNKNOWN',
  note: 'Tùy phương thức thanh toán (thẻ quốc tế / thẻ nội địa)'
});

function isBudgetCarrier(carrier: string): boolean {
  if (BUDGET_CARRIER_CODES.has(carrier)) return true;
  if (carrier.length >= 4) {
    if (carrier.includes('AIRASIA') || carrier.includes('SCOOT')) return true;
  }
  return carrier.includes('VJ') || carrier.includes('VU');
}

/**
 * Evaluates the true all-in cost with epistemic honesty.
 * Invariants:
 * - REQ-COST-001: providedHiddenCosts are actually consumed.
 * - REQ-COST-002: Clearly separates KNOWN, ESTIMATED, OPTIONAL, UNKNOWN.
 * - REQ-COST-003 / NC-033: Unknown mandatory cost != zero.
 * - REQ-COST-004: Heuristic baggage estimate is marked ESTIMATED/OPTIONAL, not "real total".
 * - REQ-COST-005: No universal "taxes included" claim without provider verification.
 * - NODE TK-08: Unified single authority across domain kernel and consumer components.
 */
const TRUE_COST_CACHE = new WeakMap<object, TrueCostEvaluation>();

export function evaluateTrueCost(params: TrueCostInput): TrueCostEvaluation {
  if (typeof params === "object" && params !== null) {
    const cached = TRUE_COST_CACHE.get(params);
    if (cached !== undefined) return cached;
  }
  const raw = params.airline || params.airlineCode || '';
  const carrier = raw.length <= 3 ? raw.toUpperCase() : raw.trim().toUpperCase();
  const isInternational =
    params.isInternational ??
    (params.region === 'international' || params.region === 'asia' || params.region === 'europe' || params.region === 'americas');

  // Normalize provided hidden costs
  let baggageFeeProvided: number | undefined;
  let paymentFeeProvided: number | undefined;
  let airportTaxesProvided: number | undefined;

  if (params.providedHiddenCosts) {
    if (Array.isArray(params.providedHiddenCosts)) {
      for (const item of params.providedHiddenCosts) {
        const label = item.label.toLowerCase();
        if (label.includes('hành lý') || label.includes('baggage')) {
          baggageFeeProvided = item.amount;
        } else if (label.includes('thanh toán') || label.includes('payment')) {
          paymentFeeProvided = item.amount;
        } else if (label.includes('thuế') || label.includes('tax')) {
          airportTaxesProvided = item.amount;
        }
      }
    } else {
      baggageFeeProvided = params.providedHiddenCosts.baggageFee;
      paymentFeeProvided = params.providedHiddenCosts.paymentFee;
      airportTaxesProvided = params.providedHiddenCosts.airportTaxes;
    }
  }

  const fees: FeeItem[] = [];
  const components: CostComponent[] = [];

  let knownMandatory = 0;
  const estimatedMandatory = 0;
  let estimatedOptional = 0;
  let hasUnknownMandatoryCost = false;

  let knownTotal = params.basePrice;
  let estimatedAdditional = 0;
  let hasUnknownMandatoryComp = false;

  // 1. Base Fare - Known
  components.push({
    category: 'fare',
    label: 'Giá vé quan sát',
    amount: params.basePrice,
    state: 'KNOWN',
    note: 'Giá vé ghi nhận từ đợt quét'
  });

  // 2. Baggage fee evaluation
  let baggageState: CostEpistemicState = 'UNKNOWN';
  let isBaggageIncluded = false;

  if (params.isBaggageExplicitlyIncluded) {
    baggageState = 'KNOWN';
    isBaggageIncluded = true;
    fees.push(BAGGAGE_INCLUDED_FEE);
    components.push(BAGGAGE_INCLUDED_COMPONENT);
  } else if (baggageFeeProvided !== undefined) {
    baggageState = 'KNOWN';
    fees.push({
      id: 'baggage_fee',
      name: 'Hành lý ký gửi 20kg',
      amount: baggageFeeProvided,
      status: 'KNOWN',
      mandatory: false,
      explanation: 'Chi phí hành lý ký gửi do nguồn cung cấp'
    });
    components.push({
      category: 'checked_baggage',
      label: 'Hành lý ký gửi',
      amount: baggageFeeProvided,
      state: 'KNOWN',
      note: 'Dữ liệu phí hành lý do nhà cung cấp báo'
    });
    estimatedOptional += baggageFeeProvided;
    knownTotal += baggageFeeProvided;
  } else {
    const isBudget = isBudgetCarrier(carrier);
    const isLegacy = LEGACY_CARRIER_CODES.has(carrier);

    if (isBudget) {
      baggageState = 'ESTIMATED';
      const fee = isInternational ? BAGGAGE_BUDGET_INTL_FEE : BAGGAGE_BUDGET_DOM_FEE;
      const comp = isInternational ? BAGGAGE_BUDGET_INTL_COMPONENT : BAGGAGE_BUDGET_DOM_COMPONENT;
      fees.push(fee);
      components.push(comp);
      estimatedOptional += fee.amount!;
      estimatedAdditional += comp.amount!;
    } else if (isLegacy) {
      baggageState = 'UNKNOWN';
      fees.push(BAGGAGE_LEGACY_FEE);
      components.push(BAGGAGE_LEGACY_COMPONENT);
      hasUnknownMandatoryComp = true;
    } else {
      baggageState = 'UNKNOWN';
      fees.push(BAGGAGE_UNKNOWN_FEE);
      components.push(BAGGAGE_UNKNOWN_COMPONENT);
      hasUnknownMandatoryComp = true;
    }
  }

  // 3. Airport taxes & mandatory fees
  if (airportTaxesProvided !== undefined) {
    fees.push({
      id: 'taxes_and_fees',
      name: 'Thuế & phí sân bay',
      amount: airportTaxesProvided,
      status: 'KNOWN',
      mandatory: true,
      explanation: 'Thuế và phụ phí sân bay đã xác nhận'
    });
    components.push({
      category: 'taxes_fees',
      label: 'Thuế & phụ phí sân bay',
      amount: airportTaxesProvided,
      state: 'KNOWN',
      note: 'Thuế và phụ phí sân bay đã xác nhận'
    });
    knownMandatory += airportTaxesProvided;
    knownTotal += airportTaxesProvided;
  } else if (params.providerVerifiedAllIn) {
    fees.push(TAXES_ALL_IN_FEE);
    components.push(TAXES_ALL_IN_COMPONENT);
  } else {
    fees.push(TAXES_UNKNOWN_FEE);
    hasUnknownMandatoryCost = true;
    hasUnknownMandatoryComp = true;
  }

  // 4. Seat selection (Optional)
  components.push(SEAT_SELECTION_COMPONENT);

  // 5. Payment fee
  if (paymentFeeProvided !== undefined) {
    fees.push({
      id: 'payment_fee',
      name: 'Phí thanh toán',
      amount: paymentFeeProvided,
      status: 'KNOWN',
      mandatory: false,
      explanation: 'Phí xử lý giao dịch'
    });
    components.push({
      category: 'payment_fee',
      label: 'Phụ phí thanh toán',
      amount: paymentFeeProvided,
      state: 'KNOWN',
      note: 'Phí xử lý giao dịch'
    });
    estimatedOptional += paymentFeeProvided;
    knownTotal += paymentFeeProvided;
  } else {
    fees.push(PAYMENT_UNKNOWN_FEE);
    components.push(PAYMENT_UNKNOWN_COMPONENT);
    hasUnknownMandatoryCost = true;
    hasUnknownMandatoryComp = true;
  }

  const estimatedTotal = knownTotal + estimatedAdditional;
  const hasUnknownMandatory = hasUnknownMandatoryComp || hasUnknownMandatoryCost;

  const result: TrueCostEvaluation = {
    basePrice: params.basePrice,
    knownMandatoryTotal: knownMandatory,
    estimatedMandatoryTotal: estimatedMandatory,
    estimatedOptionalTotal: estimatedOptional,
    hasUnknownMandatoryCost,
    minVerifiableTotal: params.basePrice + knownMandatory,
    itemizedFees: fees,
    pricingTransparencyDisclaimer: hasUnknownMandatoryCost ? DISCLAIMER_UNKNOWN : DISCLAIMER_CONFIRMED,
    components,
    knownTotal,
    estimatedAdditional,
    estimatedTotal,
    hasUnknownMandatory,
    totalLabel: hasUnknownMandatory ? 'Tổng ước tính' : 'Tổng chi phí',
    isBaggageIncluded,
    baggageState
  };

  if (typeof params === "object" && params !== null) {
    TRUE_COST_CACHE.set(params, result);
  }

  return result;
}
