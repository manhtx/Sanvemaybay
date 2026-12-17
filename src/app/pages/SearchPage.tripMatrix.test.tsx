import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import { saveUserPreferences } from "../lib/preferences";
import { SearchPage, type SearchPageProps } from "./SearchPage";

function makeFare(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "fare-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 1_200_000,
    normalPrice: 2_000_000,
    discount: 40,
    currency: "VND",
    airline: "Vietjet Air",
    airlineCode: "VJ",
    departDate: "2027-03-10",
    duration: "1h 55m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "3h",
    image: "/destinations/BKK.webp",
    flightNumber: "VJ901",
    freshnessMinutes: 45,
    aiInsight: {
      reason: "Giá thấp hơn trung vị 90 ngày.",
      tags: ["direct"],
      risk: "low",
      riskDetails: "Bay thẳng.",
      recommendation: "buy_now",
      recommendationNote: "Theo dõi thêm.",
      savingScore: 82,
    },
    hiddenCosts: [],
    advertisedTotal: 1_200_000,
    realTotal: 1_200_000,
    tripType: "international",
    confidence: 0.88,
    dealScore: 82,
    ...overrides,
  };
}

function stubPreferenceStorage(preferredCurrency: "VND" | "USD") {
  const store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  saveUserPreferences({ preferredCurrency, budget: 10_000_000 }, storage);
  vi.stubGlobal("window", {
    localStorage: storage,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
}

function renderSearchPage(
  initialEntry: string,
  props: SearchPageProps,
): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [initialEntry] },
      createElement<SearchPageProps>(SearchPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

describe("SearchPage flexible date-by-duration trip matrix", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const outboundFares = [
    makeFare({
      id: "out-mar10",
      fromCode: "HAN",
      toCode: "BKK",
      departDate: "2027-03-10",
      price: 1_000_000,
    }),
    makeFare({
      id: "out-mar11",
      fromCode: "HAN",
      toCode: "BKK",
      departDate: "2027-03-11",
      price: 1_250_000,
    }),
  ];

  const returnFares = [
    makeFare({
      id: "ret-mar13",
      from: "Bangkok",
      fromCode: "BKK",
      to: "Hà Nội",
      toCode: "HAN",
      departDate: "2027-03-13",
      flightNumber: "VJ902",
      price: 900_000,
    }),
    makeFare({
      id: "ret-mar15",
      from: "Bangkok",
      fromCode: "BKK",
      to: "Hà Nội",
      toCode: "HAN",
      departDate: "2027-03-15",
      flightNumber: "VJ904",
      price: 1_150_000,
    }),
  ];

  it("renders flexible 3-7 day trip matrix in VI and EN with canonical VND only when preferredCurrency is VND", () => {
    stubPreferenceStorage("VND");

    const viHtml = renderSearchPage("/search?from=HAN&destination=BKK", {
      locale: "vi",
      initialDeals: outboundFares,
      initialObservedPool: returnFares,
    });
    const viDict = LOCALE_DICTIONARIES.vi.searchPage;

    expect(viHtml).toContain('data-testid="search-trip-matrix"');
    expect(viHtml).toContain(viDict.tripMatrixTitle);
    expect(viHtml).toContain(`3 ${viDict.tripMatrixDurationSuffix}`);
    expect(viHtml).toContain(`7 ${viDict.tripMatrixDurationSuffix}`);
    expect(viHtml).toContain('data-testid="search-matrix-cell-2027-03-10-3"');
    expect(viHtml).toContain('data-testid="search-matrix-cell-2027-03-10-5"');
    expect(viHtml).toContain('data-testid="search-matrix-cell-2027-03-11-4"');
    expect(viHtml).toContain("1.900.000₫");
    expect(viHtml).toContain("2.150.000₫");
    expect(viHtml).toContain("2.400.000₫");
    expect(viHtml).not.toContain("tham chiếu");

    const enHtml = renderSearchPage("/search?from=HAN&destination=BKK", {
      locale: "en",
      initialDeals: outboundFares,
      initialObservedPool: returnFares,
    });
    const enDict = LOCALE_DICTIONARIES.en.searchPage;

    expect(enHtml).toContain('data-testid="search-trip-matrix"');
    expect(enHtml).toContain(enDict.tripMatrixTitle);
    expect(enHtml).toContain(`3 ${enDict.tripMatrixDurationSuffix}`);
    expect(enHtml).toContain(`7 ${enDict.tripMatrixDurationSuffix}`);
    expect(enHtml).toContain("1.900.000₫");
    expect(enHtml).not.toContain("tham chiếu");
  });

  it("renders canonical VND and reference currency conversion when preferredCurrency is USD", () => {
    stubPreferenceStorage("USD");

    const html = renderSearchPage("/search?from=HAN&destination=BKK", {
      locale: "en",
      initialDeals: outboundFares,
      initialObservedPool: returnFares,
    });

    const cheapestDisplay = formatCurrencyDisplay(1_900_000, "USD");
    expect(html).toContain('data-testid="search-trip-matrix"');
    expect(html).toContain('data-testid="search-trip-matrix-cheapest"');
    expect(html).toContain(cheapestDisplay.vndFormatted);
    expect(cheapestDisplay.referenceText).not.toBeNull();
    expect(html).toContain(cheapestDisplay.referenceText!);
    expect(html).toContain('data-testid="search-currency-disclaimer"');
    expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
  });

  it("omits trip matrix section when no destination route or matching round-trip pairs exist", () => {
    stubPreferenceStorage("VND");

    const noDestHtml = renderSearchPage("/search?from=HAN", {
      locale: "vi",
      initialDeals: outboundFares,
      initialObservedPool: returnFares,
    });
    expect(noDestHtml).not.toContain('data-testid="search-trip-matrix"');

    const oneWayOnlyHtml = renderSearchPage("/search?from=HAN&destination=BKK", {
      locale: "vi",
      initialDeals: outboundFares,
      initialObservedPool: [],
    });
    expect(oneWayOnlyHtml).not.toContain('data-testid="search-trip-matrix"');
  });
});
