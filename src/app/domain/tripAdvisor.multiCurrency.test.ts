import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { DEFAULT_ORIGIN_HUBS } from "../data/origins";
import { TripAdvisorPage } from "../pages/TripAdvisorPage";
import { CURRENCY_CONFIG, REFERENCE_RATE_DISCLAIMER } from "./currency";
import { GLOBAL_HUBS } from "./globalHubs";
import {
  buildTripAdvice,
  DEFAULT_MAX_FRESHNESS_MINUTES,
  isDealFreshAndValid,
} from "./tripAdvisor";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal_mc_1",
    from: "Singapore",
    fromCode: "SIN",
    to: "Tokyo",
    toCode: "NRT",
    country: "Nhật Bản",
    region: "asia",
    price: 200,
    normalPrice: 400,
    discount: 50,
    currency: "USD",
    airline: "ANA",
    airlineCode: "NH",
    departDate: "2026-10-10",
    duration: "6h 30m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 days",
    image: "https://example.com/nrt.jpg",
    flightNumber: "NH802",
    aiInsight: {
      reason: "Good fare",
      tags: ["Direct"],
      risk: "low",
      riskDetails: "",
      recommendation: "buy_now",
      recommendationNote: "Book now",
      savingScore: 85,
    },
    hiddenCosts: [],
    advertisedTotal: 200,
    realTotal: 200,
    tripType: "international",
    freshnessMinutes: 10,
    ...overrides,
  };
}

