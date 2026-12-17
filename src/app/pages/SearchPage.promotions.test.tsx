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
import { buildSearchBaggageView } from "../domain/searchBaggageView";
import { saveUserPreferences } from "../lib/preferences";
import {
  enrichSearchEntriesWithPromotions,
  matchSourceCitedPromotionsForDeal,
  SearchPage,
  type SearchPageProps,
} from "./SearchPage";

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

function renderSearchPage(props: SearchPageProps): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/search"] },
      createElement<SearchPageProps>(SearchPage, props),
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

describe("SearchPage source-cited promotion enrichment", () => {
  it("renders eligible source-cited airline and bank promotions and disclaimer in VI locale", () => {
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

    const html = renderSearchPage({
      locale: "vi",
      initialDeals: [dealVn, dealVj],
      promotions: catalog,
      now: ACTIVE_NOW,
    });

    expect(html).toContain('data-testid="search-deal-promo-badge-deal-vn"');
    expect(html).not.toContain('data-testid="search-deal-promo-badge-deal-vj"');

    // Picks highest estimatedSaving (200.000₫ from Techcombank > 150.000₫ from VN)
    expect(html).toContain("Techcombank · TCBVN200");
    expect(html).toContain("-200.000₫");
    expect(html).toContain("Hiệu lực đến");
    expect(html).toContain("Giá vé tối thiểu 1.500.000₫");
    expect(html).toContain("+1 ưu đãi khác");
    expect(html).toContain("Áp dụng cho thẻ tín dụng Techcombank khi đặt vé Vietnam Airlines");
    expect(html).toContain('href="https://techcombank.com/uu-dai-ve-may-bay"');
    expect(html).toContain("Nguồn: Techcombank Official");
    expect(html).toContain('data-testid="search-promo-disclaimer"');
    expect(html).toContain("không làm thay đổi Deal Score hay thứ tự xếp hạng giá vé quan sát");
    expect(html).not.toContain("OLD500");
  });

  it("renders eligible source-cited promotions and disclaimer in EN locale", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const catalog = normalizePromotionCatalog(RAW_PROMOS);
    const dealVn = makeDeal({ id: "deal-vn-en", airlineCode: "VN", price: 1_800_000 });

    const html = renderSearchPage({
      locale: "en",
      initialDeals: [dealVn],
      promotions: catalog,
      now: ACTIVE_NOW,
    });

    expect(html).toContain('data-testid="search-deal-promo-badge-deal-vn-en"');
    expect(html).toContain("Valid until");
    expect(html).toContain("Min fare 1.500.000₫");
    expect(html).toContain("+1 more offers");
    expect(html).toContain("Source: Techcombank Official");
    expect(html).toContain('data-testid="search-promo-disclaimer"');
    expect(html).toContain(
      "Airline and bank offers are subject to provider eligibility terms and do not alter Deal Score or observed-fare ranking.",
    );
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

    const html = renderSearchPage({
      locale: "vi",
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

  it("renders estimated savings and minimum fare in preferredCurrency alongside canonical VND", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const catalog = normalizePromotionCatalog(RAW_PROMOS);
    const deal = makeDeal({ id: "deal-usd", airlineCode: "VN", price: 1_800_000 });
    const expectedSaving = formatCurrencyDisplay(200_000, "USD");
    const expectedMinFare = formatCurrencyDisplay(1_500_000, "USD");

    const html = renderSearchPage({
      locale: "en",
      initialDeals: [deal],
      promotions: catalog,
      now: ACTIVE_NOW,
    });

    expect(html).toContain("-200.000₫");
    expect(expectedSaving.referenceText).toBeTruthy();
    expect(html).toContain(expectedSaving.referenceText!);
    expect(expectedMinFare.referenceText).toBeTruthy();
    expect(html).toContain(expectedMinFare.referenceText!);
    expect(html).toContain('data-testid="search-currency-disclaimer"');
  });

  it("keeps Deal Score and search result ordering strictly independent of promotions", () => {
    const storage = createMemoryStorage();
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
    });
    const lowerRankedWithHugePromo = makeDeal({
      id: "deal-lower-score",
      fromCode: "HAN",
      toCode: "SGN",
      to: "TP.HCM",
      airlineCode: "VN",
      airline: "Vietnam Airlines",
      price: 1_800_000,
      dealScore: 70,
      discount: 20,
      discountPercent: 20,
    });

    const catalog = normalizePromotionCatalog(RAW_PROMOS);
    const baggageEntries = buildSearchBaggageView(
      [higherRankedNoPromo, lowerRankedWithHugePromo],
      { include20kgBaggage: false, sortByEffectiveTotal: false },
    );
    const enriched = enrichSearchEntriesWithPromotions(baggageEntries, catalog, ACTIVE_NOW);

    expect(enriched.map((entry) => entry.deal.id)).toEqual([
      "deal-high-score",
      "deal-lower-score",
    ]);
    expect(enriched[0].deal.dealScore).toBe(95);
    expect(enriched[1].deal.dealScore).toBe(70);
    expect(enriched[0].bestPromotion).toBeNull();
    expect(enriched[1].bestPromotion?.estimatedSaving).toBe(200_000);

    const html = renderSearchPage({
      locale: "vi",
      initialDeals: [higherRankedNoPromo, lowerRankedWithHugePromo],
      promotions: catalog,
      now: ACTIVE_NOW,
    });

    const firstIndex = html.indexOf("Singapore Airlines");
    const secondIndex = html.indexOf("Vietnam Airlines");
    expect(firstIndex).toBeGreaterThan(-1);
    expect(secondIndex).toBeGreaterThan(firstIndex);
  });

  it("renders SearchPage cleanly without promotion badges or disclaimer when using default PROMOTION_CATALOG", () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage });

    const deal = makeDeal({ id: "deal-default-catalog" });
    const html = renderSearchPage({
      locale: "vi",
      initialDeals: [deal],
      promotions: PROMOTION_CATALOG,
      now: ACTIVE_NOW,
    });

    expect(html).not.toContain('data-testid="search-deal-promo-badge-deal-default-catalog"');
    expect(html).not.toContain('data-testid="search-promo-disclaimer"');
  });
});
