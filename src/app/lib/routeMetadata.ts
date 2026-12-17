import { DEFAULT_LOCALE, normalizeLocale, type Locale } from "../domain/i18n";

export interface RouteMetadata {
  title: string;
  description: string;
  indexable: boolean;
}

const DEFAULT_METADATA: Record<Locale, RouteMetadata> = {
  vi: Object.freeze({
    title: "Farely — Nền tảng săn cơ hội vé máy bay",
    description: "Theo dõi giá vé máy bay, so sánh với lịch sử thị trường và nhận thông báo khi có mức giá tốt bất thường.",
    indexable: true,
  }),
  en: Object.freeze({
    title: "Farely — Flight Deal Intelligence Platform",
    description: "Track airfares, compare against historical market baselines, and get alerted when unusually good fares appear.",
    indexable: true,
  }),
};

const DEAL_DETAIL_METADATA: Record<Locale, RouteMetadata> = {
  vi: Object.freeze({
    title: "Chi tiết deal vé máy bay | Farely",
    description: "Chi tiết giá, mức tham chiếu, độ tin cậy và lịch sử quan sát của deal vé máy bay.",
    indexable: true,
  }),
  en: Object.freeze({
    title: "Flight Deal Details | Farely",
    description: "Fare breakdown, historical baseline, confidence level, and observation history for this flight deal.",
    indexable: true,
  }),
};

const ROUTE_CALENDAR_METADATA: Record<Locale, RouteMetadata> = {
  vi: Object.freeze({
    title: "Lịch giá vé rẻ 90 ngày theo tuyến | Farely",
    description: "Heatmap lịch giá vé máy bay thấp nhất đã quan sát trong 90 ngày tới kèm độ tươi dữ liệu.",
    indexable: true,
  }),
  en: Object.freeze({
    title: "90-Day Route Fare Calendar | Farely",
    description: "Heatmap of the lowest observed airfares over the next 90 days with data freshness indicators.",
    indexable: true,
  }),
};

const AUTH_ALERT_METADATA: Record<Locale, RouteMetadata> = {
  vi: Object.freeze({
    title: "Tài khoản và cảnh báo | Farely",
    description: DEFAULT_METADATA.vi.description,
    indexable: false,
  }),
  en: Object.freeze({
    title: "Account & Alerts | Farely",
    description: DEFAULT_METADATA.en.description,
    indexable: false,
  }),
};

const NOT_FOUND_METADATA: Record<Locale, RouteMetadata> = {
  vi: Object.freeze({
    title: "Không tìm thấy trang | Farely",
    description: DEFAULT_METADATA.vi.description,
    indexable: false,
  }),
  en: Object.freeze({
    title: "Page Not Found | Farely",
    description: DEFAULT_METADATA.en.description,
    indexable: false,
  }),
};

