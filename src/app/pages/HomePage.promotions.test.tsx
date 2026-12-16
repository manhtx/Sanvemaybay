import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  normalizePromotionCatalog,
  PROMOTION_CATALOG,
  type RawPromotionCatalogEntry,
} from "../domain/promotionCatalog";
import type { Promotion } from "../domain/promotionMatching";
import { rankPersonalizedFeed } from "../domain/travelFeed";
import { defaultPreferences, saveUserPreferences } from "../lib/preferences";
import {
  enrichHomeDealsWithPromotions,
  HomePage,
  type HomePageProps,
  matchSourceCitedPromotionsForDeal,
} from "./HomePage";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-han-sgn-vn",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP.HCM",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_800_000,
    normalPrice: 2_600_000,
    discount: 31,
    discountPercent: 31,
    historicalDays: 14,
    freshnessMinutes: 15,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-12-28",
    returnDate: "2026-12-31",
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "24h",
    image: "/assets/sgn.jpg",
    flightNumber: "VN215",
    aiInsight: {
      reason: "Thấp hơn trung vị 14 ngày",
      tags: ["direct"],
      risk: "low",
      riskDetails: "Bay thẳng",
      recommendation: "buy_now",
      recommendationNote: "Giá tốt",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 1_800_000,
    realTotal: 1_800_000,
    tripType: "domestic",
    confidence: 0.9,
    dealScore: 84,
    ...overrides,
  };
}

function renderHomePage(props: HomePageProps): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      createElement<HomePageProps>(HomePage, props),
    ),
  );
}

const ACTIVE_NOW = new Date("2026-12-16T10:00:00Z");

