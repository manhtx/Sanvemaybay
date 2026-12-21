import type { SupportedCurrency } from "./currency";
import type { FunnelStepMetric } from "./funnelMetrics";
import type { PlanCapability, PlanTier } from "./planTiers";
import type { CapabilityName, HealthStatus } from "./productionHealth";
import type { WebVitalStatus } from "./webVitalsSummary";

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
  authAndLegal: {
    auth: {
      title: string;
      subtitle: string;
      signedInEmailLabel: string;
      fallbackUserLabel: string;
      manageWatchLink: string;
      savedDealsLink: string;
      signOutButton: string;
      signedOutMessage: string;
      newPasswordLabel: string;
      newPasswordPlaceholderPrefix: string;
      newPasswordPlaceholderSuffix: string;
      accountEmailLabel: string;
      emailAriaLabel: string;
      forgotPasswordHint: string;
      emailLabel: string;
      passwordLabel: string;
      passwordAriaLabel: string;
      forgotPasswordLink: string;
      passwordMinLengthPrefix: string;
      passwordMinLengthSuffix: string;
      consentPrefix: string;
      consentAgeSuffix: string;
      privacyPolicyLink: string;
      consentAnd: string;
      termsOfServiceLink: string;
      consentPeriod: string;
      submitSignIn: string;
      submitSignUp: string;
      submitForgotPassword: string;
      submitResetPassword: string;
      switchToSignUp: string;
      switchToSignIn: string;
      backToSignIn: string;
      continueWithoutAuth: string;
      supabaseNotConfiguredError: string;
      invalidEmailError: string;
      resetEmailSendError: string;
      resetEmailSentMessage: string;
      newPasswordTooShortPrefix: string;
      newPasswordTooShortSuffix: string;
      passwordUpdateError: string;
      passwordUpdatedMessage: string;
      signUpConfirmEmailMessage: string;
      signInSuccessMessage: string;
    };
    privacy: {
      eyebrow: string;
      title: string;
      updatedAt: string;
      fareDataTitle: string;
      fareDataBody: string;
      userDataTitle: string;
      userDataBody: string;
      usageAnalyticsTitle: string;
      usageAnalyticsBody: string;
      purposeSharingTitle: string;
      purposeSharingBody: string;
      subProcessorsTitle: string;
      subProcessorsIntro: string;
      subProcessors: {
        supabase: string;
        turnstile: string;
        resend: string;
        telegram: string;
        github: string;
      };
      crossBorderTitle: string;
      crossBorderBody: string;
      retentionTitle: string;
      retentionIntroPrefix: string;
      retentionIntroSuffix: string;
      retentionWindows: {
        rateLimitsWindow: string;
        rateLimitsBefore: string;
        rateLimitsAfter: string;
        flightsWindow: string;
        flightsBefore: string;
        flightsAfter: string;
        alertsWindow: string;
        alertsBefore: string;
        alertsAfter: string;
        eventsWindow: string;
        eventsBefore: string;
        eventsMiddle: string;
        eventsAfter: string;
        deliveriesWindow: string;
        deliveriesBefore: string;
        deliveriesMiddle: string;
        deliveriesAfter: string;
      };
      aiDisclaimerTitle: string;
      aiDisclaimerBody: string;
      dataRightsTitle: string;
      dataRightsBody: string;
      contactTitle: string;
      contactPrefix: string;
      contactPeriod: string;
      termsLink: string;
    };
    terms: {
      eyebrow: string;
      title: string;
      updatedAt: string;
      minAgeTitle: string;
      minAgeBody: string;
      scopeTitle: string;
      scopeBody: string;
      pricingTitle: string;
      pricingBody: string;
      alertsTitle: string;
      alertsBody: string;
      acceptableUseTitle: string;
      acceptableUseBody: string;
      thirdPartyLinksTitle: string;
      thirdPartyLinksBody: string;
      affiliateDisclosureTitle: string;
      affiliateDisclosureBody: string;
      supportTitle: string;
      supportPrefix: string;
      supportPeriod: string;
      privacyLink: string;
    };
  };
  metricsDashboard: {
    heroBadge: string;
    title: string;
    subtitlePrefix: string;
    subtitleMiddle: string;
    subtitleSuffix: string;
    refreshCta: string;
    funnelSteps: Record<FunnelStepMetric["stepKey"], { label: string; description: string }>;
    funnelPrevStepPrefix: string;
    funnelTopOfFunnel: string;
    decisionAriaLabel: string;
    decisionMedianTitle: string;
    decisionMedianDesc: string;
    decisionAverageTitle: string;
    decisionAverageDesc: string;
    decisionSamplesTitle: string;
    decisionSamplesDesc: string;
    qualifiedSavingsAriaLabel: string;
    qualifiedSavingsTitle: string;
    qualifiedRateSuffix: string;
    noObservedData: string;
    qualifiedCountTitle: string;
    qualifiedCountDescPrefix: string;
    qualifiedCountDescMiddle: string;
    qualifiedCountDescSuffix: string;
    qualifiedTotalTitle: string;
    qualifiedTotalDesc: string;
    qualifiedMedianTitle: string;
    qualifiedMedianDesc: string;
    qualifiedBadgePrefix: string;
    indicativeExcludedPrefix: string;
    indicativeExcludedSuffix: string;
    dealUnit: string;
    reasonIndicativeLabel: string;
    reasonStaleLabel: string;
    reasonSuspiciousLabel: string;
    reasonLowConfidenceLabel: string;
    webVitalsAriaLabel: string;
    webVitalsTitle: string;
    webVitalStatus: Record<WebVitalStatus, string>;
    targetPrefix: string;
    samplesUnit: string;
    productionHealthAriaLabel: string;
    productionHealthTitle: string;
    healthStatus: Record<HealthStatus, string>;
    capabilityLabels: Record<CapabilityName, string>;
    routeFreshnessTitle: string;
    freshnessFreshLabel: string;
    freshnessDegradedLabel: string;
    freshnessStaleLabel: string;
    freshnessNeverAttemptedLabel: string;
    routeFreshnessEmpty: string;
    minutesAgoSuffix: string;
    noSuccessYet: string;
    b2bExportAriaLabel: string;
    b2bExportTitle: string;
    b2bSummaryPrefix: string;
    b2bRoutesUnit: string;
    b2bSamplesUnit: string;
    b2bDownloadJson: string;
    b2bDownloadCsv: string;
    topRoutesTitle: string;
    topRoutesEmptyPrefix: string;
    topRoutesEmptyLink: string;
    eventsUnit: string;
    recentEventsTitle: string;
    recentEventsEmpty: string;
  };
  alertAction: {
    missingTokenError: string;
    confirmSuccess: string;
    unsubscribeSuccess: string;
    genericError: string;
    loadingTitle: string;
    successTitle: string;
    errorTitle: string;
    loadingMessage: string;
    backHomeCta: string;
  };
  notFound: {
    code: string;
    title: string;
    description: string;
    backHomeCta: string;
  };
  preferencesPanel: {
    title: string;
    subtitleSignedIn: string;
    subtitleGuest: string;
    homeAirportLabel: string;
    homeAirports: {
      HAN: string;
      SGN: string;
      DAD: string;
      HPH: string;
    };
    budgetLabel: string;
    budgetCapPrefix: string;
    budgetReferenceSuffix: string;
    currencyLabel: string;
    currencyNotePrefix: string;
    maxStopsLabel: string;
    maxStopsOptions: {
      "0": string;
      "1": string;
      "2": string;
    };
    favoriteRegionsLabel: string;
    regions: {
      domestic: string;
      asia: string;
      europe: string;
      oceania: string;
      americas: string;
      middle_east: string;
      africa: string;
    };
    allowSelfTransferTitle: string;
    allowSelfTransferDescription: string;
    savingButton: string;
    saveButton: string;
    statusSavedSynced: string;
    statusSavedLocalSyncFailed: string;
    statusSavedGuest: string;
  };
  dataRightsPanel: {
    title: string;
    signInPrompt: string;
    exportButton: string;
    exportSuccess: string;
    exportError: string;
    deleteWarningPrefix: string;
    deleteWarningSuffix: string;
    deleteConfirmationAriaLabel: string;
    deleteButton: string;
    deleteSuccess: string;
    deleteError: string;
  };
}

