/**
 * Pure deterministic domain module for Vietnamese-passport visa & entry rules,
 * reference visa fees (with explicit epistemic state), and transit-visa
 * warnings for self-transfer or separate-ticket layovers.
 *
 * Invariants:
 * - Never fabricates or mutates observed flight fares.
 * - Never silently treats unknown visa fees as zero (unknown items remain null with feeEpistemic 'UNKNOWN').
 * - Pure & deterministic: no side effects, no network calls, no Date.now().
 */

export type VisaEntryStatus =
  | 'DOMESTIC'
  | 'VISA_EXEMPT'
  | 'EVISA_OR_CONDITIONAL'
  | 'VISA_REQUIRED'
  | 'UNKNOWN';

export type VisaFeeEpistemic =
  | 'NOT_REQUIRED'
  | 'EXEMPT_ZERO'
  | 'REFERENCE'
  | 'UNKNOWN';

export type ConnectionType =
  | 'DIRECT'
  | 'PROTECTED_LAYOVER'
  | 'SELF_TRANSFER'
  | 'SEPARATE_TICKET';

export type TransitRiskLevel = 'none' | 'medium' | 'high';

export interface VisaCountryRule {
  countryCode: string;
  countryNameVi: string;
  entryStatus: VisaEntryStatus;
  referenceFeeVnd: number | null;
  feeEpistemic: VisaFeeEpistemic;
  maxStayDays: number | null;
  passportValidityMonths: number;
  summaryVi: string;
  entryNotesVi: readonly string[];
  airsideTransitNoteVi: string;
}

export interface VisaRequirementInput {
  destinationCode: string;
  country?: string | null;
  isDomestic?: boolean;
  stops?: number;
  stopCity?: string | null;
  transitAirportCode?: string | null;
  connectionType?: ConnectionType;
  isSelfTransfer?: boolean;
  isSeparateTicket?: boolean;
  airportChange?: boolean;
  observedFareVnd?: number | null;
}

export interface TransitVisaAssessment {
  connectionType: ConnectionType;
  isSelfTransferOrSeparateTicket: boolean;
  hasTransitWarning: boolean;
  riskLevel: TransitRiskLevel;
  transitHubLabel: string | null;
  transitHubEntryStatus: VisaEntryStatus | null;
  warningsVi: string[];
  checklistVi: string[];
}

export interface VisaRequirementResult {
  destinationCode: string;
  countryNameVi: string;
  entryStatus: VisaEntryStatus;
  entryStatusLabelVi: string;
  referenceFeeVnd: number | null;
  feeEpistemic: VisaFeeEpistemic;
  feeEpistemicLabelVi: string;
  isUnknownFee: boolean;
  maxStayDays: number | null;
  passportValidityMonths: number;
  summaryVi: string;
  entryNotesVi: readonly string[];
  transit: TransitVisaAssessment;
  observedFareVnd: number | null;
  epistemicDisclaimerVi: string;
}

function freezeRule(rule: VisaCountryRule): VisaCountryRule {
  return Object.freeze({
    ...rule,
    entryNotesVi: Object.freeze([...rule.entryNotesVi]),
  });
}

