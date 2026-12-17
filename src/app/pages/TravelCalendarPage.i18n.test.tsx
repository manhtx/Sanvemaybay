import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import {
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { VIETNAMESE_HOLIDAY_WINDOWS } from "../domain/travelCalendar";
import { saveUserPreferences } from "../lib/preferences";
import { TravelCalendarPage, type TravelCalendarPageProps } from "./TravelCalendarPage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  const observedAt = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  return {
    id: "deal-cal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP. Hồ Chí Minh",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_250_000,
    normalPrice: 2_100_000,
    discount: 40,
    discountPercent: 40,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2027-02-05",
    returnDate: "2027-02-10",
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "3 giờ trước",
    image: "",
    flightNumber: "VN205",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 90 ngày.",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Không có rủi ro tự nối chuyến",
      recommendation: "buy_now",
      recommendationNote: "Nên kiểm tra sớm.",
      savingScore: 86,
    },
    hiddenCosts: [],
    advertisedTotal: 1_250_000,
    realTotal: 1_250_000,
    tripType: "domestic",
    freshnessMinutes: 180,
    observedAt,
    confidence: 0.9,
    ...overrides,
  };
}

function renderTravelCalendar(props: TravelCalendarPageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/calendar"] },
      createElement<TravelCalendarPageProps>(TravelCalendarPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<");
}

function stubBrowserStorage(locale: Locale, preferredCurrency: "VND" | "USD" = "VND") {
  const store = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  persistLocale(locale, storage);
  saveUserPreferences({ preferredCurrency, budget: 10_000_000 }, storage);
  vi.stubGlobal("window", { localStorage: storage });
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
}

function createConfidenceSampleFares(): Deal[] {
  const freshNow = new Date(Date.now() - 20 * 60 * 1000).toISOString();
  const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();

  return [
    // 2027-02 (Tet Nguyen Dan): 2 verified fresh samples -> high confidence
    makeDeal({
      id: "deal-high-1",
      fromCode: "HAN",
      toCode: "SGN",
      departDate: "2027-02-05",
      observedAt: freshNow,
      freshnessMinutes: 20,
      confidence: 0.92,
    }),
    makeDeal({
      id: "deal-high-2",
      fromCode: "HAN",
      toCode: "SGN",
      departDate: "2027-02-07",
      price: 1_350_000,
      advertisedTotal: 1_350_000,
      realTotal: 1_350_000,
      observedAt: threeHoursAgo,
      freshnessMinutes: 180,
      confidence: 0.88,
    }),
    // 2027-03: 1 sample with confidence 0.85 -> medium confidence
    makeDeal({
      id: "deal-med-1",
      fromCode: "HAN",
      to: "Đà Nẵng",
      toCode: "DAD",
      departDate: "2027-03-10",
      returnDate: "2027-03-14",
      price: 980_000,
      advertisedTotal: 980_000,
      realTotal: 980_000,
      observedAt: threeHoursAgo,
      freshnessMinutes: 180,
      confidence: 0.85,
    }),
    // 2027-05: 1 sample with low confidence & needsVerification -> low confidence
    makeDeal({
      id: "deal-low-1",
      fromCode: "SGN",
      from: "TP. Hồ Chí Minh",
      to: "Phú Quốc",
      toCode: "PQC",
      departDate: "2027-05-12",
      returnDate: "2027-05-15",
      price: 1_100_000,
      advertisedTotal: 1_100_000,
      realTotal: 1_100_000,
      observedAt: threeHoursAgo,
      freshnessMinutes: 180,
      confidence: 0.3,
      needsVerification: true,
    }),
  ];
}

describe("TravelCalendarPage bilingual vi/en localization", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defines complete and symmetric vi and en travelCalendar dictionary entries", () => {
    const viCal = LOCALE_DICTIONARIES.vi.travelCalendar;
    const enCal = LOCALE_DICTIONARIES.en.travelCalendar;

    expect(viCal).toBeDefined();
    expect(enCal).toBeDefined();
    expect(Object.keys(viCal).sort()).toEqual(Object.keys(enCal).sort());
    expect(Object.keys(viCal.budgetOptions).sort()).toEqual(
      Object.keys(enCal.budgetOptions).sort(),
    );
    expect(viCal.monthNames).toHaveLength(12);
    expect(enCal.monthNames).toHaveLength(12);

    const expectedHolidayIds = VIETNAMESE_HOLIDAY_WINDOWS.map((w) => w.id).sort();
    expect(Object.keys(viCal.holidayLabels).sort()).toEqual(expectedHolidayIds);
    expect(Object.keys(enCal.holidayLabels).sort()).toEqual(expectedHolidayIds);
  });

  it("renders Vietnamese (vi) headings, budget options, confidence badges, freshness labels, and month labels by default", () => {
    stubBrowserStorage("vi");
    const viDict = LOCALE_DICTIONARIES.vi.travelCalendar;
    const fares = createConfidenceSampleFares();

    const viHtml = renderTravelCalendar({ initialFares: fares });

    expect(viHtml).toContain(viDict.heroBadge);
    expect(viHtml).toContain(viDict.title);
    expect(viHtml).toContain(viDict.bestWindowsTitle);
    expect(viHtml).toContain(viDict.holidaysTitle);
    expect(viHtml).toContain(viDict.monthsTitle);

    expect(viHtml).toContain(viDict.originLabel);
    expect(viHtml).toContain(viDict.allOriginsOption);
    expect(viHtml).toContain(viDict.maxBudgetLabel);
    expect(viHtml).toContain(viDict.budgetOptions.unlimited);
    expect(viHtml).toContain(viDict.budgetOptions.under2m);
    expect(viHtml).toContain(viDict.include20kgLabel);
    expect(viHtml).toContain(viDict.onlyConfidentLabel);

    expect(viHtml).toContain(viDict.confidenceHigh);
    expect(viHtml).toContain(viDict.confidenceMedium);
    expect(viHtml).toContain(viDict.confidenceLow);

    expect(viHtml).toContain(viDict.freshnessUnderOneHour);
    expect(viHtml).toContain("Quan sát 3h trước");
    expect(viHtml).toContain("Tháng 02/2027");
    expect(viHtml).toContain("Tết Nguyên Đán Đinh Mùi 2027");
  });

  it("renders English (en) headings, budget options, confidence badges, freshness labels, holidays, and month labels via stored locale or locale prop", () => {
    stubBrowserStorage("en");
    const enDict = LOCALE_DICTIONARIES.en.travelCalendar;
    const fares = createConfidenceSampleFares();

    const enStoredHtml = renderTravelCalendar({ initialFares: fares });
    const enPropHtml = renderTravelCalendar({ locale: "en", initialFares: fares });

    for (const html of [enStoredHtml, enPropHtml]) {
      expect(html).toContain(enDict.heroBadge);
      expect(html).toContain(enDict.title);
      expect(html).toContain(enDict.bestWindowsTitle);
      expect(html).toContain(enDict.holidaysTitle);
      expect(html).toContain(enDict.monthsTitle);

      expect(html).toContain(enDict.originLabel);
      expect(html).toContain(enDict.allOriginsOption);
      expect(html).toContain(enDict.maxBudgetLabel);
      expect(html).toContain(enDict.budgetOptions.unlimited);
      expect(html).toContain(enDict.budgetOptions.under2m);
      expect(html).toContain(enDict.include20kgLabel);
      expect(html).toContain(enDict.onlyConfidentLabel);

      expect(html).toContain(enDict.confidenceHigh);
      expect(html).toContain(enDict.confidenceMedium);
      expect(html).toContain(enDict.confidenceLow);

      expect(html).toContain(enDict.freshnessUnderOneHour);
      expect(html).toContain("Observed 3h ago");
      expect(html).toContain("February 2027");
      expect(html).toContain(enDict.holidayLabels["tet-nguyen-dan-2027"].name);
      expect(html).toContain(enDict.holidayLabels["giang-sinh-2026"].name);
    }
  });

  it("preserves REFERENCE_RATE_DISCLAIMER parity across vi and en locales", () => {
    const fares = createConfidenceSampleFares();

    stubBrowserStorage("vi", "VND");
    const vndHtml = renderTravelCalendar({ initialFares: fares });
    expect(vndHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(vndHtml).not.toContain('data-testid="travel-calendar-currency-disclaimer"');

    stubBrowserStorage("en", "USD");
    const usdHtml = renderTravelCalendar({ initialFares: fares });
    expect(usdHtml).toContain(REFERENCE_RATE_DISCLAIMER);
    expect(usdHtml).toContain('data-testid="travel-calendar-currency-disclaimer"');
  });
});
