import { ProductEvent } from "../lib/analytics";

export interface FunnelStepMetric {
  stepKey: "search" | "view" | "booking_click" | "alert_create";
  labelVi: string;
  descriptionVi: string;
  count: number;
  conversionFromTopPercent: number | null;
  conversionFromPrevPercent: number | null;
}

export interface FunnelDashboardSummary {
  totalEvents: number;
  steps: FunnelStepMetric[];
  topRoutes: Array<{ route: string; count: number }>;
  recentEvents: ProductEvent[];
}

export function computeFunnelMetrics(events: ProductEvent[]): FunnelDashboardSummary {
  let searchCount = 0;
  let viewCount = 0;
  let bookingClickCount = 0;
  let alertCreateCount = 0;
  const routeCounts = new Map<string, number>();

  for (const ev of events) {
    const route = typeof ev.metadata?.route === "string" ? ev.metadata.route : null;
    if (route) {
      routeCounts.set(route, (routeCounts.get(route) ?? 0) + 1);
    }

    switch (ev.eventType) {
      case "search":
        searchCount += 1;
        break;
      case "detail_view":
      case "opportunity_open":
        viewCount += 1;
        break;
      case "booking_click":
      case "verify_click":
        bookingClickCount += 1;
        break;
      case "alert_created":
      case "watch_created":
        alertCreateCount += 1;
        break;
      default:
        break;
    }
  }

  const pct = (num: number, den: number): number | null =>
    den > 0 ? Math.round((num / den) * 1000) / 10 : null;

  const topBase = Math.max(searchCount, viewCount);

  const steps: FunnelStepMetric[] = [
    {
      stepKey: "search",
      labelVi: "1. Tìm & lọc chuyến bay",
      descriptionVi: "Lượt tìm tuyến, lọc ngày/ngân sách trên Search, Lịch giá & Khám phá",
      count: searchCount,
      conversionFromTopPercent: searchCount > 0 ? 100 : null,
      conversionFromPrevPercent: null,
    },
    {
      stepKey: "view",
      labelVi: "2. Xem chi tiết vé",
      descriptionVi: "Lượt mở trang chi tiết chuyến bay & bóc tách tổng chi phí thật",
      count: viewCount,
      conversionFromTopPercent: pct(viewCount, topBase),
      conversionFromPrevPercent: pct(viewCount, searchCount),
    },
    {
      stepKey: "booking_click",
      labelVi: "3. Bấm đặt vé / đối chiếu giá",
      descriptionVi: "Lượt bấm sang đối tác đặt vé hoặc Google Flights",
      count: bookingClickCount,
      conversionFromTopPercent: pct(bookingClickCount, topBase),
      conversionFromPrevPercent: pct(bookingClickCount, viewCount),
    },
    {
      stepKey: "alert_create",
      labelVi: "4. Tạo cảnh báo giá",
      descriptionVi: "Lượt đặt cảnh báo 'Giá dưới X ₫' qua Email / Telegram",
      count: alertCreateCount,
      conversionFromTopPercent: pct(alertCreateCount, topBase),
      conversionFromPrevPercent: pct(alertCreateCount, viewCount),
    },
  ];

  const topRoutes = [...routeCounts.entries()]
    .map(([route, count]) => ({ route, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const recentEvents = [...events].reverse().slice(0, 15);

  return {
    totalEvents: events.length,
    steps,
    topRoutes,
    recentEvents,
  };
}