const COUNTRY_RULES: Readonly<Record<string, VisaCountryRule>> = Object.freeze({
  VN: freezeRule({
    countryCode: 'VN',
    countryNameVi: 'Việt Nam',
    entryStatus: 'DOMESTIC',
    referenceFeeVnd: 0,
    feeEpistemic: 'NOT_REQUIRED',
    maxStayDays: null,
    passportValidityMonths: 0,
    summaryVi: 'Chặng bay nội địa Việt Nam — không yêu cầu visa.',
    entryNotesVi: [
      'Mang theo CCCD/CMND hoặc hộ chiếu còn hạn khi làm thủ tục bay nội địa.',
    ],
    airsideTransitNoteVi: 'Nối chuyến nội địa không yêu cầu thủ tục xuất nhập cảnh.',
  }),
  TH: freezeRule({
    countryCode: 'TH',
    countryNameVi: 'Thái Lan',
    entryStatus: 'VISA_EXEMPT',
    referenceFeeVnd: 0,
    feeEpistemic: 'EXEMPT_ZERO',
    maxStayDays: 60,
    passportValidityMonths: 6,
    summaryVi: 'Miễn thị thực ngắn ngày cho công dân Việt Nam (tham chiếu lưu trú đến 60 ngày).',
    entryNotesVi: [
      'Hộ chiếu phổ thông cần còn hạn tối thiểu 6 tháng tính từ ngày nhập cảnh.',
      'Chuẩn bị vé máy bay khứ hồi/chặng tiếp theo và xác nhận lưu trú khi hải quan kiểm tra.',
    ],
    airsideTransitNoteVi: 'Miễn visa ngắn ngày nên có thể nhập cảnh để tự nối chuyến nếu đủ điều kiện nhập cảnh thông thường.',
  }),
  SG: freezeRule({
    countryCode: 'SG',
    countryNameVi: 'Singapore',
    entryStatus: 'VISA_EXEMPT',
    referenceFeeVnd: 0,
    feeEpistemic: 'EXEMPT_ZERO',
    maxStayDays: 30,
    passportValidityMonths: 6,
    summaryVi: 'Miễn thị thực ngắn ngày cho công dân Việt Nam (tối đa 30 ngày).',
    entryNotesVi: [
      'Bắt buộc khai báo SG Arrival Card trực tuyến trong vòng 3 ngày trước khi nhập cảnh.',
      'Hộ chiếu còn hạn tối thiểu 6 tháng và có vé khứ hồi/vé đi tiếp.',
    ],
    airsideTransitNoteVi: 'Nếu tự nối chuyến hoặc lấy hành lý tại Changi, cần khai SG Arrival Card và qua cửa nhập cảnh.',
  }),
  MY: freezeRule({
    countryCode: 'MY',
    countryNameVi: 'Malaysia',
    entryStatus: 'VISA_EXEMPT',
    referenceFeeVnd: 0,
    feeEpistemic: 'EXEMPT_ZERO',
    maxStayDays: 30,
    passportValidityMonths: 6,
    summaryVi: 'Miễn thị thực ngắn ngày cho công dân Việt Nam (tối đa 30 ngày).',
    entryNotesVi: [
      'Cần khai báo Malaysia Digital Arrival Card (MDAC) trực tuyến trước khi nhập cảnh.',
      'Hộ chiếu còn hạn tối thiểu 6 tháng.',
    ],
    airsideTransitNoteVi: 'Nếu tự nối chuyến giữa KLIA1 và KLIA2 hoặc lấy hành lý, cần qua nhập cảnh và khai MDAC.',
  }),
  ID: freezeRule({
    countryCode: 'ID',
    countryNameVi: 'Indonesia',
    entryStatus: 'VISA_EXEMPT',
    referenceFeeVnd: 0,
    feeEpistemic: 'EXEMPT_ZERO',
    maxStayDays: 30,
    passportValidityMonths: 6,
    summaryVi: 'Miễn thị thực du lịch ngắn ngày cho công dân Việt Nam (tối đa 30 ngày).',
    entryNotesVi: [
      'Hộ chiếu còn hạn tối thiểu 6 tháng.',
      'Bali có thể thu thêm lệ phí du lịch địa phương theo quy định từng thời điểm.',
    ],
    airsideTransitNoteVi: 'Miễn visa ngắn ngày nhưng vẫn cần qua kiểm tra nhập cảnh nếu tách vé lấy hành lý.',
  }),
  PH: freezeRule({
    countryCode: 'PH',
    countryNameVi: 'Philippines',
    entryStatus: 'VISA_EXEMPT',
    referenceFeeVnd: 0,
    feeEpistemic: 'EXEMPT_ZERO',
    maxStayDays: 21,
    passportValidityMonths: 6,
    summaryVi: 'Miễn thị thực ngắn ngày cho công dân Việt Nam (tham chiếu tối đa 21 ngày).',
    entryNotesVi: [
      'Cần khai báo eTravel trực tuyến trước chuyến bay.',
      'Hộ chiếu còn hạn tối thiểu 6 tháng và có vé rời Philippines.',
    ],
    airsideTransitNoteVi: 'Đổi nhà ga tại Manila (NAIA) thường phải qua nhập cảnh và di chuyển giữa các terminal.',
  }),
  KR: freezeRule({
    countryCode: 'KR',
    countryNameVi: 'Hàn Quốc',
    entryStatus: 'VISA_REQUIRED',
    referenceFeeVnd: 1_100_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 30,
    passportValidityMonths: 6,
    summaryVi: 'Cần xin visa du lịch Hàn Quốc trước chuyến đi (trừ một số diện miễn visa quá cảnh/Jeju có điều kiện).',
    entryNotesVi: [
      'Lệ phí tham chiếu ~1,100,000 VND (chưa gồm phí dịch vụ KVAC nếu nộp qua trung tâm).',
      'Thời gian xét duyệt thường từ 7–14 ngày làm việc.',
    ],
    airsideTransitNoteVi: 'Quá cảnh airside tại Incheon thường không cần visa nếu đi tiếp trong 24h cùng vé, nhưng TỰ NỐI CHUYẾN ra ngoài lấy hành lý cần visa nhập cảnh (trừ trường hợp đủ điều kiện miễn quá cảnh đặc biệt).',
  }),
  TW: freezeRule({
    countryCode: 'TW',
    countryNameVi: 'Đài Loan',
    entryStatus: 'EVISA_OR_CONDITIONAL',
    referenceFeeVnd: 1_300_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 14,
    passportValidityMonths: 6,
    summaryVi: 'Cần xin visa Đài Loan trước, hoặc miễn phí Travel Authorization Certificate (TAC) nếu có visa còn hạn/hết hạn của Mỹ, Nhật, Hàn, Schengen, Úc, Anh...',
    entryNotesVi: [
      'Lệ phí tham chiếu ~1,300,000 VND (0 VND nếu đủ điều kiện đăng ký e-visa miễn phí TAC).',
      'Kiểm tra kỹ điều kiện TAC trước khi xuất vé.',
    ],
    airsideTransitNoteVi: 'Quá cảnh cùng vé trong khu cách ly Đào Viên không cần visa, nhưng tự nối chuyến lấy hành lý bắt buộc có visa hoặc TAC hợp lệ.',
  }),
  HK: freezeRule({
    countryCode: 'HK',
    countryNameVi: 'Hồng Kông',
    entryStatus: 'EVISA_OR_CONDITIONAL',
    referenceFeeVnd: 750_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 14,
    passportValidityMonths: 6,
    summaryVi: 'Hộ chiếu Việt Nam cần xin e-visa Hồng Kông trực tuyến trước khi nhập cảnh.',
    entryNotesVi: [
      'Lệ phí tham chiếu ~750,000 VND (quy đổi theo mức phí Sở Di trú Hồng Kông).',
      'Nên nộp hồ sơ trực tuyến trước ngày bay ít nhất 2–4 tuần.',
    ],
    airsideTransitNoteVi: 'Hồng Kông yêu cầu visa quá cảnh ngay cả khi airside đối với một số hành trình; tách vé qua cửa nhập cảnh chắc chắn cần visa hợp lệ.',
  }),
  JP: freezeRule({
    countryCode: 'JP',
    countryNameVi: 'Nhật Bản',
    entryStatus: 'VISA_REQUIRED',
    referenceFeeVnd: 650_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 15,
    passportValidityMonths: 6,
    summaryVi: 'Bắt buộc có visa Nhật Bản (visa dán hoặc e-visa du lịch) trước khi khởi hành.',
    entryNotesVi: [
      'Lệ phí tham chiếu ~650,000 VND tại ĐSQ/LSQ (chưa tính phí đại lý ủy thác nếu nộp qua VFS/đại lý).',
      'Sân bay Narita đóng cửa ban đêm — không được ngủ lại airside nếu nối chuyến qua đêm.',
    ],
    airsideTransitNoteVi: 'Quá cảnh qua đêm tại Narita hoặc đổi sân bay (NRT ↔ HND) bắt buộc phải có visa nhập cảnh Nhật Bản.',
  }),
  AU: freezeRule({
    countryCode: 'AU',
    countryNameVi: 'Úc',
    entryStatus: 'VISA_REQUIRED',
    referenceFeeVnd: 3_300_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 90,
    passportValidityMonths: 6,
    summaryVi: 'Bắt buộc xin visa Úc (Visitor subclass 600) và lấy sinh trắc học trước chuyến bay.',
    entryNotesVi: [
      'Lệ phí tham chiếu ~3,300,000 VND (theo tỷ giá tham khảo AUD, chưa gồm phí sinh trắc học).',
      'Nộp hồ sơ online qua ImmiAccount, thời gian xét duyệt có thể 2–4 tuần.',
    ],
    airsideTransitNoteVi: 'Úc yêu cầu Transit Visa (subclass 771) cho nhiều hành khách quá cảnh quá 8 giờ hoặc cần rời khu cách ly; tự nối chuyến bắt buộc có visa.',
  }),
  AE: freezeRule({
    countryCode: 'AE',
    countryNameVi: 'UAE',
    entryStatus: 'EVISA_OR_CONDITIONAL',
    referenceFeeVnd: 2_400_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 30,
    passportValidityMonths: 6,
    summaryVi: 'Công dân Việt Nam cần xin e-visa UAE trước khi nhập cảnh (thường qua hãng bay như Emirates/Etihad hoặc đơn vị bảo lãnh).',
    entryNotesVi: [
      'Lệ phí tham chiếu ~2,400,000 VND tùy loại visa ngắn ngày và đơn vị nộp.',
    ],
    airsideTransitNoteVi: 'Quá cảnh airside tại DXB/AUH cùng vé thường không cần visa; tự nối chuyến hoặc đổi terminal ngoài khu cách ly cần visa UAE.',
  }),
  QA: freezeRule({
    countryCode: 'QA',
    countryNameVi: 'Qatar',
    entryStatus: 'EVISA_OR_CONDITIONAL',
    referenceFeeVnd: 700_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 30,
    passportValidityMonths: 6,
    summaryVi: 'Cần đăng ký visa điện tử / Hayya hoặc đặt gói quá cảnh theo quy định nhập cảnh Qatar.',
    entryNotesVi: [
      'Lệ phí tham chiếu ~700,000 VND (có thể thay đổi theo chính sách Hayya/Qatar Airways).',
    ],
    airsideTransitNoteVi: 'Quá cảnh airside tại Doha (DOH) không cần visa nếu không rời khu cách ly; tự nối chuyến lấy hành lý cần visa nhập cảnh.',
  }),
  TR: freezeRule({
    countryCode: 'TR',
    countryNameVi: 'Thổ Nhĩ Kỳ',
    entryStatus: 'EVISA_OR_CONDITIONAL',
    referenceFeeVnd: 1_600_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 30,
    passportValidityMonths: 6,
    summaryVi: 'Cần visa Thổ Nhĩ Kỳ (có thể xin e-visa nếu đang giữ visa/thẻ cư trú còn hạn của Mỹ, Anh, Schengen hoặc Ireland; nếu không phải nộp hồ sơ dán).',
    entryNotesVi: [
      'Lệ phí tham chiếu ~1,600,000 VND.',
    ],
    airsideTransitNoteVi: 'Tự nối chuyến tại Istanbul (IST/SAW) hoặc đổi sân bay bắt buộc phải có visa nhập cảnh Thổ Nhĩ Kỳ.',
  }),
  SCHENGEN: freezeRule({
    countryCode: 'SCHENGEN',
    countryNameVi: 'Khối Schengen (Châu Âu)',
    entryStatus: 'VISA_REQUIRED',
    referenceFeeVnd: 2_600_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 90,
    passportValidityMonths: 6,
    summaryVi: 'Bắt buộc có visa Schengen còn hiệu lực và bảo hiểm du lịch tối thiểu 30,000 EUR.',
    entryNotesVi: [
      'Lệ phí lãnh sự tham chiếu ~2,600,000 VND (90 EUR quy đổi tham khảo, chưa gồm phí TLS/VFS).',
      'Hộ chiếu phải còn hạn ít nhất 3 tháng sau ngày dự kiến rời khỏi khối Schengen.',
    ],
    airsideTransitNoteVi: 'Nếu có chặng nối chuyến nội khối Schengen hoặc tự nối chuyến lấy hành lý, bắt buộc phải có visa Schengen nhập cảnh.',
  }),
  GB: freezeRule({
    countryCode: 'GB',
    countryNameVi: 'Vương quốc Anh',
    entryStatus: 'VISA_REQUIRED',
    referenceFeeVnd: 3_900_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 180,
    passportValidityMonths: 6,
    summaryVi: 'Bắt buộc xin UK Standard Visitor Visa trước khi nhập cảnh.',
    entryNotesVi: [
      'Lệ phí tham chiếu ~3,900,000 VND (chưa gồm phí dịch vụ VFS Global).',
    ],
    airsideTransitNoteVi: 'Vương quốc Anh yêu cầu Direct Airside Transit Visa (DATV) đối với hộ chiếu Việt Nam ngay cả khi không ra khỏi khu cách ly (trừ một số trường hợp miễn trừ có visa Mỹ/Úc/Canada...).',
  }),
  US: freezeRule({
    countryCode: 'US',
    countryNameVi: 'Hoa Kỳ',
    entryStatus: 'VISA_REQUIRED',
    referenceFeeVnd: 4_700_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 180,
    passportValidityMonths: 6,
    summaryVi: 'Bắt buộc có visa Mỹ (B1/B2 hoặc visa quá cảnh C1) trước khi lên máy bay.',
    entryNotesVi: [
      'Lệ phí MRV tham chiếu ~4,700,000 VND (185 USD quy đổi tham khảo).',
    ],
    airsideTransitNoteVi: 'Mỹ KHÔNG có khu quá cảnh airside miễn visa: mọi hành khách quá cảnh tại sân bay Mỹ đều phải nhập cảnh và bắt buộc có visa Mỹ hợp lệ.',
  }),
  CN: freezeRule({
    countryCode: 'CN',
    countryNameVi: 'Trung Quốc',
    entryStatus: 'VISA_REQUIRED',
    referenceFeeVnd: 1_500_000,
    feeEpistemic: 'REFERENCE',
    maxStayDays: 30,
    passportValidityMonths: 6,
    summaryVi: 'Công dân Việt Nam cần xin visa Trung Quốc trước chuyến đi.',
    entryNotesVi: [
      'Lệ phí tham chiếu ~1,500,000 VND (chưa gồm phí trung tâm CVASC).',
    ],
    airsideTransitNoteVi: 'Quá cảnh 24h không rời sân bay tại một số hub lớn có thể được miễn, nhưng tự nối chuyến lấy hành lý hoặc đổi sân bay bắt buộc có visa Trung Quốc.',
  }),
});