export const LOCALE_DICTIONARIES: Record<Locale, LocaleDictionary> = {
  vi: {
    authAndLegal: {
      auth: {
        title: "Tài khoản Farely",
        subtitle: "Đăng nhập để giữ danh sách theo dõi và chuyến đã lưu trên mọi thiết bị.",
        signedInEmailLabel: "Đang đăng nhập với email:",
        fallbackUserLabel: "Tài khoản người dùng",
        manageWatchLink: "Quản lý theo dõi",
        savedDealsLink: "Cơ hội đã lưu",
        signOutButton: "Đăng xuất",
        signedOutMessage: "Đã đăng xuất.",
        newPasswordLabel: "Mật khẩu mới",
        newPasswordPlaceholderPrefix: "Ít nhất",
        newPasswordPlaceholderSuffix: "ký tự",
        accountEmailLabel: "Email tài khoản",
        emailAriaLabel: "Email",
        forgotPasswordHint: "Chúng tôi sẽ gửi đường dẫn đặt lại mật khẩu đến email này.",
        emailLabel: "Email",
        passwordLabel: "Mật khẩu",
        passwordAriaLabel: "Mật khẩu",
        forgotPasswordLink: "Quên mật khẩu?",
        passwordMinLengthPrefix: "Mật khẩu yêu cầu ít nhất",
        passwordMinLengthSuffix: "ký tự.",
        consentPrefix: "Tôi xác nhận mình từ ",
        consentAgeSuffix: " tuổi trở lên, đã đọc và đồng ý với ",
        privacyPolicyLink: "Chính sách quyền riêng tư",
        consentAnd: " và ",
        termsOfServiceLink: "Điều khoản sử dụng",
        consentPeriod: ".",
        submitSignIn: "Đăng nhập",
        submitSignUp: "Tạo tài khoản",
        submitForgotPassword: "Gửi liên kết đặt lại mật khẩu",
        submitResetPassword: "Lưu mật khẩu mới",
        switchToSignUp: "Chưa có tài khoản? Đăng ký",
        switchToSignIn: "Đã có tài khoản? Đăng nhập",
        backToSignIn: "Quay lại đăng nhập",
        continueWithoutAuth: "Tiếp tục xem cơ hội mà không cần đăng nhập",
        supabaseNotConfiguredError: "Đăng nhập chưa khả dụng vì Supabase Auth chưa được cấu hình.",
        invalidEmailError: "Vui lòng nhập địa chỉ email hợp lệ.",
        resetEmailSendError: "Không thể gửi email đặt lại mật khẩu lúc này. Hãy thử lại sau.",
        resetEmailSentMessage: "Đã gửi email hướng dẫn đặt lại mật khẩu. Vui lòng kiểm tra hộp thư của bạn.",
        newPasswordTooShortPrefix: "Mật khẩu mới phải có ít nhất",
        newPasswordTooShortSuffix: "ký tự.",
        passwordUpdateError: "Không thể cập nhật mật khẩu mới. Phiên đặt lại có thể đã hết hạn.",
        passwordUpdatedMessage: "Đặt lại mật khẩu thành công! Bạn có thể sử dụng mật khẩu mới.",
        signUpConfirmEmailMessage: "Tài khoản đã tạo. Hãy kiểm tra email để xác nhận trước khi đăng nhập.",
        signInSuccessMessage: "Đăng nhập thành công.",
      },
      privacy: {
        eyebrow: "Quyền riêng tư",
        title: "Chính sách bảo mật Farely",
        updatedAt: "Cập nhật ngày 16/12/2026",
        fareDataTitle: "Dữ liệu giá vé",
        fareDataBody: "Farely lưu các quan sát giá, tuyến bay, hãng hàng không, thời điểm ghi nhận và liên kết nguồn để xác định mặt bằng giá trung vị và kiểm tra tính xác thực. Giá quan sát không phải cam kết còn chỗ của hãng bay.",
        userDataTitle: "Dữ liệu bạn cung cấp",
        userDataBody: "Khi tạo tài khoản hoặc đăng ký theo dõi giá, hệ thống xử lý địa chỉ email, tiêu chí tuyến bay, ngân sách và tuỳ chọn nhận tin. Farely không yêu cầu và không lưu trữ thông tin hộ chiếu, CCCD hay thông tin thẻ thanh toán ngân hàng.",
        usageAnalyticsTitle: "Phân tích sử dụng",
        usageAnalyticsBody: "Sản phẩm chỉ ghi nhận các tương tác ẩn danh cơ bản như xem chi tiết, lưu cơ hội, chia sẻ và tạo cảnh báo nhằm cải thiện trải nghiệm người dùng.",
        purposeSharingTitle: "Mục đích và chia sẻ",
        purposeSharingBody: "Dữ liệu chỉ được dùng để gửi thông báo giá vé mà bạn đã yêu cầu và phòng chống thư rác/lạm dụng. Farely không bán hoặc chia sẻ dữ liệu người dùng cho các bên quảng cáo thứ ba.",
        subProcessorsTitle: "Bên thứ ba xử lý dữ liệu (Sub-processors)",
        subProcessorsIntro: "Để vận hành dịch vụ, Farely sử dụng các đơn vị hạ tầng và xử lý dữ liệu phụ trợ sau:",
        subProcessors: {
          supabase: "Cơ sở dữ liệu PostgreSQL, xác thực tài khoản và hàm xử lý phía máy chủ.",
          turnstile: "Xác minh chống bot và phòng ngừa lạm dụng tại các biểu mẫu đăng ký cảnh báo.",
          resend: "Gửi email xác nhận (double opt-in) và thông báo biến động giá vé.",
          telegram: "Gửi thông báo giá vé qua Telegram Bot API khi bạn chủ động đăng ký nhận tin qua Telegram.",
          github: "Lưu trữ mã nguồn và chạy tác vụ thu thập dữ liệu, dọn dẹp định kỳ qua GitHub Actions.",
        },
        crossBorderTitle: "Lưu trữ và chuyển dữ liệu xuyên biên giới",
        crossBorderBody: "Dữ liệu của bạn có thể được lưu trữ và xử lý trên hạ tầng máy chủ đặt ngoài lãnh thổ Việt Nam (như Hoa Kỳ, Liên minh châu Âu hoặc Singapore) thông qua các nhà cung cấp nêu trên. Hệ thống áp dụng mã hoá truyền tải (HTTPS/TLS), phân quyền truy cập theo từng chủ sở hữu (Row-Level Security) và băm một chiều (SHA-256 kèm salt máy chủ) đối với địa chỉ IP/email dùng cho giới hạn tần suất yêu cầu.",
        retentionTitle: "Thời gian lưu trữ dữ liệu",
        retentionIntroPrefix: "Tác vụ dọn dẹp tự động (",
        retentionIntroSuffix: ") xoá dữ liệu theo các mốc thời gian cố định sau:",
        retentionWindows: {
          rateLimitsWindow: "2 ngày:",
          rateLimitsBefore: "Nhật ký giới hạn tần suất yêu cầu (",
          rateLimitsAfter: ", chỉ lưu mã băm).",
          flightsWindow: "7 ngày:",
          flightsBefore: "Dữ liệu quan sát chuyến bay tạm thời (",
          flightsAfter: ").",
          alertsWindow: "30 ngày:",
          alertsBefore: "Cảnh báo giá chưa xác nhận hoặc đã huỷ đăng ký (",
          alertsAfter: ").",
          eventsWindow: "90 ngày:",
          eventsBefore: "Sự kiện sử dụng sản phẩm ẩn danh (",
          eventsMiddle: ") và nhật ký quét dữ liệu (",
          eventsAfter: ").",
          deliveriesWindow: "180 ngày:",
          deliveriesBefore: "Nhật ký gửi thông báo (",
          deliveriesMiddle: ") và yêu cầu xoá tài khoản đã hoàn tất (",
          deliveriesAfter: ").",
        },
        aiDisclaimerTitle: "Miễn trừ trách nhiệm đối với giải thích AI",
        aiDisclaimerBody: "Các nội dung tóm tắt hoặc giải thích cơ hội giá do AI hỗ trợ chỉ mang tính thông tin tham khảo dựa trên dữ liệu quan sát đã ghi nhận tại thời điểm tạo; đây không phải là lời khuyên du lịch, tư vấn tài chính hay cam kết về giá vé và tình trạng còn chỗ. Khi dữ liệu chưa đủ, hệ thống sẽ hiển thị tóm tắt tất định từ số liệu thực tế.",
        dataRightsTitle: "Quyền của bạn đối với dữ liệu",
        dataRightsBody: "Bạn có thể huỷ theo dõi bất cứ lúc nào qua liên kết đính kèm trong email thông báo. Khi đăng nhập, bạn có thể tải toàn bộ dữ liệu hoặc yêu cầu xoá vĩnh viễn tài khoản bằng công cụ bên dưới.",
        contactTitle: "Kênh liên hệ",
        contactPrefix: "Mọi yêu cầu liên quan đến quyền riêng tư và dữ liệu cá nhân, vui lòng liên hệ ban quản trị qua email: ",
        contactPeriod: ".",
        termsLink: "Xem điều khoản sử dụng",
      },
      terms: {
        eyebrow: "Điều khoản dịch vụ",
        title: "Điều khoản sử dụng Farely",
        updatedAt: "Cập nhật ngày 16/12/2026",
        minAgeTitle: "Độ tuổi tối thiểu & năng lực hành vi",
        minAgeBody: "Dịch vụ Farely chỉ dành cho người dùng từ 16 tuổi trở lên (16+) và có đầy đủ năng lực hành vi dân sự theo quy định pháp luật hiện hành (hoặc có sự đồng ý hợp lệ của người đại diện theo pháp luật nếu pháp luật địa phương yêu cầu). Khi tạo tài khoản hoặc đăng ký nhận cảnh báo giá, bạn xác nhận mình đáp ứng điều kiện độ tuổi tối thiểu này.",
        scopeTitle: "Phạm vi dịch vụ",
        scopeBody: "Farely giúp khám phá, theo dõi và so sánh dữ liệu giá chuyến bay có nguồn gốc rõ ràng. Sản phẩm không phải là hãng hàng không, đại lý bán vé hay đơn vị thanh toán trực tiếp.",
        pricingTitle: "Giá và khả dụng",
        pricingBody: "Giá quan sát có thể thay đổi hoặc hết chỗ theo thời gian thực. Người dùng có trách nhiệm kiểm tra tổng giá cuối cùng, quy định hành lý và điều kiện đổi hoàn trên trang nhà cung cấp trước khi thanh toán.",
        alertsTitle: "Thông báo & theo dõi giá",
        alertsBody: "Hệ thống gửi cảnh báo theo cơ chế tốt nhất có thể (best-effort) khi phát hiện mức giá đạt tiêu chí. Cảnh báo không thay thế cho cam kết giữ chỗ của hãng bay.",
        acceptableUseTitle: "Sử dụng hợp lệ",
        acceptableUseBody: "Không tự động khai thác hoặc lạm dụng hệ thống, vượt ngưỡng giới hạn yêu cầu (rate limit), hoặc can thiệp trái phép vào dữ liệu dịch vụ.",
        thirdPartyLinksTitle: "Liên kết bên thứ ba",
        thirdPartyLinksBody: "Nhà cung cấp chịu trách nhiệm về chính sách thanh toán và điều kiện dịch vụ của họ. Farely chỉ liên kết đến các đối tác hoặc công cụ tìm kiếm đã được kiểm duyệt an toàn.",
        affiliateDisclosureTitle: "Công bố liên kết đối tác (affiliate) & nguyên tắc xếp hạng không thiên lệch",
        affiliateDisclosureBody: "Một số liên kết đặt vé hoặc chuyển hướng đối tác được gắn nhãn rõ ràng trên Farely là liên kết tiếp thị liên kết (affiliate). Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé qua các liên kết này; khoản hoa hồng này không làm tăng giá vé của bạn. Nguyên tắc dữ liệu trung thực: Farely áp dụng 0% thiên lệch hoa hồng trong Deal Score và thứ tự xếp hạng — hoa hồng đối tác không bao giờ ảnh hưởng đến Deal Score, mức độ tin cậy hay vị trí hiển thị cơ hội giá.",
        supportTitle: "Hỗ trợ",
        supportPrefix: "Mọi thắc mắc hoặc yêu cầu hỗ trợ xin liên hệ qua email: ",
        supportPeriod: ".",
        privacyLink: "Xem chính sách quyền riêng tư",
      },
    },
    metricsDashboard: {
      heroBadge: "Funnel chuyển đổi sản phẩm (1 trang)",
      title: "Đo lường hành trình: Tìm → Xem → Đặt vé → Tạo cảnh báo",
      subtitlePrefix: "Dữ liệu sự kiện ẩn danh qua",
      subtitleMiddle: "(không lưu email, IP thô hay PII). Tổng sự kiện ghi nhận trên phiên thiết bị:",
      subtitleSuffix: ".",
      refreshCta: "Làm mới số liệu",
      funnelSteps: {
        search: {
          label: "1. Tìm & lọc chuyến bay",
          description: "Lượt tìm tuyến, lọc ngày/ngân sách trên Search, Lịch giá & Khám phá",
        },
        view: {
          label: "2. Xem chi tiết vé",
          description: "Lượt mở trang chi tiết chuyến bay & bóc tách tổng chi phí thật",
        },
        booking_click: {
          label: "3. Bấm đặt vé / đối chiếu giá",
          description: "Lượt bấm sang đối tác đặt vé hoặc Google Flights",
        },
        alert_create: {
          label: "4. Tạo cảnh báo giá",
          description: "Lượt đặt cảnh báo 'Giá dưới X ₫' qua Email / Telegram",
        },
      },
      funnelPrevStepPrefix: "Bước trước:",
      funnelTopOfFunnel: "Đỉnh phễu",
      decisionAriaLabel: "Thời gian ra quyết định",
      decisionMedianTitle: "Trung vị thời gian quyết định",
      decisionMedianDesc:
        "Khoảng thời gian trung vị từ lúc xem chi tiết đến khi bấm đặt vé hoặc đối chiếu giá.",
      decisionAverageTitle: "Trung bình thời gian quyết định",
      decisionAverageDesc:
        "Giá trị trung bình trên các phiên ghép cặp hợp lệ (đã loại bỏ ngoại lệ).",
      decisionSamplesTitle: "Số mẫu ghép cặp hợp lệ",
      decisionSamplesDesc:
        "Tổng số cặp sự kiện xem → bấm đặt/đối chiếu được ghép theo mã cơ hội ẩn danh.",
      qualifiedSavingsAriaLabel: "Cơ hội tiết kiệm đạt chuẩn",
      qualifiedSavingsTitle: "Cơ hội tiết kiệm đạt chuẩn (Qualified Savings Opportunity)",
      qualifiedRateSuffix: "đạt chuẩn",
      noObservedData: "Chưa có dữ liệu quan sát",
      qualifiedCountTitle: "Deal đạt chuẩn (Live verified)",
      qualifiedCountDescPrefix: "Chỉ tính nguồn",
      qualifiedCountDescMiddle: "/",
      qualifiedCountDescSuffix: "còn hạn tươi, độ tin cậy ≥ 60% và baseline hợp lệ.",
      qualifiedTotalTitle: "Tổng tiết kiệm đạt chuẩn (VND)",
      qualifiedTotalDesc:
        "Tổng mức tiết kiệm so với baseline của các deal đạt chuẩn (tách biệt hoàn toàn khỏi deal tham khảo).",
      qualifiedMedianTitle: "Trung vị tiết kiệm / deal (VND)",
      qualifiedMedianDesc: "Trung vị mức tiết kiệm VND trên mỗi cơ hội đạt chuẩn.",
      qualifiedBadgePrefix: "Đạt chuẩn:",
      indicativeExcludedPrefix: "Tham khảo / Loại trừ:",
      indicativeExcludedSuffix: "không cộng vào tổng đạt chuẩn",
      dealUnit: "deal",
      reasonIndicativeLabel: "Indicative/Chưa xác thực:",
      reasonStaleLabel: "Quá hạn (Stale):",
      reasonSuspiciousLabel: "Baseline bất thường (Suspicious):",
      reasonLowConfidenceLabel: "Độ tin cậy thấp:",
      webVitalsAriaLabel: "Core Web Vitals p75",
      webVitalsTitle: "Hiệu năng thực tế (Core Web Vitals p75)",
      webVitalStatus: {
        pass: "Đạt chuẩn",
        warn: "Vượt ngưỡng",
        insufficient_data: "Chưa đủ dữ liệu",
      },
      targetPrefix: "Mục tiêu:",
      samplesUnit: "mẫu",
      productionHealthAriaLabel: "Sức khỏe hệ thống và độ tươi tuyến bay",
      productionHealthTitle: "Sức khỏe hệ thống & Độ tươi dữ liệu tuyến bay",
      healthStatus: {
        GREEN: "GREEN — Ổn định",
        AMBER: "AMBER — Cần theo dõi",
        RED: "RED — Thiếu dữ liệu / Suy giảm",
      },
      capabilityLabels: {
        SERVICE_AVAILABILITY: "Khả dụng dịch vụ",
        OBSERVED_OPPORTUNITY_HEALTH: "Cơ hội quan sát",
        LIVE_VERIFY_HEALTH: "Xác minh trực tiếp",
        DATA_FRESHNESS: "Độ tươi dữ liệu",
        ROUTE_COVERAGE: "Độ phủ tuyến bay",
        WATCH_HEALTH: "Theo dõi giá",
        NOTIFICATION_HEALTH: "Gửi cảnh báo",
      },
      routeFreshnessTitle: "Độ tươi từng tuyến bay (cô lập theo tuyến)",
      freshnessFreshLabel: "Tươi:",
      freshnessDegradedLabel: "Suy giảm:",
      freshnessStaleLabel: "Quá hạn:",
      freshnessNeverAttemptedLabel: "Chưa quét:",
      routeFreshnessEmpty: "Chưa có quan sát tuyến bay nào trên phiên thiết bị này.",
      minutesAgoSuffix: "phút trước",
      noSuccessYet: "Chưa có lượt thành công",
      b2bExportAriaLabel: "Xuất dữ liệu B2B Route Intelligence",
      b2bExportTitle: "Xuất dữ liệu B2B Route Intelligence (Phi PII)",
      b2bSummaryPrefix: "Tổng hợp theo tuyến bay từ các quan sát giá hiện có:",
      b2bRoutesUnit: "tuyến bay",
      b2bSamplesUnit: "mẫu giá hợp lệ (VND, không PII, không hoa hồng).",
      b2bDownloadJson: "Tải JSON",
      b2bDownloadCsv: "Tải CSV",
      topRoutesTitle: "Tuyến bay được quan tâm nhất",
      topRoutesEmptyPrefix: "Chưa có sự kiện gắn mã tuyến. Hãy thử mở",
      topRoutesEmptyLink: "Lịch giá HAN-SGN",
      eventsUnit: "sự kiện",
      recentEventsTitle: "Nhật ký sự kiện gần nhất (tối đa 15 sự kiện)",
      recentEventsEmpty: "Chưa có sự kiện nào được ghi nhận.",
    },
    alertAction: {
      missingTokenError: "Liên kết không có mã xác thực.",
      confirmSuccess: "Cảnh báo đã được xác nhận và bắt đầu hoạt động.",
      unsubscribeSuccess: "Bạn đã hủy nhận cảnh báo này.",
      genericError: "Không thể xử lý liên kết.",
      loadingTitle: "Đang xử lý…",
      successTitle: "Hoàn tất",
      errorTitle: "Không thể xử lý",
      loadingMessage: "Vui lòng chờ trong giây lát.",
      backHomeCta: "Về trang chủ",
    },
    notFound: {
      code: "404",
      title: "Không tìm thấy trang",
      description: "Đường dẫn này không tồn tại hoặc đã được chuyển sang vị trí khác.",
      backHomeCta: "Về trang chủ",
    },
    preferencesPanel: {
      title: "Tùy chọn tìm chuyến bay",
      subtitleSignedIn: "Thay đổi được lưu trên thiết bị và đồng bộ vào tài khoản của bạn.",
      subtitleGuest: "Khách chưa đăng nhập vẫn có thể lưu tùy chọn cục bộ trên trình duyệt này.",
      homeAirportLabel: "Sân bay xuất phát mặc định",
      homeAirports: {
        HAN: "HAN — Hà Nội",
        SGN: "SGN — TP. Hồ Chí Minh",
        DAD: "DAD — Đà Nẵng",
        HPH: "HPH — Hải Phòng",
      },
      budgetLabel: "Ngân sách tối đa (VND)",
      budgetCapPrefix: "Trần ngân sách:",
      budgetReferenceSuffix: "tham chiếu",
      currencyLabel: "Đơn vị tiền tệ tham chiếu",
      currencyNotePrefix: "Giá gốc luôn tính theo VND; ngoại tệ hiển thị theo tỷ giá tham chiếu cố định",
      maxStopsLabel: "Số điểm dừng tối đa",
      maxStopsOptions: {
        "0": "Bay thẳng (0 điểm dừng)",
        "1": "Tối đa 1 điểm dừng",
        "2": "Tối đa 2 điểm dừng",
      },
      favoriteRegionsLabel: "Khu vực yêu thích",
      regions: {
        domestic: "Nội địa",
        asia: "Châu Á",
        europe: "Châu Âu",
        oceania: "Châu Đại Dương",
        americas: "Châu Mỹ",
        middle_east: "Trung Đông",
        africa: "Châu Phi",
      },
      allowSelfTransferTitle: "Cho phép tự nối chuyến (Self-transfer)",
      allowSelfTransferDescription:
        "Chuyến bay vé rời có thể rẻ hơn nhưng bạn tự chịu trách nhiệm nếu trễ nối chuyến.",
      savingButton: "Đang lưu...",
      saveButton: "Lưu tùy chọn",
      statusSavedSynced: "Đã lưu tùy chọn trên thiết bị và đồng bộ lên tài khoản.",
      statusSavedLocalSyncFailed:
        "Đã lưu tùy chọn trên thiết bị (chưa thể đồng bộ lên máy chủ lúc này).",
      statusSavedGuest: "Đã lưu tùy chọn trên trình duyệt này.",
    },
    dataRightsPanel: {
      title: "Xuất hoặc xóa dữ liệu tài khoản",
      signInPrompt: "Đăng nhập tại trang Tài khoản để xuất dữ liệu hoặc yêu cầu xóa tài khoản.",
      exportButton: "Tải dữ liệu của tôi",
      exportSuccess: "Đã tạo tệp xuất dữ liệu.",
      exportError: "Không thể xuất dữ liệu lúc này.",
      deleteWarningPrefix: "Xóa tài khoản là vĩnh viễn. Nhập",
      deleteWarningSuffix: "để xác nhận.",
      deleteConfirmationAriaLabel: "Xác nhận xóa tài khoản",
      deleteButton: "Xóa vĩnh viễn tài khoản",
      deleteSuccess: "Tài khoản và dữ liệu gắn với tài khoản đã được xóa.",
      deleteError: "Không thể xóa tài khoản lúc này. Dữ liệu không được coi là đã xóa.",
    },
  },
  en: {
    authAndLegal: {
      auth: {
        title: "Farely Account",
        subtitle: "Sign in to keep your watchlist and saved trips on every device.",
        signedInEmailLabel: "Signed in as:",
        fallbackUserLabel: "User account",
        manageWatchLink: "Manage watch alerts",
        savedDealsLink: "Saved deals",
        signOutButton: "Sign out",
        signedOutMessage: "Signed out.",
        newPasswordLabel: "New password",
        newPasswordPlaceholderPrefix: "At least",
        newPasswordPlaceholderSuffix: "characters",
        accountEmailLabel: "Account email",
        emailAriaLabel: "Email",
        forgotPasswordHint: "We will send a password reset link to this email.",
        emailLabel: "Email",
        passwordLabel: "Password",
        passwordAriaLabel: "Password",
        forgotPasswordLink: "Forgot password?",
        passwordMinLengthPrefix: "Password requires at least",
        passwordMinLengthSuffix: "characters.",
        consentPrefix: "I confirm that I am ",
        consentAgeSuffix: " years old or older, and have read and agree to the ",
        privacyPolicyLink: "Privacy Policy",
        consentAnd: " and ",
        termsOfServiceLink: "Terms of Service",
        consentPeriod: ".",
        submitSignIn: "Sign in",
        submitSignUp: "Create account",
        submitForgotPassword: "Send password reset link",
        submitResetPassword: "Save new password",
        switchToSignUp: "Don't have an account? Sign up",
        switchToSignIn: "Already have an account? Sign in",
        backToSignIn: "Back to sign in",
        continueWithoutAuth: "Continue browsing deals without signing in",
        supabaseNotConfiguredError: "Sign-in is unavailable because Supabase Auth is not configured.",
        invalidEmailError: "Please enter a valid email address.",
        resetEmailSendError: "Unable to send the password reset email right now. Please try again later.",
        resetEmailSentMessage: "Password reset instructions sent. Please check your inbox.",
        newPasswordTooShortPrefix: "New password must be at least",
        newPasswordTooShortSuffix: "characters.",
        passwordUpdateError: "Unable to update your password. Your reset session may have expired.",
        passwordUpdatedMessage: "Password reset successful! You can now sign in with your new password.",
        signUpConfirmEmailMessage: "Account created. Please check your email to confirm before signing in.",
        signInSuccessMessage: "Signed in successfully.",
      },
      privacy: {
        eyebrow: "Privacy",
        title: "Farely Privacy Policy",
        updatedAt: "Last updated December 16, 2026",
        fareDataTitle: "Fare data",
        fareDataBody: "Farely stores fare observations, routes, airlines, observation timestamps, and source links to establish median fare baselines and verify authenticity. Observed fares are not a guarantee of airline seat availability.",
        userDataTitle: "Data you provide",
        userDataBody: "When you create an account or subscribe to price alerts, we process your email address, route criteria, budget, and notification preferences. Farely does not request or store passport numbers, national IDs, or bank payment card details.",
        usageAnalyticsTitle: "Usage analytics",
        usageAnalyticsBody: "The product only records basic anonymous interactions such as viewing details, saving deals, sharing, and creating alerts to improve the user experience.",
        purposeSharingTitle: "Purpose and sharing",
        purposeSharingBody: "Data is used solely to deliver the fare alerts you requested and to prevent spam or abuse. Farely does not sell or share user data with third-party advertisers.",
        subProcessorsTitle: "Third-party data processors (Sub-processors)",
        subProcessorsIntro: "To operate the service, Farely uses the following infrastructure and sub-processing providers:",
        subProcessors: {
          supabase: "PostgreSQL database, account authentication, and server-side functions.",
          turnstile: "Bot verification and abuse prevention on alert subscription forms.",
          resend: "Sends double opt-in confirmation emails and fare change notifications.",
          telegram: "Delivers fare alerts via the Telegram Bot API when you explicitly opt in to Telegram notifications.",
          github: "Hosts source code and runs scheduled data ingestion and retention cleanup jobs via GitHub Actions.",
        },
        crossBorderTitle: "Storage and cross-border data transfers",
        crossBorderBody: "Your data may be stored and processed on server infrastructure located outside Vietnam (such as the United States, the European Union, or Singapore) through the providers listed above. We apply transport encryption (HTTPS/TLS), per-owner access controls (Row-Level Security), and one-way hashing (SHA-256 with a server-side salt) for IP addresses and emails used in rate limiting.",
        retentionTitle: "Data retention windows",
        retentionIntroPrefix: "The automated cleanup job (",
        retentionIntroSuffix: ") deletes data on the following fixed schedules:",
        retentionWindows: {
          rateLimitsWindow: "2 days:",
          rateLimitsBefore: "Request rate-limit logs (",
          rateLimitsAfter: ", stored as hashes only).",
          flightsWindow: "7 days:",
          flightsBefore: "Temporary flight observation data (",
          flightsAfter: ").",
          alertsWindow: "30 days:",
          alertsBefore: "Unconfirmed or unsubscribed price alerts (",
          alertsAfter: ").",
          eventsWindow: "90 days:",
          eventsBefore: "Anonymous product usage events (",
          eventsMiddle: ") and data scan logs (",
          eventsAfter: ").",
          deliveriesWindow: "180 days:",
          deliveriesBefore: "Notification delivery logs (",
          deliveriesMiddle: ") and completed account deletion requests (",
          deliveriesAfter: ").",
        },
        aiDisclaimerTitle: "AI explanation disclaimer",
        aiDisclaimerBody: "AI-assisted deal summaries or explanations are provided for informational reference only based on observed data recorded at generation time; they are not travel advice, financial advice, or a guarantee of ticket price or seat availability. When data is insufficient, the system displays a deterministic summary from observed metrics.",
        dataRightsTitle: "Your data rights",
        dataRightsBody: "You can unsubscribe at any time via the link included in notification emails. When signed in, you can export all of your data or request permanent account deletion using the tool below.",
        contactTitle: "Contact",
        contactPrefix: "For any privacy or personal data inquiries, please contact our team by email at: ",
        contactPeriod: ".",
        termsLink: "View Terms of Service",
      },
      terms: {
        eyebrow: "Terms of Service",
        title: "Farely Terms of Service",
        updatedAt: "Last updated December 16, 2026",
        minAgeTitle: "Minimum age & legal capacity",
        minAgeBody: "Farely is intended only for users aged 16 and older (16+) with full legal capacity under applicable law (or valid consent from a legal guardian where required by local law). By creating an account or subscribing to price alerts, you confirm that you meet this minimum age requirement.",
        scopeTitle: "Scope of service",
        scopeBody: "Farely helps you discover, track, and compare flight fare data from transparent sources. It is not an airline, travel agency, or direct payment processor.",
        pricingTitle: "Pricing and availability",
        pricingBody: "Observed fares may change or sell out in real time. Users are responsible for verifying the final total price, baggage rules, and change/refund conditions on the provider's site before paying.",
        alertsTitle: "Alerts & price tracking",
        alertsBody: "The system sends alerts on a best-effort basis when a fare matches your criteria. Alerts do not constitute an airline seat hold or booking guarantee.",
        acceptableUseTitle: "Acceptable use",
        acceptableUseBody: "Do not scrape or abuse the system, bypass rate limits, or interfere with service data without authorization.",
        thirdPartyLinksTitle: "Third-party links",
        thirdPartyLinksBody: "Providers are responsible for their own payment policies and terms of service. Farely only links to vetted partners or search tools.",
        affiliateDisclosureTitle: "Affiliate commission disclosure & unbiased ranking",
        affiliateDisclosureBody: "Certain labeled booking or partner links on Farely are affiliate links. Farely may earn a commission from partners when you complete a booking through these links, at no extra cost to you. Data-truth principle: Farely enforces 0% affiliate commission bias in Deal Score and deal rankings — partner commissions never influence Deal Score, confidence levels, or deal placement.",
        supportTitle: "Support",
        supportPrefix: "For questions or support requests, please contact us at: ",
        supportPeriod: ".",
        privacyLink: "View Privacy Policy",
      },
    },
    metricsDashboard: {
      heroBadge: "Product Conversion Funnel (Single Page)",
      title: "Journey Metrics: Search → View → Book → Create Alert",
      subtitlePrefix: "Anonymous event telemetry via",
      subtitleMiddle: "(no email, raw IP, or PII stored). Total events recorded in this device session:",
      subtitleSuffix: ".",
      refreshCta: "Refresh metrics",
      funnelSteps: {
        search: {
          label: "1. Search & filter flights",
          description: "Route searches and date/budget filters across Search, Calendar & Explore",
        },
        view: {
          label: "2. View fare details",
          description: "Flight detail views with true total cost breakdown",
        },
        booking_click: {
          label: "3. Click to book / verify",
          description: "Outbound clicks to booking partners or Google Flights",
        },
        alert_create: {
          label: "4. Create price alert",
          description: "Price alerts created for target fares via Email / Telegram",
        },
      },
      funnelPrevStepPrefix: "Prev step:",
      funnelTopOfFunnel: "Top of funnel",
      decisionAriaLabel: "Decision time",
      decisionMedianTitle: "Median decision time",
      decisionMedianDesc:
        "Median time from viewing fare details to clicking book or verify.",
      decisionAverageTitle: "Average decision time",
      decisionAverageDesc:
        "Mean duration across valid paired sessions (outliers excluded).",
      decisionSamplesTitle: "Valid paired samples",
      decisionSamplesDesc:
        "Total view → book/verify event pairs matched by anonymous opportunity ID.",
      qualifiedSavingsAriaLabel: "Qualified Savings Opportunity",
      qualifiedSavingsTitle: "Qualified Savings Opportunity",
      qualifiedRateSuffix: "qualified",
      noObservedData: "No observed data yet",
      qualifiedCountTitle: "Qualified deals (Live verified)",
      qualifiedCountDescPrefix: "Includes only fresh",
      qualifiedCountDescMiddle: "/",
      qualifiedCountDescSuffix: "fares with confidence ≥ 60% and a valid baseline.",
      qualifiedTotalTitle: "Total qualified savings (VND)",
      qualifiedTotalDesc:
        "Total savings vs. baseline across qualified deals (strictly separated from indicative fares).",
      qualifiedMedianTitle: "Median savings / deal (VND)",
      qualifiedMedianDesc: "Median VND savings per qualified opportunity.",
      qualifiedBadgePrefix: "Qualified:",
      indicativeExcludedPrefix: "Indicative / Excluded:",
      indicativeExcludedSuffix: "excluded from qualified total",
      dealUnit: "deals",
      reasonIndicativeLabel: "Indicative/Unverified:",
      reasonStaleLabel: "Stale:",
      reasonSuspiciousLabel: "Suspicious baseline:",
      reasonLowConfidenceLabel: "Low confidence:",
      webVitalsAriaLabel: "Core Web Vitals p75",
      webVitalsTitle: "Real-User Performance (Core Web Vitals p75)",
      webVitalStatus: {
        pass: "Passing",
        warn: "Needs attention",
        insufficient_data: "Insufficient data",
      },
      targetPrefix: "Target:",
      samplesUnit: "samples",
      productionHealthAriaLabel: "System health and route freshness",
      productionHealthTitle: "System Health & Route Data Freshness",
      healthStatus: {
        GREEN: "GREEN — Healthy",
        AMBER: "AMBER — Watch",
        RED: "RED — Insufficient / Degraded",
      },
      capabilityLabels: {
        SERVICE_AVAILABILITY: "Service availability",
        OBSERVED_OPPORTUNITY_HEALTH: "Observed opportunities",
        LIVE_VERIFY_HEALTH: "Live verification",
        DATA_FRESHNESS: "Data freshness",
        ROUTE_COVERAGE: "Route coverage",
        WATCH_HEALTH: "Price watch",
        NOTIFICATION_HEALTH: "Notifications",
      },
      routeFreshnessTitle: "Per-route freshness (route-isolated)",
      freshnessFreshLabel: "Fresh:",
      freshnessDegradedLabel: "Degraded:",
      freshnessStaleLabel: "Stale:",
      freshnessNeverAttemptedLabel: "Never attempted:",
      routeFreshnessEmpty: "No route observations recorded in this device session yet.",
      minutesAgoSuffix: "min ago",
      noSuccessYet: "No successful run yet",
      b2bExportAriaLabel: "Export B2B Route Intelligence",
      b2bExportTitle: "Export B2B Route Intelligence (PII-Free)",
      b2bSummaryPrefix: "Aggregated by route from current fare observations:",
      b2bRoutesUnit: "routes",
      b2bSamplesUnit: "valid fare samples (VND, no PII, no commission bias).",
      b2bDownloadJson: "Download JSON",
      b2bDownloadCsv: "Download CSV",
      topRoutesTitle: "Top Observed Routes",
      topRoutesEmptyPrefix: "No route-tagged events yet. Try opening",
      topRoutesEmptyLink: "HAN-SGN Fare Calendar",
      eventsUnit: "events",
      recentEventsTitle: "Recent Event Log (up to 15 events)",
      recentEventsEmpty: "No events recorded yet.",
    },
    alertAction: {
      missingTokenError: "The link is missing a verification token.",
      confirmSuccess: "Your alert has been confirmed and is now active.",
      unsubscribeSuccess: "You have unsubscribed from this alert.",
      genericError: "Unable to process this link.",
      loadingTitle: "Processing…",
      successTitle: "Done",
      errorTitle: "Unable to process",
      loadingMessage: "Please wait a moment.",
      backHomeCta: "Back to home",
    },
    notFound: {
      code: "404",
      title: "Page not found",
      description: "This URL does not exist or has been moved to another location.",
      backHomeCta: "Back to home",
    },
    preferencesPanel: {
      title: "Flight search preferences",
      subtitleSignedIn: "Changes are saved on this device and synced to your account.",
      subtitleGuest: "Guests can still save preferences locally in this browser without signing in.",
      homeAirportLabel: "Default departure airport",
      homeAirports: {
        HAN: "HAN — Hanoi",
        SGN: "SGN — Ho Chi Minh City",
        DAD: "DAD — Da Nang",
        HPH: "HPH — Hai Phong",
      },
      budgetLabel: "Maximum budget (VND)",
      budgetCapPrefix: "Budget cap:",
      budgetReferenceSuffix: "reference",
      currencyLabel: "Reference currency",
      currencyNotePrefix:
        "Base fares are always priced in VND; foreign currencies are shown using fixed reference rates",
      maxStopsLabel: "Maximum stops",
      maxStopsOptions: {
        "0": "Nonstop (0 stops)",
        "1": "Up to 1 stop",
        "2": "Up to 2 stops",
      },
      favoriteRegionsLabel: "Favorite regions",
      regions: {
        domestic: "Domestic",
        asia: "Asia",
        europe: "Europe",
        oceania: "Oceania",
        americas: "Americas",
        middle_east: "Middle East",
        africa: "Africa",
      },
      allowSelfTransferTitle: "Allow self-transfer itineraries",
      allowSelfTransferDescription:
        "Separate-ticket itineraries may cost less, but you bear the risk if you miss a connection.",
      savingButton: "Saving...",
      saveButton: "Save preferences",
      statusSavedSynced: "Preferences saved on this device and synced to your account.",
      statusSavedLocalSyncFailed:
        "Preferences saved on this device (server sync is unavailable right now).",
      statusSavedGuest: "Preferences saved in this browser.",
    },
    dataRightsPanel: {
      title: "Export or delete account data",
      signInPrompt: "Sign in on the Account page to export your data or request account deletion.",
      exportButton: "Download my data",
      exportSuccess: "Data export file generated.",
      exportError: "Unable to export data right now.",
      deleteWarningPrefix: "Account deletion is permanent. Type",
      deleteWarningSuffix: "to confirm.",
      deleteConfirmationAriaLabel: "Confirm account deletion",
      deleteButton: "Permanently delete account",
      deleteSuccess: "Your account and associated data have been deleted.",
      deleteError: "Unable to delete account right now. Your data has not been marked as deleted.",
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