describe("TripAdvisor multi-currency normalization", () => {
  it("accepts deals in all supported non-VND currencies from CURRENCY_CONFIG and converts deterministically to VND", () => {
    const usdDeal = makeDeal({
      id: "deal_usd",
      fromCode: "JFK",
      currency: "USD",
      price: 100,
      realTotal: 100,
    });
    const sgdDeal = makeDeal({
      id: "deal_sgd",
      fromCode: "JFK",
      currency: " sgd ",
      price: 150,
      realTotal: 150,
    });
    const thbDeal = makeDeal({
      id: "deal_thb",
      fromCode: "JFK",
      currency: "THB",
      price: 4_000,
      realTotal: 4_000,
    });
    const jpyDeal = makeDeal({
      id: "deal_jpy",
      fromCode: "JFK",
      currency: "JPY",
      price: 20_000,
      realTotal: 20_000,
    });
    const krwDeal = makeDeal({
      id: "deal_krw",
      fromCode: "JFK",
      currency: "KRW",
      price: 180_000,
      realTotal: 180_000,
    });

    for (const deal of [usdDeal, sgdDeal, thbDeal, jpyDeal, krwDeal]) {
      expect(isDealFreshAndValid(deal, DEFAULT_MAX_FRESHNESS_MINUTES)).toBe(true);
    }

    const advice = buildTripAdvice(
      [usdDeal, sgdDeal, thbDeal, jpyDeal, krwDeal],
      {
        origin: "JFK",
        budget: 20_000_000,
        days: 2,
      },
    );

    expect(advice).toHaveLength(5);

    const byId = new Map(advice.map((item) => [item.deal.id, item]));
    expect(byId.get("deal_usd")?.observedFlightTotalVnd).toBe(
      100 * CURRENCY_CONFIG.USD.vndPerUnit,
    );
    expect(byId.get("deal_sgd")?.observedFlightTotalVnd).toBe(
      150 * CURRENCY_CONFIG.SGD.vndPerUnit,
    );
    expect(byId.get("deal_thb")?.observedFlightTotalVnd).toBe(
      4_000 * CURRENCY_CONFIG.THB.vndPerUnit,
    );
    expect(byId.get("deal_jpy")?.observedFlightTotalVnd).toBe(
      20_000 * CURRENCY_CONFIG.JPY.vndPerUnit,
    );
    expect(byId.get("deal_krw")?.observedFlightTotalVnd).toBe(
      180_000 * CURRENCY_CONFIG.KRW.vndPerUnit,
    );

    // Budget comparison uses converted VND fare + 2 * 1.2M international living cost
    const expectedUsdTripBudget = 100 * CURRENCY_CONFIG.USD.vndPerUnit + 2_400_000;
    expect(byId.get("deal_usd")?.estimatedTripBudget).toBe(expectedUsdTripBudget);
    expect(byId.get("deal_usd")?.budgetRemaining).toBe(20_000_000 - expectedUsdTripBudget);
  });

  it("applies converted VND fare in itemized calculateTripBudget mode", () => {
    const usdDeal = makeDeal({
      id: "deal_epistemic_usd",
      fromCode: "HAN",
      toCode: "BKK",
      currency: "USD",
      price: 100,
      realTotal: 100,
    });

    const advice = buildTripAdvice([usdDeal], {
      origin: "HAN",
      budget: 25_000_000,
      days: 3,
      travelers: 1,
      useDestinationReferences: true,
    });

    expect(advice).toHaveLength(1);
    expect(advice[0].observedFlightTotalVnd).toBe(100 * CURRENCY_CONFIG.USD.vndPerUnit);
    expect(advice[0].tripBudget.observedFlightTotalVnd).toBe(
      100 * CURRENCY_CONFIG.USD.vndPerUnit,
    );
  });

  it("rejects unsupported currencies and non-positive fare amounts", () => {
    const eurDeal = makeDeal({ id: "deal_eur", currency: "EUR", realTotal: 100 });
    const gbpDeal = makeDeal({ id: "deal_gbp", currency: "GBP", realTotal: 100 });
    const blankCurrencyDeal = makeDeal({ id: "deal_blank", currency: "   ", realTotal: 100 });
    const zeroFareDeal = makeDeal({ id: "deal_zero", currency: "USD", realTotal: 0 });
    const negativeFareDeal = makeDeal({ id: "deal_neg", currency: "USD", realTotal: -50 });
    const nonPositivePriceDeal = makeDeal({
      id: "deal_neg_price",
      currency: "USD",
      price: 0,
      realTotal: 100,
    });

    for (const bad of [
      eurDeal,
      gbpDeal,
      blankCurrencyDeal,
      zeroFareDeal,
      negativeFareDeal,
      nonPositivePriceDeal,
    ]) {
      expect(isDealFreshAndValid(bad, DEFAULT_MAX_FRESHNESS_MINUTES)).toBe(false);
    }

    const advice = buildTripAdvice(
      [eurDeal, gbpDeal, blankCurrencyDeal, zeroFareDeal, negativeFareDeal, nonPositivePriceDeal],
      { origin: "SIN", budget: 50_000_000, days: 3 },
    );
    expect(advice).toEqual([]);
  });
});

describe("TripAdvisorPage origin hub selector", () => {
  it("renders DEFAULT_ORIGIN_HUBS and GLOBAL_HUBS options while preserving REFERENCE_RATE_DISCLAIMER", () => {
    const nonVndDeal = makeDeal({
      id: "deal_han_usd",
      from: "Hà Nội",
      fromCode: "HAN",
      to: "Bangkok",
      toCode: "BKK",
      currency: "USD",
      price: 120,
      realTotal: 120,
    });

    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ["/advisor"] },
        createElement(TripAdvisorPage, {
          initialDeals: [nonVndDeal],
          locale: "vi",
        }),
      ),
    )
      .replaceAll("&amp;", "&")
      .replaceAll("&#x27;", "'")
      .replaceAll("&quot;", '"');

    for (const hub of DEFAULT_ORIGIN_HUBS) {
      expect(html).toContain(`value="${hub.code}"`);
    }
    for (const hub of GLOBAL_HUBS) {
      expect(html).toContain(`value="${hub.code}"`);
    }
    expect(html).toContain('data-testid="trip-advisor-currency-disclaimer"');
    expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
  });
});
