import { describe, expect, it } from "vitest";
import { buildTripAdvice, DEFAULT_MAX_FRESHNESS_MINUTES } from "./tripAdvisor";
import { DESTINATION_COST_REFERENCES, calculateTripBudget } from "./tripBudget";
import type { Deal } from "../data/deals";

const makeDeal = (overrides: Partial<Deal> = {}): Deal => ({
  id: "deal_1",
  from: "Hà Nội",
  fromCode: "HAN",
  to: "Bangkok",
  toCode: "BKK",
  country: "Thái Lan",
  region: "asia",
  price: 2_000_000,
  normalPrice: 3_000_000,
  discount: 33,
  currency: "VND",
  airline: "AirAsia",
  airlineCode: "FD",
  departDate: "2026-10-03",
  duration: "2h 00m",
  stops: 0,
  stopCity: null,
  seatsLeft: 5,
  expiresIn: "3 days",
  image: "https://example.com/bkk.jpg",
  flightNumber: "FD643",
  aiInsight: {
    reason: "Historical low",
    tags: ["deal"],
    risk: "low",
    riskDetails: "",
    recommendation: "buy_now",
    recommendationNote: "Buy now",
    savingScore: 70,
  },
  hiddenCosts: [],
  advertisedTotal: 2_000_000,
  realTotal: 2_000_000,
  tripType: "international",
  freshnessMinutes: 60,
  linkKind: "live_source",
  ...overrides,
});

