import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Deal, formatVND } from "../data/deals";
import { evaluateTrueCost } from "../domain/costEpistemic";
import {
  USER_ENTERED_PROMOTION_DISCLOSURE_VI,
  type UserPromotionInput,
} from "../domain/userPromotionInput";
import { DealDetailPage } from "./DealDetailPage";

function createBaseDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-user-promo-1",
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

function renderDealDetail(
  deal: Deal,
  initialUserPromotion?: Partial<UserPromotionInput>,
): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/deal/${deal.id}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/deal/:id",
          element: createElement(DealDetailPage, {
            initialDeal: deal,
            initialUserPromotion,
          }),
        }),
      ),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DealDetailPage user-entered promotion integration", () => {
  it("renders user-entered promotion controls and user_entered disclosure by default", () => {
    const deal = createBaseDeal();
    const baseTrueCost = evaluateTrueCost({
      basePrice: deal.advertisedTotal,
      airlineCode: deal.airlineCode,
      airline: deal.airline,
      isInternational: true,
      region: deal.region,
      providedHiddenCosts: deal.hiddenCosts,
    });

    const html = renderDealDetail(deal);

    expect(html).toContain('data-testid="user-promotion-section"');
    expect(html).toContain('data-testid="user-promo-label-input"');
    expect(html).toContain('data-testid="user-promo-kind-select"');
    expect(html).toContain('data-testid="user-promo-amount-input"');
    expect(html).toContain('data-testid="user-promo-cap-input"');
    expect(html).toContain('data-testid="user-promo-min-fare-input"');
    expect(html).toContain('data-testid="user-promo-epistemic-badge"');
    expect(html).toContain('data-testid="user-promo-disclosure"');
    expect(html).toContain("user_entered");
    expect(html).toContain(USER_ENTERED_PROMOTION_DISCLOSURE_VI);
    expect(html).toContain(formatVND(deal.price));
    expect(html).toContain(formatVND(baseTrueCost.estimatedTotal));
  });

  it("displays adjusted true-cost estimate and preserves observed fare for a capped percent user rule", () => {
    const deal = createBaseDeal();
    const baseTrueCost = evaluateTrueCost({
      basePrice: deal.advertisedTotal,
      airlineCode: deal.airlineCode,
      airline: deal.airline,
      isInternational: true,
      region: deal.region,
      providedHiddenCosts: deal.hiddenCosts,
    });

    const html = renderDealDetail(deal, {
      label: "Thẻ VIB Travel",
      kind: "percent",
      amount: 20,
      maxDiscount: 500_000,
      minimumFare: 5_000_000,
    });

    expect(html).toContain("user_entered");
    expect(html).toContain(USER_ENTERED_PROMOTION_DISCLOSURE_VI);
    expect(html).toContain("Thẻ VIB Travel");
    expect(html).toContain(`-${formatVND(500_000)}`);
    expect(html).toContain(formatVND(deal.price));
    expect(html).toContain(formatVND(Math.max(0, baseTrueCost.estimatedTotal - 500_000)));
  });

  it("keeps true-cost unadjusted when observed fare is below user-entered minimumFare", () => {
    const deal = createBaseDeal({ price: 3_000_000, advertisedTotal: 3_000_000, realTotal: 3_000_000 });
    const baseTrueCost = evaluateTrueCost({
      basePrice: deal.advertisedTotal,
      airlineCode: deal.airlineCode,
      airline: deal.airline,
      isInternational: true,
      region: deal.region,
      providedHiddenCosts: deal.hiddenCosts,
    });

    const html = renderDealDetail(deal, {
      label: "Thẻ Platinum",
      kind: "fixed",
      amount: 400_000,
      minimumFare: 5_000_000,
    });

    expect(html).toContain(`-${formatVND(0)}`);
    expect(html).toContain(formatVND(baseTrueCost.estimatedTotal));
    expect(html).toContain("Giá vé quan sát chưa đạt mức tối thiểu của ưu đãi bạn nhập.");
  });
});