const AIRPORT_TO_COUNTRY_KEY: Readonly<Record<string, string>> = Object.freeze({
  // Vietnam (domestic)
  HAN: 'VN', SGN: 'VN', DAD: 'VN', PQC: 'VN', CXR: 'VN', HUI: 'VN', DLI: 'VN', HPH: 'VN',
  VCA: 'VN', VII: 'VN', VDH: 'VN', VDO: 'VN', UIH: 'VN', TBB: 'VN', BMV: 'VN', PXU: 'VN',
  VCL: 'VN', THD: 'VN', DIN: 'VN', CAH: 'VN', VCS: 'VN', VKG: 'VN',
  // Southeast Asia
  BKK: 'TH', DMK: 'TH', HKT: 'TH', CNX: 'TH',
  SIN: 'SG',
  KUL: 'MY', PEN: 'MY', BKI: 'MY',
  DPS: 'ID', CGK: 'ID',
  MNL: 'PH', CEB: 'PH',
  // Northeast Asia
  ICN: 'KR', PUS: 'KR', CJU: 'KR', GMP: 'KR',
  TPE: 'TW', KHH: 'TW', RMQ: 'TW',
  HKG: 'HK',
  NRT: 'JP', HND: 'JP', KIX: 'JP', FUK: 'JP', NGO: 'JP', CTS: 'JP',
  PEK: 'CN', PKX: 'CN', PVG: 'CN', SHA: 'CN', CAN: 'CN', SZX: 'CN',
  // Oceania & Middle East
  SYD: 'AU', MEL: 'AU', BNE: 'AU', PER: 'AU',
  DXB: 'AE', AUH: 'AE',
  DOH: 'QA',
  IST: 'TR', SAW: 'TR',
  // Europe & Americas
  CDG: 'SCHENGEN', ORY: 'SCHENGEN', AMS: 'SCHENGEN', FRA: 'SCHENGEN', MUC: 'SCHENGEN',
  FCO: 'SCHENGEN', MXP: 'SCHENGEN', MAD: 'SCHENGEN', BCN: 'SCHENGEN', ZRH: 'SCHENGEN',
  VIE: 'SCHENGEN', PRG: 'SCHENGEN',
  LHR: 'GB', LGW: 'GB', MAN: 'GB',
  LAX: 'US', SFO: 'US', JFK: 'US', ORD: 'US', SEA: 'US',
});

