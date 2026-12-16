import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Deal, formatVND } from "../data/deals";
import {
  NON_LIVE_HOTEL_DISCLOSURE_VI,
  estimateHotelIntelligence,
} from "../domain/hotelIntelligence";
import { DealDetailPage } from "./DealDetailPage";

function createBaseDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-hotel-test-1",
    from: "TP. Hồ Chí Minh",
    fromCode: "SGN",
    to: "Tokyo Narita",
    toCode: "NRT",
    country: "Nhật Bản",
    region: "asia",
    price: 7_500_000,
    normalPrice: 12_000_000,
    discount: 38,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-10-10",
    returnDate: "2026-10-14",
    duration: "5h 45m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/nrt.jpg",
    flightNumber: "VN300",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 30 ngày",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Chuyến bay thẳng ổn định.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 88,
    },
    hiddenCosts: [],
    advertisedTotal: 7_500_000,
    realTotal: 7_500_000,
    tripType: "international",
    ...overrides,
  };
}

function renderDealDetail(deal: Deal): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/deal/${deal.id}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/deal/:id",
          element: createElement(DealDetailPage, { initialDeal: deal }),
        }),
      ),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DealDetailPage hotelIntelligence integration", () => {
  it("renders stay tier estimates and explicit ASSUMED_REFERENCE non-live disclosure for a direct flight", () => {
    const deal = createBaseDeal();
    const expected = estimateHotelIntelligence({
      destinationCode: deal.toCode,
      isDomestic: false,
      nights: 4,
      travelers: 1,
      departDate: deal.departDate,
      stops: deal.stops,
      stopCity: deal.stopCity,
    });

    const html = renderDealDetail(deal);

    expect(html).toContain('data-testid="hotel-intelligence-section"');
    expect(html).toContain('data-testid="hotel-epistemic-badge"');
    expect(html).toContain('data-testid="hotel-non-live-disclosure"');
    expect(html).toContain("ASSUMED_REFERENCE");
    expect(html).toContain(NON_LIVE_HOTEL_DISCLOSURE_VI);
    expect(html).toContain(expected.reference.labelVi);
    expect(html).toContain(expected.seasonAdjustment.labelVi);

    for (const tier of expected.tiers) {
      expect(html).toContain(`data-testid="hotel-tier-${tier.tier}"`);
      expect(html).toContain(tier.labelVi);
      expect(html).toContain(formatVND(tier.adjustedNightlyVnd));
    }

    expect(html).toContain('data-testid="hotel-overnight-transit-guidance"');
    expect(html).toContain(expected.overnightTransitGuidance.reasonVi);
    expect(html).toContain(expected.overnightTransitGuidance.guidanceVi);
  });

  it("renders overnight-transit hotel guidance and transit cost estimate for a layover deal", () => {
    const deal = createBaseDeal({
      id: "deal-hotel-test-2",
      from: "Hà Nội",
      fromCode: "HAN",
      to: "London",
      toCode: "LHR",
      country: "Anh",
      region: "europe",
      departDate: "2026-07-15",
      returnDate: "2026-07-20",
      stops: 1,
      stopCity: "Doha (DOH)",
    });

    const expected = estimateHotelIntelligence({
      destinationCode: deal.toCode,
      isDomestic: false,
      nights: 5,
      travelers: 1,
      departDate: deal.departDate,
      stops: deal.stops,
      stopCity: deal.stopCity,
    });

    const html = renderDealDetail(deal);

    expect(html).toContain('data-testid="hotel-overnight-transit-guidance"');
    expect(html).toContain("Kiểm tra giờ quá cảnh");
    expect(html).toContain("Doha (DOH)");
    expect(html).toContain(expected.overnightTransitGuidance.reasonVi);
    expect(html).toContain(expected.overnightTransitGuidance.guidanceVi);
    expect(html).toContain(
      formatVND(expected.overnightTransitGuidance.estimatedTransitNightCostVnd),
    );
    expect(html).toContain("ASSUMED_REFERENCE");
    expect(html).toContain(NON_LIVE_HOTEL_DISCLOSURE_VI);
  });
});
