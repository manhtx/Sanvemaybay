import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { buildTripMatrix } from "./tripMatrix";

function makeDeal(overrides: Partial<Deal>): Deal {
  const price = overrides.price ?? 1_500_000;
  return {
    id: overrides.id ?? "obs-1",
    from: overrides.from ?? "Hà Nội",
    fromCode: overrides.fromCode ?? "HAN",
    to: overrides.to ?? "TP. Hồ Chí Minh",
    toCode: overrides.toCode ?? "SGN",
    country: overrides.country ?? "Việt Nam",
    price,
    advertisedTotal: price,
    realTotal: price,
    normalPrice: overrides.normalPrice ?? 2_400_000,
    currency: overrides.currency ?? "VND",
    discount: overrides.discount ?? 35,
    discountPercent:
      overrides.discountPercent !== undefined ? overrides.discountPercent : 35,
    airline: overrides.airline ?? "Vietjet Air",
    airlineCode: overrides.airlineCode ?? "VJ",
    flightNumber: "VJ 121",
    departDate: overrides.departDate ?? "2026-12-10",
    returnDate: overrides.returnDate,
    duration: overrides.duration ?? "2h05",
    stops: overrides.stops ?? 0,
    stopCity: null,
    expiresIn: overrides.expiresIn ?? "Cập nhật 2 giờ trước",
    freshnessMinutes:
      "freshnessMinutes" in overrides ? overrides.freshnessMinutes : 120,
    observedAt: overrides.observedAt ?? "2026-12-07T10:00:00Z",
    confidence: overrides.confidence ?? 0.8,
    needsVerification: overrides.needsVerification ?? false,
    image: "",
    seatsLeft: 0,
    tripType: overrides.tripType ?? "domestic",
    region: overrides.region ?? "domestic",
    hiddenCosts: [],
    aiInsight: {
      savingScore: 80,
      reason: "Test",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "wait",
      recommendationNote: "",
    },
  };
}