const COUNTRY_NAME_TO_KEY: Readonly<Record<string, string>> = Object.freeze({
  'việt nam': 'VN',
  'vietnam': 'VN',
  'thái lan': 'TH',
  'thailand': 'TH',
  'singapore': 'SG',
  'malaysia': 'MY',
  'indonesia': 'ID',
  'philippines': 'PH',
  'hàn quốc': 'KR',
  'south korea': 'KR',
  'korea': 'KR',
  'đài loan': 'TW',
  'taiwan': 'TW',
  'hồng kông': 'HK',
  'hong kong': 'HK',
  'nhật bản': 'JP',
  'japan': 'JP',
  'trung quốc': 'CN',
  'china': 'CN',
  'úc': 'AU',
  'australia': 'AU',
  'uae': 'AE',
  'qatar': 'QA',
  'thổ nhĩ kỳ': 'TR',
  'turkey': 'TR',
  'pháp': 'SCHENGEN',
  'france': 'SCHENGEN',
  'hà lan': 'SCHENGEN',
  'netherlands': 'SCHENGEN',
  'đức': 'SCHENGEN',
  'germany': 'SCHENGEN',
  'ý': 'SCHENGEN',
  'italy': 'SCHENGEN',
  'tây ban nha': 'SCHENGEN',
  'spain': 'SCHENGEN',
  'anh': 'GB',
  'uk': 'GB',
  'united kingdom': 'GB',
  'mỹ': 'US',
  'hoa kỳ': 'US',
  'usa': 'US',
  'united states': 'US',
});

