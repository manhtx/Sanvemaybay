import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { buildFlexibleDestinationMatrix } from "./flexibleDestinationMatrix";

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

describe("flexibleDestinationMatrix — multi-destination flexible date matrix", () => {
  it("aggregates across multiple destinations and deterministically ranks by total cost then freshness", () => {
    const outboundFares: Deal[] = [
      // HAN -> DAD (total 2.0M, freshness max(60m=1h, 120m=2h) = 2h)
      makeDeal({
        id: "han-dad-out",
        fromCode: "HAN",
        toCode: "DAD",
        to: "Đà Nẵng",
        departDate: "2026-12-10",
        price: 1_000_000,
        freshnessMinutes: 60,
      }),
      // HAN -> SGN (total 2.0M, freshness max(30m=0.5h, 30m=0.5h) = 0.5h) -> fresher tie-breaker wins!
      makeDeal({
        id: "han-sgn-out",
        fromCode: "HAN",
        toCode: "SGN",
        to: "TP. Hồ Chí Minh",
        departDate: "2026-12-11",
        price: 1_100_000,
        freshnessMinutes: 30,
      }),
      // HAN -> PQC (total 1.8M, freshness 3h) -> cheapest overall
      makeDeal({
        id: "han-pqc-out",
        fromCode: "HAN",
        toCode: "PQC",
        to: "Phú Quốc",
        departDate: "2026-12-12",
        price: 900_000,
        freshnessMinutes: 180,
      }),
    ];

    const returnFares: Deal[] = [
      makeDeal({
        id: "dad-han-ret",
        fromCode: "DAD",
        toCode: "HAN",
        departDate: "2026-12-14", // +4d
        price: 1_000_000,
        freshnessMinutes: 120,
      }),
      makeDeal({
        id: "sgn-han-ret",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-14", // +3d
        price: 900_000,
        freshnessMinutes: 30,
      }),
      makeDeal({
        id: "pqc-han-ret",
        fromCode: "PQC",
        toCode: "HAN",
        departDate: "2026-12-17", // +5d
        price: 900_000,
        freshnessMinutes: 120,
      }),
    ];

    const summary = buildFlexibleDestinationMatrix({
      origin: "han",
      destinations: ["dad", "sgn", "pqc", "han", "SGN"], // includes origin & duplicate
      outboundFares,
      returnFares,
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(summary.origin).toBe("HAN");
    expect(summary.destinations).toEqual(["DAD", "SGN", "PQC"]);
    expect(summary.totalObservedCombinations).toBe(3);
    expect(summary.eligibleOpportunityCount).toBe(3);

    expect(summary.opportunities.map((o) => [o.rank, o.destination, o.totalPrice, o.combinedFreshnessHours])).toEqual([
      [1, "PQC", 1_800_000, 3],
      [2, "SGN", 2_000_000, 0.5],
      [3, "DAD", 2_000_000, 2],
    ]);

    expect(summary.cheapestOpportunity?.destination).toBe("PQC");
    expect(summary.cheapestOpportunity?.durationDays).toBe(5);
    expect(summary.destinationSummaries.map((d) => d.destination)).toEqual([
      "PQC",
      "SGN",
      "DAD",
    ]);
  });

  it("excludes stale and invalid fares per tripMatrix rules without double-counting", () => {
    const outboundFares: Deal[] = [
      makeDeal({
        id: "dad-valid-out",
        fromCode: "HAN",
        toCode: "DAD",
        departDate: "2026-12-10",
        price: 1_200_000,
        freshnessMinutes: 60,
      }),
      makeDeal({
        id: "dad-stale-out",
        fromCode: "HAN",
        toCode: "DAD",
        departDate: "2026-12-11",
        price: 500_000,
        freshnessMinutes: 49 * 60, // > 48h
      }),
      makeDeal({
        id: "sgn-invalid-price",
        fromCode: "HAN",
        toCode: "SGN",
        departDate: "2026-12-10",
        price: -100,
        freshnessMinutes: 30,
      }),
      makeDeal({
        id: "sgn-invalid-date",
        fromCode: "HAN",
        toCode: "SGN",
        departDate: "2026-02-30",
        price: 900_000,
        freshnessMinutes: 30,
      }),
    ];

    const returnFares: Deal[] = [
      makeDeal({
        id: "dad-valid-ret",
        fromCode: "DAD",
        toCode: "HAN",
        departDate: "2026-12-14",
        price: 1_100_000,
        freshnessMinutes: 120,
      }),
      makeDeal({
        id: "sgn-stale-ret",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-14",
        price: 700_000,
        freshnessMinutes: undefined,
        observedAt: "2026-12-01T00:00:00Z", // > 48h before 2026-12-07
      }),
    ];

    const summary = buildFlexibleDestinationMatrix({
      origin: "HAN",
      destinations: ["DAD", "SGN"],
      outboundFares,
      returnFares,
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(summary.staleExcludedCount).toBe(2);
    expect(summary.invalidExcludedCount).toBe(2);
    expect(summary.eligibleOpportunityCount).toBe(1);
    expect(summary.cheapestOpportunity?.destination).toBe("DAD");
    expect(summary.cheapestOpportunity?.totalPrice).toBe(2_300_000);
  });

  it("enforces optional maxBudget and limit filters and infers destinations when omitted", () => {
    const outboundFares: Deal[] = [
      makeDeal({
        id: "dad-out",
        fromCode: "HAN",
        toCode: "DAD",
        departDate: "2026-12-10",
        price: 1_000_000,
        freshnessMinutes: 60,
      }),
      makeDeal({
        id: "sgn-out",
        fromCode: "HAN",
        toCode: "SGN",
        departDate: "2026-12-10",
        price: 1_500_000,
        freshnessMinutes: 60,
      }),
      makeDeal({
        id: "pqc-out",
        fromCode: "HAN",
        toCode: "PQC",
        departDate: "2026-12-10",
        price: 1_800_000,
        freshnessMinutes: 60,
      }),
      // Different origin should not be inferred
      makeDeal({
        id: "other-origin",
        fromCode: "SGN",
        toCode: "BKK",
        departDate: "2026-12-10",
        price: 1_000_000,
        freshnessMinutes: 60,
      }),
    ];

    const returnFares: Deal[] = [
      makeDeal({
        id: "dad-ret",
        fromCode: "DAD",
        toCode: "HAN",
        departDate: "2026-12-13",
        price: 1_000_000, // total 2.0M (at exact budget)
        freshnessMinutes: 60,
      }),
      makeDeal({
        id: "sgn-ret",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-14",
        price: 1_500_000, // total 3.0M (> budget 2.5M)
        freshnessMinutes: 60,
      }),
      makeDeal({
        id: "pqc-ret",
        fromCode: "PQC",
        toCode: "HAN",
        departDate: "2026-12-15",
        price: 600_000, // total 2.4M (<= budget 2.5M)
        freshnessMinutes: 60,
      }),
    ];

    const summary = buildFlexibleDestinationMatrix({
      origin: "HAN",
      outboundFares,
      returnFares,
      maxBudget: 2_500_000,
      limit: 1,
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(summary.destinations).toEqual(["DAD", "PQC", "SGN"]);
    expect(summary.totalObservedCombinations).toBe(3);
    expect(summary.budgetExcludedCount).toBe(1);
    expect(summary.eligibleOpportunityCount).toBe(2);
    expect(summary.opportunities).toHaveLength(1);
    expect(summary.opportunities[0]?.destination).toBe("DAD");
    expect(summary.opportunities[0]?.totalPrice).toBe(2_000_000);

    const sgnSummary = summary.destinationSummaries.find(
      (d) => d.destination === "SGN",
    );
    expect(sgnSummary?.eligibleCombinationCount).toBe(0);
    expect(sgnSummary?.budgetExcludedCount).toBe(1);
    expect(sgnSummary?.cheapestCombination).toBeNull();
  });

  it("handles directOnly, startDate, custom durations, and empty inputs cleanly", () => {
    const emptyOrigin = buildFlexibleDestinationMatrix({
      origin: "   ",
      destinations: ["SGN"],
      outboundFares: [],
      returnFares: [],
    });
    expect(emptyOrigin.opportunities).toEqual([]);
    expect(emptyOrigin.cheapestOpportunity).toBeNull();

    const outboundFares: Deal[] = [
      makeDeal({
        id: "sgn-1stop-early",
        fromCode: "HAN",
        toCode: "SGN",
        departDate: "2026-12-10",
        price: 800_000,
        stops: 1,
      }),
      makeDeal({
        id: "sgn-direct-late",
        fromCode: "HAN",
        toCode: "SGN",
        departDate: "2026-12-12",
        price: 1_300_000,
        stops: 0,
      }),
    ];

    const returnFares: Deal[] = [
      makeDeal({
        id: "sgn-ret-12",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-12", // +2d from 10th
        price: 800_000,
        stops: 0,
      }),
      makeDeal({
        id: "sgn-ret-14",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2026-12-14", // +2d from 12th
        price: 1_100_000,
        stops: 0,
      }),
    ];

    const summary = buildFlexibleDestinationMatrix({
      origin: "HAN",
      destinations: ["SGN"],
      outboundFares,
      returnFares,
      durations: [2],
      directOnly: true,
      startDate: "2026-12-11",
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(summary.durations).toEqual([2]);
    expect(summary.eligibleOpportunityCount).toBe(1);
    expect(summary.cheapestOpportunity?.outboundDate).toBe("2026-12-12");
    expect(summary.cheapestOpportunity?.returnDate).toBe("2026-12-14");
    expect(summary.cheapestOpportunity?.totalPrice).toBe(2_400_000);
  });
});
