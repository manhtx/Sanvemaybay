import { AIRPORTS, cityName } from "../data/airports";
import type { Locale } from "../domain/i18n";

export interface RouteMetadata {
  title: string;
  description: string;
  indexable: boolean;
}

type Entry = { vi: [title: string, description: string]; en: [title: string, description: string]; indexable: boolean };

const PAGES: Record<string, Entry> = {
  "/": {
    vi: ["Farely: biết lúc nào nên mua vé máy bay", "Farely theo dõi giá vé mỗi ngày và cho biết mức giá hôm nay rẻ hay đắt so với 90 ngày qua."],
    en: ["Farely: know when to buy flights", "Farely tracks airfares daily and tells you whether today's price is cheap or expensive against the past 90 days."],
    indexable: true,
  },
  "/explore": {
    vi: ["Khám phá điểm đến theo ngân sách | Farely", "Xem các điểm đến rẻ nhất từ sân bay của bạn trên bản đồ, lọc theo tháng, ngân sách và chuyến cuối tuần."],
    en: ["Explore destinations by budget | Farely", "See the cheapest destinations from your airport on a map, filtered by month, budget and weekend trips."],
    indexable: true,
  },
  "/tet-2027": {
    vi: ["Vé máy bay Tết 2027: so sánh giá theo ngày | Farely", "Giá vé Tết Đinh Mùi 2027 trước, trong và sau cao điểm trên các tuyến nội địa, đã gồm hành lý 20kg."],
    en: ["Tet 2027 flights: compare fares by date | Farely", "Lunar New Year 2027 fares in Vietnam before, during and after the peak, including a 20kg bag."],
    indexable: true,
  },
  "/privacy": {
    vi: ["Quyền riêng tư | Farely", "Farely thu thập dữ liệu gì, dùng vào việc gì và bạn có quyền gì."],
    en: ["Privacy policy | Farely", "What data Farely collects, how it is used, and your rights."],
    indexable: true,
  },
  "/terms": {
    vi: ["Điều khoản sử dụng | Farely", "Điều khoản sử dụng và giới hạn trách nhiệm của Farely."],
    en: ["Terms of service | Farely", "Terms of use and limits of liability for Farely."],
    indexable: true,
  },
  "/photos": {
    vi: ["Nguồn ảnh | Farely", "Tác giả và giấy phép của các ảnh điểm đến."],
    en: ["Photo credits | Farely", "Authors and licences of the destination photos."],
    indexable: false,
  },
  "/watch": {
    vi: ["Theo dõi giá vé | Farely", "Đặt mức giá bạn muốn và xem tin khi giá vé chạm mức đó."],
    en: ["Watchlist | Farely", "Set the price you want and see when a fare reaches it."],
    indexable: false,
  },
  "/auth": {
    vi: ["Tài khoản | Farely", "Đăng nhập và chỉnh sở thích bay."],
    en: ["Account | Farely", "Sign in and edit travel preferences."],
    indexable: false,
  },
  "/metrics": {
    vi: ["Số liệu sản phẩm | Farely", "Trang nội bộ."],
    en: ["Product metrics | Farely", "Internal page."],
    indexable: false,
  },
};

const ALERT: Entry = { vi: ["Cảnh báo giá | Farely", "Xác nhận hoặc huỷ cảnh báo giá."], en: ["Fare alert | Farely", "Confirm or cancel a fare alert."], indexable: false };
const NOT_FOUND: Entry = { vi: ["Không tìm thấy trang | Farely", "Trang này không tồn tại."], en: ["Page not found | Farely", "This page does not exist."], indexable: false };

export function getRouteMetadata(pathname: string, locale: Locale = "vi"): RouteMetadata {
  const pair = pathname.match(/^\/route\/([A-Za-z]{3})-([A-Za-z]{3})$/);
  if (pair) {
    const [from, to] = [pair[1].toUpperCase(), pair[2].toUpperCase()];
    const cities = [cityName(from, locale), cityName(to, locale)];
    return {
      title: locale === "vi" ? `Vé máy bay ${cities[0]} – ${cities[1]}: lịch giá và lúc nên mua | Farely` : `${cities[0]} to ${cities[1]} flights: fare calendar and when to buy | Farely`,
      description:
        locale === "vi"
          ? `Giá vé khứ hồi thấp nhất từ ${cities[0]} đi ${cities[1]} theo ngày, lịch sử giá 90 ngày và nhận định nên mua hay chờ.`
          : `Lowest return fares from ${cities[0]} to ${cities[1]} by day, 90 days of price history and whether to buy or wait.`,
      // Made-up airport codes must not become search results.
      indexable: from in AIRPORTS && to in AIRPORTS && from !== to,
    };
  }
  const entry = Object.hasOwn(PAGES, pathname) ? PAGES[pathname] : pathname.startsWith("/alerts/") ? ALERT : NOT_FOUND;
  const [title, description] = entry[locale === "en" ? "en" : "vi"];
  return { title, description, indexable: entry.indexable };
}
