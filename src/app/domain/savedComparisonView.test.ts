import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import {
  buildSavedComparisonView,
  formatDurationMinutesVi,
  formatRiskLabelVi,
} from "../components/SavedComparisonPanel";

function makeSavedDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "saved-1",
    opportunityId: "saved-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 2_000_000,
    normalPrice: 3_000_000,
    discount: 33,
    currency: "VND",
    airline: "VietJet Air",
    airlineCode: "VJ",
    departDate: "2026-12-20",
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật từ bản lưu",
    image: "",
    flightNumber: "VJ901",
    aiInsight: {
      reason: "Giá tốt hơn trung bình.",
      tags: ["Đã lưu"],
      risk: "low",
      riskDetails: "Ít biến động.",
      recommendation: "buy_now",
      recommendationNote: "Nên cân nhắc đặt sớm.",
      savingScore: 82,
    },
    hiddenCosts: [],
    advertisedTotal: 2_000_000,
    realTotal: 2_300_000,
    tripType: "international",
    confidence: 0.85,
    ...overrides,
  };
}

describe("savedComparisonView", () => {
  it("returns an empty view model when there are no saved deals", () => {
    expect(buildSavedComparisonView([])).toEqual({
      entries: [],
      cheapestRow: null,
      dominatedCount: 0,
    });
  });

  it("maps saved deals into comparison rows with ticketPrice, totalCost, durationMinutes, stops, risk, and refundPolicy", () => {
    const dealA = makeSavedDeal({
      id: "deal-a",
      fromCode: "HAN",
      toCode: "SIN",
      price: 2_400_000,
      realTotal: 2_750_000,
      duration: "3h 20m",
      stops: 0,
      refundPolicy: "Không hoàn vé",
      aiInsight: {
        reason: "Bay thẳng",
        tags: [],
        risk: "low",
        riskDetails: "",
        recommendation: "buy_now",
        recommendationNote: "",
        savingScore: 80,
      },
    });

    const dealB = makeSavedDeal({
      id: "deal-b",
      fromCode: "HAN",
      toCode: "SIN",
      price: 1_900_000,
      realTotal: 2_200_000,
      duration: "",
      stops: 1,
      refundPolicy: undefined,
      aiInsight: {
        reason: "Quá cảnh",
        tags: [],
        risk: "medium",
        riskDetails: "",
        recommendation: "wait",
        recommendationNote: "",
        savingScore: 60,
      },
    });

    const view = buildSavedComparisonView([dealA, dealB]);

    expect(view.cheapestRow?.id).toBe("deal-b");
    expect(view.entries).toHaveLength(2);

    expect(view.entries[0].row).toMatchObject({
      id: "deal-a",
      route: "HAN → SIN",
      ticketPrice: 2_400_000,
      totalCost: 2_750_000,
      durationMinutes: 200,
      stops: 0,
      risk: "low",
      refundPolicy: "Không hoàn vé",
    });
    expect(view.entries[0].isBestTotal).toBe(false);

    expect(view.entries[1].row).toMatchObject({
      id: "deal-b",
      route: "HAN → SIN",
      ticketPrice: 1_900_000,
      totalCost: 2_200_000,
      durationMinutes: undefined,
      stops: 1,
      risk: "medium",
      refundPolicy: undefined,
    });
    expect(view.entries[1].isBestTotal).toBe(true);
  });

  it("detects dominated options and preserves Pareto-optimal alternatives", () => {
    const best = makeSavedDeal({
      id: "optimal-fast-cheap",
      realTotal: 2_000_000,
      duration: "2h 0m",
      stops: 0,
    });
    const dominated = makeSavedDeal({
      id: "dominated-slow-costly",
      realTotal: 2_600_000,
      duration: "5h 30m",
      stops: 1,
    });
    const fasterCostlier = makeSavedDeal({
      id: "pareto-faster",
      realTotal: 2_500_000,
      duration: "1h 30m",
      stops: 0,
    });

    const view = buildSavedComparisonView([best, dominated, fasterCostlier]);

    expect(view.dominatedCount).toBe(1);
    expect(view.entries.find((e) => e.row.id === "optimal-fast-cheap")?.isDominated).toBe(false);
    expect(view.entries.find((e) => e.row.id === "dominated-slow-costly")?.isDominated).toBe(true);
    expect(view.entries.find((e) => e.row.id === "pareto-faster")?.isDominated).toBe(false);
  });

  it("formats Vietnamese tradeoff summaries relative to the cheapest saved deal", () => {
    const cheapestWithStop = makeSavedDeal({
      id: "cheap-stop",
      realTotal: 2_000_000,
      duration: "4h 30m",
      stops: 1,
    });
    const costlierDirect = makeSavedDeal({
      id: "costlier-direct",
      realTotal: 2_800_000,
      duration: "2h 15m",
      stops: 0,
    });
    const sameCost = makeSavedDeal({
      id: "same-cost",
      realTotal: 2_000_000,
      duration: "3h 0m",
      stops: 0,
    });

    const view = buildSavedComparisonView([cheapestWithStop, costlierDirect, sameCost]);

    expect(view.entries[0].tradeoffSummary).toBeNull();
    expect(view.entries[1].tradeoffSummary).toBe(
      "Rẻ hơn khoảng 800k nhưng mất thêm 2 giờ và thêm 1 điểm dừng.",
    );
    expect(view.entries[2].tradeoffSummary).toBe("Hai phương án có tổng chi phí tương đương.");
  });

  it("formats Vietnamese duration and risk labels cleanly", () => {
    expect(formatDurationMinutesVi(150)).toBe("2h 30m (150 phút)");
    expect(formatDurationMinutesVi(120)).toBe("2h (120 phút)");
    expect(formatDurationMinutesVi(45)).toBe("45 phút");
    expect(formatDurationMinutesVi(undefined)).toBe("Chưa rõ");

    expect(formatRiskLabelVi("low")).toBe("Thấp");
    expect(formatRiskLabelVi("medium")).toBe("Trung bình");
    expect(formatRiskLabelVi("high")).toBe("Cao");
  });
});
