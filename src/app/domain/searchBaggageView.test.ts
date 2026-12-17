import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import {
  buildSearchBaggageView,
  computeSearchBaggage20kgComparison,
} from "./searchBaggageView";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "search-deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP.HCM",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_250_000,
    normalPrice: 2_000_000,
    discount: 37,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-09-10",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2h",
    image: "/destinations/SGN.webp",
    flightNumber: "VN211",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 90 ngày.",
      tags: ["direct"],
      risk: "low",
      riskDetails: "Bay thẳng.",
      recommendation: "buy_now",
      recommendationNote: "Nên kiểm tra sớm.",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 1_250_000,
    realTotal: 1_250_000,
    tripType: "domestic",
    confidence: 0.85,
    dealScore: 80,
    ...overrides,
  };
}

describe("searchBaggageView", () => {
  it("returns empty array for empty deals and null baggage20kg when disabled", () => {
    expect(buildSearchBaggageView([])).toEqual([]);

    const deal = makeDeal();
    const entries = buildSearchBaggageView([deal], { include20kgBaggage: false });
    expect(entries).toHaveLength(1);
    expect(entries[0].deal).toBe(deal);
    expect(entries[0].baggage20kg).toBeNull();
  });

  it("computes 20kg baggage fees without mutating Deal Score or observed base fare", () => {
    const vjDeal = Object.freeze(
      makeDeal({
        id: "vj-cheap-base",
        airline: "Vietjet Air",
        airlineCode: "VJ",
        flightNumber: "VJ121",
        price: 1_100_000,
        advertisedTotal: 1_100_000,
        realTotal: 1_100_000,
        dealScore: 82,
        aiInsight: Object.freeze({
          reason: "Giá tốt.",
          tags: ["direct"],
          risk: "low",
          riskDetails: "Bay thẳng.",
          recommendation: "buy_now",
          recommendationNote: "Kiểm tra sớm.",
          savingScore: 82,
        }),
      }),
    );
    const vnDeal = Object.freeze(
      makeDeal({
        id: "vn-full-service",
        airline: "Vietnam Airlines",
        airlineCode: "VN",
        flightNumber: "VN211",
        price: 1_250_000,
        advertisedTotal: 1_250_000,
        realTotal: 1_250_000,
        dealScore: 80,
      }),
    );

    const input = Object.freeze([vjDeal, vnDeal]);
    const sorted = buildSearchBaggageView(input, {
      include20kgBaggage: true,
      sortByEffectiveTotal: true,
    });

    expect(sorted.map((entry) => entry.deal.id)).toEqual([
      "vn-full-service",
      "vj-cheap-base",
    ]);

    expect(sorted[0].baggage20kg).toMatchObject({
      hasKnownTariff: true,
      feeVnd: 0,
      effectiveTotalVnd: 1_250_000,
      tariffUpdatedAt: "2026-12-03",
    });
    expect(sorted[1].baggage20kg).toMatchObject({
      hasKnownTariff: true,
      feeVnd: 216_000,
      effectiveTotalVnd: 1_316_000,
      tariffUpdatedAt: "2026-12-03",
    });

    // Observed base fare and Deal Score remain untouched
    expect(vjDeal.price).toBe(1_100_000);
    expect(vjDeal.dealScore).toBe(82);
    expect(vjDeal.aiInsight.savingScore).toBe(82);
    expect(vnDeal.price).toBe(1_250_000);
    expect(vnDeal.dealScore).toBe(80);
  });

  it("handles international round-trip legs and preserves null fee state for unknown carriers", () => {
    const vjIntlRt = makeDeal({
      id: "vj-intl-rt",
      to: "Bangkok",
      toCode: "BKK",
      country: "Thái Lan",
      region: "asia",
      tripType: "international",
      airline: "Vietjet Air",
      airlineCode: "VJ",
      price: 2_800_000,
      returnDate: "2026-09-15",
    });
    const scootIntlRt = makeDeal({
      id: "tr-intl-rt",
      to: "Singapore",
      toCode: "SIN",
      country: "Singapore",
      region: "asia",
      tripType: "international",
      airline: "Scoot",
      airlineCode: "TR",
      price: 2_500_000,
      returnDate: "2026-09-15",
    });
    const unknownCarrier = makeDeal({
      id: "xx-unknown",
      airline: "Mystery Air",
      airlineCode: "XX",
      price: 2_900_000,
    });

    const vjComparison = computeSearchBaggage20kgComparison(vjIntlRt);
    expect(vjComparison).toMatchObject({
      hasKnownTariff: true,
      isInternational: true,
      tripLegs: 2,
      feeVnd: 860_000,
      effectiveTotalVnd: 3_660_000,
    });

    const [scootEntry, unknownEntry] = buildSearchBaggageView(
      [scootIntlRt, unknownCarrier],
      { include20kgBaggage: true },
    );

    expect(scootEntry.baggage20kg).toMatchObject({
      hasKnownTariff: true,
      isInternational: true,
      tripLegs: 2,
      feeVnd: 1_160_000,
      effectiveTotalVnd: 3_660_000,
    });

    // Unknown carrier fee must never be treated as 0 VND
    expect(unknownEntry.baggage20kg).toMatchObject({
      hasKnownTariff: false,
      feeVnd: null,
      effectiveTotalVnd: 2_900_000,
    });
  });
});
