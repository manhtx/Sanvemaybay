import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatVND, type Deal } from "../data/deals";
import { calculateTripBudget } from "../domain/tripBudget";
import {
  SavedComparisonPanel,
  buildSavedTripBudgetComparison,
  clampTripNights,
  getTripBudgetEpistemicMeta,
} from "./SavedComparisonPanel";

function makeSavedDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-bkk",
    opportunityId: "deal-bkk",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 2_200_000,
    normalPrice: 3_500_000,
    discount: 37,
    currency: "VND",
    airline: "VietJet Air",
    airlineCode: "VJ",
    departDate: "2026-12-20",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VJ901",
    aiInsight: {
      reason: "Giá tốt hơn trung bình.",
      tags: ["Đã lưu"],
      risk: "low",
      riskDetails: "Ít biến động.",
      recommendation: "buy_now",
      recommendationNote: "Nên cân nhắc đặt sớm.",
      savingScore: 84,
    },
    hiddenCosts: [],
    advertisedTotal: 2_200_000,
    realTotal: 2_450_000,
    tripType: "international",
    confidence: 0.88,
    ...overrides,
  };
}

describe("SavedComparisonPanel N-night trip budget comparison", () => {
  it("computes N-night total trip budgets using calculateTripBudget without mutating frozen deals", () => {
    const bkkDeal = Object.freeze(makeSavedDeal({ id: "deal-bkk", toCode: "BKK", price: 2_200_000 }));
    const icnDeal = Object.freeze(
      makeSavedDeal({
        id: "deal-icn",
        to: "Seoul",
        toCode: "ICN",
        country: "Hàn Quốc",
        price: 4_800_000,
        advertisedTotal: 4_800_000,
        realTotal: 5_100_000,
      }),
    );
    const frozenDeals = Object.freeze([bkkDeal, icnDeal]) as unknown as Deal[];

    const view3 = buildSavedTripBudgetComparison(frozenDeals, 3);
    const view7 = buildSavedTripBudgetComparison(frozenDeals, 7);

    expect(view3.nights).toBe(3);
    expect(view7.nights).toBe(7);
    expect(bkkDeal.price).toBe(2_200_000);
    expect(icnDeal.price).toBe(4_800_000);

    const expectedBkk3 = calculateTripBudget({
      flightFareVnd: 2_200_000,
      destinationCode: "BKK",
      isDomestic: false,
      nights: 3,
      travelers: 1,
    });
    const expectedIcn3 = calculateTripBudget({
      flightFareVnd: 4_800_000,
      destinationCode: "ICN",
      isDomestic: false,
      nights: 3,
      travelers: 1,
    });

    expect(view3.entries[0].budget.estimatedTotalTripBudgetVnd).toBe(
      expectedBkk3.estimatedTotalTripBudgetVnd,
    );
    expect(view3.entries[1].budget.estimatedTotalTripBudgetVnd).toBe(
      expectedIcn3.estimatedTotalTripBudgetVnd,
    );
    expect(view3.entries[0].isLowestEstimatedTotal).toBe(true);
    expect(view3.entries[1].isLowestEstimatedTotal).toBe(false);

    // Observed flight fare stays invariant as nights increase from 3 to 7
    expect(view7.entries[0].budget.observedFlightTotalVnd).toBe(2_200_000);
    expect(view7.entries[0].budget.estimatedTotalTripBudgetVnd).toBeGreaterThan(
      view3.entries[0].budget.estimatedTotalTripBudgetVnd!,
    );
  });

  it("preserves OBSERVED_FLIGHT, ASSUMED_REFERENCE, and UNKNOWN without coercing unknown costs to zero", () => {
    const knownDomestic = makeSavedDeal({
      id: "deal-dad",
      to: "Đà Nẵng",
      toCode: "DAD",
      country: "Việt Nam",
      region: "domestic",
      tripType: "domestic",
      price: 1_500_000,
      advertisedTotal: 1_500_000,
      realTotal: 1_500_000,
    });
    const unknownIntl = makeSavedDeal({
      id: "deal-xyz",
      to: "Thành phố XYZ",
      toCode: "XYZ",
      country: "Khác",
      region: "europe",
      tripType: "international",
      price: 11_000_000,
      advertisedTotal: 11_000_000,
      realTotal: 11_200_000,
    });

    const view = buildSavedTripBudgetComparison([knownDomestic, unknownIntl], 4);
    const xyzEntry = view.entries[1];

    const flightItem = xyzEntry.budget.items.find((item) => item.category === "flight");
    const lodgingItem = xyzEntry.budget.items.find((item) => item.category === "lodging");
    const visaItem = xyzEntry.budget.items.find((item) => item.category === "visa_entry");

    expect(flightItem?.epistemic).toBe("OBSERVED_FLIGHT");
    expect(flightItem?.amountVnd).toBe(11_000_000);
    expect(lodgingItem?.epistemic).toBe("ASSUMED_REFERENCE");
    expect(visaItem?.epistemic).toBe("UNKNOWN");
    expect(visaItem?.amountVnd).toBeNull();
    expect(xyzEntry.budget.isPartialEstimate).toBe(true);
    expect(xyzEntry.budget.unknownCategories).toContain("visa_entry");
    expect(view.hasAnyPartialEstimate).toBe(true);
  });

  it("marks missing observed flight fare as UNKNOWN and keeps total trip budget null", () => {
    const validDeal = makeSavedDeal({ id: "deal-valid", toCode: "BKK", price: 2_500_000 });
    const missingFareDeal = makeSavedDeal({
      id: "deal-missing-fare",
      toCode: "SIN",
      price: 0,
      advertisedTotal: 0,
      realTotal: 0,
    });

    const view = buildSavedTripBudgetComparison([validDeal, missingFareDeal], 3);
    expect(view.entries[1].observedFlightFareVnd).toBeNull();
    expect(view.entries[1].budget.hasUnknownFlightFare).toBe(true);
    expect(view.entries[1].budget.estimatedTotalTripBudgetVnd).toBeNull();
    expect(view.entries[1].isLowestEstimatedTotal).toBe(false);
    expect(view.entries[0].isLowestEstimatedTotal).toBe(true);
  });

  it("renders interactive N-night selector, itemized budgets, and explicit epistemic labels", () => {
    const bkkDeal = makeSavedDeal({ id: "deal-bkk", toCode: "BKK", price: 2_200_000 });
    const unknownIntl = makeSavedDeal({
      id: "deal-xyz",
      to: "Thành phố XYZ",
      toCode: "XYZ",
      country: "Khác",
      region: "europe",
      tripType: "international",
      price: 11_000_000,
      advertisedTotal: 11_000_000,
      realTotal: 11_200_000,
    });

    const html = renderToStaticMarkup(
      createElement(SavedComparisonPanel, {
        deals: [bkkDeal, unknownIntl],
        defaultNights: 5,
      }),
    );

    expect(html).toContain('data-testid="saved-comparison-trip-budget-section"');
    expect(html).toContain('data-testid="saved-comparison-nights-selector"');
    expect(html).toContain('data-testid="saved-comparison-nights-input"');
    expect(html).toContain('data-testid="saved-comparison-nights-preset-5"');
    expect(html).toContain("5 đêm");
    expect(html).toContain("6 ngày");

    // Epistemic labels preserved explicitly
    expect(html).toContain("OBSERVED_FLIGHT");
    expect(html).toContain("ASSUMED_REFERENCE");
    expect(html).toContain("UNKNOWN");

    // Observed flight fares preserved without mutation
    expect(html).toContain(formatVND(2_200_000));
    expect(html).toContain(formatVND(11_000_000));

    // Unknown visa item on XYZ is shown as "Chưa rõ" and flagged as partial estimate
    expect(html).toContain('data-testid="saved-comparison-partial-badge-deal-xyz"');
    expect(html).toContain("Chưa rõ");
  });

  it("returns null when fewer than 2 saved deals are provided and clamps invalid nights safely", () => {
    const html = renderToStaticMarkup(
      createElement(SavedComparisonPanel, { deals: [makeSavedDeal()] }),
    );
    expect(html).toBe("");
    expect(clampTripNights(0)).toBe(3);
    expect(clampTripNights(Number.NaN)).toBe(3);
    expect(clampTripNights(90)).toBe(60);
    expect(getTripBudgetEpistemicMeta("UNKNOWN").code).toBe("UNKNOWN");
  });
});