const ROUTE_METADATA: Record<Locale, Record<string, RouteMetadata>> = {
  vi: {
    "/": DEFAULT_METADATA.vi,
    "/deals": Object.freeze({
      title: "Cơ hội vé máy bay giá tốt | Farely",
      description: "Xem các mức giá vé máy bay đang giảm mạnh, xếp hạng theo mức tiết kiệm và độ tin cậy dữ liệu.",
      indexable: true,
    }),
    "/historical-deals": Object.freeze({
      title: "Lịch sử biến động giá | Farely",
      description: "Tra cứu các quan sát giá trong quá khứ và trạng thái xác minh của từng tuyến bay.",
      indexable: true,
    }),
    "/explore": Object.freeze({
      title: "Khám phá điểm đến | Farely",
      description: "Khám phá điểm đến và các tuyến bay đang được Farely theo dõi.",
      indexable: true,
    }),
    "/calendar": Object.freeze({
      title: "Lịch săn vé theo tháng & dịp lễ Việt Nam | Farely",
      description: "Tổng hợp lịch giá vé máy bay theo tháng, điểm đến và các kỳ nghỉ lễ lớn tại Việt Nam kèm độ tươi dữ liệu.",
      indexable: true,
    }),
    "/search": Object.freeze({
      title: "Tìm vé máy bay thông minh | Farely",
      description: "Tìm mức giá được quan sát trên các tuyến bay hiện được hệ thống hỗ trợ.",
      indexable: true,
    }),
    "/alerts": Object.freeze({
      title: "Cài báo giá tự động | Farely",
      description: "Đăng ký nhận cảnh báo khi tuyến bay bạn quan tâm xuất hiện mức giá đáng chú ý.",
      indexable: true,
    }),
    "/saved": Object.freeze({
      title: "Deal đã lưu | Farely",
      description: "Xem lại các deal vé máy bay bạn đã lưu trên thiết bị này.",
      indexable: false,
    }),
    "/advisor": Object.freeze({
      title: "Cố vấn hành trình | Farely",
      description: "Đánh giá phương án chuyến bay dựa trên giá, thời lượng, số điểm dừng và chi phí phát sinh.",
      indexable: true,
    }),
    "/privacy": Object.freeze({
      title: "Chính sách quyền riêng tư | Farely",
      description: "Thông tin về dữ liệu Farely thu thập, mục đích sử dụng và quyền của người dùng.",
      indexable: true,
    }),
    "/terms": Object.freeze({
      title: "Điều khoản sử dụng | Farely",
      description: "Điều khoản sử dụng và giới hạn trách nhiệm của Farely.",
      indexable: true,
    }),
    "/tet-2027": Object.freeze({
      title: "Vé máy bay Tết 2027 — Lịch giá chiều về quê & ra lại | Farely",
      description: "Theo dõi giá vé máy bay Tết Đinh Mùi 2027 các tuyến nội địa kèm tổng chi phí hành lý 20kg.",
      indexable: true,
    }),
    "/watch": Object.freeze({
      title: "Cảnh báo giá vé máy bay | Farely",
      description: "Theo dõi và nhận thông báo qua Email hoặc Telegram khi giá vé giảm dưới ngưỡng bạn đặt.",
      indexable: false,
    }),
    "/metrics": Object.freeze({
      title: "Bảng đo lường chuyển đổi sản phẩm | Farely",
      description: "Số đo funnel tìm kiếm, xem chi tiết, bấm đặt vé và tạo cảnh báo giá.",
      indexable: false,
    }),
  },
  en: {
    "/": DEFAULT_METADATA.en,
    "/deals": Object.freeze({
      title: "Flight Deals & Fare Drops | Farely",
      description: "Browse notable airfare drops ranked by savings and data confidence.",
      indexable: true,
    }),
    "/historical-deals": Object.freeze({
      title: "Historical Fare Observations | Farely",
      description: "Look up past fare observations and verification status by route.",
      indexable: true,
    }),
    "/explore": Object.freeze({
      title: "Explore Destinations | Farely",
      description: "Explore destinations and flight routes currently tracked by Farely.",
      indexable: true,
    }),
    "/calendar": Object.freeze({
      title: "Monthly & Vietnam Holiday Fare Calendar | Farely",
      description: "Explore observed airfares by month, destination, and major Vietnam holiday windows with data freshness indicators.",
      indexable: true,
    }),
    "/search": Object.freeze({
      title: "Smart Flight Search | Farely",
      description: "Search observed airfares across currently supported flight routes.",
      indexable: true,
    }),
    "/alerts": Object.freeze({
      title: "Automated Fare Alerts | Farely",
      description: "Set up alerts when your target routes drop to notable fare levels.",
      indexable: true,
    }),
    "/saved": Object.freeze({
      title: "Saved Deals | Farely",
      description: "Review flight deals you have saved on this device.",
      indexable: false,
    }),
    "/advisor": Object.freeze({
      title: "Itinerary Advisor | Farely",
      description: "Evaluate flight options by fare, duration, stops, and hidden costs.",
      indexable: true,
    }),
    "/privacy": Object.freeze({
      title: "Privacy Policy | Farely",
      description: "Details on what data Farely collects, how it is used, and your rights.",
      indexable: true,
    }),
    "/terms": Object.freeze({
      title: "Terms of Service | Farely",
      description: "Terms of use and limitations of liability for Farely.",
      indexable: true,
    }),
    "/tet-2027": Object.freeze({
      title: "Tet 2027 Flights — Homebound & Return Fare Calendar | Farely",
      description: "Track Tet 2027 domestic airfares in Vietnam including 20kg checked baggage totals.",
      indexable: true,
    }),
    "/watch": Object.freeze({
      title: "Flight Price Watch | Farely",
      description: "Track routes and receive Email or Telegram notifications when fares drop below your target.",
      indexable: false,
    }),
    "/metrics": Object.freeze({
      title: "Product Conversion Metrics | Farely",
      description: "Funnel metrics for search, deal views, booking clicks, and price alerts.",
      indexable: false,
    }),
  },
};

const DEAL_PATH_REGEX = /^\/deals?\/[^/]+$/;
const ROUTE_CALENDAR_PATH_REGEX = /^\/route\/[A-Za-z]{3}-[A-Za-z]{3}$/;
const ROUTE_CACHE: Record<Locale, Map<string, RouteMetadata>> = {
  vi: new Map<string, RouteMetadata>(),
  en: new Map<string, RouteMetadata>(),
};

function resolveLocale(locale?: Locale): Locale {
  if (locale === undefined || locale === "vi") return "vi";
  if (locale === "en") return "en";
  return normalizeLocale(locale, DEFAULT_LOCALE);
}

/**
 * Return route metadata for a pathname in the requested locale (defaulting to Vietnamese).
 */
export function getRouteMetadata(pathname: string, locale?: Locale): RouteMetadata {
  const resolvedLocale = resolveLocale(locale);
  const cache = ROUTE_CACHE[resolvedLocale];
  const cached = cache.get(pathname);
  if (cached !== undefined) return cached;

  let meta: RouteMetadata;
  if (DEAL_PATH_REGEX.test(pathname)) {
    meta = DEAL_DETAIL_METADATA[resolvedLocale];
  } else if (ROUTE_CALENDAR_PATH_REGEX.test(pathname) || pathname === "/route") {
    meta = ROUTE_CALENDAR_METADATA[resolvedLocale];
  } else if (pathname === "/auth" || pathname.startsWith("/alerts/")) {
    meta = AUTH_ALERT_METADATA[resolvedLocale];
  } else {
    meta = ROUTE_METADATA[resolvedLocale][pathname] ?? NOT_FOUND_METADATA[resolvedLocale];
  }

  if (cache.size < 500) {
    cache.set(pathname, meta);
  }
  return meta;
}