function resolveRule(
  airportCode?: string | null,
  country?: string | null,
  isDomestic?: boolean,
): VisaCountryRule | null {
  if (isDomestic) {
    return COUNTRY_RULES.VN;
  }
  const normalizedCode = (airportCode || '').trim().toUpperCase();
  if (normalizedCode && AIRPORT_TO_COUNTRY_KEY[normalizedCode]) {
    return COUNTRY_RULES[AIRPORT_TO_COUNTRY_KEY[normalizedCode]] ?? null;
  }
  const normalizedCountry = (country || '').trim().toLowerCase();
  if (normalizedCountry && COUNTRY_NAME_TO_KEY[normalizedCountry]) {
    return COUNTRY_RULES[COUNTRY_NAME_TO_KEY[normalizedCountry]] ?? null;
  }
  return null;
}

function getEntryStatusLabelVi(status: VisaEntryStatus): string {
  switch (status) {
    case 'DOMESTIC':
      return 'Bay nội địa (không cần visa)';
    case 'VISA_EXEMPT':
      return 'Miễn thị thực ngắn ngày';
    case 'EVISA_OR_CONDITIONAL':
      return 'E-visa / Miễn có điều kiện';
    case 'VISA_REQUIRED':
      return 'Cần xin visa trước';
    case 'UNKNOWN':
    default:
      return 'Chưa rõ quy định';
  }
}

