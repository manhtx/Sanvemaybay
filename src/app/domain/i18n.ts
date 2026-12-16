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
