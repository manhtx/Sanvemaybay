import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import type { ProductEvent } from "../lib/analytics";
import type { ObservedFaresCacheEntry } from "../lib/feedCache";
import { saveUserPreferences } from "../lib/preferences";

const analyticsMocks = vi.hoisted(() => ({
  readLocalProductEvents: vi.fn<() => ProductEvent[]>(() => []),
}));

const feedCacheMocks = vi.hoisted(() => ({
  readObservedFaresCache: vi.fn<() => ObservedFaresCacheEntry | undefined>(() => undefined),
}));

vi.mock("../lib/analytics", () => analyticsMocks);
vi.mock("../lib/feedCache", () => feedCacheMocks);

import {
  MetricsDashboardPage,
  type MetricsDashboardPageProps,
} from "./MetricsDashboardPage";

function createObservedDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "metrics-i18n-deal-1",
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

function renderDashboard(props: MetricsDashboardPageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/metrics"] },
      createElement<MetricsDashboardPageProps>(MetricsDashboardPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<");
}

function stubBrowserStorage(
  locale: Locale,
  preferredCurrency: "VND" | "USD" | "SGD" = "VND",
) {
  const store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  persistLocale(locale, storage);
  saveUserPreferences({ preferredCurrency, budget: 10_000_000 }, storage);
  vi.stubGlobal("window", { localStorage: storage });
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
}

function setupPopulatedData() {
  const nowIso = new Date().toISOString();
  analyticsMocks.readLocalProductEvents.mockReturnValue([
    {
      eventType: "search",
      metadata: { route: "HAN-SGN", source: "home" },
      createdAt: nowIso,
    },
    {
      eventType: "detail_view",
      entityId: "metrics-i18n-deal-1",
      metadata: { route: "HAN-SGN", opportunity_id: "opp-1" },
      createdAt: "2026-12-17T01:00:00.000Z",
    },
    {
      eventType: "booking_click",
      entityId: "metrics-i18n-deal-1",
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
}

describe("MetricsDashboardPage bilingual vi/en localization and currency display", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("defines symmetric vi and en metricsDashboard dictionary entries", () => {
    const viDict = LOCALE_DICTIONARIES.vi.metricsDashboard;
    const enDict = LOCALE_DICTIONARIES.en.metricsDashboard;

    expect(Object.keys(viDict).sort()).toEqual(Object.keys(enDict).sort());
    expect(Object.keys(viDict.funnelSteps).sort()).toEqual(
      Object.keys(enDict.funnelSteps).sort(),
    );
    expect(Object.keys(viDict.webVitalStatus).sort()).toEqual(
      Object.keys(enDict.webVitalStatus).sort(),
    );
    expect(Object.keys(viDict.healthStatus).sort()).toEqual(
      Object.keys(enDict.healthStatus).sort(),
    );
    expect(Object.keys(viDict.capabilityLabels).sort()).toEqual(
      Object.keys(enDict.capabilityLabels).sort(),
    );
  });

  it("renders Vietnamese headings, status badges, capability labels, Web Vitals, Qualified Savings, and B2B controls when locale is vi", () => {
    stubBrowserStorage("vi", "VND");
    setupPopulatedData();

    const html = renderDashboard();
    const viDict = LOCALE_DICTIONARIES.vi.metricsDashboard;

    expect(html).toContain(viDict.heroBadge);
    expect(html).toContain(viDict.title);
    expect(html).toContain(viDict.refreshCta);
    expect(html).toContain(viDict.funnelSteps.search.label);
    expect(html).toContain(viDict.decisionMedianTitle);
    expect(html).toContain(viDict.qualifiedSavingsTitle);
    expect(html).toContain("50% đạt chuẩn (1/2)");
    expect(html).toContain(viDict.webVitalsTitle);
    expect(html).toContain("Đạt chuẩn (3 mẫu)");
    expect(html).toContain(viDict.productionHealthTitle);
    for (const label of Object.values(viDict.capabilityLabels)) {
      expect(html).toContain(label);
    }
    expect(html).toContain(viDict.b2bExportTitle);
    expect(html).toContain(viDict.b2bDownloadJson);
    expect(html).toContain(viDict.b2bDownloadCsv);
    expect(html).not.toContain('data-testid="metrics-currency-disclaimer"');
  });

  it("renders English headings, status badges, capability labels, Web Vitals, Qualified Savings, and B2B controls when locale is en", () => {
    stubBrowserStorage("en", "VND");
    setupPopulatedData();

    const html = renderDashboard();
    const enDict = LOCALE_DICTIONARIES.en.metricsDashboard;

    expect(html).toContain(enDict.heroBadge);
    expect(html).toContain(enDict.title);
    expect(html).toContain(enDict.refreshCta);
    expect(html).toContain(enDict.funnelSteps.search.label);
    expect(html).toContain(enDict.funnelSteps.alert_create.label);
    expect(html).toContain(enDict.decisionMedianTitle);
    expect(html).toContain(enDict.decisionAverageTitle);
    expect(html).toContain(enDict.decisionSamplesTitle);
    expect(html).toContain(enDict.qualifiedSavingsTitle);
    expect(html).toContain("50% qualified (1/2)");
    expect(html).toContain(enDict.webVitalsTitle);
    expect(html).toContain("Passing (3 samples)");
    expect(html).toContain(enDict.productionHealthTitle);
    for (const label of Object.values(enDict.capabilityLabels)) {
      expect(html).toContain(label);
    }
    expect(html).toContain(enDict.b2bExportTitle);
    expect(html).toContain(enDict.b2bDownloadJson);
    expect(html).toContain(enDict.b2bDownloadCsv);
    expect(html).toContain(enDict.topRoutesTitle);
    expect(html).toContain(enDict.recentEventsTitle);
  });

  it("renders English empty states when locale is en and no events or fares are present", () => {
    analyticsMocks.readLocalProductEvents.mockReturnValue([]);
    feedCacheMocks.readObservedFaresCache.mockReturnValue(undefined);

    const html = renderDashboard({ locale: "en" });
    const enDict = LOCALE_DICTIONARIES.en.metricsDashboard;

    expect(html).toContain(enDict.noObservedData);
    expect(html).toContain("Insufficient data (0 samples)");
    expect(html).toContain(enDict.routeFreshnessEmpty);
    expect(html).toContain(enDict.recentEventsEmpty);
    expect(html).toContain(enDict.topRoutesEmptyLink);
  });

  it("renders canonical VND plus reference conversion and REFERENCE_RATE_DISCLAIMER when preferredCurrency is USD or SGD", () => {
    setupPopulatedData();

    for (const currency of ["USD", "SGD"] as const) {
      stubBrowserStorage("en", currency);
      const html = renderDashboard({ locale: "en" });

      const qualifiedDisplay = formatCurrencyDisplay(850_000, currency);
      const indicativeDisplay = formatCurrencyDisplay(500_000, currency);

      expect(html).toContain(qualifiedDisplay.vndFormatted);
      expect(qualifiedDisplay.referenceText).toBeTruthy();
      expect(html).toContain(qualifiedDisplay.referenceText!);
      expect(indicativeDisplay.referenceText).toBeTruthy();
      expect(html).toContain(indicativeDisplay.referenceText!);
      expect(html).toContain('data-testid="qualified-savings-total-reference"');
      expect(html).toContain('data-testid="qualified-savings-median-reference"');
      expect(html).toContain('data-testid="metrics-currency-disclaimer"');
      expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
    }
  });
});
