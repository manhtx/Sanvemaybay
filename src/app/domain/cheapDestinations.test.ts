import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { rankCheapDestinations } from "./cheapDestinations";

function makeDeal(overrides: Partial<Deal>): Deal {
  const price = overrides.price ?? 1_500_000;
  return {
    id: overrides.id ?? "deal-1",
    from: overrides.from ?? "Hà Nội",
    fromCode: overrides.fromCode ?? "HAN",
    to: overrides.to ?? "Đà Nẵng",
    toCode: overrides.toCode ?? "DAD",
    country: overrides.country ?? "Việt Nam",
    price,
    advertisedTotal: price,
    realTotal: price,
    normalPrice: overrides.normalPrice ?? 2_200_000,
    currency: "VND",
    discount: 0,
    discountPercent: null,
    airline: overrides.airline ?? "Vietjet Air",
    airlineCode: overrides.airlineCode ?? "VJ",
    flightNumber: "VJ 501",
    departDate: overrides.departDate ?? "2027-01-15",
    returnDate: overrides.returnDate ?? "2027-01-18",
    duration: overrides.duration ?? "1h20",
    stops: overrides.stops ?? 0,
    stopCity: null,
    expiresIn: "Cập nhật 2 giờ trước",
    freshnessMinutes: overrides.freshnessMinutes ?? 120,
    observedAt: overrides.observedAt ?? "2026-12-07T10:00:00Z",
    confidence: overrides.confidence ?? 0.7,
    needsVerification: overrides.needsVerification ?? false,
    image: "",
    seatsLeft: 0,
    tripType: overrides.tripType ?? "domestic",
    region: overrides.region ?? "domestic",
    hiddenCosts: [],
    aiInsight: {
      savingScore: 75,
      reason: "",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "wait",
      recommendationNote: "",
    },
  };
}

describe("cheapDestinations — Phase 4.2 'Đi đâu rẻ từ [sân bay] trong [tháng]'", () => {
  it("filters by origin airport, departure month, and budget, ranking destinations ascending by price", () => {
    const fares: Deal[] = [
      makeDeal({ id: "han-dad", fromCode: "HAN", toCode: "DAD", to: "Đà Nẵng", departDate: "2027-01-12", price: 1_450_000 }),
      makeDeal({ id: "han-pqc", fromCode: "HAN", toCode: "PQC", to: "Phú Quốc", departDate: "2027-01-19", price: 2_350_000 }),
      makeDeal({ id: "han-bkk", fromCode: "HAN", toCode: "BKK", to: "Bangkok", country: "Thái Lan", tripType: "international", region: "asia", departDate: "2027-01-22", price: 3_100_000 }),
      makeDeal({ id: "sgn-dad", fromCode: "SGN", toCode: "DAD", to: "Đà Nẵng", departDate: "2027-01-12", price: 1_100_000 }),
      makeDeal({ id: "han-sin-feb", fromCode: "HAN", toCode: "SIN", to: "Singapore", departDate: "2027-02-10", price: 2_800_000 }),
    ];

    const ranked = rankCheapDestinations(fares, {
      originCode: "HAN",
      departMonth: "2027-01",
      maxBudgetVnd: 3_000_000,
      nowIso: "2026-12-07T12:00:00Z",
    });

    expect(ranked.map((r) => r.destinationCode)).toEqual(["DAD", "PQC"]);
    expect(ranked[0].lowestEffectivePrice).toBe(1_450_000);
    expect(ranked[1].lowestEffectivePrice).toBe(2_350_000);
  });

  it("re-ranks fairly when include20kgBaggage is enabled (VN 0đ baggage beats slightly cheaper VJ + 2x216k)", () => {
    const fares: Deal[] = [
      makeDeal({
        id: "han-sgn-vj",
        fromCode: "HAN",
        toCode: "SGN",
        to: "TP.HCM",
        airline: "Vietjet Air",
        airlineCode: "VJ",
        price: 2_050_000, // + 432,000 (2x20kg) = 2,482,000
      }),
      makeDeal({
        id: "han-cxr-vn",
        fromCode: "HAN",
        toCode: "CXR",
        to: "Nha Trang",
        airline: "Vietnam Airlines",
        airlineCode: "VN",
        price: 2_290_000, // + 0 (23kg included) = 2,290,000
      }),
    ];

    const withoutBaggage = rankCheapDestinations(fares, {
      originCode: "HAN",
      departMonth: "2027-01",
      include20kgBaggage: false,
      nowIso: "2026-12-07T12:00:00Z",
    });
    expect(withoutBaggage[0].destinationCode).toBe("SGN");

    const with20kg = rankCheapDestinations(fares, {
      originCode: "HAN",
      departMonth: "2027-01",
      include20kgBaggage: true,
      nowIso: "2026-12-07T12:00:00Z",
    });
    expect(with20kg[0].destinationCode).toBe("CXR");
    expect(with20kg[0].lowestEffectivePrice).toBe(2_290_000);
    expect(with20kg[1].destinationCode).toBe("SGN");
    expect(with20kg[1].lowestEffectivePrice).toBe(2_482_000);
  });

  it("Section 2.2 regression: excludes 182h stale CXR-BKK (6,159,955 vs 96,590,110) and 67h DAD-HKG rows (>48h)", () => {
    const section22Fares: Deal[] = [
      makeDeal({
        id: "cxr-bkk-182h",
        fromCode: "CXR",
        toCode: "BKK",
        to: "Bangkok",
        departDate: "2027-01-08",
        price: 6_159_955,
        normalPrice: 96_590_110,
        freshnessMinutes: 182 * 60,
      }),
      makeDeal({
        id: "dad-hkg-67h",
        fromCode: "DAD",
        toCode: "HKG",
        to: "Hồng Kông",
        departDate: "2027-01-13",
        price: 3_353_591,
        normalPrice: 15_316_000,
        freshnessMinutes: 67 * 60,
      }),
      makeDeal({
        id: "dad-hkg-fresh",
        fromCode: "DAD",
        toCode: "HKG",
        to: "Hồng Kông",
        country: "Hồng Kông",
        tripType: "international",
        region: "asia",
        departDate: "2027-01-15",
        price: 3_420_000,
        freshnessMinutes: 180,
      }),
    ];

    expect(
      rankCheapDestinations(section22Fares, {
        originCode: "CXR",
        departMonth: "2027-01",
        nowIso: "2026-12-07T12:00:00Z",
      }),
    ).toHaveLength(0);

    const dadRanked = rankCheapDestinations(section22Fares, {
      originCode: "DAD",
      departMonth: "2027-01",
      nowIso: "2026-12-07T12:00:00Z",
    });
    expect(dadRanked).toHaveLength(1);
    expect(dadRanked[0].bestDeal.id).toBe("dad-hkg-fresh");
  });
});