const RAW_PROMOS: RawPromotionCatalogEntry[] = [
  {
    id: "promo-vn-bank",
    provider: "Techcombank",
    code: "TCBVN200",
    airlineCodes: ["VN"],
    validFrom: "2026-12-01T00:00:00Z",
    validUntil: "2026-12-31T23:59:59Z",
    departureFrom: "2026-12-15",
    departureUntil: "2027-01-15",
    kind: "fixed",
    amount: 200_000,
    minimumFare: 1_500_000,
    conditions: ["Áp dụng cho thẻ tín dụng Techcombank khi đặt vé Vietnam Airlines"],
    sourceUrl: "https://techcombank.com/uu-dai-ve-may-bay",
    sourceLabel: "Techcombank Official",
  },
  {
    id: "promo-vn-airline",
    provider: "Vietnam Airlines",
    code: "VNDIRECT10",
    originCodes: ["HAN"],
    destinationCodes: ["SGN"],
    airlineCodes: ["VN"],
    validFrom: "2026-12-01T00:00:00Z",
    validUntil: "2026-12-31T23:59:59Z",
    kind: "percent",
    amount: 10,
    maxDiscount: 150_000,
    minimumFare: 0,
    conditions: ["Đặt trực tiếp trên website Vietnam Airlines"],
    sourceUrl: "https://www.vietnamairlines.com/vn/vi/uu-dai",
    sourceLabel: "Vietnam Airlines",
  },
  {
    id: "promo-expired",
    provider: "Expired Bank",
    code: "OLD500",
    validFrom: "2026-10-01T00:00:00Z",
    validUntil: "2026-10-31T23:59:59Z",
    kind: "fixed",
    amount: 500_000,
    minimumFare: 0,
    conditions: ["Đã hết hạn"],
    sourceUrl: "https://example.com/expired",
    sourceLabel: "Example",
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HomePage source-cited promotion enrichment", () => {
  it("displays eligible source-cited airline and bank promotion disclosures alongside DealCard", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const catalog = normalizePromotionCatalog(RAW_PROMOS);
    const dealVn = makeDeal({ id: "deal-vn", airlineCode: "VN", price: 1_800_000 });
    const dealVj = makeDeal({
      id: "deal-vj",
      airline: "Vietjet Air",
      airlineCode: "VJ",
      fromCode: "HAN",
      toCode: "DAD",
      to: "Đà Nẵng",
      price: 1_100_000,
    });

    const html = renderHomePage({
      initialDeals: [dealVn, dealVj],
      promotions: catalog,
      now: ACTIVE_NOW,
    });

    expect(html).toContain('data-testid="home-deal-promo-badge-deal-vn"');
    expect(html).not.toContain('data-testid="home-deal-promo-badge-deal-vj"');

    // Picks highest estimatedSaving (200.000₫ from Techcombank > 150.000₫ from VN)
    expect(html).toContain("Techcombank · TCBVN200");
    expect(html).toContain("-200.000₫");
    expect(html).toContain("Giá vé tối thiểu 1.500.000₫");
    expect(html).toContain("+1 ưu đãi khác");
    expect(html).toContain("Áp dụng cho thẻ tín dụng Techcombank khi đặt vé Vietnam Airlines");
    expect(html).toContain('href="https://techcombank.com/uu-dai-ve-may-bay"');
    expect(html).toContain("Nguồn: Techcombank Official");
    expect(html).not.toContain("OLD500");
  });

  it("filters out promotions that fail isSourceCitedPromotion even when matchPromotions matches them", () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage });

    const deal = makeDeal({ id: "deal-uncited-check" });
    const uncitedHugePromo: Promotion = {
      id: "uncited-huge",
      provider: "Unverified Promo",
      code: "FAKE900",
      validFrom: "2026-12-01T00:00:00Z",
      validUntil: "2026-12-31T23:59:59Z",
      kind: "fixed",
      amount: 900_000,
      minimumFare: 0,
      conditions: ["No source url"],
    };
    const citedPromo = normalizePromotionCatalog(RAW_PROMOS)[1]; // 150.000₫

    const matches = matchSourceCitedPromotionsForDeal(
      deal,
      [uncitedHugePromo, citedPromo],
      ACTIVE_NOW,
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].promotion.id).toBe("promo-vn-airline");

    const html = renderHomePage({
      initialDeals: [deal],
      promotions: [uncitedHugePromo, citedPromo],
      now: ACTIVE_NOW,
    });

    expect(html).not.toContain("FAKE900");
    expect(html).not.toContain("Unverified Promo");
    expect(html).toContain("Vietnam Airlines · VNDIRECT10");
    expect(html).toContain("-150.000₫");
    expect(html).toContain("Không yêu cầu giá tối thiểu");
    expect(html).toContain('href="https://www.vietnamairlines.com/vn/vi/uu-dai"');
  });

  it("keeps Deal Score and rankPersonalizedFeed ordering strictly independent of promotions", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ ...defaultPreferences, homeAirport: "HAN" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const higherRankedNoPromo = makeDeal({
      id: "deal-high-score",
      fromCode: "HAN",
      toCode: "SIN",
      to: "Singapore",
      airlineCode: "SQ",
      airline: "Singapore Airlines",
      price: 2_500_000,
      dealScore: 95,
      discount: 35,
      discountPercent: 35,
      region: "asia",
      tripType: "international",
    });
    const lowerRankedWithPromo = makeDeal({
      id: "deal-low-score",
      fromCode: "HAN",
      toCode: "SGN",
      airlineCode: "VN",
      price: 2_200_000,
      dealScore: 60,
      discount: 20,
      discountPercent: 20,
    });

    const hugePromoForLowScore = normalizePromotionCatalog([
      {
        id: "huge-sq-excluded",
        provider: "Partner Bank",
        code: "BIG800",
        airlineCodes: ["VN"],
        validFrom: "2026-12-01T00:00:00Z",
        validUntil: "2026-12-31T23:59:59Z",
        kind: "fixed",
        amount: 800_000,
        minimumFare: 0,
        conditions: ["Áp dụng cho VN"],
        sourceUrl: "https://partnerbank.vn/promo",
        sourceLabel: "Partner Bank",
      },
    ]);

    const expectedOrder = rankPersonalizedFeed(
      [lowerRankedWithPromo, higherRankedNoPromo],
      { ...defaultPreferences, homeAirport: "HAN" },
    );
    expect(expectedOrder.map((d) => d.id)).toEqual(["deal-high-score", "deal-low-score"]);

    const enriched = enrichHomeDealsWithPromotions(
      expectedOrder,
      hugePromoForLowScore,
      ACTIVE_NOW,
    );
    expect(enriched.map((entry) => entry.deal.id)).toEqual(["deal-high-score", "deal-low-score"]);
    expect(higherRankedNoPromo.dealScore).toBe(95);
    expect(lowerRankedWithPromo.dealScore).toBe(60);
    expect(lowerRankedWithPromo.price).toBe(2_200_000);

    const html = renderHomePage({
      initialDeals: [lowerRankedWithPromo, higherRankedNoPromo],
      promotions: hugePromoForLowScore,
      now: ACTIVE_NOW,
    });

    const highIndex = html.indexOf("Singapore");
    const lowIndex = html.indexOf("TP.HCM");
    expect(highIndex).toBeGreaterThan(-1);
    expect(lowIndex).toBeGreaterThan(highIndex);
    expect(html).toContain('data-testid="home-deal-promo-badge-deal-low-score"');
    expect(html).not.toContain('data-testid="home-deal-promo-badge-deal-high-score"');
  });

  it("renders DealCard cleanly without promotion badges when using empty default PROMOTION_CATALOG", () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage });

    const deal = makeDeal({ id: "deal-default-catalog" });
    const html = renderHomePage({
      initialDeals: [deal],
      promotions: PROMOTION_CATALOG,
      now: ACTIVE_NOW,
    });

    expect(html).toContain("TP.HCM");
    expect(html).not.toContain('data-testid="home-deal-promo-badge-');
  });

  it("renders non-VND reference conversion in promotion savings when preferredCurrency is USD", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const catalog = normalizePromotionCatalog(RAW_PROMOS);
    const deal = makeDeal({ id: "deal-usd-promo", airlineCode: "VN", price: 1_800_000 });
    const expectedSaving = formatCurrencyDisplay(200_000, "USD");

    const html = renderHomePage({
      initialDeals: [deal],
      promotions: catalog,
      now: ACTIVE_NOW,
    });

    expect(html).toContain(expectedSaving.vndFormatted);
    expect(html).toContain(expectedSaving.referenceText!);
  });
});
