import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { buildRouteCalendar90Days, parseRoutePairSlug } from "./routeCalendar";

function makeDeal(overrides: Partial<Deal>): Deal {
  const price = overrides.price ?? 1_650_000;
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
    currency: "VND",
    discount: overrides.discount ?? 31,
    discountPercent: overrides.discountPercent !== undefined ? overrides.discountPercent : 31,
    airline: overrides.airline ?? "Vietjet Air",
    airlineCode: overrides.airlineCode ?? "VJ",
    flightNumber: "VJ 121",
    departDate: overrides.departDate ?? "2026-12-15",
    returnDate: overrides.returnDate ?? "2026-12-19",
    duration: overrides.duration ?? "2h05",
    stops: overrides.stops ?? 0,
    stopCity: null,
    expiresIn: overrides.expiresIn ?? "Cập nhật 3 giờ trước",
    freshnessMinutes: overrides.freshnessMinutes ?? 180,
    observedAt: overrides.observedAt ?? "2026-12-07T09:00:00Z",
    confidence: overrides.confidence ?? 0.78,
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

describe("routeCalendar — Phase 4.1 90-day observed price heatmap", () => {
  it("parses valid IATA route pair slugs and rejects malformed or identical airport pairs", () => {
    expect(parseRoutePairSlug("han-sgn")).toEqual({ origin: "HAN", destination: "SGN" });
    expect(parseRoutePairSlug("CXR-BKK")).toEqual({ origin: "CXR", destination: "BKK" });
    expect(parseRoutePairSlug("HAN-HAN")).toBeNull();
    expect(parseRoutePairSlug("invalid")).toBeNull();
  });

  it("builds a 90-day grid, picks daily minimum price, classifies tiers, and shows freshness age", () => {
    const fares: Deal[] = [
      makeDeal({ id: "d1", departDate: "2026-12-10", price: 1_450_000, freshnessMinutes: 120 }),
      makeDeal({ id: "d1b", departDate: "2026-12-10", price: 2_100_000, freshnessMinutes: 60 }),
      makeDeal({ id: "d2", departDate: "2026-12-14", price: 1_750_000, freshnessMinutes: 300 }),
      makeDeal({ id: "d3", departDate: "2026-12-20", price: 2_250_000, freshnessMinutes: 600 }),
      makeDeal({ id: "d4", departDate: "2027-01-28", price: 3_600_000, freshnessMinutes: 90 }),
    ];

    const summary = buildRouteCalendar90Days({
      origin: "HAN",
      destination: "SGN",
      fares,
      startDate: "2026-12-07",
      horizonDays: 90,
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(summary.horizonDays).toBe(90);
    const totalRenderedDays = summary.months.reduce((acc, m) => acc + m.days.length, 0);
    expect(totalRenderedDays).toBe(90);
    expect(summary.observedDayCount).toBe(4);
    expect(summary.lowestPrice).toBe(1_450_000);
    expect(summary.lowestDate).toBe("2026-12-10");

    const allDays = summary.months.flatMap((m) => m.days);
    const dec10 = allDays.find((d) => d.date === "2026-12-10")!;
    expect(dec10.minPrice).toBe(1_450_000);
    expect(dec10.observationCount).toBe(2);
    expect(dec10.tier).toBe("cheapest");
    expect(dec10.freshnessLabel).toBe("2h trước");

    const jan28 = allDays.find((d) => d.date === "2027-01-28")!;
    expect(jan28.tier).toBe("high");
  });

  it("Section 2.2 production regression: excludes 182h stale CXR-BKK (-93.6%) and 128h CZ fares by default (<=48h) and flags needs_verification when fresh", () => {
    const cxrBkk182h = makeDeal({
      id: "cxr-bkk-9g-182h",
      from: "Nha Trang",
      fromCode: "CXR",
      to: "Bangkok",
      toCode: "BKK",
      departDate: "2027-01-08",
      airline: "9G",
      airlineCode: "9G",
      stops: 1,
      duration: "22h25",
      price: 6_159_955,
      normalPrice: 96_590_110,
      discountPercent: null,
      confidence: 0.25,
      freshnessMinutes: 182 * 60,
      observedAt: "2026-11-29T22:00:00Z",
    });
    const cxrBkk128h = makeDeal({
      id: "cxr-bkk-cz-128h",
      from: "Nha Trang",
      fromCode: "CXR",
      to: "Bangkok",
      toCode: "BKK",
      departDate: "2027-01-10",
      airline: "China Southern",
      airlineCode: "CZ",
      stops: 1,
      duration: "16h40",
      price: 9_682_521,
      normalPrice: 96_742_462,
      discountPercent: null,
      confidence: 0.25,
      freshnessMinutes: 128 * 60,
    });
    const freshNeedsVerify = makeDeal({
      id: "cxr-bkk-fresh-outlier",
      fromCode: "CXR",
      toCode: "BKK",
      departDate: "2027-01-12",
      price: 6_159_955,
      normalPrice: 18_500_000,
      discountPercent: 66.7,
      needsVerification: true,
      freshnessMinutes: 240,
    });

    const summary = buildRouteCalendar90Days({
      origin: "CXR",
      destination: "BKK",
      fares: [cxrBkk182h, cxrBkk128h, freshNeedsVerify],
      startDate: "2026-12-07",
      horizonDays: 90,
      nowIso: "2026-12-07T12:00:00Z",
    });

    // Both 182h and 128h rows are strictly excluded from the default <=48h calendar
    expect(summary.staleExcludedCount).toBe(2);
    expect(summary.observedDayCount).toBe(1);

    const allDays = summary.months.flatMap((m) => m.days);
    expect(allDays.find((d) => d.date === "2027-01-08")?.minPrice).toBeNull();
    expect(allDays.find((d) => d.date === "2027-01-10")?.minPrice).toBeNull();

    const jan12 = allDays.find((d) => d.date === "2027-01-12")!;
    expect(jan12.minPrice).toBe(6_159_955);
    expect(jan12.needsVerification).toBe(true);
  });
});
