import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import type { WatchIntent } from "./watch";
import {
  evaluateWatchAgainstDeals,
  evaluateWatchesAgainstDeals,
} from "./watchEvaluationView";

function makeWatch(overrides: Partial<WatchIntent> = {}): WatchIntent {
  return {
    id: overrides.id ?? "watch-1",
    originCode: overrides.originCode ?? "HAN",
    originName: overrides.originName ?? "Hà Nội",
    destinationCode: overrides.destinationCode ?? "BKK",
    destinationName: overrides.destinationName ?? "Bangkok",
    dateFrom: overrides.dateFrom ?? null,
    dateTo: overrides.dateTo ?? null,
    returnDate: overrides.returnDate ?? null,
    tripType: overrides.tripType ?? null,
    cabin: overrides.cabin ?? null,
    passengers: overrides.passengers ?? 1,
    currency: overrides.currency ?? "VND",
    locationScope: overrides.locationScope ?? "exact",
    targetPrice: "targetPrice" in overrides ? overrides.targetPrice : 3_000_000,
    latestPrice: overrides.latestPrice ?? null,
    maxStops: "maxStops" in overrides ? overrides.maxStops : null,
    status: overrides.status ?? "monitoring",
    frequency: overrides.frequency ?? "daily",
    email: overrides.email ?? "user@example.com",
    channel: overrides.channel ?? "email",
    createdAt: overrides.createdAt ?? "2026-12-01T00:00:00Z",
    updatedAt: overrides.updatedAt ?? "2026-12-01T00:00:00Z",
  };
}

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: overrides.id ?? "deal-1",
    from: overrides.from ?? "Hà Nội",
    fromCode: overrides.fromCode ?? "HAN",
    to: overrides.to ?? "Bangkok",
    toCode: overrides.toCode ?? "BKK",
    country: overrides.country ?? "Thailand",
    region: overrides.region ?? "asia",
    price: overrides.price ?? 2_800_000,
    normalPrice: overrides.normalPrice ?? 4_200_000,
    discount: overrides.discount ?? 33,
    currency: overrides.currency ?? "VND",
    airline: overrides.airline ?? "Vietjet Air",
    airlineCode: overrides.airlineCode ?? "VJ",
    departDate: overrides.departDate ?? "2026-12-20",
    returnDate: overrides.returnDate,
    duration: overrides.duration ?? "1h 55m",
    stops: overrides.stops ?? 0,
    stopCity: overrides.stopCity ?? null,
    seatsLeft: overrides.seatsLeft ?? 5,
    expiresIn: overrides.expiresIn ?? "24h",
    image: overrides.image ?? "",
    flightNumber: overrides.flightNumber ?? "VJ901",
    aiInsight: overrides.aiInsight ?? {
      reason: "Giá tốt",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "buy_now",
      recommendationNote: "",
      savingScore: 80,
    },
    hiddenCosts: overrides.hiddenCosts ?? [],
    advertisedTotal: overrides.advertisedTotal ?? 2_800_000,
    realTotal: overrides.realTotal ?? 2_800_000,
    tripType: overrides.tripType ?? "international",
    freshnessMinutes: overrides.freshnessMinutes ?? 45,
    linkKind: overrides.linkKind ?? "indicative",
    dealScore: overrides.dealScore ?? 75,
  };
}