describe("tripMatrix — outbound date x 3-7 day duration round-trip matrix", () => {
  it("pairs outbound and return observed fares for 3-7 day durations and sorts cheapest combinations", () => {
    const outboundFares: Deal[] = [
      makeDeal({
        id: "out-10-a",
        departDate: "2026-12-10",
        price: 1_200_000,
        freshnessMinutes: 60,
      }),
      makeDeal({
        id: "out-10-b",
        departDate: "2026-12-10",
        price: 1_650_000,
        freshnessMinutes: 30,
      }),
      makeDeal({
        id: "out-11",
        departDate: "2026-12-11",
        price: 1_400_000,
        freshnessMinutes: 120,
      }),
    ];

    const returnFares: Deal[] = [
      // 2026-12-10 + 3d = 2026-12-13
      makeDeal({
        id: "ret-13",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-13",
        price: 1_100_000,
        freshnessMinutes: 180,
      }),
      // 2026-12-10 + 5d = 2026-12-15, and 2026-12-11 + 4d = 2026-12-15
      makeDeal({
        id: "ret-15",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-15",
        price: 950_000,
        freshnessMinutes: 240,
      }),
      // 2026-12-10 + 7d = 2026-12-17
      makeDeal({
        id: "ret-17",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-17",
        price: 1_500_000,
        freshnessMinutes: 90,
      }),
      // Outside 3-7d window for both 10th (9d) and 11th (8d) -> should not pair
      makeDeal({
        id: "ret-19",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-19",
        price: 500_000,
        freshnessMinutes: 60,
      }),
    ];

    const summary = buildTripMatrix({
      origin: "HAN",
      destination: "SGN",
      outboundFares,
      returnFares,
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(summary.durations).toEqual([3, 4, 5, 6, 7]);
    expect(summary.observedCombinationCount).toBe(5);
    expect(summary.rows).toHaveLength(2);

    // Cheapest: 2026-12-10 (1.2M) + 2026-12-15 (0.95M) = 2.15M, 5 days
    expect(summary.cheapestCombination).not.toBeNull();
    expect(summary.cheapestCombination!.outboundDate).toBe("2026-12-10");
    expect(summary.cheapestCombination!.returnDate).toBe("2026-12-15");
    expect(summary.cheapestCombination!.durationDays).toBe(5);
    expect(summary.cheapestCombination!.totalPrice).toBe(2_150_000);
    // Worst leg freshness: max(60m = 1h, 240m = 4h) = 4h
    expect(summary.cheapestCombination!.combinedFreshnessHours).toBe(4);
    expect(summary.cheapestCombination!.freshnessLabel).toBe("4h trước");

    // Combinations sorted cheapest-first
    expect(summary.combinations.map((c) => c.totalPrice)).toEqual([
      2_150_000, // 12-10 + 5d (1.2M + 0.95M)
      2_300_000, // 12-10 + 3d (1.2M + 1.1M)
      2_350_000, // 12-11 + 4d (1.4M + 0.95M)
      2_700_000, // 12-10 + 7d (1.2M + 1.5M)
      2_900_000, // 12-11 + 6d (1.4M + 1.5M)
    ]);

    const row10 = summary.rows.find((r) => r.outboundDate === "2026-12-10")!;
    expect(row10.cells[5].tier).toBe("cheapest");
    expect(row10.cells[4].combination).toBeNull();
    expect(row10.cells[4].tier).toBe("empty");
  });

  it("excludes stale (>48h) and invalid fares and tracks exclusion counts", () => {
    const outboundFares: Deal[] = [
      makeDeal({
        id: "valid-out",
        departDate: "2026-12-10",
        price: 1_500_000,
        freshnessMinutes: 120,
      }),
      makeDeal({
        id: "stale-out",
        departDate: "2026-12-12",
        price: 900_000,
        freshnessMinutes: 49 * 60,
      }),
      makeDeal({
        id: "invalid-price",
        departDate: "2026-12-13",
        price: 0,
        freshnessMinutes: 60,
      }),
      makeDeal({
        id: "invalid-date",
        departDate: "2026-02-31",
        price: 1_000_000,
        freshnessMinutes: 60,
      }),
    ];

    const returnFares: Deal[] = [
      makeDeal({
        id: "valid-ret",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-14",
        price: 1_400_000,
        freshnessMinutes: 180,
      }),
      makeDeal({
        id: "stale-ret",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-15",
        price: 800_000,
        observedAt: "2026-12-01T00:00:00Z",
        freshnessMinutes: undefined,
      }),
    ];

    const summary = buildTripMatrix({
      origin: "HAN",
      destination: "SGN",
      outboundFares,
      returnFares,
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(summary.staleExcludedCount).toBe(2);
    expect(summary.invalidExcludedCount).toBe(2);
    expect(summary.observedCombinationCount).toBe(1);
    expect(summary.cheapestCombination?.totalPrice).toBe(2_900_000);
    expect(summary.cheapestCombination?.durationDays).toBe(4);
  });

  it("prefers verified combinations on price tie, respects directOnly and currency matching", () => {
    const outboundFares: Deal[] = [
      makeDeal({
        id: "out-unverified",
        departDate: "2026-12-10",
        price: 1_500_000,
        needsVerification: true,
        stops: 0,
      }),
      makeDeal({
        id: "out-verified",
        departDate: "2026-12-10",
        price: 1_500_000,
        needsVerification: false,
        stops: 0,
      }),
      makeDeal({
        id: "out-1stop",
        departDate: "2026-12-11",
        price: 1_100_000,
        stops: 1,
      }),
    ];

    const returnFares: Deal[] = [
      makeDeal({
        id: "ret-13",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-13",
        price: 1_200_000,
        stops: 0,
      }),
      makeDeal({
        id: "ret-14-usd",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-14",
        price: 50,
        currency: "USD",
        stops: 0,
      }),
    ];

    const summary = buildTripMatrix({
      origin: "HAN",
      destination: "SGN",
      outboundFares,
      returnFares,
      directOnly: true,
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(summary.observedCombinationCount).toBe(1);
    expect(summary.cheapestCombination?.outboundDeal.id).toBe("out-verified");
    expect(summary.cheapestCombination?.needsVerification).toBe(false);
  });
});
