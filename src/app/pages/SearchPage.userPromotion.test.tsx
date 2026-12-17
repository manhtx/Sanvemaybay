import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import { buildSearchBaggageView } from "../domain/searchBaggageView";
import { saveUserPreferences } from "../lib/preferences";
import {
  enrichSearchEntriesWithPromotions,
  enrichSearchEntriesWithUserPromotion,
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
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

const ACTIVE_NOW = new Date("2026-12-16T10:00:00Z");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SearchPage user-entered promotion calculator (VI/EN)", () => {
  it("renders user promotion panel with explicit assumption badge and no active discount by default", () => {
    const deal = makeDeal({ id: "deal-default" });
    const html = renderSearchPage({
      locale: "vi",
      initialDeals: [deal],
      promotions: [],
      now: ACTIVE_NOW,
    });

    expect(html).toContain('data-testid="user-promotion-panel"');
    expect(html).toContain('data-testid="user-promo-assumption-badge"');
    expect(html).toContain(LOCALE_DICTIONARIES.vi.searchPage.userPromoTitle);
    expect(html).toContain(LOCALE_DICTIONARIES.vi.searchPage.userPromoAssumptionBadge);
    expect(html).not.toContain('data-testid="user-promo-error"');
    expect(html).not.toContain('data-testid="user-promo-disclosure"');
    expect(html).not.toContain('data-testid="search-user-promo-badge-deal-default"');
  });

  it("applies valid fixed VND user promotion in VI locale while keeping Deal Score and base observed fare unmodified", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const deal = makeDeal({
      id: "deal-vn-fixed",
      price: 1_800_000,
      realTotal: 1_800_000,
      dealScore: 84,
    });

    const html = renderSearchPage({
      locale: "vi",
      initialDeals: [deal],
      promotions: [],
      now: ACTIVE_NOW,
      initialUserPromotionDraft: {
        label: "VPBank Mastercard",
        kind: "fixed",
        amountText: "200000",
      },
    });

    expect(html).toContain('data-testid="search-user-promo-badge-deal-vn-fixed"');
    expect(html).toContain(LOCALE_DICTIONARIES.vi.searchPage.userPromoAssumptionBadge);
    expect(html).toContain("VPBank Mastercard");
    expect(html).toContain("-200.000₫");
    expect(html).toContain("1.600.000₫");
    expect(html).toContain('data-testid="user-promo-disclosure"');
    expect(html).toContain(LOCALE_DICTIONARIES.vi.searchPage.userPromoDisclosure);

    // Base observed fare, discount pill, and Deal Score remain unmodified
    expect(html).toContain("1.800.000₫");
    expect(html).toContain("↓ 31.0%");
    expect(deal.dealScore).toBe(84);
  });

  it("applies percent promotion with cap and minimum fare alongside 20kg baggage toggle in EN locale", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const vnDeal = makeDeal({
      id: "deal-vn-en",
      airline: "Vietnam Airlines",
      airlineCode: "VN",
      price: 2_000_000,
      realTotal: 2_000_000,
      dealScore: 86,
    });
    const lowDeal = makeDeal({
      id: "deal-vj-low",
      airline: "Vietjet Air",
      airlineCode: "VJ",
      flightNumber: "VJ121",
      price: 1_100_000,
      realTotal: 1_100_000,
      dealScore: 79,
    });

    const html = renderSearchPage({
      locale: "en",
      initialDeals: [vnDeal, lowDeal],
      initialInclude20kgBaggage: true,
      promotions: [],
      now: ACTIVE_NOW,
      initialUserPromotionDraft: {
        label: "SAVE10",
        kind: "percent",
        amountText: "10",
        maxDiscountText: "150000",
        minimumFareText: "1500000",
      },
    });

    expect(html).toContain(LOCALE_DICTIONARIES.en.searchPage.userPromoTitle);
    expect(html).toContain(LOCALE_DICTIONARIES.en.searchPage.userPromoAssumptionBadge);
    expect(html).toContain('data-testid="search-user-promo-badge-deal-vn-en"');
    expect(html).toContain("-150.000₫");
    expect(html).toContain("1.850.000₫");
    expect(html).toContain(LOCALE_DICTIONARIES.en.searchPage.userPromoAdjustedWith20kgPrefix);
    expect(html).toContain('data-testid="search-user-promo-unmatched-deal-vj-low"');
    expect(html).toContain(LOCALE_DICTIONARIES.en.searchPage.userPromoMinFareUnmatchedLabel);

    // Base observed fares, discount pill, and Deal Scores remain unmodified
    expect(html).toContain("2.000.000₫");
    expect(html).toContain("1.100.000₫");
    expect(html).toContain("↓ 31.0%");
    expect(vnDeal.dealScore).toBe(86);
    expect(lowDeal.dealScore).toBe(79);
  });

  it("shows validation error and does not apply discount when user promotion input is invalid", () => {
    const deal = makeDeal({ id: "deal-invalid-input" });
    const html = renderSearchPage({
      locale: "en",
      initialDeals: [deal],
      promotions: [],
      now: ACTIVE_NOW,
      initialUserPromotionDraft: {
        kind: "percent",
        amountText: "150",
      },
    });

    expect(html).toContain('data-testid="user-promo-error"');
    expect(html).toContain(LOCALE_DICTIONARIES.en.searchPage.userPromoInvalidPrefix);
    expect(html).not.toContain('data-testid="search-user-promo-badge-deal-invalid-input"');
  });

  it("enrichSearchEntriesWithUserPromotion preserves entry order, Deal Score, and observed base fare", () => {
    const first = makeDeal({ id: "first", price: 2_000_000, realTotal: 2_000_000, dealScore: 77 });
    const second = makeDeal({ id: "second", price: 1_500_000, realTotal: 1_500_000, dealScore: 91 });

    const baggageEntries = buildSearchBaggageView([first, second], {
      include20kgBaggage: false,
      sortByEffectiveTotal: false,
    });
    const promoEntries = enrichSearchEntriesWithPromotions(baggageEntries, [], ACTIVE_NOW);
    const enriched = enrichSearchEntriesWithUserPromotion(
      promoEntries,
      { label: "TestCard", kind: "fixed", amount: 250_000 },
      ACTIVE_NOW,
    );

    expect(enriched.map((entry) => entry.deal.id)).toEqual(["first", "second"]);
    expect(enriched[0].deal.price).toBe(2_000_000);
    expect(enriched[0].deal.dealScore).toBe(77);
    expect(enriched[0].userPromotion?.matched).toBe(true);
    expect(enriched[0].userPromotion?.estimatedSavingVnd).toBe(250_000);
    expect(enriched[0].userPromotion?.postPromotionFareVnd).toBe(1_750_000);
    expect(enriched[1].deal.price).toBe(1_500_000);
    expect(enriched[1].deal.dealScore).toBe(91);
    expect(enriched[1].userPromotion?.postPromotionFareVnd).toBe(1_250_000);
  });
});
