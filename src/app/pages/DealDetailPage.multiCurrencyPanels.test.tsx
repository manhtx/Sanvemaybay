import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER, type SupportedCurrency } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { evaluateTrueCost } from "../domain/costEpistemic";
import { estimateHotelIntelligence } from "../domain/hotelIntelligence";
import { calculateTripBudget } from "../domain/tripBudget";
import { type UserPromotionInput } from "../domain/userPromotionInput";
import { saveUserPreferences } from "../lib/preferences";
import { DealDetailPage } from "./DealDetailPage";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function createBaseDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-multi-currency-1",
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
    stops: 1,
    stopCity: "Taipei (TPE)",
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/nrt.jpg",
    flightNumber: "VN300",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 30 ngày",
      tags: ["Hành lý 23kg"],
      risk: "low",
      riskDetails: "Chuyến bay ổn định.",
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

describe("DealDetailPage multi-currency reference conversions on panels", () => {
  it("renders canonical VND without reference conversions when preferredCurrency is VND", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const deal = createBaseDeal();
    const html = renderDealDetail(deal, {
      label: "Thẻ VIB",
      kind: "fixed",
      amount: 500_000,
    });

    expect(html).toContain("7.500.000₫");
    expect(html).not.toContain("≈ ");
    expect(html).not.toContain('data-testid="deal-detail-currency-disclaimer"');
    expect(html).not.toContain(REFERENCE_RATE_DISCLAIMER);
  });

  it.each(["USD", "SGD"] as const)(
    "renders canonical VND plus %s reference conversions in Trip Budget, Hotel Intelligence, and User Promotion panels",
    (currency: SupportedCurrency) => {
      const storage = createMemoryStorage();
      saveUserPreferences({ preferredCurrency: currency }, storage);
      vi.stubGlobal("window", { localStorage: storage });

      const deal = createBaseDeal();
      const promoSavingVnd = 500_000;
      const html = renderDealDetail(deal, {
        label: "Thẻ VIB Travel",
        kind: "fixed",
        amount: promoSavingVnd,
      });

      const tripBudget = calculateTripBudget({
        flightFareVnd: deal.price,
        destinationCode: deal.toCode,
        isDomestic: false,
        nights: 4,
        travelers: 1,
        assumptions: {},
      });
      const hotelIntel = estimateHotelIntelligence({
        destinationCode: deal.toCode,
        isDomestic: false,
        nights: 4,
        travelers: 1,
        departDate: deal.departDate,
        stops: deal.stops,
        stopCity: deal.stopCity,
      });
      const baseTrueCost = evaluateTrueCost({
        basePrice: deal.advertisedTotal,
        airlineCode: deal.airlineCode,
        airline: deal.airline,
        isInternational: true,
        region: deal.region,
        providedHiddenCosts: deal.hiddenCosts,
      });

      // Trip Budget Estimator
      const expectedFlightDisplay = formatCurrencyDisplay(tripBudget.observedFlightTotalVnd!, currency);
      const expectedDestDisplay = formatCurrencyDisplay(tripBudget.estimatedDestinationTotalVnd!, currency);
      const expectedTotalBudgetDisplay = formatCurrencyDisplay(tripBudget.estimatedTotalTripBudgetVnd!, currency);
      expect(html).toContain(expectedFlightDisplay.vndFormatted);
      expect(html).toContain(expectedFlightDisplay.referenceText!);
      expect(html).toContain(expectedDestDisplay.vndFormatted);
      expect(html).toContain(expectedDestDisplay.referenceText!);
      expect(html).toContain(expectedTotalBudgetDisplay.vndFormatted);
      expect(html).toContain(expectedTotalBudgetDisplay.referenceText!);

      for (const item of tripBudget.items) {
        if (item.amountVnd !== null && item.amountVnd > 0) {
          const itemDisplay = formatCurrencyDisplay(item.amountVnd, currency);
          expect(html).toContain(itemDisplay.vndFormatted);
          expect(html).toContain(itemDisplay.referenceText!);
        }
      }

      // Hotel Intelligence
      for (const tier of hotelIntel.tiers) {
        const nightlyDisplay = formatCurrencyDisplay(tier.adjustedNightlyVnd, currency);
        const stayAmount =
          tier.tier === "overnight_transit" ? tier.singleTransitNightVnd : tier.totalForNightsVnd;
        const stayDisplay = formatCurrencyDisplay(stayAmount, currency);
        expect(html).toContain(nightlyDisplay.vndFormatted);
        expect(html).toContain(nightlyDisplay.referenceText!);
        expect(html).toContain(stayDisplay.vndFormatted);
        expect(html).toContain(stayDisplay.referenceText!);
      }
      const transitCostDisplay = formatCurrencyDisplay(
        hotelIntel.overnightTransitGuidance.estimatedTransitNightCostVnd,
        currency,
      );
      expect(html).toContain(transitCostDisplay.vndFormatted);
      expect(html).toContain(transitCostDisplay.referenceText!);

      // User Promotion Evaluator
      const observedFareDisplay = formatCurrencyDisplay(deal.price, currency);
      const savingDisplay = formatCurrencyDisplay(promoSavingVnd, currency);
      const adjustedTrueCostDisplay = formatCurrencyDisplay(
        Math.max(0, baseTrueCost.estimatedTotal - promoSavingVnd),
        currency,
      );
      expect(html).toContain(observedFareDisplay.vndFormatted);
      expect(html).toContain(observedFareDisplay.referenceText!);
      expect(html).toContain(`-${savingDisplay.vndFormatted}`);
      expect(html).toContain(savingDisplay.referenceText!);
      expect(html).toContain(adjustedTrueCostDisplay.vndFormatted);
      expect(html).toContain(adjustedTrueCostDisplay.referenceText!);

      expect(html).toContain('data-testid="deal-detail-currency-disclaimer"');
      expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
    },
  );
});