function getFeeEpistemicLabelVi(epistemic: VisaFeeEpistemic): string {
  switch (epistemic) {
    case 'NOT_REQUIRED':
      return 'Không áp dụng';
    case 'EXEMPT_ZERO':
      return 'Miễn lệ phí (tham chiếu)';
    case 'REFERENCE':
      return 'Phí tham chiếu';
    case 'UNKNOWN':
    default:
      return 'Chưa rõ';
  }
}

function resolveConnectionType(input: VisaRequirementInput): ConnectionType {
  if (input.isSeparateTicket) return 'SEPARATE_TICKET';
  if (input.isSelfTransfer) return 'SELF_TRANSFER';
  if (input.connectionType) return input.connectionType;
  const stops = typeof input.stops === 'number' && Number.isFinite(input.stops) ? input.stops : 0;
  return stops > 0 ? 'PROTECTED_LAYOVER' : 'DIRECT';
}

function buildTransitAssessment(
  input: VisaRequirementInput,
  destinationRule: VisaCountryRule | null,
): TransitVisaAssessment {
  const connectionType = resolveConnectionType(input);
  const isSelfTransferOrSeparateTicket =
    connectionType === 'SELF_TRANSFER' || connectionType === 'SEPARATE_TICKET';

  const transitCode = (input.transitAirportCode || '').trim().toUpperCase();
  const stopCity = (input.stopCity || '').trim();
  const transitHubLabel = transitCode && stopCity
    ? `${stopCity} (${transitCode})`
    : transitCode || stopCity || null;

  const transitRule = transitCode ? resolveRule(transitCode, null, false) : null;

  if (connectionType === 'DIRECT') {
    return {
      connectionType,
      isSelfTransferOrSeparateTicket: false,
      hasTransitWarning: false,
      riskLevel: 'none',
      transitHubLabel,
      transitHubEntryStatus: transitRule?.entryStatus ?? null,
      warningsVi: [],
      checklistVi: [],
    };
  }

  const warningsVi: string[] = [];
  const checklistVi: string[] = [];

  if (isSelfTransferOrSeparateTicket) {
    warningsVi.push(
      'Cảnh báo Tự nối chuyến / Tách vé: Bạn có thể phải qua cửa nhập cảnh để nhận hành lý ký gửi, làm thủ tục check-in chặng tiếp theo hoặc đổi nhà ga — quy định miễn visa quá cảnh airside KHÔNG còn áp dụng.',
    );
    if (input.airportChange) {
      warningsVi.push(
        'Hành trình có đổi sân bay tại điểm nối chuyến: bắt buộc phải có visa nhập cảnh hợp lệ của quốc gia quá cảnh.',
      );
    }
    if (transitRule) {
      if (transitRule.entryStatus === 'VISA_REQUIRED' || transitRule.entryStatus === 'EVISA_OR_CONDITIONAL') {
        warningsVi.push(
          `Điểm nối chuyến ${transitHubLabel ?? transitRule.countryNameVi} (${getEntryStatusLabelVi(transitRule.entryStatus)}): ${transitRule.airsideTransitNoteVi}`,
        );
      } else if (transitRule.entryStatus === 'VISA_EXEMPT') {
        warningsVi.push(
          `Điểm nối chuyến ${transitHubLabel ?? transitRule.countryNameVi} miễn visa ngắn ngày cho hộ chiếu VN, nhưng vẫn cần đủ điều kiện nhập cảnh (hộ chiếu >= 6 tháng, tờ khai nhập cảnh nếu có).`,
        );
      }
    } else if (destinationRule?.entryStatus === 'DOMESTIC' && !transitCode) {
      warningsVi.push(
        'Nếu tách vé nội địa, không yêu cầu visa nhưng hãng bay không bảo vệ chặng sau nếu chuyến đầu bị trễ.',
      );
    } else {
      warningsVi.push(
        transitHubLabel
          ? `Chưa có dữ liệu tự động về điều kiện nhập cảnh tại điểm quá cảnh ${transitHubLabel}; cần kiểm tra trực tiếp trước khi đặt vé tách chặng.`
          : 'Chưa rõ sân bay quá cảnh; cần xác minh quy định visa nhập cảnh tại điểm nối chuyến trước khi đặt vé tách chặng.',
      );
    }

    checklistVi.push(
      'Kiểm tra xem hành lý ký gửi có cần lấy ra và gửi lại tại điểm nối chuyến hay không.',
      'Đảm bảo thời gian nối chuyến tối thiểu 3–4 giờ nếu phải làm thủ tục nhập cảnh và check-in lại.',
      'Xác nhận trước điều kiện visa nhập cảnh/quá cảnh tại quốc gia trung chuyển.',
    );

    return {
      connectionType,
      isSelfTransferOrSeparateTicket: true,
      hasTransitWarning: true,
      riskLevel: 'high',
      transitHubLabel,
      transitHubEntryStatus: transitRule?.entryStatus ?? null,
      warningsVi,
      checklistVi,
    };
  }

  // PROTECTED_LAYOVER
  const isStrictTransitCountry =
    transitRule?.countryCode === 'US' ||
    transitRule?.countryCode === 'GB' ||
    transitRule?.countryCode === 'AU';

  if (transitRule) {
    warningsVi.push(
      `Hành trình có điểm dừng tại ${transitHubLabel ?? transitRule.countryNameVi}: ${transitRule.airsideTransitNoteVi}`,
    );
  } else {
    warningsVi.push(
      transitHubLabel
        ? `Chuyến bay có điểm dừng tại ${transitHubLabel}. Dù cùng một mã vé, vẫn cần kiểm tra quy định visa quá cảnh (đặc biệt nếu quá cảnh qua đêm hoặc đổi nhà ga).`
        : 'Chuyến bay có chặng dừng. Cần kiểm tra quy định visa quá cảnh tại quốc gia trung chuyển (đặc biệt khi quá cảnh qua đêm, đổi sân bay hoặc quá cảnh qua Mỹ/Anh/Úc).',
    );
  }

  if (input.airportChange) {
    warningsVi.push(
      'Có đổi sân bay trong hành trình nối chuyến — bắt buộc kiểm tra visa nhập cảnh quốc gia quá cảnh.',
    );
  }

  checklistVi.push(
    'Xác nhận hành lý được chuyển thẳng (through-check) tới điểm đến cuối cùng.',
    'Kiểm tra thời gian quá cảnh và sân bay có đóng cửa khu cách ly ban đêm hay không.',
  );

  return {
    connectionType,
    isSelfTransferOrSeparateTicket: false,
    hasTransitWarning: true,
    riskLevel: isStrictTransitCountry || input.airportChange ? 'high' : 'medium',
    transitHubLabel,
    transitHubEntryStatus: transitRule?.entryStatus ?? null,
    warningsVi,
    checklistVi,
  };
}

