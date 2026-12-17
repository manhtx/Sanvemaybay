import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import {
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { SearchPage, type SearchPageProps } from "./SearchPage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-han-lhr",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "London (Heathrow)",
    toCode: "LHR",
    country: "Vương quốc Anh",
    region: "europe",
    price: 16_500_000,
    normalPrice: 22_000_000,
    discount: 25,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2027-02-10",
    duration: "12h 30m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/destinations/lhr.webp",
    flightNumber: "VN55",
    aiInsight: {
      reason: "Below 90-day median.",
      tags: ["Nonstop"],
      risk: "low",
      riskDetails: "Low risk.",
      recommendation: "buy_now",
      recommendationNote: "Book soon.",
      savingScore: 84,
    },
    hiddenCosts: [],
    advertisedTotal: 16_500_000,
    realTotal: 16_500_000,
    tripType: "international",
    ...overrides,
  };
}

function renderSearchPage(
  initialEntry = "/search",
  props: SearchPageProps = {},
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

function stubLocaleStorage(locale: Locale) {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  persistLocale(locale, storage);
  vi.stubGlobal("window", { localStorage: storage });
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
}

describe("SearchPage bilingual vi/en localization", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defines complete and symmetric vi and en searchPage dictionary entries", () => {
    const viSearch = LOCALE_DICTIONARIES.vi.searchPage;
    const enSearch = LOCALE_DICTIONARIES.en.searchPage;

    expect(viSearch).toBeDefined();
    expect(enSearch).toBeDefined();
    expect(Object.keys(viSearch).sort()).toEqual(Object.keys(enSearch).sort());
    expect(Object.keys(viSearch.stopsOptions).sort()).toEqual(
      Object.keys(enSearch.stopsOptions).sort(),
    );
    expect(Object.keys(viSearch.durationOptions).sort()).toEqual(
      Object.keys(enSearch.durationOptions).sort(),
    );
    expect(Object.keys(viSearch.riskLevels).sort()).toEqual(
      Object.keys(enSearch.riskLevels).sort(),
    );

    for (const [key, value] of Object.entries(viSearch)) {
      if (typeof value === "string") {
        expect(value.trim().length, `empty vi.searchPage.${key}`).toBeGreaterThan(0);
      } else {
        for (const [subKey, subVal] of Object.entries(value)) {
          expect(subVal.trim().length, `empty vi.searchPage.${key}.${subKey}`).toBeGreaterThan(0);
        }
      }
    }

    for (const [key, value] of Object.entries(enSearch)) {
      if (typeof value === "string") {
        expect(value.trim().length, `empty en.searchPage.${key}`).toBeGreaterThan(0);
      } else {
        for (const [subKey, subVal] of Object.entries(value)) {
          expect(subVal.trim().length, `empty en.searchPage.${key}.${subKey}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("renders localized Vietnamese and English headings, filter labels, and empty states", () => {
    const viHtml = renderSearchPage("/search", { initialDeals: [] });
    const viDict = LOCALE_DICTIONARIES.vi.searchPage;

    expect(viHtml).toContain(viDict.title);
    expect(viHtml).toContain(viDict.badgeObservedOnly);
    expect(viHtml).toContain(viDict.originLabel);
    expect(viHtml).toContain(viDict.destinationLabel);
    expect(viHtml).toContain(viDict.budgetLabel);
    expect(viHtml).toContain(viDict.stopsLabel);
    expect(viHtml).toContain(viDict.durationLabel);
    expect(viHtml).toContain(viDict.emptyTitle);
    expect(viHtml).toContain(viDict.emptyBody);
    expect(viHtml).toContain(viDict.emptyCtaPrefix);

    stubLocaleStorage("en");
    const enHtml = renderSearchPage("/search", { initialDeals: [] });
    const enDict = LOCALE_DICTIONARIES.en.searchPage;

    expect(enHtml).toContain(enDict.title);
    expect(enHtml).toContain(enDict.badgeObservedOnly);
    expect(enHtml).toContain(enDict.createAlert);
    expect(enHtml).toContain(enDict.originLabel);
    expect(enHtml).toContain(enDict.destinationLabel);
    expect(enHtml).toContain(enDict.destinationPlaceholder);
    expect(enHtml).toContain(enDict.departRangeLabel);
    expect(enHtml).toContain(enDict.budgetLabel);
    expect(enHtml).toContain(enDict.stopsLabel);
    expect(enHtml).toContain(enDict.stopsOptions.direct);
    expect(enHtml).toContain(enDict.durationLabel);
    expect(enHtml).toContain(enDict.durationOptions.unlimited);
    expect(enHtml).toContain(enDict.emptyTitle);
    expect(enHtml).toContain(enDict.emptyBody);
    expect(enHtml).toContain(enDict.emptyCtaPrefix);
  });

  it("renders localized Vietnamese and English self-transfer risk warnings", () => {
    const leg1 = makeDeal({
      id: "leg-han-dxb",
      from: "Hà Nội",
      fromCode: "HAN",
      to: "Dubai",
      toCode: "DXB",
      country: "UAE",
      region: "middle_east",
      price: 8_200_000,
      departDate: "2027-02-10T01:00:00Z",
      duration: "7h 00m",
      flightNumber: "EK395",
    });
    const leg2 = makeDeal({
      id: "leg-dxb-lhr",
      from: "Dubai",
      fromCode: "DXB",
      to: "London (Heathrow)",
      toCode: "LHR",
      country: "Vương quốc Anh",
      region: "europe",
      price: 9_100_000,
      departDate: "2027-02-10T11:00:00Z",
      duration: "7h 30m",
      flightNumber: "EK001",
    });

    const viHtml = renderSearchPage("/search?from=HAN&destination=LHR", {
      locale: "vi",
      initialDeals: [],
      initialObservedPool: [leg1, leg2],
      initialBudget: 25_000_000,
    });
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.searchPage.selfTransferTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.searchPage.selfTransferSubtitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.searchPage.separateTicketPrefix);

    const enHtml = renderSearchPage("/search?from=HAN&destination=LHR", {
      locale: "en",
      initialDeals: [],
      initialObservedPool: [leg1, leg2],
      initialBudget: 25_000_000,
    });
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.selfTransferTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.selfTransferSubtitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.separateTicketPrefix);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.totalDurationPrefix);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.selfTransferCountSuffix);
  });
});