describe("TripAdvisor epistemic budget integration", () => {
  it("separates observed flight fares from assumed destination costs using DESTINATION_COST_REFERENCES", () => {
    const bkkDeal = makeDeal({
      id: "han-bkk",
      fromCode: "HAN",
      to: "Bangkok",
      toCode: "BKK",
      realTotal: 2_200_000,
      tripType: "international",
    });

    const advice = buildTripAdvice([bkkDeal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4, // 3 nights
      useDestinationReferences: true,
    });

    expect(advice).toHaveLength(1);
    const item = advice[0];
    const expectedBudget = calculateTripBudget({
      flightFareVnd: 2_200_000,
      destinationCode: "BKK",
      isDomestic: false,
      nights: 3,
      travelers: 1,
    });

    expect(DESTINATION_COST_REFERENCES.BKK).toBeDefined();
    expect(item.hasDestinationReference).toBe(true);
    expect(item.observedFlightTotalVnd).toBe(2_200_000);
    expect(item.assumedDestinationTotalVnd).toBe(expectedBudget.estimatedDestinationTotalVnd);
    expect(item.estimatedTripBudget).toBe(expectedBudget.estimatedTotalTripBudgetVnd);
    expect(item.observedFlightTotalVnd + item.assumedDestinationTotalVnd).toBe(item.estimatedTripBudget);
    expect(item.isPartialEstimate).toBe(false);
    expect(item.tripBudget.items.find((x) => x.category === "flight")?.epistemic).toBe("OBSERVED_FLIGHT");
    expect(item.tripBudget.items.find((x) => x.category === "lodging")?.epistemic).toBe("ASSUMED_REFERENCE");
  });

  it("flags partial/unknown estimates for unmapped international destinations without treating unknown costs as zero", () => {
    const unmappedIntl = makeDeal({
      id: "han-zrh",
      fromCode: "HAN",
      to: "Zurich",
      toCode: "ZRH",
      country: "Thụy Sĩ",
      region: "europe",
      realTotal: 15_000_000,
      tripType: "international",
    });

    const advice = buildTripAdvice([unmappedIntl], {
      origin: "HAN",
      budget: 50_000_000,
      days: 4,
      useDestinationReferences: true,
    });

    expect(advice).toHaveLength(1);
    const item = advice[0];
    expect(item.hasDestinationReference).toBe(false);
    expect(item.isPartialEstimate).toBe(true);
    expect(item.hasUnknownAssumptions).toBe(true);
    expect(item.unknownCategories).toContain("visa_entry");

    const visaItem = item.tripBudget.items.find((x) => x.category === "visa_entry");
    expect(visaItem).toBeDefined();
    expect(visaItem?.amountVnd).toBeNull();
    expect(visaItem?.epistemic).toBe("UNKNOWN");
    expect(item.epistemicDisclaimerVi).toContain("Chưa rõ");
  });

  it("filters out stale and invalid deals", () => {
    const deals: Deal[] = [
      makeDeal({ id: "valid-fresh", freshnessMinutes: 120, linkKind: "live_source" }),
      makeDeal({ id: "stale-link", linkKind: "stale", freshnessMinutes: 30 }),
      makeDeal({ id: "historical-link", linkKind: "historical", freshnessMinutes: 30 }),
      makeDeal({ id: "too-old", freshnessMinutes: DEFAULT_MAX_FRESHNESS_MINUTES + 1 }),
      makeDeal({ id: "negative-freshness", freshnessMinutes: -5 }),
      makeDeal({ id: "zero-fare", realTotal: 0 }),
      makeDeal({ id: "nan-price", price: Number.NaN }),
      makeDeal({ id: "non-vnd", currency: "USD" }),
      makeDeal({ id: "missing-dest", toCode: "" }),
    ];

    const advice = buildTripAdvice(deals, {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      useDestinationReferences: true,
    });

    expect(advice.map((a) => a.deal.id)).toEqual(["valid-fresh"]);
  });

  it("scales flight and destination costs by travelers and enforces hard budget gate", () => {
    const dadDeal = makeDeal({
      id: "han-dad",
      fromCode: "HAN",
      to: "Đà Nẵng",
      toCode: "DAD",
      country: "Việt Nam",
      region: "domestic",
      tripType: "domestic",
      realTotal: 1_500_000,
      price: 1_500_000,
    });

    const singleAdvice = buildTripAdvice([dadDeal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 3,
      travelers: 1,
    });
    const pairAdvice = buildTripAdvice([dadDeal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 3,
      travelers: 2,
    });

    expect(singleAdvice).toHaveLength(1);
    expect(pairAdvice).toHaveLength(1);
    expect(pairAdvice[0].observedFlightTotalVnd).toBe(3_000_000);
    expect(pairAdvice[0].estimatedTripBudget).toBeGreaterThan(singleAdvice[0].estimatedTripBudget);

    const tightAdvice = buildTripAdvice([dadDeal], {
      origin: "HAN",
      budget: singleAdvice[0].estimatedTripBudget - 1,
      days: 3,
      travelers: 1,
    });
    expect(tightAdvice).toEqual([]);
  });

  it("preserves immutability on frozen deal arrays and sorts by fitScore desc then estimatedTripBudget asc", () => {
    const cheaper = Object.freeze(
      makeDeal({
        id: "dad-cheap",
        to: "Đà Nẵng",
        toCode: "DAD",
        tripType: "domestic",
        realTotal: 1_200_000,
        price: 1_200_000,
        dealScore: 85,
      }),
    );
    const pricier = Object.freeze(
      makeDeal({
        id: "sgn-pricey",
        to: "TP.HCM",
        toCode: "SGN",
        tripType: "domestic",
        realTotal: 2_200_000,
        price: 2_200_000,
        dealScore: 85,
      }),
    );
    const frozenList = Object.freeze([pricier, cheaper]);

    const advice = buildTripAdvice(frozenList, {
      origin: "HAN",
      budget: 50_000_000,
      days: 3,
      useDestinationReferences: true,
    });

    expect(advice.map((a) => a.deal.id)).toEqual(["dad-cheap", "sgn-pricey"]);
    expect(advice[0].fitScore).toBeGreaterThanOrEqual(0);
    expect(advice[0].fitScore).toBeLessThanOrEqual(100);
  });
});