describe("watchEvaluationView", () => {
  it("returns target_met with lowest observed deal and negative priceDeltaVnd", () => {
    const watch = makeWatch({ targetPrice: 3_000_000 });
    const deals = [
      makeDeal({ id: "deal-high", price: 3_200_000 }),
      makeDeal({ id: "deal-mid", price: 2_900_000 }),
      makeDeal({ id: "deal-best", price: 2_650_000 }),
    ];

    const result = evaluateWatchAgainstDeals(watch, deals);

    expect(result.status).toBe("target_met");
    expect(result.bestDeal?.id).toBe("deal-best");
    expect(result.lowestObservedPriceVnd).toBe(2_650_000);
    expect(result.priceDeltaVnd).toBe(-350_000);
    expect(result.observedMatchCount).toBe(3);
  });

  it("returns target_met with 0 delta when lowest deal equals targetPrice", () => {
    const watch = makeWatch({ targetPrice: 3_000_000 });
    const deals = [makeDeal({ id: "deal-exact", price: 3_000_000 })];

    const result = evaluateWatchAgainstDeals(watch, deals);

    expect(result.status).toBe("target_met");
    expect(result.bestDeal?.id).toBe("deal-exact");
    expect(result.priceDeltaVnd).toBe(0);
  });

  it("returns above_target with positive priceDeltaVnd when matching deals exceed targetPrice", () => {
    const watch = makeWatch({ targetPrice: 3_000_000 });
    const deals = [
      makeDeal({ id: "deal-expensive", price: 3_900_000 }),
      makeDeal({ id: "deal-closest", price: 3_350_000 }),
      makeDeal({ id: "deal-other-route", fromCode: "SGN", toCode: "SIN", price: 1_500_000 }),
    ];

    const result = evaluateWatchAgainstDeals(watch, deals);

    expect(result.status).toBe("above_target");
    expect(result.bestDeal?.id).toBe("deal-closest");
    expect(result.lowestObservedPriceVnd).toBe(3_350_000);
    expect(result.priceDeltaVnd).toBe(350_000);
    expect(result.observedMatchCount).toBe(2);
  });

  it("returns target_met with null priceDeltaVnd when watch has no targetPrice", () => {
    const watch = makeWatch({ targetPrice: null });
    const deals = [
      makeDeal({ id: "deal-1", price: 2_900_000 }),
      makeDeal({ id: "deal-2", price: 2_400_000 }),
    ];

    const result = evaluateWatchAgainstDeals(watch, deals);

    expect(result.status).toBe("target_met");
    expect(result.bestDeal?.id).toBe("deal-2");
    expect(result.lowestObservedPriceVnd).toBe(2_400_000);
    expect(result.priceDeltaVnd).toBeNull();
  });

  it("returns no_recent_data when no deals match route, date bounds, or maxStops", () => {
    const watch = makeWatch({
      dateFrom: "2026-12-15",
      dateTo: "2026-12-25",
      maxStops: 0,
      targetPrice: 3_000_000,
    });
    const deals = [
      makeDeal({ id: "wrong-date", departDate: "2026-12-28", price: 2_000_000 }),
      makeDeal({ id: "too-many-stops", stops: 1, price: 2_000_000 }),
      makeDeal({ id: "wrong-route", toCode: "SIN", price: 2_000_000 }),
    ];

    const result = evaluateWatchAgainstDeals(watch, deals);

    expect(result.status).toBe("no_recent_data");
    expect(result.bestDeal).toBeNull();
    expect(result.lowestObservedPriceVnd).toBeNull();
    expect(result.priceDeltaVnd).toBeNull();
    expect(result.observedMatchCount).toBe(0);
  });

  it("returns no_recent_data for paused, expired, or sync_failed watches", () => {
    const deals = [makeDeal({ id: "deal-1", price: 2_000_000 })];

    for (const status of ["paused", "expired", "sync_failed"] as const) {
      const result = evaluateWatchAgainstDeals(makeWatch({ status }), deals);
      expect(result.status).toBe("no_recent_data");
      expect(result.bestDeal).toBeNull();
    }
  });

  it("supports metro location scope matching via evaluateWatchMatch", () => {
    const watch = makeWatch({
      destinationCode: "BKK_ALL",
      locationScope: "metro",
      targetPrice: 3_000_000,
    });
    const deals = [
      makeDeal({ id: "dmk-deal", toCode: "DMK", price: 2_500_000 }),
    ];

    const result = evaluateWatchAgainstDeals(watch, deals);

    expect(result.status).toBe("target_met");
    expect(result.bestDeal?.id).toBe("dmk-deal");
    expect(result.priceDeltaVnd).toBe(-500_000);
  });

  it("excludes invalid, stale, historical, or overly old deals", () => {
    const watch = makeWatch({ targetPrice: 3_000_000 });
    const deals = [
      makeDeal({ id: "zero-price", price: 0 }),
      makeDeal({ id: "stale-link", price: 1_800_000, linkKind: "stale" }),
      makeDeal({ id: "historical-link", price: 1_900_000, linkKind: "historical" }),
      makeDeal({ id: "too-old", price: 2_000_000, freshnessMinutes: 1440 }),
      makeDeal({ id: "fresh-valid", price: 3_200_000, freshnessMinutes: 60 }),
    ];

    const result = evaluateWatchAgainstDeals(watch, deals, { maxFreshnessMinutes: 360 });

    expect(result.status).toBe("above_target");
    expect(result.bestDeal?.id).toBe("fresh-valid");
    expect(result.priceDeltaVnd).toBe(200_000);
  });

  it("evaluates multiple watches in batch via evaluateWatchesAgainstDeals", () => {
    const w1 = makeWatch({ id: "w1", destinationCode: "BKK", targetPrice: 3_000_000 });
    const w2 = makeWatch({ id: "w2", destinationCode: "SIN", targetPrice: 2_500_000 });
    const w3 = makeWatch({ id: "w3", destinationCode: "TYO_ALL", locationScope: "metro", targetPrice: 7_000_000 });

    const deals = [
      makeDeal({ id: "bkk", toCode: "BKK", price: 2_700_000 }),
      makeDeal({ id: "sin", toCode: "SIN", price: 3_100_000 }),
    ];

    const map = evaluateWatchesAgainstDeals([w1, w2, w3], deals);

    expect(map.get("w1")?.status).toBe("target_met");
    expect(map.get("w1")?.bestDeal?.id).toBe("bkk");
    expect(map.get("w2")?.status).toBe("above_target");
    expect(map.get("w2")?.priceDeltaVnd).toBe(600_000);
    expect(map.get("w3")?.status).toBe("no_recent_data");
  });
});
