import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { buildTravelCalendar } from "./travelCalendar";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  const base: Deal = {
    id: "deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 2_100_000,
    normalPrice: 3_600_000,
    discount: 42,
    baselinePrice: 3_600_000,
    historicalDays: 14,
    freshnessMinutes: 120,
    currency: "VND",
    airline: "Vietjet Air",
    airlineCode: "VJ",
    departDate: "2027-01-28",
    duration: "1h 55m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "12h",
    image: "",
    flightNumber: "VJ901",
    aiInsight: {
      reason: "Giá thấp hơn trung vị 14 ngày.",
      tags: ["Thấp hơn trung vị"],
      risk: "low",
      riskDetails: "Bay thẳng.",
      recommendation: "buy_now",
      recommendationNote: "Nên chốt sớm.",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 2_100_000,
    realTotal: 2_100_000,
    tripType: "international",
    confidence: 85,
    dealScore: 78,
    needsVerification: false,
    linkKind: "live_source",
    observedAt: "2026-12-16T06:00:00Z",
    ...overrides,
  };
  return base;
}

describe("buildTravelCalendar", () => {
  const nowIso = "2026-12-16T08:00:00Z";

  it("deterministically groups fares by month and Vietnamese holiday window without mutating inputs", () => {
    const fares: Deal[] = [
      Object.freeze(
        makeDeal({
          id: "tet-han-sgn-1",
          from: "Hà Nội",
          fromCode: "HAN",
          to: "TP. Hồ Chí Minh",
          toCode: "SGN",
          country: "Việt Nam",
          region: "domestic",
          tripType: "domestic",
          departDate: "2027-02-01",
          price: 2_400_000,
          normalPrice: 3_400_000,
          baselinePrice: 3_400_000,
          dealScore: 70,
          confidence: 88,
        }),
      ),
      Object.freeze(
        makeDeal({
          id: "tet-han-dad-2",
          from: "Hà Nội",
          fromCode: "HAN",
          to: "Đà Nẵng",
          toCode: "DAD",
          country: "Việt Nam",
          region: "domestic",
          tripType: "domestic",
          departDate: "2027-02-03",
          price: 1_500_000,
          normalPrice: 2_300_000,
          baselinePrice: 2_300_000,
          dealScore: 75,
          confidence: 82,
        }),
      ),
      Object.freeze(
        makeDeal({
          id: "apr-sgn-bkk-1",
          from: "TP. Hồ Chí Minh",
          fromCode: "SGN",
          to: "Bangkok",
          toCode: "BKK",
          departDate: "2027-04-30",
          price: 1_850_000,
          normalPrice: 3_200_000,
          baselinePrice: 3_200_000,
          dealScore: 84,
          confidence: 90,
        }),
      ),
      Object.freeze(
        makeDeal({
          id: "apr-sgn-bkk-2",
          from: "TP. Hồ Chí Minh",
          fromCode: "SGN",
          to: "Bangkok",
          toCode: "BKK",
          departDate: "2027-05-01",
          price: 2_050_000,
          normalPrice: 3_200_000,
          baselinePrice: 3_200_000,
          dealScore: 76,
          confidence: 86,
        }),
      ),
    ];
    const frozenInput = Object.freeze([...fares]);

    const first = buildTravelCalendar(frozenInput, { nowIso });
    const second = buildTravelCalendar(frozenInput, { nowIso });

    expect(first).toEqual(second);
    expect(first.months.map((m) => m.monthKey)).toEqual(["2027-02", "2027-04", "2027-05"]);

    const feb = first.months[0];
    expect(feb.fareCount).toBe(2);
    expect(feb.lowestBasePrice).toBe(1_500_000);
    expect(feb.bestDeal.id).toBe("tet-han-dad-2");
    expect(feb.holidayWindowsInMonth).toContain("tet-nguyen-dan-2027");
    expect(feb.confidenceTier).toBe("high");

    const tetWindow = first.holidayWindows.find((h) => h.window.id === "tet-nguyen-dan-2027");
    expect(tetWindow?.hasObservedFares).toBe(true);
    expect(tetWindow?.fareCount).toBe(2);
    expect(tetWindow?.lowestBasePrice).toBe(1_500_000);

    const apr30Window = first.holidayWindows.find((h) => h.window.id === "thong-nhat-lao-dong-2027");
    expect(apr30Window?.hasObservedFares).toBe(true);
    expect(apr30Window?.fareCount).toBe(2);
    expect(apr30Window?.lowestBasePrice).toBe(1_850_000);

    const sepWindow = first.holidayWindows.find((h) => h.window.id === "quoc-khanh-2027");
    expect(sepWindow?.hasObservedFares).toBe(false);
    expect(sepWindow?.lowestBasePrice).toBeNull();
  });

  it("excludes stale (>48h) and invalid (non-positive price or bad date) fares", () => {
    const fares: Deal[] = [
      makeDeal({ id: "fresh-ok", departDate: "2027-03-10", price: 1_900_000, freshnessMinutes: 48 * 60 }),
      makeDeal({ id: "stale-mins", departDate: "2027-03-11", price: 900_000, freshnessMinutes: 48 * 60 + 1 }),
      makeDeal({
        id: "stale-observedAt",
        departDate: "2027-03-12",
        price: 850_000,
        freshnessMinutes: undefined,
        observedAt: "2026-12-13T00:00:00Z", // > 48h before 2026-12-16T08:00:00Z
      }),
      makeDeal({ id: "stale-linkKind", departDate: "2027-03-13", price: 800_000, linkKind: "stale" }),
      makeDeal({ id: "zero-price", departDate: "2027-03-14", price: 0 }),
      makeDeal({ id: "neg-price", departDate: "2027-03-15", price: -500_000 }),
      makeDeal({ id: "bad-date", departDate: "2027-02-30", price: 1_100_000 }),
      makeDeal({ id: "missing-date", departDate: "", price: 1_100_000 }),
    ];

    const result = buildTravelCalendar(fares, { nowIso });
    expect(result.summary.includedFares).toBe(1);
    expect(result.summary.staleExcludedCount).toBe(3);
    expect(result.summary.invalidExcludedCount).toBe(4);
    expect(result.months).toHaveLength(1);
    expect(result.months[0].bestDeal.id).toBe("fresh-ok");
  });

  it("applies confidence gating so low-sample/unverified outliers do not outrank verified high-confidence windows", () => {
    const fares: Deal[] = [
      // Month 2027-06: single unverified outlier with huge dealScore=95
      makeDeal({
        id: "unverified-outlier",
        departDate: "2027-06-10",
        price: 990_000,
        dealScore: 95,
        confidence: 30,
        historicalDays: 1,
        needsVerification: true,
        freshnessMinutes: undefined,
        observedAt: undefined,
      }),
      // Month 2027-05: verified multi-sample fares with dealScore=80 & high confidence
      makeDeal({
        id: "verified-1",
        departDate: "2027-05-12",
        price: 1_450_000,
        dealScore: 80,
        confidence: 88,
        historicalDays: 21,
        needsVerification: false,
        freshnessMinutes: 180,
      }),
      makeDeal({
        id: "verified-2",
        departDate: "2027-05-18",
        price: 1_550_000,
        dealScore: 76,
        confidence: 84,
        historicalDays: 21,
        needsVerification: false,
        freshnessMinutes: 240,
      }),
    ];

    const result = buildTravelCalendar(fares, { nowIso });
    expect(result.bestValueWindows.length).toBeGreaterThanOrEqual(2);
    expect(result.bestValueWindows[0].key).toBe("2027-05");
    expect(result.bestValueWindows[0].confidenceTier).toBe("high");
    expect(result.bestValueWindows[0].confidenceGated).toBe(true);

    const juneRanked = result.bestValueWindows.find((w) => w.key === "2027-06");
    expect(juneRanked?.confidenceTier).toBe("low");
    expect(juneRanked?.confidenceGated).toBe(false);
    expect(juneRanked?.dealStrengthScore).toBe(95);
    expect(juneRanked!.valueRank).toBeGreaterThan(result.bestValueWindows[0].valueRank);
  });

  it("filters by origin, maxBudgetVnd, include20kgBaggage, and minConfidence", () => {
    const fares: Deal[] = [
      makeDeal({
        id: "han-sin",
        fromCode: "HAN",
        toCode: "SIN",
        to: "Singapore",
        airline: "Vietjet Air",
        airlineCode: "VJ",
        departDate: "2027-03-05",
        price: 1_900_000,
        confidence: 82,
      }),
      makeDeal({
        id: "sgn-bkk",
        fromCode: "SGN",
        from: "TP. Hồ Chí Minh",
        toCode: "BKK",
        to: "Bangkok",
        airline: "Vietnam Airlines",
        airlineCode: "VN",
        departDate: "2027-03-06",
        price: 2_300_000,
        confidence: 90,
      }),
    ];

    const hanOnly = buildTravelCalendar(fares, { originCode: "HAN", nowIso });
    expect(hanOnly.summary.includedFares).toBe(1);
    expect(hanOnly.months[0].bestDeal.id).toBe("han-sin");

    // With 20kg baggage added for Vietjet international, 1.9M + baggage exceeds 2.1M budget
    const strictBudgetWithBag = buildTravelCalendar(fares, {
      originCode: "HAN",
      maxBudgetVnd: 2_100_000,
      include20kgBaggage: true,
      nowIso,
    });
    expect(strictBudgetWithBag.summary.includedFares).toBe(0);
    expect(strictBudgetWithBag.summary.budgetExcludedCount).toBe(1);

    const highConfidenceOnly = buildTravelCalendar(fares, {
      minConfidence: 85,
      nowIso,
    });
    expect(highConfidenceOnly.summary.includedFares).toBe(1);
    expect(highConfidenceOnly.summary.lowConfidenceExcludedCount).toBe(1);
    expect(highConfidenceOnly.months[0].bestDeal.id).toBe("sgn-bkk");
  });
});
