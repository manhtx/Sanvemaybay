import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { buildTet2027RouteBoards, TET_2027_WINDOW } from "./tet2027";

function makeDeal(overrides: Partial<Deal>): Deal {
  const price = overrides.price ?? 2_850_000;
  return {
    id: overrides.id ?? "tet-1",
    from: overrides.from ?? "TP. Hồ Chí Minh",
    fromCode: overrides.fromCode ?? "SGN",
    to: overrides.to ?? "Hà Nội",
    toCode: overrides.toCode ?? "HAN",
    country: overrides.country ?? "Việt Nam",
    price,
    advertisedTotal: price,
    realTotal: price,
    normalPrice: overrides.normalPrice ?? 3_500_000,
    currency: "VND",
    discount: 0,
    discountPercent: null,
    airline: overrides.airline ?? "Vietjet Air",
    airlineCode: overrides.airlineCode ?? "VJ",
    flightNumber: "VJ 151",
    departDate: overrides.departDate ?? "2027-02-02",
    returnDate: overrides.returnDate ?? "",
    duration: "2h05",
    stops: 0,
    stopCity: null,
    expiresIn: "Cập nhật 1 giờ trước",
    freshnessMinutes: overrides.freshnessMinutes ?? 60,
    observedAt: "2026-12-07T11:00:00Z",
    confidence: 0.72,
    image: "",
    seatsLeft: 0,
    tripType: overrides.tripType ?? "domestic",
    region: overrides.region ?? "domestic",
    hiddenCosts: [],
    aiInsight: {
      savingScore: 78,
      reason: "",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "wait",
      recommendationNote: "",
    },
  };
}

describe("tet2027 — Phase 4.5 Tết Đinh Mùi 2027 domestic travel boards", () => {
  it("separates Chiều về quê (25/01–06/02/2027) and Chiều quay lại (08/02–20/02/2027) and adds 20kg Tết luggage fairly", () => {
    expect(TET_2027_WINDOW.lunarNewYearDay).toBe("2027-02-06");

    const fares: Deal[] = [
      // SGN -> HAN before Tet: Vietjet 2,950,000 (+216k 20kg = 3,166,000) vs Vietnam Airlines 3,090,000 (+0 = 3,090,000)
      makeDeal({
        id: "sgn-han-vj",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2027-02-02",
        airline: "Vietjet Air",
        airlineCode: "VJ",
        price: 2_950_000,
      }),
      makeDeal({
        id: "sgn-han-vn",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2027-02-03",
        airline: "Vietnam Airlines",
        airlineCode: "VN",
        price: 3_090_000,
      }),
      // HAN -> SGN after Tet: 2027-02-13
      makeDeal({
        id: "han-sgn-vj",
        fromCode: "HAN",
        toCode: "SGN",
        departDate: "2027-02-13",
        airline: "Vietjet Air",
        airlineCode: "VJ",
        price: 2_700_000,
      }),
    ];

    const boards = buildTet2027RouteBoards({
      fares,
      nowIso: "2026-12-07T12:00:00Z",
    });

    const sgnHan = boards.outboundHome.find((r) => r.definition.pair === "SGN-HAN")!;
    // Vietnam Airlines wins on true 20kg Tết luggage cost (3,090,000 < 3,166,000)!
    expect(sgnHan.bestDeal?.id).toBe("sgn-han-vn");
    expect(sgnHan.lowestBaseFare).toBe(3_090_000);
    expect(sgnHan.lowestWith20kgTetLuggage).toBe(3_090_000);
    expect(sgnHan.observedDatesCount).toBe(2);

    const hanSgn = boards.returnWork.find((r) => r.definition.pair === "HAN-SGN")!;
    expect(hanSgn.bestDeal?.id).toBe("han-sgn-vj");
    expect(hanSgn.lowestBaseFare).toBe(2_700_000);
    expect(hanSgn.lowestWith20kgTetLuggage).toBe(2_916_000);
  });

  it("Section 2.2 regression: never leaks international stale CXR-BKK (6,159,955 vs 96,590,110, 182h) or >48h domestic rows into Tết boards", () => {
    const fares: Deal[] = [
      makeDeal({
        id: "cxr-bkk-182h",
        fromCode: "CXR",
        toCode: "BKK",
        departDate: "2027-01-28",
        price: 6_159_955,
        normalPrice: 96_590_110,
        freshnessMinutes: 182 * 60,
        tripType: "international",
      }),
      makeDeal({
        id: "sgn-han-stale-90h",
        fromCode: "SGN",
        toCode: "HAN",
        departDate: "2027-02-01",
        price: 1_900_000,
        freshnessMinutes: 90 * 60,
      }),
    ];

    const boards = buildTet2027RouteBoards({
      fares,
      nowIso: "2026-12-07T12:00:00Z",
    });

    for (const row of [...boards.outboundHome, ...boards.returnWork]) {
      expect(row.bestDeal).toBeNull();
      expect(row.lowestBaseFare).toBeNull();
    }
  });
});
