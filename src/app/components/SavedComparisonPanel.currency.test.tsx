import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { type Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER, type SupportedCurrency } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { calculateTripBudget } from "../domain/tripBudget";
import { SavedComparisonPanel } from "./SavedComparisonPanel";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-bkk",
    opportunityId: "deal-bkk",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 2_200_000,
    normalPrice: 3_500_000,
    discount: 37,
    currency: "VND",
    airline: "VietJet Air",
    airlineCode: "VJ",
    departDate: "2026-12-20",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VJ901",
    aiInsight: {
      reason: "Giá tốt hơn trung bình.",
      tags: ["Đã lưu"],
      risk: "low",
      riskDetails: "Ít biến động.",
      recommendation: "buy_now",
      recommendationNote: "Nên cân nhắc đặt sớm.",
      savingScore: 84,
    },
    hiddenCosts: [],
    advertisedTotal: 2_200_000,
    realTotal: 2_450_000,
    tripType: "international",
    confidence: 0.88,
    ...overrides,
  };
}

describe("SavedComparisonPanel multi-currency display", () => {
  const bkkDeal = makeDeal({
    id: "deal-bkk",
    to: "Bangkok",
    toCode: "BKK",
    price: 2_200_000,
    advertisedTotal: 2_200_000,
    realTotal: 2_450_000,
  });

  const sinDeal = makeDeal({
    id: "deal-sin",
    to: "Singapore",
    toCode: "SIN",
    country: "Singapore",
    price: 3_800_000,
    advertisedTotal: 3_800_000,
    realTotal: 4_100_000,
  });

  it("renders canonical VND only and omits reference conversion and REFERENCE_RATE_DISCLAIMER when preferredCurrency is VND", () => {
    const html = renderToStaticMarkup(
      createElement(SavedComparisonPanel, {
        deals: [bkkDeal, sinDeal],
        defaultNights: 3,
        locale: "vi",
        preferredCurrency: "VND",
      }),
    );

    const bkkTicket = formatCurrencyDisplay(bkkDeal.price, "VND");
    const bkkTotal = formatCurrencyDisplay(bkkDeal.realTotal, "VND");
    const bkkBudget = calculateTripBudget({
      flightFareVnd: bkkDeal.price,
      destinationCode: bkkDeal.toCode,
      isDomestic: false,
      nights: 3,
      travelers: 1,
    });
    const bkkBudgetTotal = formatCurrencyDisplay(bkkBudget.estimatedTotalTripBudgetVnd!, "VND");

    expect(html).toContain(bkkTicket.vndFormatted);
    expect(html).toContain(bkkTotal.vndFormatted);
    expect(html).toContain(bkkBudgetTotal.vndFormatted);
    expect(html).not.toContain("(tham chiếu)");
    expect(html).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(html).not.toContain('data-testid="saved-comparison-currency-disclaimer"');
  });

  it.each(["USD", "SGD"] as const satisfies readonly SupportedCurrency[])(
    "renders canonical VND plus %s reference conversion and REFERENCE_RATE_DISCLAIMER for ticket prices, real totals, budget items, and total trip budgets",
    (currency) => {
      const html = renderToStaticMarkup(
        createElement(SavedComparisonPanel, {
          deals: [bkkDeal, sinDeal],
          defaultNights: 3,
          locale: "vi",
          preferredCurrency: currency,
        }),
      );

      for (const deal of [bkkDeal, sinDeal]) {
        const ticketDisplay = formatCurrencyDisplay(deal.price, currency);
        const realTotalDisplay = formatCurrencyDisplay(deal.realTotal, currency);

        expect(html).toContain(ticketDisplay.vndFormatted);
        expect(html).toContain(ticketDisplay.referenceText!);
        expect(html).toContain(realTotalDisplay.vndFormatted);
        expect(html).toContain(realTotalDisplay.referenceText!);

        const budget = calculateTripBudget({
          flightFareVnd: deal.price,
          destinationCode: deal.toCode,
          isDomestic: false,
          nights: 3,
          travelers: 1,
        });

        for (const item of budget.items) {
          if (item.amountVnd !== null) {
            const itemDisplay = formatCurrencyDisplay(item.amountVnd, currency);
            expect(html).toContain(itemDisplay.vndFormatted);
            if (item.amountVnd > 0) {
              expect(itemDisplay.referenceText).not.toBeNull();
              expect(html).toContain(itemDisplay.referenceText!);
            } else {
              expect(itemDisplay.referenceText).toBeNull();
            }
          }
        }

        if (budget.estimatedTotalTripBudgetVnd !== null) {
          const budgetTotalDisplay = formatCurrencyDisplay(
            budget.estimatedTotalTripBudgetVnd,
            currency,
          );
          expect(html).toContain(budgetTotalDisplay.vndFormatted);
          expect(html).toContain(budgetTotalDisplay.referenceText!);
        }
      }

      expect(html).toContain('data-testid="saved-comparison-currency-disclaimer"');
      expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
    },
  );

  it("preserves unknown budget items and missing total budget labels without fabricating reference conversions", () => {
    const unknownIntl = makeDeal({
      id: "deal-xyz",
      to: "Thành phố XYZ",
      toCode: "XYZ",
      country: "Khác",
      region: "europe",
      price: 0,
      advertisedTotal: 0,
      realTotal: 0,
    });

    const html = renderToStaticMarkup(
      createElement(SavedComparisonPanel, {
        deals: [bkkDeal, unknownIntl],
        defaultNights: 3,
        locale: "vi",
        preferredCurrency: "USD",
      }),
    );

    expect(html).toContain("Chưa rõ");
    expect(html).toContain("Chưa đủ dữ liệu");
    expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
  });
});
