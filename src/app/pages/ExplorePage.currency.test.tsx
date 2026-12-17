import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER, type SupportedCurrency } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { joinRankedDestinationsWithContext } from "../domain/exploreDestinationContext";
import { rankCheapDestinations } from "../domain/cheapDestinations";
import {
  CURRENCY_CHANGE_EVENT,
  getPreferredCurrency,
  getUserPreferences,
  saveUserPreferences,
  subscribeCurrencyChange,
} from "../lib/preferences";
import { ExplorePage, type ExplorePageProps } from "./ExplorePage";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

function makeExploreDeal(overrides: Partial<Deal> = {}): Deal {
  const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  return {
    id: "deal-han-bkk-currency",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 1_950_000,
    normalPrice: 3_100_000,
    discount: 37,
    discountPercent: 37,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: futureDate,
    duration: "1h 55m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VN611",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 90 ngày.",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Không có rủi ro tự nối chuyến",
      recommendation: "buy_now",
      recommendationNote: "Nên kiểm tra sớm.",
      savingScore: 88,
    },
    hiddenCosts: [],
    advertisedTotal: 1_950_000,
    realTotal: 1_950_000,
    tripType: "international",
    freshnessMinutes: 45,
    observedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

function renderExplorePage(props: ExplorePageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/explore"] },
      createElement<ExplorePageProps>(ExplorePage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

describe("ExplorePage preferredCurrency multi-currency parity", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders canonical VND only without reference conversion or disclaimer when preferredCurrency is VND", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const deal = makeExploreDeal();
    const ranked = rankCheapDestinations([deal], { originCode: "HAN" });
    const withContext = joinRankedDestinationsWithContext(ranked, { nights: 3 });
    const cost = withContext[0].context.cost;

    const fareDisplay = formatCurrencyDisplay(deal.realTotal, "VND");
    const dailyDisplay = formatCurrencyDisplay(cost.assumedDailyCostPerNightVnd!, "VND");
    const nightsTotalDisplay = formatCurrencyDisplay(cost.assumedNightsTotalVnd!, "VND");
    const usdFareDisplay = formatCurrencyDisplay(deal.realTotal, "USD");
    const usdDailyDisplay = formatCurrencyDisplay(cost.assumedDailyCostPerNightVnd!, "USD");
    const usdNightsTotalDisplay = formatCurrencyDisplay(cost.assumedNightsTotalVnd!, "USD");

    const html = renderExplorePage({
      locale: "vi",
      initialOriginCode: "HAN",
      initialFares: [deal],
    });

    expect(html).toContain(fareDisplay.vndFormatted);
    expect(html).toContain(dailyDisplay.vndFormatted);
    expect(html).toContain(nightsTotalDisplay.vndFormatted);
    expect(html).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(html).not.toContain('data-testid="explore-currency-disclaimer"');
    expect(html).not.toContain("≈ ");
    expect(html).not.toContain(usdFareDisplay.referenceText!);
    expect(html).not.toContain(usdDailyDisplay.referenceText!);
    expect(html).not.toContain(usdNightsTotalDisplay.referenceText!);
  });

  it("renders canonical VND plus reference conversion and REFERENCE_RATE_DISCLAIMER when preferredCurrency is USD or SGD", () => {
    const deal = makeExploreDeal();
    const ranked = rankCheapDestinations([deal], { originCode: "HAN" });
    const withContext = joinRankedDestinationsWithContext(ranked, { nights: 3 });
    const cost = withContext[0].context.cost;

    for (const currency of ["USD", "SGD"] as const) {
      const storage = createMemoryStorage();
      saveUserPreferences({ preferredCurrency: currency }, storage);
      vi.stubGlobal("window", { localStorage: storage });

      const fareDisplay = formatCurrencyDisplay(deal.realTotal, currency);
      const dailyDisplay = formatCurrencyDisplay(cost.assumedDailyCostPerNightVnd!, currency);
      const nightsTotalDisplay = formatCurrencyDisplay(cost.assumedNightsTotalVnd!, currency);

      const html = renderExplorePage({
        locale: "vi",
        initialOriginCode: "HAN",
        initialFares: [deal],
      });

      expect(html).toContain(fareDisplay.vndFormatted);
      expect(html).toContain(fareDisplay.referenceText!);
      expect(html).toContain(dailyDisplay.vndFormatted);
      expect(html).toContain(dailyDisplay.referenceText!);
      expect(html).toContain(nightsTotalDisplay.vndFormatted);
      expect(html).toContain(nightsTotalDisplay.referenceText!);
      expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
      expect(html).toContain('data-testid="explore-currency-disclaimer"');
    }
  });

  it("subscribes to CURRENCY_CHANGE_EVENT when preferredCurrency updates in storage", () => {
    const storage = createMemoryStorage();
    const listeners = new Map<string, Set<EventListener>>();
    const mockWindow = {
      localStorage: storage,
      addEventListener: (type: string, listener: EventListener) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(listener);
      },
      removeEventListener: (type: string, listener: EventListener) => {
        listeners.get(type)?.delete(listener);
      },
      dispatchEvent: (event: Event) => {
        listeners.get(event.type)?.forEach((fn) => fn(event));
        return true;
      },
    };
    vi.stubGlobal("window", mockWindow as unknown as Window);

    const observed: SupportedCurrency[] = [];
    const unsubscribe = subscribeCurrencyChange((next) => {
      observed.push(next);
    });

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    saveUserPreferences({ preferredCurrency: "SGD" }, storage);
    unsubscribe();
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size).toBe(0);
    expect(observed).toEqual(["USD", "SGD"]);
    expect(getPreferredCurrency(getUserPreferences(storage))).toBe("VND");
  });
});
