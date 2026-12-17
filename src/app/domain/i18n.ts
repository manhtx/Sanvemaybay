import type { SupportedCurrency } from "./currency";

export const SUPPORTED_LOCALES = ["vi", "en"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "vi";
export const LOCALE_STORAGE_KEY = "farely.locale";
export const LOCALE_CHANGE_EVENT = "farely:locale-change";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface LocaleDictionary {
  nav: {
    brandAriaLabel: string;
    findFlights: string;
    calendar90d: string;
    exploreCheap: string;
    tet2027: string;
    deals: string;
    watchAlerts: string;
    createAlert: string;
    exploreAriaLabel: string;
    accountAriaLabel: string;
    openMenu: string;
    closeMenu: string;
    authAction: string;
    languageToggleAriaLabel: string;
    languageLabelVi: string;
    languageLabelEn: string;
    currencySelectorAriaLabel: string;
    currencyLabels: Record<SupportedCurrency, string>;
    skipToContent: string;
  };
  bottomNav: {
    ariaLabel: string;
    search: string;
    deals: string;
    watch: string;
    saved: string;
  };
  footer: {
    tagline: string;
    links: {
      deals: string;
      calendar90d: string;
      exploreCheap: string;
      travelCalendar: string;
      tet2027: string;
      search: string;
      advisor: string;
      watch: string;
      saved: string;
      metrics: string;
      privacy: string;
      terms: string;
      support: string;
    };
    copyright: string;
    freshnessDisclosure: string;
    affiliateDisclosure: string;
    currencyDisclosure: string;
  };
  freshness: {
    recent: string;
    underOneHour: string;
    hoursAgoPrefix: string;
    hoursAgoSuffix: string;
    staleWarning: string;
  };
  confidence: {
    high: string;
    medium: string;
    low: string;
  };
  disclosures: {
    affiliateBadge: string;
    affiliateSummary: string;
    currencyReferencePrefix: string;
    currencyDisclaimer: string;
  };
  home: {
    heroBadge: string;
    heroTitleLead: string;
    heroTitleHighlight: string;
    heroSubtitle: string;
    ctaDeals: string;
    ctaCalendar90d: string;
    ctaTet2027: string;
    ctaCreateAlert: string;
    originLabel: string;
    destinationLabel: string;
    destinationPlaceholder: string;
    departDateLabel: string;
    returnDateLabel: string;
    searchSubmitAriaLabel: string;
    categories: {
      all: string;
      domestic: string;
      asia: string;
      eastAsia: string;
      direct: string;
      deepDiscount: string;
    };
    detailedFilters: string;
    feedTitleQualified: string;
    feedTitleLowest: string;
    feedSubtitleQualifiedPrefix: string;
    feedSubtitleQualifiedSuffix: string;
    feedSubtitleLowest: string;
    staleBannerTitle: string;
    staleBannerHoursPrefix: string;
    staleBannerHoursSuffix: string;
    staleBannerBody: string;
    emptyTitle: string;
    emptyBody: string;
    emptyCta: string;
    promoValidUntilPrefix: string;
    promoMinFarePrefix: string;
    promoNoMinFare: string;
    promoMoreSuffix: string;
    promoSourcePrefix: string;
    principlesTitle: string;
    principlesSubtitle: string;
    principle1Title: string;
    principle1Body: string;
    principle2Title: string;
    principle2Body: string;
    principle3Title: string;
    principle3Body: string;
  };
  dealCard: {
    confidenceHigh: string;
    confidenceMedium: string;
    confidenceLow: string;
    watchAriaLabel: string;
    removeBookmarkAriaLabel: string;
    saveBookmarkAriaLabel: string;
    cardAriaPrefix: string;
    cardAriaTo: string;
    imageAltFrom: string;
    internationalFallback: string;
    needsVerification: string;
    nonstop: string;
    stopSingular: string;
    stopPlural: string;
    roundTripPassenger: string;
    oneWayPassenger: string;
    departPrefix: string;
    savedPriceLabel: string;
    priceChangeLabel: string;
    priceUnchanged: string;
    awaitingRescan: string;
    insufficientHistory: string;
    detailsCta: string;
  };
  dealsPage: {
    title: string;
    subtitleLoading: string;
    subtitleEmpty: string;
    subtitleQualifiedPrefix: string;
    subtitleQualifiedMiddle: string;
    subtitleQualifiedSuffix: string;
    subtitleLowestPrefix: string;
    subtitleLowestSuffix: string;
    createAlert: string;
    filtersButton: string;
    originLabel: string;
    allOrigins: string;
    monthLabel: string;
    allMonths: string;
    monthOptionPrefix: string;
    budgetLabel: string;
    allBudgets: string;
    budgetUnderPrefix: string;
    stopsLabel: string;
    directOnlyActive: string;
    allStops: string;
    sortLabel: string;
    sortOptions: {
      score: string;
      personalized: string;
      discount: string;
      price_asc: string;
      date_near: string;
    };
    staleBannerTitle: string;
    staleBannerAgePrefix: string;
    staleBannerAgeSuffix: string;
    staleBannerBody: string;
    monitoringBannerTitle: string;
    monitoringBannerBody: string;
    monitoringBannerCta: string;
    showingPrefix: string;
    showingOf: string;
    showingSuffix: string;
    personalizedNote: string;
    pageLabel: string;
    loadingText: string;
    emptyTitle: string;
    emptyBody: string;
    promoValidUntilPrefix: string;
    promoMinFarePrefix: string;
    promoNoMinFare: string;
    promoMoreSuffix: string;
    prevPageAriaLabel: string;
    nextPageAriaLabel: string;
  };
  searchPage: {
    allDestinations: string;
    bkkMetroLabel: string;
    tyoMetroLabel: string;
    badgeLiveAndHistory: string;
    badgeObservedOnly: string;
    title: string;
    subtitlePrefix: string;
    subtitleSuffix: string;
    createAlert: string;
    originLabel: string;
    destinationLabel: string;
    destinationPlaceholder: string;
    departRangeLabel: string;
    departFromAriaLabel: string;
    departToAriaLabel: string;
    budgetLabel: string;
    stopsLabel: string;
    stopsOptions: {
      direct: string;
      oneStop: string;
      twoPlusStops: string;
    };
    durationLabel: string;
    durationOptions: {
      unlimited: string;
      hours3: string;
      hours5: string;
      hours8: string;
      hours12: string;
    };
    scanningButton: string;
    directSearchButton: string;
    resultsCountSuffix: string;
    summaryOriginPrefix: string;
    summaryBudgetPrefix: string;
    providerUnavailableNotice: string;
    emptyTitle: string;
    emptyBody: string;
    emptyCtaPrefix: string;
    selfTransferTitle: string;
    selfTransferSubtitle: string;
    selfTransferCountSuffix: string;
    riskLevels: {
      low: string;
      medium: string;
      high: string;
    };
    connectionPrefix: string;
    minutesSuffix: string;
    totalDurationPrefix: string;
    separateTicketPrefix: string;
    airportChangeBadge: string;
    visaTransitBadge: string;
    confirmationCheckboxLabel: string;
  };
}

export const LOCALE_DICTIONARIES: Record<Locale, LocaleDictionary> = {
  vi: {
    nav: {
      brandAriaLabel: "Farely — Trang chủ",
      findFlights: "Tìm chuyến bay",
      calendar90d: "Lịch giá 90 ngày",
      exploreCheap: "Đi đâu rẻ",
      tet2027: "Tết 2027",
      deals: "Cơ hội vé rẻ",
      watchAlerts: "Cảnh báo giá",
      createAlert: "Tạo cảnh báo",
      exploreAriaLabel: "Khám phá điểm đến",
      accountAriaLabel: "Tài khoản cá nhân",
      openMenu: "Mở menu",
      closeMenu: "Đóng menu",
      authAction: "Đăng nhập / Đăng ký",
      languageToggleAriaLabel: "Chuyển ngôn ngữ sang tiếng Anh",
      languageLabelVi: "VI",
      languageLabelEn: "EN",
      currencySelectorAriaLabel: "Chọn đơn vị tiền tệ hiển thị",
      currencyLabels: {
        VND: "VND — Việt Nam Đồng",
        USD: "USD — Đô la Mỹ",
        SGD: "SGD — Đô la Singapore",
        THB: "THB — Baht Thái",
        JPY: "JPY — Yên Nhật",
        KRW: "KRW — Won Hàn Quốc",
      },
      skipToContent: "Bỏ qua điều hướng",
    },
    bottomNav: {
      ariaLabel: "Điều hướng chính di động",
      search: "Tìm giá",
      deals: "Cơ hội",
      watch: "Theo dõi",
      saved: "Đã lưu",
    },
    footer: {
      tagline:
        "Hệ thống quan sát và đối chiếu cước hàng không độc lập. Hỗ trợ người dùng nhận diện mức giá đáng chú ý dựa trên bằng chứng dữ liệu thực nghiệm.",
      links: {
        deals: "Cơ hội",
        calendar90d: "Lịch giá 90 ngày",
        exploreCheap: "Đi đâu rẻ",
        travelCalendar: "Lịch du lịch",
        tet2027: "Tết 2027",
        search: "Tìm kiếm",
        advisor: "Cố vấn hành trình",
        watch: "Theo dõi",
        saved: "Đã lưu",
        metrics: "Số đo chuyển đổi",
        privacy: "Quyền riêng tư",
        terms: "Điều khoản",
        support: "Hỗ trợ",
      },
      copyright: "© 2026 Farely, Inc. Mọi quyền được bảo lưu.",
      freshnessDisclosure:
        "Mức giá hiển thị là dữ liệu quan sát tại thời điểm ghi nhận. Giá thực tế trên hãng bay hoặc đại lý có thể thay đổi bất kỳ lúc nào trước khi hoàn tất đặt vé.",
      affiliateDisclosure:
        "Công bố liên kết đối tác (affiliate): Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé qua một số liên kết được gắn nhãn, không làm tăng giá vé của bạn và không ảnh hưởng đến thứ hạng cơ hội giá.",
      currencyDisclosure:
        "Đơn vị tiền tệ gốc là VND. Giá quy đổi sang ngoại tệ chỉ mang tính tham chiếu theo tỷ giá công bố gần nhất.",
    },
    freshness: {
      recent: "Cập nhật gần đây",
      underOneHour: "Cập nhật dưới 1 giờ trước",
      hoursAgoPrefix: "Cập nhật",
      hoursAgoSuffix: "giờ trước",
      staleWarning: "Dữ liệu có thể đã cũ, cần kiểm tra lại trước khi đặt vé.",
    },
    confidence: {
      high: "Độ tin cậy cao",
      medium: "Độ tin cậy trung bình",
      low: "Độ tin cậy thấp",
    },
    disclosures: {
      affiliateBadge: "Liên kết đối tác",
      affiliateSummary:
        "Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé qua liên kết được gắn nhãn.",
      currencyReferencePrefix: "tham chiếu",
      currencyDisclaimer:
        "Giá quy đổi chỉ mang tính tham chiếu; thanh toán thực tế theo đơn vị tiền tệ của hãng bay hoặc đại lý.",
    },
    home: {
      heroBadge: "Hệ thống giám sát & đối chiếu giá vé độc lập",
      heroTitleLead: "Biết mức giá nào",
      heroTitleHighlight: "thực sự đáng chú ý.",
      heroSubtitle:
        "Farely không bán vé và không nhận tiền hoa hồng để đẩy giá. Hệ thống liên tục quét và đối chiếu mức giá quan sát với chuỗi giá lịch sử 30–90 ngày trước khi bạn quyết định mua.",
      ctaDeals: "Xem sổ cơ hội hôm nay",
      ctaCalendar90d: "Lịch giá 90 ngày",
      ctaTet2027: "Vé Tết 2027",
      ctaCreateAlert: "Tạo cảnh báo giá",
      originLabel: "Điểm đi",
      destinationLabel: "Điểm đến",
      destinationPlaceholder: "Lọc mã sân bay hoặc thành phố",
      departDateLabel: "Ngày đi từ",
      returnDateLabel: "Đến ngày",
      searchSubmitAriaLabel: "Lọc vé máy bay đã quan sát",
      categories: {
        all: "Tất cả tuyến",
        domestic: "Nội địa VN",
        asia: "Đông Nam Á",
        eastAsia: "Đông Bắc Á",
        direct: "Bay thẳng",
        deepDiscount: "Giảm ≥ 30%",
      },
      detailedFilters: "Bộ lọc chi tiết",
      feedTitleQualified: "Cơ hội vé giảm sâu đã xác thực lịch sử",
      feedTitleLowest: "Giá thấp nhất đang theo dõi",
      feedSubtitleQualifiedPrefix: "Đã xác thực",
      feedSubtitleQualifiedSuffix:
        "hành trình thấp hơn trung vị lịch sử (≥ 8 ngày quét độc lập, tin cậy từ TB trở lên).",
      feedSubtitleLowest:
        "Chưa có tuyến nào tích lũy đủ ≥ 8 ngày lịch sử để gọi là deal giảm giá. Dưới đây là mức giá thấp nhất vừa ghi nhận trong 48 giờ qua.",
      staleBannerTitle: "Dữ liệu hiện có đã quá 6 giờ",
      staleBannerHoursPrefix: "cập nhật",
      staleBannerHoursSuffix: "giờ trước",
      staleBannerBody:
        "Các vé quá 48 giờ đã được loại bỏ; vui lòng kiểm tra lại giá trực tiếp khi đặt vé.",
      emptyTitle: "Giá thấp nhất đang theo dõi — hiện chưa có bản ghi tươi trong 48 giờ qua",
      emptyBody:
        "Hệ thống không hiển thị vé cũ quá 48 giờ hoặc phần trăm giảm giá chưa đủ 8 ngày lịch sử. Hãy tạo cảnh báo để nhận thông báo ngay khi tuyến bạn chọn giảm dưới mức mong muốn.",
      emptyCta: "Tạo cảnh báo cho tuyến của bạn",
      promoValidUntilPrefix: "Hiệu lực đến",
      promoMinFarePrefix: "Giá vé tối thiểu",
      promoNoMinFare: "Không yêu cầu giá tối thiểu",
      promoMoreSuffix: "ưu đãi khác",
      promoSourcePrefix: "Nguồn:",
      principlesTitle: "3 nguyên tắc đánh giá giá vé tại Farely",
      principlesSubtitle:
        "Hệ thống trả lời minh bạch: Giá này có đáng chú ý không, bằng chứng gồm những gì và nên làm gì tiếp theo.",
      principle1Title: "Dữ liệu minh bạch, độc lập",
      principle1Body:
        "Chỉ công bố phần trăm giảm giá khi tích lũy đủ tối thiểu 8 ngày quét lịch sử và độ tin cậy từ trung bình trở lên.",
      principle2Title: "Làm rõ chi phí ẩn",
      principle2Body:
        "Công cụ bóc tách hành lý ký gửi, phụ phí chọn chỗ và rủi ro tự nối chuyến (self-transfer) trước khi bạn thanh toán.",
      principle3Title: "Thông báo khi có giá thật",
      principle3Body:
        "Cài đặt theo dõi tuyến bay bạn quan tâm và chỉ nhận thông báo khi giá vé chạm ngưỡng thực tế đã kiểm chứng.",
    },
    dealCard: {
      confidenceHigh: "Tin cậy: Cao",
      confidenceMedium: "Tin cậy: TB",
      confidenceLow: "Tin cậy: Thấp",
      watchAriaLabel: "Theo dõi",
      removeBookmarkAriaLabel: "Bỏ lưu cơ hội",
      saveBookmarkAriaLabel: "Lưu cơ hội",
      cardAriaPrefix: "Chi tiết chuyến bay",
      cardAriaTo: "đến",
      imageAltFrom: "chuyến bay từ",
      internationalFallback: "Quốc tế",
      needsVerification: "Cần kiểm chứng giá",
      nonstop: "Bay thẳng",
      stopSingular: "điểm dừng",
      stopPlural: "điểm dừng",
      roundTripPassenger: "Khứ hồi · 1 người lớn",
      oneWayPassenger: "Một chiều · 1 người lớn",
      departPrefix: "Khởi hành",
      savedPriceLabel: "Giá lúc lưu",
      priceChangeLabel: "Biến động",
      priceUnchanged: "Không đổi",
      awaitingRescan: "Đang chờ quét mới",
      insufficientHistory: "Chưa đủ lịch sử giá",
      detailsCta: "Chi tiết →",
    },
    dealsPage: {
      title: "Cơ hội giá vé đã ghi nhận",
      subtitleLoading: "Đang đối chiếu mức giá quan sát từ các chu kỳ quét 48 giờ gần nhất…",
      subtitleEmpty: "Tất cả các tuyến bay đang theo dõi hiện giữ mức giá thông thường.",
      subtitleQualifiedPrefix: "Đang theo dõi",
      subtitleQualifiedMiddle: "hành trình tươi trong 48 giờ qua (",
      subtitleQualifiedSuffix: "hành trình đủ lịch sử xác nhận giảm giá).",
      subtitleLowestPrefix: "Giá thấp nhất đang theo dõi trên",
      subtitleLowestSuffix: "hành trình trong 48 giờ qua (đang tích lũy đủ ≥ 8 ngày lịch sử).",
      createAlert: "Tạo cảnh báo giá",
      filtersButton: "Bộ lọc",
      originLabel: "Điểm khởi hành",
      allOrigins: "Tất cả điểm đi",
      monthLabel: "Thời gian bay",
      allMonths: "Tất cả các tháng",
      monthOptionPrefix: "Tháng",
      budgetLabel: "Ngân sách tối đa",
      allBudgets: "Tất cả ngân sách",
      budgetUnderPrefix: "Dưới",
      stopsLabel: "Số điểm dừng",
      directOnlyActive: "✓ Chỉ bay thẳng (0 dừng)",
      allStops: "Tất cả điểm dừng",
      sortLabel: "Sắp xếp",
      sortOptions: {
        score: "Đề xuất tốt nhất (điểm × tin cậy)",
        personalized: "Phù hợp với bạn (cá nhân hóa)",
        discount: "Mức giảm nhiều nhất",
        price_asc: "Giá thấp đến cao",
        date_near: "Bay sớm nhất",
      },
      staleBannerTitle: "Dữ liệu quan sát đã quá 6 giờ",
      staleBannerAgePrefix: "lần quét gần nhất cách đây",
      staleBannerAgeSuffix: "giờ",
      staleBannerBody:
        "Các vé quá 48 giờ đã được ẩn khỏi danh sách mặc định; vui lòng kiểm tra lại giá trực tiếp trước khi đặt.",
      monitoringBannerTitle: "Giá thấp nhất đang theo dõi:",
      monitoringBannerBody:
        "Các tuyến dưới đây chưa đủ ≥ 8 ngày quét độc lập hoặc chưa thấp hơn trung vị lịch sử nên không gắn nhãn deal giảm giá.",
      monitoringBannerCta: "Nhận cảnh báo khi giá giảm →",
      showingPrefix: "Hiển thị",
      showingOf: "trên tổng số",
      showingSuffix: "hành trình",
      personalizedNote: "· Xếp hạng theo ưu tiên cá nhân (điểm bay, ngân sách, khu vực)",
      pageLabel: "Trang",
      loadingText: "Đang nạp dữ liệu quan sát…",
      emptyTitle: "Giá thấp nhất đang theo dõi",
      emptyBody:
        "Hiện chưa có bản ghi giá đạt chuẩn trong 48 giờ qua cho bộ lọc này. Hãy tạo cảnh báo giá để nhận email hoặc Telegram ngay khi xuất hiện mức giá thấp như bạn mong muốn.",
      promoValidUntilPrefix: "Hiệu lực đến",
      promoMinFarePrefix: "Giá vé tối thiểu",
      promoNoMinFare: "Không yêu cầu giá tối thiểu",
      promoMoreSuffix: "ưu đãi khác",
      prevPageAriaLabel: "Trang trước",
      nextPageAriaLabel: "Trang tiếp",
    },
    searchPage: {
      allDestinations: "Tất cả điểm đến",
      bkkMetroLabel: "Bangkok - Tất cả sân bay (BKK, DMK)",
      tyoMetroLabel: "Tokyo - Tất cả sân bay (NRT, HND)",
      badgeLiveAndHistory: "Tìm kiếm trực tiếp & đối chiếu lịch sử",
      badgeObservedOnly: "Bộ lọc trên dữ liệu giá đã quan sát (48 giờ gần nhất)",
      title: "Tìm kiếm cơ hội vé",
      subtitlePrefix: "Lọc các mức giá quan sát thực tế (",
      subtitleSuffix: ") theo điểm khởi hành, khoảng ngày và ngân sách.",
      createAlert: "Tạo cảnh báo giá",
      originLabel: "Điểm khởi hành",
      destinationLabel: "Điểm đến (tuỳ chọn)",
      destinationPlaceholder: "Lọc mã sân bay (BKK, DXB, LHR) hoặc tên thành phố",
      departRangeLabel: "Khoảng ngày khởi hành",
      departFromAriaLabel: "Ngày khởi hành từ",
      departToAriaLabel: "Ngày khởi hành đến",
      budgetLabel: "Ngân sách tối đa",
      stopsLabel: "Số điểm dừng tối đa",
      stopsOptions: {
        direct: "0 (Bay thẳng)",
        oneStop: "1 điểm dừng",
        twoPlusStops: "2+ điểm dừng",
      },
      durationLabel: "Thời lượng bay tối đa",
      durationOptions: {
        unlimited: "Không giới hạn",
        hours3: "3 giờ (180 phút)",
        hours5: "5 giờ (300 phút)",
        hours8: "8 giờ (480 phút)",
        hours12: "12 giờ (720 phút)",
      },
      scanningButton: "Đang quét trực tiếp...",
      directSearchButton: "Tìm trực tiếp",
      resultsCountSuffix: "Deal Khớp",
      summaryOriginPrefix: "Khởi hành:",
      summaryBudgetPrefix: "Ngân sách ≤",
      providerUnavailableNotice: "Đang hiển thị dữ liệu quan sát gần nhất từ bộ nhớ đệm.",
      emptyTitle: "Giá thấp nhất đang theo dõi — chưa có hành trình khớp điều kiện lọc hiện tại",
      emptyBody:
        "Thử mở rộng mức ngân sách, khoảng ngày khởi hành hoặc cài đặt cảnh báo để nhận thông báo khi tuyến này giảm giá.",
      emptyCtaPrefix: "Tạo cảnh báo cho tuyến",
      selfTransferTitle: "Gợi ý ghép chặng tự nối chuyến (Self-transfer ≥ 120 phút)",
      selfTransferSubtitle:
        "Các tổ hợp tách vé từ những chặng bay đã quan sát với thời gian nối chuyến tối thiểu 120 phút. Hãng bay không tự động bảo vệ chặng kế tiếp.",
      selfTransferCountSuffix: "tổ hợp",
      riskLevels: {
        low: "Rủi ro thấp",
        medium: "Rủi ro trung bình",
        high: "Rủi ro cao",
      },
      connectionPrefix: "Nối chuyến",
      minutesSuffix: "phút",
      totalDurationPrefix: "Tổng thời gian bay",
      separateTicketPrefix: "Tách vé (Self-transfer):",
      airportChangeBadge: "Phải đổi sân bay",
      visaTransitBadge: "Cần kiểm tra visa transit",
      confirmationCheckboxLabel:
        "Tôi hiểu đây là hành trình tách vé tự nối chuyến và tự chịu trách nhiệm nếu trễ chặng kế tiếp.",
    },
  },
  en: {
    nav: {
      brandAriaLabel: "Farely — Home",
      findFlights: "Find Flights",
      calendar90d: "90-Day Calendar",
      exploreCheap: "Where to Fly Cheap",
      tet2027: "Tet 2027",
      deals: "Flight Deals",
      watchAlerts: "Price Alerts",
      createAlert: "Create Alert",
      exploreAriaLabel: "Explore destinations",
      accountAriaLabel: "Personal account",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      authAction: "Sign in / Sign up",
      languageToggleAriaLabel: "Switch language to Vietnamese",
      languageLabelVi: "VI",
      languageLabelEn: "EN",
      currencySelectorAriaLabel: "Select display currency",
      currencyLabels: {
        VND: "VND — Vietnamese Dong",
        USD: "USD — US Dollar",
        SGD: "SGD — Singapore Dollar",
        THB: "THB — Thai Baht",
        JPY: "JPY — Japanese Yen",
        KRW: "KRW — South Korean Won",
      },
      skipToContent: "Skip to content",
    },
    bottomNav: {
      ariaLabel: "Primary mobile navigation",
      search: "Search",
      deals: "Deals",
      watch: "Watch",
      saved: "Saved",
    },
    footer: {
      tagline:
        "Independent airfare observation and fare-comparison intelligence. Helps travelers identify noteworthy fares backed by empirical price evidence.",
      links: {
        deals: "Deals",
        calendar90d: "90-Day Calendar",
        exploreCheap: "Explore",
        travelCalendar: "Travel Calendar",
        tet2027: "Tet 2027",
        search: "Search",
        advisor: "Trip Advisor",
        watch: "Watch",
        saved: "Saved",
        metrics: "Metrics",
        privacy: "Privacy",
        terms: "Terms",
        support: "Support",
      },
      copyright: "© 2026 Farely, Inc. All rights reserved.",
      freshnessDisclosure:
        "Displayed fares reflect observed snapshots at the time recorded. Actual airline or agency prices may change at any time before booking is completed.",
      affiliateDisclosure:
        "Partner affiliate disclosure: Farely may earn a commission when you complete a booking through labeled partner links, at no extra cost to you and without affecting deal ranking.",
      currencyDisclosure:
        "Canonical pricing is in VND. Converted foreign currency amounts are for reference only based on the latest published reference rate.",
    },
    freshness: {
      recent: "Updated recently",
      underOneHour: "Updated under 1 hour ago",
      hoursAgoPrefix: "Updated",
      hoursAgoSuffix: "hours ago",
      staleWarning: "Data may be stale; verify live availability before booking.",
    },
    confidence: {
      high: "High confidence",
      medium: "Medium confidence",
      low: "Low confidence",
    },
    disclosures: {
      affiliateBadge: "Partner link",
      affiliateSummary:
        "Farely may earn a commission from partners when you complete a booking via labeled links.",
      currencyReferencePrefix: "reference",
      currencyDisclaimer:
        "Converted amounts are for reference only; final settlement uses the airline or agency billing currency.",
    },
    home: {
      heroBadge: "Independent airfare monitoring & comparison",
      heroTitleLead: "Know which fares",
      heroTitleHighlight: "are truly worth watching.",
      heroSubtitle:
        "Farely does not sell tickets or take commissions to inflate prices. We continuously scan and benchmark observed fares against 30–90 day historical price series before you decide to buy.",
      ctaDeals: "Explore today's deals",
      ctaCalendar90d: "90-Day Calendar",
      ctaTet2027: "Tet 2027 Fares",
      ctaCreateAlert: "Create Price Alert",
      originLabel: "From",
      destinationLabel: "To",
      destinationPlaceholder: "Airport code or city",
      departDateLabel: "Depart from",
      returnDateLabel: "Return by",
      searchSubmitAriaLabel: "Filter observed flights",
      categories: {
        all: "All routes",
        domestic: "Domestic VN",
        asia: "Southeast Asia",
        eastAsia: "East Asia",
        direct: "Nonstop",
        deepDiscount: "30%+ Off",
      },
      detailedFilters: "All filters",
      feedTitleQualified: "Historically Verified Fare Drops",
      feedTitleLowest: "Lowest Observed Fares",
      feedSubtitleQualifiedPrefix: "Verified",
      feedSubtitleQualifiedSuffix:
        "routes below historical median (≥ 8 independent scan days, medium+ confidence).",
      feedSubtitleLowest:
        "No routes have accumulated ≥ 8 historical days to qualify as verified discounts yet. Below are the lowest fares observed in the past 48 hours.",
      staleBannerTitle: "Available data is over 6 hours old",
      staleBannerHoursPrefix: "updated",
      staleBannerHoursSuffix: "hours ago",
      staleBannerBody:
        "Fares older than 48 hours have been removed; please verify live prices before booking.",
      emptyTitle: "Lowest observed fares — no fresh observations in the past 48 hours",
      emptyBody:
        "We do not display fares older than 48 hours or discount percentages without 8 days of history. Create an alert to be notified when your route drops below your target price.",
      emptyCta: "Create an alert for your route",
      promoValidUntilPrefix: "Valid until",
      promoMinFarePrefix: "Min fare",
      promoNoMinFare: "No minimum fare",
      promoMoreSuffix: "more offers",
      promoSourcePrefix: "Source:",
      principlesTitle: "3 Principles Behind Farely's Fare Intelligence",
      principlesSubtitle:
        "Transparent answers: Is this fare noteworthy, what is the evidence, and what should you do next.",
      principle1Title: "Transparent, Independent Data",
      principle1Body:
        "Discount percentages are only shown once at least 8 historical scan days and medium-or-higher confidence are reached.",
      principle2Title: "Hidden Costs Exposed",
      principle2Body:
        "Breaks down checked baggage, seat selection fees, and self-transfer risks before you pay.",
      principle3Title: "Alerts on Real Price Drops",
      principle3Body:
        "Track the routes you care about and get notified only when verified fares hit your target.",
    },
    dealCard: {
      confidenceHigh: "Confidence: High",
      confidenceMedium: "Confidence: Med",
      confidenceLow: "Confidence: Low",
      watchAriaLabel: "Watch price",
      removeBookmarkAriaLabel: "Remove saved deal",
      saveBookmarkAriaLabel: "Save deal",
      cardAriaPrefix: "Flight details",
      cardAriaTo: "to",
      imageAltFrom: "flight from",
      internationalFallback: "International",
      needsVerification: "Needs price verification",
      nonstop: "Nonstop",
      stopSingular: "stop",
      stopPlural: "stops",
      roundTripPassenger: "Round-trip · 1 adult",
      oneWayPassenger: "One-way · 1 adult",
      departPrefix: "Depart",
      savedPriceLabel: "Saved price",
      priceChangeLabel: "Change",
      priceUnchanged: "Unchanged",
      awaitingRescan: "Awaiting new scan",
      insufficientHistory: "Insufficient price history",
      detailsCta: "Details →",
    },
    dealsPage: {
      title: "Observed Flight Fare Opportunities",
      subtitleLoading: "Comparing observed fares from the latest 48-hour scan cycles…",
      subtitleEmpty: "All monitored routes are currently at normal fare levels.",
      subtitleQualifiedPrefix: "Tracking",
      subtitleQualifiedMiddle: "fresh itineraries from the past 48 hours (",
      subtitleQualifiedSuffix: "with sufficient history for verified discounts).",
      subtitleLowestPrefix: "Lowest observed fares across",
      subtitleLowestSuffix: "itineraries in the past 48 hours (accumulating ≥ 8 days of history).",
      createAlert: "Create price alert",
      filtersButton: "Filters",
      originLabel: "Origin",
      allOrigins: "All origins",
      monthLabel: "Travel month",
      allMonths: "All months",
      monthOptionPrefix: "Month",
      budgetLabel: "Max budget",
      allBudgets: "All budgets",
      budgetUnderPrefix: "Under",
      stopsLabel: "Stops",
      directOnlyActive: "✓ Nonstop only (0 stops)",
      allStops: "All stops",
      sortLabel: "Sort by",
      sortOptions: {
        score: "Best recommendations (score × confidence)",
        personalized: "Best for you (personalized)",
        discount: "Biggest discount",
        price_asc: "Price: low to high",
        date_near: "Earliest departure",
      },
      staleBannerTitle: "Observed data is over 6 hours old",
      staleBannerAgePrefix: "last scanned",
      staleBannerAgeSuffix: "hours ago",
      staleBannerBody:
        "Fares older than 48 hours are hidden from the default list; please verify live prices directly before booking.",
      monitoringBannerTitle: "Lowest observed fares:",
      monitoringBannerBody:
        "The routes below do not yet have ≥ 8 independent scan days or are not below their historical median, so they are not labeled as discount deals.",
      monitoringBannerCta: "Get alerted when prices drop →",
      showingPrefix: "Showing",
      showingOf: "of",
      showingSuffix: "itineraries",
      personalizedNote: "· Ranked by your preferences (origin, budget, region)",
      pageLabel: "Page",
      loadingText: "Loading observed fare data…",
      emptyTitle: "Lowest observed fares",
      emptyBody:
        "No qualifying fare observations in the past 48 hours match these filters. Create a price alert to get notified by email or Telegram as soon as a fare drops to your target.",
      promoValidUntilPrefix: "Valid until",
      promoMinFarePrefix: "Min fare",
      promoNoMinFare: "No minimum fare",
      promoMoreSuffix: "more offers",
      prevPageAriaLabel: "Previous page",
      nextPageAriaLabel: "Next page",
    },
    searchPage: {
      allDestinations: "All destinations",
      bkkMetroLabel: "Bangkok - All airports (BKK, DMK)",
      tyoMetroLabel: "Tokyo - All airports (NRT, HND)",
      badgeLiveAndHistory: "Live search & historical comparison",
      badgeObservedOnly: "Filter on observed fare data (past 48 hours)",
      title: "Search Flight Opportunities",
      subtitlePrefix: "Filter observed fares (",
      subtitleSuffix: ") by origin, date range, and budget.",
      createAlert: "Create price alert",
      originLabel: "Origin",
      destinationLabel: "Destination (optional)",
      destinationPlaceholder: "Filter by airport code (BKK, DXB, LHR) or city",
      departRangeLabel: "Departure date range",
      departFromAriaLabel: "Departure date from",
      departToAriaLabel: "Departure date to",
      budgetLabel: "Max budget",
      stopsLabel: "Max stops",
      stopsOptions: {
        direct: "0 (Nonstop)",
        oneStop: "1 stop",
        twoPlusStops: "2+ stops",
      },
      durationLabel: "Max flight duration",
      durationOptions: {
        unlimited: "Unlimited",
        hours3: "3 hours (180 min)",
        hours5: "5 hours (300 min)",
        hours8: "8 hours (480 min)",
        hours12: "12 hours (720 min)",
      },
      scanningButton: "Scanning live...",
      directSearchButton: "Search live",
      resultsCountSuffix: "Matching Deals",
      summaryOriginPrefix: "From:",
      summaryBudgetPrefix: "Budget ≤",
      providerUnavailableNotice: "Showing latest cached observed fare data.",
      emptyTitle: "Lowest observed fares — no itineraries match your current filters",
      emptyBody:
        "Try expanding your budget, departure date range, or create a price alert to be notified when this route drops.",
      emptyCtaPrefix: "Create alert for route",
      selfTransferTitle: "Self-transfer route combinations (≥ 120 min buffer)",
      selfTransferSubtitle:
        "Separate-ticket combinations built from observed legs with at least a 120-minute buffer. Airlines do not protect missed connections.",
      selfTransferCountSuffix: "combinations",
      riskLevels: {
        low: "Low risk",
        medium: "Medium risk",
        high: "High risk",
      },
      connectionPrefix: "Layover",
      minutesSuffix: "min",
      totalDurationPrefix: "Total flight time",
      separateTicketPrefix: "Separate tickets (Self-transfer):",
      airportChangeBadge: "Airport change required",
      visaTransitBadge: "Transit visa check required",
      confirmationCheckboxLabel:
        "I understand this is a separate-ticket self-transfer itinerary and I am responsible if I miss the next leg.",
    },
  },
};

export function isSupportedLocale(value: unknown): value is Locale {
  return value === "vi" || value === "en";
}

/**
 * Normalizes an arbitrary locale string (e.g. "en-US", "vi-VN", "fr") into a supported Locale.
 * Falls back to `fallback` (defaulting to "vi") when unsupported or empty.
 */
export function normalizeLocale(
  value: unknown,
  fallback: Locale = DEFAULT_LOCALE,
): Locale {
  if (typeof value !== "string") {
    return fallback;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized === "vi" || normalized.startsWith("vi-")) {
    return "vi";
  }
  if (normalized === "en" || normalized.startsWith("en-")) {
    return "en";
  }
  return fallback;
}

export function getDictionary(locale: unknown): LocaleDictionary {
  return LOCALE_DICTIONARIES[normalizeLocale(locale, DEFAULT_LOCALE)];
}

export function getNextLocale(current: unknown): Locale {
  return normalizeLocale(current) === "vi" ? "en" : "vi";
}

function getDefaultStorage(): StorageLike | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readStoredLocale(
  storage: StorageLike | undefined = getDefaultStorage(),
  fallback: Locale = DEFAULT_LOCALE,
): Locale {
  if (!storage) {
    return fallback;
  }
  try {
    const raw = storage.getItem(LOCALE_STORAGE_KEY);
    return normalizeLocale(raw, fallback);
  } catch {
    return fallback;
  }
}

export function persistLocale(
  locale: Locale,
  storage: StorageLike | undefined = getDefaultStorage(),
): Locale {
  const normalized = normalizeLocale(locale, DEFAULT_LOCALE);
  if (storage) {
    try {
      storage.setItem(LOCALE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota or privacy mode write failures.
    }
  }
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = normalized;
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    try {
      window.dispatchEvent(
        new CustomEvent(LOCALE_CHANGE_EVENT, { detail: { locale: normalized } }),
      );
    } catch {
      // Ignore environments without CustomEvent support.
    }
  }
  return normalized;
}

export function syncDocumentLang(
  locale: unknown,
  doc: { documentElement?: { lang: string } | null } | undefined =
    typeof document === "undefined" ? undefined : document,
): Locale {
  const normalized = normalizeLocale(locale, DEFAULT_LOCALE);
  if (doc?.documentElement) {
    doc.documentElement.lang = normalized;
  }
  return normalized;
}

export function formatFreshnessLabel(
  minutes: number,
  locale: unknown = DEFAULT_LOCALE,
): string {
  const dict = getDictionary(locale);
  if (!Number.isFinite(minutes) || minutes < 0) {
    return dict.freshness.recent;
  }
  if (minutes < 60) {
    return dict.freshness.underOneHour;
  }
  const hours = Math.round(minutes / 60);
  return `${dict.freshness.hoursAgoPrefix} ${hours} ${dict.freshness.hoursAgoSuffix}`;
}
