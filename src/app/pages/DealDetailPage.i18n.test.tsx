import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { DealDetailPage, type DealDetailPageProps } from "./DealDetailPage";

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-i18n-test-1",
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
    confidence: 0.88,
    freshnessMinutes: 30,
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

function renderDealDetail(props: DealDetailPageProps): string {
  const pathId = props.initialDeal?.id ?? "missing-deal";
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/deal/${pathId}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/deal/:id",
          element: createElement(DealDetailPage, props),
        }),
      ),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"');
}

function stubLocaleStorage(locale: Locale) {
  const store = new Map<string, string>();
  const dispatched: Event[] = [];
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  vi.stubGlobal("window", {
    localStorage: storage,
    dispatchEvent: (event: Event) => {
      dispatched.push(event);
      return true;
    },
  });
  persistLocale(locale, storage);
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
  return { store, dispatched };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DealDetailPage bilingual vi/en localization", () => {
  it("defines complete and symmetric vi and en dealDetail dictionary keys", () => {
    const viDetail = LOCALE_DICTIONARIES.vi.dealDetail;
    const enDetail = LOCALE_DICTIONARIES.en.dealDetail;

    expect(viDetail).toBeDefined();
    expect(enDetail).toBeDefined();
    expect(Object.keys(viDetail).sort()).toEqual(Object.keys(enDetail).sort());
    expect(Object.keys(viDetail.epistemicBadges).sort()).toEqual(
      Object.keys(enDetail.epistemicBadges).sort(),
    );
    expect(Object.keys(viDetail.hotelSeasons).sort()).toEqual(
      Object.keys(enDetail.hotelSeasons).sort(),
    );
    expect(Object.keys(viDetail.transitStatuses).sort()).toEqual(
      Object.keys(enDetail.transitStatuses).sort(),
    );
    expect(Object.keys(viDetail.visaStatuses).sort()).toEqual(
      Object.keys(enDetail.visaStatuses).sort(),
    );
    expect(Object.keys(viDetail.connectionTypes).sort()).toEqual(
      Object.keys(enDetail.connectionTypes).sort(),
    );
  });

  it("renders Vietnamese copy by default for flight facts, estimators, hotel, visa, user promo, and non-affiliate disclosure", () => {
    const deal = createSampleDeal();
    const viDetail = LOCALE_DICTIONARIES.vi.dealDetail;
    const html = renderDealDetail({ initialDeal: deal });

    expect(html).toContain(viDetail.shareAction);
    expect(html).toContain(viDetail.saveAction);
    expect(html).toContain(LOCALE_DICTIONARIES.vi.dealCard.confidenceHigh);
    expect(html).toContain(LOCALE_DICTIONARIES.vi.freshness.underOneHour);
    expect(html).toContain(viDetail.directFlight);
    expect(html).toContain(viDetail.roundTripAdult);
    expect(html).toContain(viDetail.amenitiesTitle);
    expect(html).toContain(viDetail.itineraryTitle);
    expect(html).toContain(viDetail.userPromoTitle);
    expect(html).toContain(viDetail.budgetTitlePrefix);
    expect(html).toContain(viDetail.hotelTitlePrefix);
    expect(html).toContain(viDetail.visaTitle);
    expect(html).toContain(viDetail.ctaGoogleFlights);
    expect(html).toContain(viDetail.disclosureNonAffiliate);
    expect(html).toContain(viDetail.evidenceHeading);
  });

  it("renders English copy across all sections when locale is en, including partner affiliate disclosures", () => {
    const enDetail = LOCALE_DICTIONARIES.en.dealDetail;
    const affiliateDeal = createSampleDeal({
      id: "deal-i18n-affiliate-1",
      affiliateNetwork: "travelpayouts",
      affiliateUrl: "https://www.aviasales.com/search/SGN1010NRT14101",
      linkKind: "live_affiliate",
    });

    const html = renderDealDetail({
      initialDeal: affiliateDeal,
      locale: "en",
    });

    expect(html).toContain(enDetail.shareAction);
    expect(html).toContain(enDetail.saveAction);
    expect(html).toContain(LOCALE_DICTIONARIES.en.dealCard.confidenceHigh);
    expect(html).toContain(LOCALE_DICTIONARIES.en.freshness.underOneHour);
    expect(html).toContain(enDetail.directFlight);
    expect(html).toContain(enDetail.roundTripAdult);
    expect(html).toContain(enDetail.calendar90d);
    expect(html).toContain(enDetail.amenitiesTitle);
    expect(html).toContain(enDetail.itineraryTitle);
    expect(html).toContain(enDetail.userPromoTitle);
    expect(html).toContain(enDetail.userPromoBadgeSuffix);
    expect(html).toContain(enDetail.userPromoObservedFareLabel);
    expect(html).toContain(enDetail.budgetTitlePrefix);
    expect(html).toContain(enDetail.observedFlightTitle);
    expect(html).toContain(enDetail.summaryTotalPrefix);
    expect(html).toContain(enDetail.hotelTitlePrefix);
    expect(html).toContain(enDetail.hotelTransitTitle);
    expect(html).toContain(enDetail.visaTitle);
    expect(html).toContain(enDetail.visaConnectionPrompt);
    expect(html).toContain(enDetail.affiliateBadge);
    expect(html).toContain(enDetail.ctaAffiliate);
    expect(html).toContain(enDetail.disclosureAffiliate);
    expect(html).toContain(enDetail.evidenceHeading);
  });

  it("reads stored EN locale via readStoredLocale and dispatches LOCALE_CHANGE_EVENT", () => {
    const { dispatched } = stubLocaleStorage("en");
    const enDetail = LOCALE_DICTIONARIES.en.dealDetail;
    const deal = createSampleDeal();

    const html = renderDealDetail({ initialDeal: deal });

    expect(dispatched.some((event) => event.type === LOCALE_CHANGE_EVENT)).toBe(true);
    expect(html).toContain(enDetail.amenitiesTitle);
    expect(html).toContain(enDetail.visaTitle);
    expect(html).toContain(enDetail.ctaGoogleFlights);
  });

  it("renders localized not-found state in both vi and en", () => {
    const viHtml = renderDealDetail({ initialDeal: null, locale: "vi" });
    const enHtml = renderDealDetail({ initialDeal: null, locale: "en" });

    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealDetail.notFoundTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealDetail.backToDeals);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealDetail.notFoundTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealDetail.backToDeals);
  });
});
