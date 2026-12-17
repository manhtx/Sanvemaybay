import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Deal } from "../data/deals";
import {
  CARRIER_20KG_BAGGAGE_TARIFFS,
  compareTrueCostWithVietnamAirlines,
  evaluateTrueCost,
} from "../domain/costEpistemic";
import { REFERENCE_RATE_DISCLAIMER, type SupportedCurrency } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { saveUserPreferences } from "../lib/preferences";
import { HiddenCostAnalyzer } from "./HiddenCostAnalyzer";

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

function makeSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-hca-currency-1",
    opportunityId: "deal-hca-currency-1",
    from: "TP. Hồ Chí Minh",
    fromCode: "SGN",
    to: "Singapore",
    toCode: "SIN",
    country: "Singapore",
    region: "asia",
    price: 2_100_000,
    normalPrice: 3_600_000,
    discount: 42,
    currency: "VND",
    airline: "VietJet Air",
    airlineCode: "VJ",
    departDate: "2026-12-22",
    returnDate: "2026-12-26",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "1 ngày",
    image: "/images/sin.jpg",
    flightNumber: "VJ813",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 30 ngày.",
      tags: ["LCC"],
      risk: "medium",
      riskDetails: "Chưa bao gồm hành lý ký gửi.",
      recommendation: "buy_now",
      recommendationNote: "Cộng thêm hành lý 20kg để so sánh công bằng.",
      savingScore: 82,
    },
    hiddenCosts: [
      {
        label: "Thuế & phí sân bay",
        amount: 450_000,
        note: "Đã bao gồm trong giá vé",
      },
    ],
    advertisedTotal: 2_100_000,
    realTotal: 2_950_000,
    tripType: "international",
    confidence: 0.85,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HiddenCostAnalyzer multi-currency display", () => {
  const deal = makeSampleDeal();
  const vnComparableFare = 4_200_000;

  it("renders canonical VND only and omits reference conversions and REFERENCE_RATE_DISCLAIMER when preferredCurrency is VND", () => {
    const html = renderToStaticMarkup(
      createElement(HiddenCostAnalyzer, {
        deal,
        vietnamAirlinesComparableFare: vnComparableFare,
        locale: "vi",
        preferredCurrency: "VND",
      }),
    );

    const comparison = compareTrueCostWithVietnamAirlines({
      basePrice: deal.advertisedTotal,
      airlineCode: deal.airlineCode,
      airline: deal.airline,
      isInternational: true,
      tripLegs: 2,
      vietnamAirlinesReferenceFareVnd: vnComparableFare,
    });

    expect(html).toContain(formatCurrencyDisplay(comparison.candidateAllInWith20kgVnd, "VND").vndFormatted);
    expect(html).toContain(formatCurrencyDisplay(deal.advertisedTotal, "VND").vndFormatted);
    expect(html).toContain(
      formatCurrencyDisplay(CARRIER_20KG_BAGGAGE_TARIFFS.VJ.international20kgVnd, "VND").vndFormatted,
    );
    expect(html).not.toContain("≈ ");
    expect(html).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(html).not.toContain('data-testid="hidden-cost-currency-disclaimer"');
  });

  it.each(["USD", "SGD"] as const satisfies readonly SupportedCurrency[])(
    "displays canonical VND alongside %s reference conversions and REFERENCE_RATE_DISCLAIMER without changing VND totals",
    (currency) => {
      const html = renderToStaticMarkup(
        createElement(HiddenCostAnalyzer, {
          deal,
          vietnamAirlinesComparableFare: vnComparableFare,
          locale: "vi",
          preferredCurrency: currency,
        }),
      );

      const comparison = compareTrueCostWithVietnamAirlines({
        basePrice: deal.advertisedTotal,
        airlineCode: deal.airlineCode,
        airline: deal.airline,
        isInternational: true,
        tripLegs: 2,
        vietnamAirlinesReferenceFareVnd: vnComparableFare,
      });

      const trueCost = evaluateTrueCost({
        basePrice: deal.advertisedTotal,
        airlineCode: deal.airlineCode,
        airline: deal.airline,
        isInternational: true,
        region: deal.region,
        providedHiddenCosts: deal.hiddenCosts,
      });

      const expectedAmounts = [
        comparison.candidateAllInWith20kgVnd,
        deal.advertisedTotal,
        comparison.candidateBaggage20kgVnd,
        vnComparableFare,
        Math.abs(comparison.deltaVsVietnamAirlinesVnd!),
        CARRIER_20KG_BAGGAGE_TARIFFS.VJ.international20kgVnd,
        CARRIER_20KG_BAGGAGE_TARIFFS.AK.international20kgVnd,
        CARRIER_20KG_BAGGAGE_TARIFFS.TR.international20kgVnd,
        ...trueCost.components
          .filter((c) => (c.state === "KNOWN" || c.state === "ESTIMATED") && (c.amount ?? 0) > 0)
          .map((c) => c.amount!),
      ];

      for (const amountVnd of expectedAmounts) {
        const display = formatCurrencyDisplay(amountVnd, currency);
        expect(html).toContain(display.vndFormatted);
        expect(html).toContain(display.referenceText!);
      }

      // Deterministic VND totals remain intact
      expect(comparison.candidateAllInWith20kgVnd).toBe(
        deal.advertisedTotal + CARRIER_20KG_BAGGAGE_TARIFFS.VJ.international20kgVnd * 2,
      );
      expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
      expect(html).toContain('data-testid="hidden-cost-currency-disclaimer"');
    },
  );

  it("defaults preferredCurrency from getPreferredCurrency(getUserPreferences()) when prop is omitted", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderToStaticMarkup(
      createElement(HiddenCostAnalyzer, {
        deal,
        vietnamAirlinesComparableFare: vnComparableFare,
        locale: "vi",
      }),
    );

    const baseFareDisplay = formatCurrencyDisplay(deal.advertisedTotal, "USD");
    expect(html).toContain(baseFareDisplay.vndFormatted);
    expect(html).toContain(baseFareDisplay.referenceText!);
    expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
  });
});
