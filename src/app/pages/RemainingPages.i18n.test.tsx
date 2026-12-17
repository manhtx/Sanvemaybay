import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { TET_2027_PRIORITY_ROUTES } from "../domain/tet2027";
import { saveUserPreferences } from "../lib/preferences";
import { AlertActionPage, type AlertActionPageProps } from "./AlertActionPage";
import { NotFoundPage, type NotFoundPageProps } from "./NotFoundPage";
import { Tet2027Page, type Tet2027PageProps } from "./Tet2027Page";

function createSampleTetDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "tet-i18n-deal-sgn-han",
    from: "TP. Hồ Chí Minh",
    fromCode: "SGN",
    to: "Hà Nội",
    toCode: "HAN",
    country: "Việt Nam",
    region: "domestic",
    price: 2_650_000,
    normalPrice: 3_600_000,
    discount: 26,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2027-02-01",
    returnDate: undefined,
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "2 ngày",
    image: "/images/han.jpg",
    flightNumber: "VN240",
    confidence: 0.9,
    freshnessMinutes: 60,
    aiInsight: {
      reason: "Giá tốt dịp cao điểm Tết",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Chuyến bay thẳng ổn định.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 84,
    },
    hiddenCosts: [],
    advertisedTotal: 2_650_000,
    realTotal: 2_650_000,
    tripType: "domestic",
    ...overrides,
  };
}

function renderWithRouter(
  element: ReturnType<typeof createElement>,
  initialEntry: string,
): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [initialEntry] }, element),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<");
}

function stubBrowserStorage(
  locale: Locale,
  preferredCurrency: "VND" | "USD" | "SGD" = "VND",
) {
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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Tet2027Page, AlertActionPage, and NotFoundPage bilingual vi/en rendering", () => {
  it("defines symmetrical vi and en dictionary keys for tet2027, alertAction, and notFound", () => {
    expect(Object.keys(LOCALE_DICTIONARIES.vi.tet2027).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.tet2027).sort(),
    );
    expect(Object.keys(LOCALE_DICTIONARIES.vi.alertAction).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.alertAction).sort(),
    );
    expect(Object.keys(LOCALE_DICTIONARIES.vi.notFound).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.notFound).sort(),
    );
  });

  it("renders Tet2027Page in Vietnamese and English with loaded fares, empty fallback, and error state", () => {
    const deal = createSampleTetDeal();

    for (const locale of ["vi", "en"] as const) {
      const dict = LOCALE_DICTIONARIES[locale].tet2027;

      const loadedHtml = renderWithRouter(
        createElement<Tet2027PageProps>(Tet2027Page, {
          initialFares: [deal],
          initialLoading: false,
          initialLoadError: false,
          locale,
        }),
        "/tet-2027",
      );

      expect(loadedHtml).toContain(dict.heroBadge);
      expect(loadedHtml).toContain(dict.title);
      expect(loadedHtml).toContain(dict.subtitleStrong);
      expect(loadedHtml).toContain(dict.tabOutboundHome);
      expect(loadedHtml).toContain(dict.tabReturnWork);
      expect(loadedHtml).toContain(dict.peakWindowLabel);
      expect(loadedHtml).toContain(dict.priorityScanBadge);
      expect(loadedHtml).toContain(dict.lowestBaseFareLabel);
      expect(loadedHtml).toContain(dict.totalWith20kgLabel);
      expect(loadedHtml).toContain(`${dict.updatedPrefix}1${dict.updatedSuffix}`);
      expect(loadedHtml).toContain(dict.viewCalendarCta);
      expect(loadedHtml).toContain(dict.alertButtonPrefix);
      expect(loadedHtml).toContain(dict.detailsCta);

      const emptyHtml = renderWithRouter(
        createElement<Tet2027PageProps>(Tet2027Page, {
          initialFares: [],
          initialLoading: false,
          initialLoadError: false,
          locale,
        }),
        "/tet-2027",
      );
      expect(emptyHtml).toContain(dict.emptyFallbackPrefix);

      const errorHtml = renderWithRouter(
        createElement<Tet2027PageProps>(Tet2027Page, {
          initialFares: [],
          initialLoading: false,
          initialLoadError: true,
          locale,
        }),
        "/tet-2027",
      );
      expect(errorHtml).toContain(dict.loadErrorTitle);
      expect(errorHtml).toContain(dict.loadErrorBody);
      expect(errorHtml).toContain(dict.retryCta);
    }
  });

  it("formats Tet2027Page fares using formatCurrencyDisplay for preferredCurrency", () => {
    const deal = createSampleTetDeal();
    const sgnDadAlertTarget = TET_2027_PRIORITY_ROUTES.find(
      (route) => route.pair === "SGN-DAD",
    )!.suggestedAlertPriceVnd;

    for (const currency of ["USD", "SGD"] as const) {
      stubBrowserStorage("en", currency);
      const html = renderWithRouter(
        createElement<Tet2027PageProps>(Tet2027Page, {
          initialFares: [deal],
          initialLoading: false,
          initialLoadError: false,
          locale: "en",
        }),
        "/tet-2027",
      );

      const baseDisplay = formatCurrencyDisplay(deal.price, currency);
      const alertDisplay = formatCurrencyDisplay(sgnDadAlertTarget, currency);

      expect(html).toContain(baseDisplay.vndFormatted);
      expect(baseDisplay.referenceText).toBeTruthy();
      expect(html).toContain(baseDisplay.referenceText!);

      expect(html).toContain(alertDisplay.vndFormatted);
      expect(alertDisplay.referenceText).toBeTruthy();
      expect(html).toContain(alertDisplay.referenceText!);
    }
  });

  it("renders AlertActionPage in Vietnamese and English from stored locale and controlled locale", () => {
    const viHtml = renderWithRouter(
      createElement<AlertActionPageProps>(AlertActionPage, { action: "confirm" }),
      "/alerts/confirm?token=abc",
    );
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.alertAction.loadingTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.alertAction.loadingMessage);

    stubBrowserStorage("en");
    const enStoredHtml = renderWithRouter(
      createElement<AlertActionPageProps>(AlertActionPage, { action: "unsubscribe" }),
      "/alerts/unsubscribe?id=1&signature=sig",
    );
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.alertAction.loadingTitle);
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.alertAction.loadingMessage);

    const enControlledHtml = renderWithRouter(
      createElement<AlertActionPageProps>(AlertActionPage, {
        action: "confirm",
        locale: "en",
      }),
      "/alerts/confirm?token=abc",
    );
    expect(enControlledHtml).toContain(LOCALE_DICTIONARIES.en.alertAction.loadingTitle);
  });

  it("renders NotFoundPage in Vietnamese and English from stored locale and controlled locale", () => {
    const viHtml = renderWithRouter(
      createElement<NotFoundPageProps>(NotFoundPage, {}),
      "/does-not-exist",
    );
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.notFound.code);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.notFound.title);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.notFound.description);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.notFound.backHomeCta);

    stubBrowserStorage("en");
    const enStoredHtml = renderWithRouter(
      createElement<NotFoundPageProps>(NotFoundPage, {}),
      "/does-not-exist",
    );
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.notFound.code);
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.notFound.title);
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.notFound.description);
    expect(enStoredHtml).toContain(LOCALE_DICTIONARIES.en.notFound.backHomeCta);
  });
});
