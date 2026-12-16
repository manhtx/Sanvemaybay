import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import {
  buildOriginMonthCheapestMatrix,
  buildRollingMonthOptions,
} from "./exploreWindows";

function makeDeal(overrides: Partial<Deal>): Deal {
  const price = overrides.price ?? 1_500_000;
  return {
    id: overrides.id ?? "deal-1",
    from: overrides.from ?? "Hải Phòng",
    fromCode: overrides.fromCode ?? "HPH",
    to: overrides.to ?? "TP. Hồ Chí Minh",
    toCode: overrides.toCode ?? "SGN",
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
    flightNumber: "VJ 271",
    departDate: overrides.departDate ?? "2027-01-15",
    returnDate: overrides.returnDate ?? "2027-01-18",
    duration: overrides.duration ?? "2h00",
    stops: overrides.stops ?? 0,
    stopCity: null,
    expiresIn: "Cập nhật 2 giờ trước",
    freshnessMinutes: overrides.freshnessMinutes ?? 120,
    observedAt: overrides.observedAt ?? "2026-12-16T05:00:00Z",
    confidence: overrides.confidence ?? 0.8,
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

describe("exploreWindows", () => {
  it("generates rolling YYYY-MM month options across year boundaries", () => {
    const options = buildRollingMonthOptions("2026-12-16T07:04:06Z", 4);
    expect(options).toEqual([
      { value: "ALL", label: "90 ngày tới (mọi tháng)" },
      { value: "2026-12", label: "Tháng 12/2026" },
      { value: "2027-01", label: "Tháng 01/2027" },
      { value: "2027-02", label: "Tháng 02/2027" },
      { value: "2027-03", label: "Tháng 03/2027" },
    ]);
  });

  it("supports Date objects and custom month counts", () => {
    const options = buildRollingMonthOptions(new Date("2027-05-03T00:00:00Z"), 2);
    expect(options).toEqual([
      { value: "ALL", label: "90 ngày tới (mọi tháng)" },
      { value: "2027-05", label: "Tháng 05/2027" },
      { value: "2027-06", label: "Tháng 06/2027" },
    ]);

    expect(buildRollingMonthOptions("2027-05-03", 0)).toEqual([
      { value: "ALL", label: "90 ngày tới (mọi tháng)" },
    ]);
  });

  it("aggregates cheapest destination per origin and month including HPH", () => {
    const months = buildRollingMonthOptions("2026-12-16", 3);
    const origins = [
      { code: "HAN", label: "Hà Nội (HAN)" },
      { code: "HPH", label: "Hải Phòng (HPH)" },
      { code: "ALL", label: "Mọi sân bay xuất phát" },
    ];

    const fares: Deal[] = [
      makeDeal({
        id: "han-dad-dec",
        from: "Hà Nội",
        fromCode: "HAN",
        to: "Đà Nẵng",
        toCode: "DAD",
        departDate: "2026-12-22",
        price: 1_250_000,
      }),
      makeDeal({
        id: "han-pqc-dec",
        from: "Hà Nội",
        fromCode: "HAN",
        to: "Phú Quốc",
        toCode: "PQC",
        departDate: "2026-12-24",
        price: 1_950_000,
      }),
      makeDeal({
        id: "hph-dad-jan",
        from: "Hải Phòng",
        fromCode: "HPH",
        to: "Đà Nẵng",
        toCode: "DAD",
        departDate: "2027-01-10",
        price: 1_100_000,
      }),
      makeDeal({
        id: "hph-sgn-jan",
        from: "Hải Phòng",
        fromCode: "HPH",
        to: "TP. Hồ Chí Minh",
        toCode: "SGN",
        departDate: "2027-01-18",
        price: 1_480_000,
      }),
      makeDeal({
        id: "hph-cxr-feb-stale",
        from: "Hải Phòng",
        fromCode: "HPH",
        to: "Nha Trang",
        toCode: "CXR",
        departDate: "2027-02-05",
        price: 900_000,
        freshnessMinutes: 60 * 72, // stale > 48h
      }),
    ];

    const matrix = buildOriginMonthCheapestMatrix(fares, {
      origins,
      months,
      nowIso: "2026-12-16T07:04:06Z",
    });

    expect(matrix.months.map((m) => m.value)).toEqual(["2026-12", "2027-01", "2027-02"]);
    expect(matrix.rows.map((r) => r.originCode)).toEqual(["HAN", "HPH"]);

    const hanRow = matrix.rows[0];
    expect(hanRow.cells[0].cheapest?.destinationCode).toBe("DAD");
    expect(hanRow.cells[0].cheapest?.lowestEffectivePrice).toBe(1_250_000);
    expect(hanRow.cells[1].cheapest).toBeNull();
    expect(hanRow.cells[2].cheapest).toBeNull();

    const hphRow = matrix.rows[1];
    expect(hphRow.cells[0].cheapest).toBeNull();
    expect(hphRow.cells[1].cheapest?.destinationCode).toBe("DAD");
    expect(hphRow.cells[1].cheapest?.lowestEffectivePrice).toBe(1_100_000);
    // Stale 72h fare in 2027-02 must be excluded
    expect(hphRow.cells[2].cheapest).toBeNull();
  });

  it("respects include20kgBaggage and maxBudgetVnd when picking matrix winners", () => {
    const months = buildRollingMonthOptions("2027-01-01", 1);
    const origins = [{ code: "HPH", label: "Hải Phòng (HPH)" }];
    const fares: Deal[] = [
      makeDeal({
        id: "hph-sgn-vj",
        fromCode: "HPH",
        toCode: "SGN",
        to: "TP. Hồ Chí Minh",
        airline: "Vietjet Air",
        airlineCode: "VJ",
        departDate: "2027-01-12",
        price: 1_900_000, // + 432,000 for 2 legs 20kg = 2,332,000
      }),
      makeDeal({
        id: "hph-dad-vn",
        fromCode: "HPH",
        toCode: "DAD",
        to: "Đà Nẵng",
        airline: "Vietnam Airlines",
        airlineCode: "VN",
        departDate: "2027-01-14",
        price: 2_100_000, // + 0 = 2,100,000
      }),
    ];

    const withBaggage = buildOriginMonthCheapestMatrix(fares, {
      origins,
      months,
      include20kgBaggage: true,
      nowIso: "2027-01-01T00:00:00Z",
    });
    expect(withBaggage.rows[0].cells[0].cheapest?.destinationCode).toBe("DAD");
    expect(withBaggage.rows[0].cells[0].cheapest?.lowestEffectivePrice).toBe(2_100_000);

    const underBudget = buildOriginMonthCheapestMatrix(fares, {
      origins,
      months,
      include20kgBaggage: true,
      maxBudgetVnd: 2_000_000,
      nowIso: "2027-01-01T00:00:00Z",
    });
    expect(underBudget.rows[0].cells[0].cheapest).toBeNull();
  });
});
