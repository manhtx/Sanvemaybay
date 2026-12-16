import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { computeQualifiedSavingsSummary } from "./qualifiedSavings";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP.HCM",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_500_000,
    normalPrice: 2_500_000,
    baselinePrice: 2_500_000,
    discount: 40,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-06-01",
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "4h",
    image: "",
    flightNumber: "VN211",
    aiInsight: {
      reason: "Giá tốt hơn baseline",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "buy_now",
      recommendationNote: "",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 1_500_000,
    realTotal: 1_500_000,
    tripType: "domestic",
    linkKind: "live_source",
    confidence: 0.85,
    freshnessMinutes: 45,
    ...overrides,
  };
}

describe("computeQualifiedSavingsSummary", () => {
  it("returns zeroed summary with null median for empty input", () => {
    const summary = computeQualifiedSavingsSummary([]);
    expect(summary).toEqual({
      totalDealsEvaluated: 0,
      qualified: {
        dealCount: 0,
        totalSavingsVnd: 0,
        medianSavingsVnd: null,
        averageSavingsVnd: null,
        maxSavingsVnd: null,
        dealIds: [],
      },
      indicativeOrExcluded: {
        dealCount: 0,
        indicativeSavingsVnd: 0,
        byReason: {
          indicative_or_unverified: 0,
          stale: 0,
          suspicious: 0,
          low_confidence: 0,
          no_savings: 0,
          invalid_price: 0,
        },
      },
      qualificationRatePercent: null,
    });
  });

  it("computes total and median VND savings for qualified live_source and live_affiliate deals", () => {
    const deals = [
      makeDeal({ id: "q1", linkKind: "live_source", price: 1_500_000, baselinePrice: 2_500_000 }), // +1,000,000
      makeDeal({ id: "q2", linkKind: "live_affiliate", price: 2_000_000, baselinePrice: 2_600_000 }), // +600,000
      makeDeal({ id: "q3", linkKind: "live_source", price: 3_000_000, baselinePrice: 4_400_000 }), // +1,400,000
    ];

    const summary = computeQualifiedSavingsSummary(deals);
    expect(summary.totalDealsEvaluated).toBe(3);
    expect(summary.qualified.dealCount).toBe(3);
    expect(summary.qualified.totalSavingsVnd).toBe(3_000_000);
    expect(summary.qualified.medianSavingsVnd).toBe(1_000_000);
    expect(summary.qualified.averageSavingsVnd).toBe(1_000_000);
    expect(summary.qualified.maxSavingsVnd).toBe(1_400_000);
    expect(summary.qualified.dealIds).toEqual(["q1", "q2", "q3"]);
    expect(summary.qualificationRatePercent).toBe(100);
    expect(summary.indicativeOrExcluded.dealCount).toBe(0);
    expect(summary.indicativeOrExcluded.indicativeSavingsVnd).toBe(0);
  });

  it("computes even-count median deterministically regardless of input order", () => {
    const dealsA = [
      makeDeal({ id: "a", price: 1_800_000, baselinePrice: 2_000_000 }), // 200,000
      makeDeal({ id: "b", price: 1_000_000, baselinePrice: 2_000_000 }), // 1,000,000
      makeDeal({ id: "c", price: 1_400_000, baselinePrice: 2_000_000 }), // 600,000
      makeDeal({ id: "d", price: 1_600_000, baselinePrice: 2_000_000 }), // 400,000
    ];
    const dealsB = [...dealsA].reverse();

    const summaryA = computeQualifiedSavingsSummary(dealsA);
    const summaryB = computeQualifiedSavingsSummary(dealsB);

    expect(summaryA.qualified.totalSavingsVnd).toBe(2_200_000);
    expect(summaryA.qualified.medianSavingsVnd).toBe(500_000);
    expect(summaryB.qualified.totalSavingsVnd).toBe(summaryA.qualified.totalSavingsVnd);
    expect(summaryB.qualified.medianSavingsVnd).toBe(summaryA.qualified.medianSavingsVnd);
  });

  it("strictly excludes indicative, stale, suspicious, and low-confidence deals from qualified totals", () => {
    const nowIso = "2026-12-16T10:00:00.000Z";
    const deals = [
      makeDeal({
        id: "qualified-live",
        linkKind: "live_source",
        price: 1_400_000,
        baselinePrice: 2_200_000, // +800,000
        confidence: 82,
        freshnessMinutes: 30,
      }),
      makeDeal({
        id: "indicative-offer",
        linkKind: "indicative",
        price: 1_000_000,
        baselinePrice: 2_500_000, // +1,500,000 (must stay out of qualified)
      }),
      makeDeal({
        id: "historical-offer",
        linkKind: "historical",
        price: 1_200_000,
        baselinePrice: 2_200_000, // +1,000,000
      }),
      makeDeal({
        id: "stale-by-age",
        linkKind: "live_source",
        price: 1_500_000,
        baselinePrice: 2_500_000, // +1,000,000
        freshnessMinutes: undefined,
        observedAt: "2026-12-15T18:00:00.000Z", // 16h old (> 12h)
      }),
      makeDeal({
        id: "stale-by-linkKind",
        linkKind: "stale",
        price: 1_500_000,
        baselinePrice: 2_000_000, // +500,000
      }),
      makeDeal({
        id: "suspicious-baseline",
        linkKind: "live_affiliate",
        price: 300_000,
        baselinePrice: 3_000_000, // 90% discount -> suspicious
        freshnessMinutes: 10,
        confidence: 0.9,
      }),
      makeDeal({
        id: "low-confidence",
        linkKind: "live_source",
        price: 1_600_000,
        baselinePrice: 2_400_000, // +800,000
        confidence: 0.45,
        freshnessMinutes: 15,
      }),
      makeDeal({
        id: "insufficient-comparator",
        linkKind: "live_source",
        price: 1_600_000,
        baselinePrice: 2_400_000, // +800,000
        confidence: 0.8,
        freshnessMinutes: 15,
        comparator: { cohortMedian: 2_400_000, discountPercentage: 33, isSufficient: false },
      }),
    ];

    const summary = computeQualifiedSavingsSummary(deals, { nowIso });

    expect(summary.totalDealsEvaluated).toBe(8);
    expect(summary.qualified.dealCount).toBe(1);
    expect(summary.qualified.dealIds).toEqual(["qualified-live"]);
    expect(summary.qualified.totalSavingsVnd).toBe(800_000);
    expect(summary.qualified.medianSavingsVnd).toBe(800_000);

    expect(summary.indicativeOrExcluded.dealCount).toBe(7);
    expect(summary.indicativeOrExcluded.indicativeSavingsVnd).toBe(
      1_500_000 + 1_000_000 + 1_000_000 + 500_000 + 2_700_000 + 800_000 + 800_000,
    );
    expect(summary.indicativeOrExcluded.byReason).toEqual({
      indicative_or_unverified: 2,
      stale: 2,
      suspicious: 1,
      low_confidence: 2,
      no_savings: 0,
      invalid_price: 0,
    });
    expect(summary.qualificationRatePercent).toBe(12.5);
  });

  it("excludes deals with no savings or invalid prices and converts USD to VND", () => {
    const deals = [
      makeDeal({
        id: "usd-qualified",
        currency: "USD",
        price: 100,
        normalPrice: 150,
        baselinePrice: undefined,
        freshnessMinutes: 20,
        confidence: 75,
      }),
      makeDeal({
        id: "no-savings",
        price: 2_500_000,
        baselinePrice: 2_500_000,
      }),
      makeDeal({
        id: "invalid-price",
        price: 0,
        baselinePrice: 2_500_000,
      }),
    ];

    const summary = computeQualifiedSavingsSummary(deals);
    expect(summary.qualified.dealCount).toBe(1);
    expect(summary.qualified.totalSavingsVnd).toBeGreaterThan(0);
    expect(summary.indicativeOrExcluded.byReason.no_savings).toBe(1);
    expect(summary.indicativeOrExcluded.byReason.invalid_price).toBe(1);
  });
});
