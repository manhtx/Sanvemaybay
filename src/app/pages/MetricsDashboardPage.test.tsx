import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import type { ProductEvent } from "../lib/analytics";
import type { ObservedFaresCacheEntry } from "../lib/feedCache";

const analyticsMocks = vi.hoisted(() => ({
  readLocalProductEvents: vi.fn<() => ProductEvent[]>(() => []),
}));

const feedCacheMocks = vi.hoisted(() => ({
  readObservedFaresCache: vi.fn<() => ObservedFaresCacheEntry | undefined>(() => undefined),
}));

vi.mock("../lib/analytics", () => analyticsMocks);
vi.mock("../lib/feedCache", () => feedCacheMocks);

import { MetricsDashboardPage } from "./MetricsDashboardPage";

function createObservedDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "metrics-deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP. Hồ Chí Minh",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_350_000,
    normalPrice: 2_200_000,
    discount: 39,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-12-28",
    returnDate: undefined,
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/sgn.jpg",
    flightNumber: "VN215",
    confidence: 90,
    freshnessMinutes: 45,
    observedAt: new Date().toISOString(),
    linkKind: "live_source",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 30 ngày",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Chuyến bay thẳng ổn định.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 88,
    },
    hiddenCosts: [],
    advertisedTotal: 1_350_000,
    realTotal: 1_350_000,
    tripType: "domestic",
    ...overrides,
  };
}

function renderDashboard(): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/metrics"] },
      createElement(MetricsDashboardPage),
    ),
  );
}

describe("MetricsDashboardPage", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders funnel metrics, qualified savings, Web Vitals summary, and B2B export controls cleanly with empty state", () => {
    analyticsMocks.readLocalProductEvents.mockReturnValue([]);
    feedCacheMocks.readObservedFaresCache.mockReturnValue(undefined);

    const html = renderDashboard();

    expect(html).toContain('data-testid="funnel-steps-grid"');
    expect(html).toContain('data-testid="funnel-step-search"');
    expect(html).toContain('data-testid="decision-metrics-grid"');

    expect(html).toContain('data-testid="qualified-savings-section"');
    expect(html).toContain('data-testid="qualified-savings-rate-badge"');
    expect(html).toContain("Chưa có dữ liệu quan sát");

    expect(html).toContain('data-testid="web-vitals-summary-section"');
    expect(html).toContain('data-testid="web-vitals-overall-status"');
    expect(html).toContain("Chưa đủ dữ liệu (0 mẫu)");

    expect(html).toContain('data-testid="production-health-section"');
    expect(html).toContain('data-testid="route-freshness-empty"');

    expect(html).toContain('data-testid="b2b-intelligence-export-section"');
    expect(html).toContain('data-testid="b2b-export-json-btn"');
    expect(html).toContain('data-testid="b2b-export-csv-btn"');
    expect(html).toContain('data-testid="b2b-export-disclaimer"');
    expect(html).toContain("Tải JSON");
    expect(html).toContain("Tải CSV");
  });

  it("renders populated funnel events, qualified savings, Web Vitals p75, and B2B route intelligence summary", () => {
    const nowIso = new Date().toISOString();
    analyticsMocks.readLocalProductEvents.mockReturnValue([
      {
        eventType: "search",
        metadata: { route: "HAN-SGN", source: "home" },
        createdAt: nowIso,
      },
      {
        eventType: "detail_view",
        entityId: "metrics-deal-1",
        metadata: { route: "HAN-SGN", opportunity_id: "opp-1" },
        createdAt: "2026-12-17T01:00:00.000Z",
      },
      {
        eventType: "booking_click",
        entityId: "metrics-deal-1",
        metadata: { route: "HAN-SGN", opportunity_id: "opp-1" },
        createdAt: "2026-12-17T01:00:25.000Z",
      },
      {
        eventType: "watch_created",
        metadata: { route: "HAN-SGN" },
        createdAt: nowIso,
      },
      {
        eventType: "web_vital",
        metadata: { metric: "LCP", value: 1800 },
        createdAt: nowIso,
      },
      {
        eventType: "web_vital",
        metadata: { metric: "INP", value: 110 },
        createdAt: nowIso,
      },
      {
        eventType: "web_vital",
        metadata: { metric: "CLS", value: 0.04 },
        createdAt: nowIso,
      },
    ]);

    const qualifiedDeal = createObservedDeal({
      id: "qualified-1",
      price: 1_350_000,
      normalPrice: 2_200_000,
      linkKind: "live_source",
      freshnessMinutes: 30,
      confidence: 90,
      observedAt: nowIso,
    });
    const indicativeDeal = createObservedDeal({
      id: "indicative-1",
      fromCode: "SGN",
      toCode: "DAD",
      price: 1_100_000,
      normalPrice: 1_600_000,
      linkKind: "indicative",
      freshnessMinutes: 30,
      confidence: 80,
      observedAt: nowIso,
    });

    feedCacheMocks.readObservedFaresCache.mockReturnValue({
      savedAt: Date.now(),
      fares: [qualifiedDeal, indicativeDeal],
      total: 2,
      status: "healthy",
      latestObservedAt: nowIso,
      feedAgeMinutes: 30,
    });

    const html = renderDashboard();

    expect(html).toContain("Tổng sự kiện ghi nhận trên phiên thiết bị: <strong>7</strong>");
    expect(html).toContain("HAN-SGN");
    expect(html).toContain("50% đạt chuẩn (1/2)");
    expect(html).toContain('data-testid="indicative-excluded-summary"');
    expect(html).toContain("Đạt chuẩn (3 mẫu)");
    expect(html).toContain('data-testid="web-vital-card-lcp"');
    expect(html).toContain('data-testid="web-vital-card-inp"');
    expect(html).toContain('data-testid="web-vital-card-cls"');
    expect(html).toContain('data-testid="route-freshness-list"');
    expect(html).toContain('data-testid="b2b-export-json-btn"');
    expect(html).toContain('data-testid="b2b-export-csv-btn"');
  });
});
