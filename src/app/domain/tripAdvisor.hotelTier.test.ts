import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { estimateHotelIntelligence } from "./hotelIntelligence";
import { LOCALE_DICTIONARIES } from "./i18n";
import { buildTripAdvice } from "./tripAdvisor";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-tier-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 2_200_000,
    normalPrice: 3_600_000,
    discount: 39,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-10-10", // October -> shoulder season (multiplier 1.0)
    returnDate: "2026-10-14",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/bkk.jpg",
    flightNumber: "VN611",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 30 ngày",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Chuyến bay thẳng ổn định.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 2_200_000,
    realTotal: 2_200_000,
    tripType: "international",
    freshnessMinutes: 30,
    linkKind: "live_source",
    ...overrides,
  };
}

describe("buildTripAdvice hotelTier integration", () => {
  it("preserves default behavior when hotelTier is omitted", () => {
    const deal = makeDeal();

    const legacyDefault = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
    });
    const legacyWithTierIgnored = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      hotelTier: "four_star",
    });

    expect(legacyWithTierIgnored).toEqual(legacyDefault);

    const refDefault = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      useDestinationReferences: true,
    });
    expect(refDefault).toHaveLength(1);
    expect(refDefault[0].tripBudget.lodgingTotalVnd).toBe(3 * 1_100_000);
    expect(
      refDefault[0].tripBudget.items.find((item) => item.category === "lodging")?.epistemic,
    ).toBe("ASSUMED_REFERENCE");
  });

  it("adjusts accommodation cost across budget, three_star, and four_star when useDestinationReferences is enabled", () => {
    const deal = makeDeal({
      to: "Bangkok",
      toCode: "BKK",
      departDate: "2026-10-10",
    });

    const hotelIntel = estimateHotelIntelligence({
      destinationCode: "BKK",
      isDomestic: false,
      nights: 3,
      travelers: 1,
      departDate: "2026-10-10",
    });

    const budgetAdvice = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4, // 3 nights
      useDestinationReferences: true,
      hotelTier: "budget",
    });
    const threeStarAdvice = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      useDestinationReferences: true,
      hotelTier: "three_star",
    });
    const fourStarAdvice = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      useDestinationReferences: true,
      hotelTier: "four_star",
    });

    expect(budgetAdvice).toHaveLength(1);
    expect(threeStarAdvice).toHaveLength(1);
    expect(fourStarAdvice).toHaveLength(1);

    const budgetTier = hotelIntel.tiers.find((t) => t.tier === "budget")!;
    const threeStarTier = hotelIntel.tiers.find((t) => t.tier === "three_star")!;
    const fourStarTier = hotelIntel.tiers.find((t) => t.tier === "four_star")!;

    expect(budgetAdvice[0].tripBudget.lodgingTotalVnd).toBe(budgetTier.totalForNightsVnd);
    expect(threeStarAdvice[0].tripBudget.lodgingTotalVnd).toBe(threeStarTier.totalForNightsVnd);
    expect(fourStarAdvice[0].tripBudget.lodgingTotalVnd).toBe(fourStarTier.totalForNightsVnd);

    expect(budgetAdvice[0].estimatedTripBudget).toBeLessThan(
      threeStarAdvice[0].estimatedTripBudget,
    );
    expect(threeStarAdvice[0].estimatedTripBudget).toBeLessThan(
      fourStarAdvice[0].estimatedTripBudget,
    );
    expect(budgetAdvice[0].fitScore).toBeGreaterThanOrEqual(
      fourStarAdvice[0].fitScore,
    );
  });

  it("scales room count for multiple travelers and filters out deals that exceed budget at higher tiers", () => {
    const deal = makeDeal({
      to: "Bangkok",
      toCode: "BKK",
      realTotal: 2_000_000,
      departDate: "2026-10-10",
    });

    // 3 travelers -> 2 rooms in hotelIntelligence; 3 nights
    // budget: 550k * 2 rooms * 3 nights = 3,300,000
    // four_star: 2,200k * 2 rooms * 3 nights = 13,200,000
    const budgetFor3 = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      travelers: 3,
      useDestinationReferences: true,
      hotelTier: "budget",
    });
    const fourStarFor3 = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      travelers: 3,
      useDestinationReferences: true,
      hotelTier: "four_star",
    });

    expect(budgetFor3).toHaveLength(1);
    expect(budgetFor3[0].tripBudget.lodgingTotalVnd).toBe(3_300_000);
    // Under four_star with 3 travelers, total trip cost exceeds 20M VND
    expect(fourStarFor3).toHaveLength(0);
  });

  it("changes budget-fit ranking when hotelTier shifts relative destination costs", () => {
    const bkkDeal = makeDeal({
      id: "deal-bkk",
      to: "Bangkok",
      toCode: "BKK",
      realTotal: 2_000_000,
      dealScore: 80,
      departDate: "2026-10-10",
    });
    const pqcDeal = makeDeal({
      id: "deal-pqc",
      to: "Phú Quốc",
      toCode: "PQC",
      country: "Việt Nam",
      region: "domestic",
      tripType: "domestic",
      realTotal: 2_300_000,
      dealScore: 80,
      departDate: "2026-10-10",
    });

    const budgetRanked = buildTripAdvice([bkkDeal, pqcDeal], {
      origin: "HAN",
      budget: 12_700_000,
      days: 4,
      useDestinationReferences: true,
      hotelTier: "budget",
    });
    const fourStarRanked = buildTripAdvice([bkkDeal, pqcDeal], {
      origin: "HAN",
      budget: 12_700_000,
      days: 4,
      useDestinationReferences: true,
      hotelTier: "four_star",
    });
    const fourStarHigherBudgetRanked = buildTripAdvice([bkkDeal, pqcDeal], {
      origin: "HAN",
      budget: 15_000_000,
      days: 4,
      useDestinationReferences: true,
      hotelTier: "four_star",
    });

    // At budget tier: PQC (6,898,000 VND) < BKK (7,137,000 VND)
    expect(budgetRanked.map((item) => item.deal.toCode)).toEqual(["PQC", "BKK"]);
    // At 4-star (2.3M/night in PQC -> 12,838,000 VND vs 2.2M/night in BKK -> 12,582,000 VND):
    // PQC exceeds 12.7M budget while BKK still fits, and at 15M budget BKK ranks ahead of PQC
    expect(fourStarRanked.map((item) => item.deal.toCode)).toEqual(["BKK"]);
    expect(fourStarHigherBudgetRanked.map((item) => item.deal.toCode)).toEqual(["BKK", "PQC"]);
  });

  it("respects explicit assumptions.accommodationPerNightVnd over hotelTier", () => {
    const deal = makeDeal();
    const advice = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      useDestinationReferences: true,
      hotelTier: "four_star",
      assumptions: {
        accommodationPerNightVnd: 300_000,
      },
    });

    expect(advice).toHaveLength(1);
    expect(advice[0].tripBudget.lodgingTotalVnd).toBe(900_000);
  });

  it("exposes symmetrical EN and VI hotel tier selector labels in i18n", () => {
    const vi = LOCALE_DICTIONARIES.vi.tripAdvisor;
    const en = LOCALE_DICTIONARIES.en.tripAdvisor;

    expect(vi.hotelTierLabel).toBeTruthy();
    expect(en.hotelTierLabel).toBeTruthy();
    expect(Object.keys(vi.hotelTierOptions).sort()).toEqual([
      "budget",
      "four_star",
      "three_star",
    ]);
    expect(Object.keys(en.hotelTierOptions).sort()).toEqual([
      "budget",
      "four_star",
      "three_star",
    ]);
  });
});
