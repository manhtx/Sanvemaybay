import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import type { UserPreferences } from "../lib/preferences";
import { normalizePromotionCatalog } from "./promotionCatalog";
import { buildDealsCatalogView } from "./dealsCatalogView";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Tokyo",
    toCode: "NRT",
    country: "Nhật Bản",
    region: "asia",
    price: 5_200_000,
    normalPrice: 8_000_000,
    discount: 35,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-08-15",
    duration: "5h 30m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2h",
    image: "/destinations/NRT.webp",
    flightNumber: "VN310",
    aiInsight: {
      reason: "Giá thấp hơn trung vị 90 ngày.",
      tags: ["direct"],
      risk: "low",
      riskDetails: "Chặng bay thẳng.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 5_200_000,
    realTotal: 5_200_000,
    tripType: "international",
    confidence: 0.85,
    dealScore: 80,
    ...overrides,
  };
}

const sampleCatalog = normalizePromotionCatalog([
  {
    id: "promo-vn-bank",
    provider: "Techcombank",
    code: "TCB500",
    airlineCodes: ["VN"],
    validFrom: "2026-07-01T00:00:00Z",
    validUntil: "2026-09-30T23:59:59Z",
    kind: "fixed",
    amount: 500_000,
    minimumFare: 4_000_000,
    conditions: ["Áp dụng cho thẻ tín dụng Techcombank.", "Không cộng dồn ưu đãi khác."],
    sourceUrl: "https://techcombank.com/khuyen-mai/ve-may-bay",
    sourceLabel: "Techcombank Official",
  },
  {
    id: "promo-small",
    provider: "Vietjet Air",
    code: "VJ100",
    validFrom: "2026-07-01T00:00:00Z",
    validUntil: "2026-09-30T23:59:59Z",
    kind: "fixed",
    amount: 100_000,
    minimumFare: 0,
    conditions: ["Áp dụng mọi tuyến trong thời gian khuyến mãi."],
    sourceUrl: "https://vietjetair.com/uu-dai",
    sourceLabel: "Vietjet Air",
  },
]);

describe("buildDealsCatalogView", () => {
  it("returns empty array for empty deals input", () => {
    expect(buildDealsCatalogView([])).toEqual([]);
  });

  it("integrates with default PROMOTION_CATALOG without mutating input deals", () => {
    const deal = makeDeal({ id: "frozen-deal" });
    const frozenDeals = Object.freeze([Object.freeze(deal)]);

    const result = buildDealsCatalogView(frozenDeals);

    expect(result).toHaveLength(1);
    expect(result[0].deal).toBe(deal);
    expect(result[0].deal.dealScore).toBe(80);
    expect(result[0].deal.price).toBe(5_200_000);
    expect(Array.isArray(result[0].matchedPromotions)).toBe(true);
  });

  it("attaches active promotions with explicit validity and minimum-fare disclosures", () => {
    const activeNow = new Date("2026-08-01T12:00:00Z");
    const deal = makeDeal({ id: "vn-eligible", airlineCode: "VN", price: 5_200_000 });

    const [entry] = buildDealsCatalogView([deal], {
      promotions: sampleCatalog,
      now: activeNow,
    });

    expect(entry.matchedPromotions).toHaveLength(2);
    expect(entry.bestPromotion?.id).toBe("promo-vn-bank");
    expect(entry.bestEstimatedSaving).toBe(500_000);
    expect(entry.bestPromotion).toMatchObject({
      provider: "Techcombank",
      code: "TCB500",
      validFrom: "2026-07-01T00:00:00Z",
      validUntil: "2026-09-30T23:59:59Z",
      minimumFare: 4_000_000,
      sourceUrl: "https://techcombank.com/khuyen-mai/ve-may-bay",
      sourceLabel: "Techcombank Official",
    });
    // Does not alter Deal Score or observed price facts
    expect(entry.deal.dealScore).toBe(80);
    expect(entry.deal.aiInsight.savingScore).toBe(80);
    expect(entry.deal.price).toBe(5_200_000);
    expect(entry.deal.realTotal).toBe(5_200_000);
  });

  it("respects minimumFare and validity windows when matching promotions", () => {
    const activeNow = new Date("2026-08-01T12:00:00Z");
    const expiredNow = new Date("2026-10-15T00:00:00Z");
    const cheapVnDeal = makeDeal({ id: "vn-below-min", airlineCode: "VN", price: 3_000_000 });

    const [belowMinEntry] = buildDealsCatalogView([cheapVnDeal], {
      promotions: sampleCatalog,
      now: activeNow,
    });
    expect(belowMinEntry.matchedPromotions.map((p) => p.id)).toEqual(["promo-small"]);
    expect(belowMinEntry.bestPromotion?.minimumFare).toBe(0);

    const [expiredEntry] = buildDealsCatalogView([cheapVnDeal], {
      promotions: sampleCatalog,
      now: expiredNow,
    });
    expect(expiredEntry.matchedPromotions).toEqual([]);
    expect(expiredEntry.bestPromotion).toBeNull();
    expect(expiredEntry.bestEstimatedSaving).toBe(0);
  });

  it("ranks deals via rankPersonalizedFeed when sort is personalized without biasing Deal Score", () => {
    const activeNow = new Date("2026-08-01T12:00:00Z");
    const nonPreferred = makeDeal({
      id: "non-preferred",
      fromCode: "SGN",
      toCode: "CDG",
      region: "europe",
      airlineCode: "VN",
      price: 18_000_000,
      stops: 1,
      dealScore: 84,
      aiInsight: {
        reason: "Giá tốt.",
        tags: [],
        risk: "low",
        riskDetails: "",
        recommendation: "buy_now",
        recommendationNote: "",
        savingScore: 84,
      },
    });
    const preferred = makeDeal({
      id: "preferred",
      fromCode: "HAN",
      toCode: "BKK",
      region: "asia",
      airlineCode: "VJ",
      price: 2_800_000,
      stops: 0,
      dealScore: 80,
      aiInsight: {
        reason: "Bay thẳng đúng ngân sách.",
        tags: [],
        risk: "low",
        riskDetails: "",
        recommendation: "buy_now",
        recommendationNote: "",
        savingScore: 80,
      },
    });

    const preferences: UserPreferences = {
      homeAirport: "HAN",
      budget: 5_000_000,
      favoriteRegions: ["asia"],
      maxStops: 0,
      preferredAirlines: ["VJ"],
      cabinClass: "ECONOMY",
      allowSelfTransfer: false,
    };

    const result = buildDealsCatalogView([nonPreferred, preferred], {
      sort: "personalized",
      preferences,
      promotions: sampleCatalog,
      now: activeNow,
    });

    expect(result.map((entry) => entry.deal.id)).toEqual(["preferred", "non-preferred"]);
    // Deal Scores remain untouched
    expect(result[0].deal.dealScore).toBe(80);
    expect(result[1].deal.dealScore).toBe(84);
  });
});