/**
 * Deterministically evaluates Vietnamese-passport entry rules, reference visa fees
 * (preserving explicit UNKNOWN state instead of fabricating 0), and transit-visa
 * warnings for self-transfer or separate-ticket layovers.
 */
export function evaluateVisaRequirements(input: VisaRequirementInput): VisaRequirementResult {
  const normalizedCode = (input.destinationCode || '').trim().toUpperCase() || 'UNKNOWN';
  const rule = resolveRule(normalizedCode, input.country, input.isDomestic);
  const observedFareVnd =
    typeof input.observedFareVnd === 'number' && Number.isFinite(input.observedFareVnd)
      ? input.observedFareVnd
      : null;

  const transit = buildTransitAssessment(input, rule);

  if (!rule) {
    return {
      destinationCode: normalizedCode,
      countryNameVi: input.country?.trim() || normalizedCode,
      entryStatus: 'UNKNOWN',
      entryStatusLabelVi: getEntryStatusLabelVi('UNKNOWN'),
      referenceFeeVnd: null,
      feeEpistemic: 'UNKNOWN',
      feeEpistemicLabelVi: getFeeEpistemicLabelVi('UNKNOWN'),
      isUnknownFee: true,
      maxStayDays: null,
      passportValidityMonths: 6,
      summaryVi: `Chưa có dữ liệu quy định visa tham chiếu cho điểm đến ${normalizedCode} (hộ chiếu Việt Nam).`,
      entryNotesVi: [
        'Vui lòng kiểm tra trực tiếp với Đại sứ quán/Lãnh sự quán hoặc IATA Timatic trước khi xuất vé.',
        'Hộ chiếu phổ thông thông thường cần còn hạn tối thiểu 6 tháng.',
      ],
      transit,
      observedFareVnd,
      epistemicDisclaimerVi:
        'Thông tin visa mang tính tham chiếu cho hộ chiếu phổ thông Việt Nam và có thể thay đổi; phí chưa có dữ liệu được giữ ở trạng thái Chưa rõ (không mặc định 0đ) và không làm thay đổi giá vé quan sát.',
    };
  }

  return {
    destinationCode: normalizedCode,
    countryNameVi: rule.countryNameVi,
    entryStatus: rule.entryStatus,
    entryStatusLabelVi: getEntryStatusLabelVi(rule.entryStatus),
    referenceFeeVnd: rule.referenceFeeVnd,
    feeEpistemic: rule.feeEpistemic,
    feeEpistemicLabelVi: getFeeEpistemicLabelVi(rule.feeEpistemic),
    isUnknownFee: rule.referenceFeeVnd === null || rule.feeEpistemic === 'UNKNOWN',
    maxStayDays: rule.maxStayDays,
    passportValidityMonths: rule.passportValidityMonths,
    summaryVi: rule.summaryVi,
    entryNotesVi: rule.entryNotesVi,
    transit,
    observedFareVnd,
    epistemicDisclaimerVi:
      'Thông tin visa mang tính tham chiếu cho hộ chiếu phổ thông Việt Nam và có thể thay đổi theo chính sách lãnh sự; giá vé máy bay quan sát luôn được giữ tách biệt.',
  };
}

export function inferDealConnectionType(params: {
  stops: number;
  tags?: string[];
  riskDetails?: string;
}): ConnectionType {
  const haystack = [
    ...(Array.isArray(params.tags) ? params.tags : []),
    params.riskDetails ?? '',
  ]
    .join(' ')
    .toLowerCase();

  if (/tách vé|separate[\s-]?ticket/.test(haystack)) {
    return 'SEPARATE_TICKET';
  }
  if (/tự nối chuyến|self[\s-]?transfer/.test(haystack)) {
    return 'SELF_TRANSFER';
  }
  return params.stops > 0 ? 'PROTECTED_LAYOVER' : 'DIRECT';
}
