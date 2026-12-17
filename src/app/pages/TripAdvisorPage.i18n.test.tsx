import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { saveUserPreferences } from "../lib/preferences";
import { saveTripPlan } from "../lib/savedTripPlans";
import { TripAdvisorPage, type TripAdvisorPageProps } from "./TripAdvisorPage";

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

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-advisor-i18n-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 3_200_000,
    normalPrice: 5_200_000,
    discount: 38,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-10-10",
    returnDate: "2026-10-14",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/bkk.jpg",
    flightNumber: "VN611",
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
    advertisedTotal: 3_200_000,
    realTotal: 3_200_000,
    tripType: "international",
    freshnessMinutes: 15,
    ...overrides,
  };
}

function renderTripAdvisorPage(props: TripAdvisorPageProps): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/advisor"] },
      createElement(TripAdvisorPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"');
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("TripAdvisorPage bilingual vi/en localization", () => {
  it("defines symmetrical vi and en tripAdvisor dictionary keys", () => {
    const viDict = LOCALE_DICTIONARIES.vi.tripAdvisor;
    const enDict = LOCALE_DICTIONARIES.en.tripAdvisor;

    expect(viDict).toBeDefined();
    expect(enDict).toBeDefined();
    expect(Object.keys(viDict).sort()).toEqual(Object.keys(enDict).sort());
    expect(Object.keys(viDict.seasonOptions).sort()).toEqual(
      Object.keys(enDict.seasonOptions).sort(),
    );
    expect(Object.keys(viDict.epistemicBadges).sort()).toEqual(
      Object.keys(enDict.epistemicBadges).sort(),
    );
    expect(Object.keys(viDict.budgetCategoryLabels).sort()).toEqual(
      Object.keys(enDict.budgetCategoryLabels).sort(),
    );
    expect(Object.keys(viDict.hotelSeasonLabels).sort()).toEqual(
      Object.keys(enDict.hotelSeasonLabels).sort(),
    );
    expect(Object.keys(viDict.hotelTierLabels).sort()).toEqual(
      Object.keys(enDict.hotelTierLabels).sort(),
    );
    expect(Object.keys(viDict.visaStatusLabels).sort()).toEqual(
      Object.keys(enDict.visaStatusLabels).sort(),
    );
  });

  it("renders headings, filters, epistemic/hotel/visa disclosures, and saved-plan controls in both vi and en", () => {
    const storage = createMemoryStorage();
    saveUserPreferences(
      { homeAirport: "HAN", budget: 50_000_000, preferredCurrency: "USD" },
      storage,
    );
    saveTripPlan({ origin: "HAN", budget: 35_000_000, days: 4, travelers: 2 }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const icnSelfTransfer = createSampleDeal({
      id: "deal-icn-self-transfer",
      to: "Seoul Incheon",
      toCode: "ICN",
      country: "Hàn Quốc",
      price: 5_400_000,
      realTotal: 5_400_000,
      stops: 1,
      stopCity: "SIN",
      aiInsight: {
        reason: "Giá rẻ hơn 35%",
        tags: ["Tự nối chuyến"],
        risk: "high",
        riskDetails: "Hành trình tự nối chuyến tại Singapore (SIN).",
        recommendation: "wait",
        recommendationNote: "Kiểm tra kỹ thủ tục nối chuyến.",
        savingScore: 76,
      },
    });
    const unknownDirect = createSampleDeal({
      id: "deal-unknown-direct",
      to: "Reykjavik",
      toCode: "KEF",
      country: "Iceland",
      region: "europe",
      price: 18_500_000,
      realTotal: 18_500_000,
      stops: 0,
      stopCity: null,
    });

    const viHtml = renderTripAdvisorPage({
      initialDeals: [icnSelfTransfer, unknownDirect],
      locale: "vi",
    });
    const viCopy = LOCALE_DICTIONARIES.vi.tripAdvisor;
    expect(viHtml).toContain(viCopy.title);
    expect(viHtml).toContain(viCopy.originLabel);
    expect(viHtml).toContain(viCopy.seasonOptions.auto);
    expect(viHtml).toContain(viCopy.submitCta);
    expect(viHtml).toContain(viCopy.savePlanCta);
    expect(viHtml).toContain(`${viCopy.savedPlansTitle} (1)`);
    expect(viHtml).toContain(viCopy.loadPlanCta);
    expect(viHtml).toContain(viCopy.removePlanCta);
    expect(viHtml).toContain(viCopy.nonLiveHotelDisclosure);
    expect(viHtml).toContain(viCopy.epistemicBadges.OBSERVED_FLIGHT);
    expect(viHtml).toContain(viCopy.epistemicBadges.ASSUMED_REFERENCE);
    expect(viHtml).toContain(viCopy.epistemicBadges.UNKNOWN);
    expect(viHtml).toContain(viCopy.hotelSectionTitle);
    expect(viHtml).toContain(viCopy.hotelAssumedBadge);
    expect(viHtml).toContain(viCopy.visaSectionTitle);
    expect(viHtml).toContain(viCopy.transitWarningSelfTransfer);
    expect(viHtml).toContain("IATA Timatic");
    expect(viHtml).toContain(viCopy.viewDealCta);
    expect(viHtml).toContain('data-testid="trip-advisor-currency-disclaimer"');
    expect(viHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    const enHtml = renderTripAdvisorPage({
      initialDeals: [icnSelfTransfer, unknownDirect],
      locale: "en",
    });
    const enCopy = LOCALE_DICTIONARIES.en.tripAdvisor;
    expect(enHtml).toContain(enCopy.title);
    expect(enHtml).toContain(enCopy.originLabel);
    expect(enHtml).toContain(enCopy.seasonOptions.auto);
    expect(enHtml).toContain(enCopy.submitCta);
    expect(enHtml).toContain(enCopy.savePlanCta);
    expect(enHtml).toContain(`${enCopy.savedPlansTitle} (1)`);
    expect(enHtml).toContain(enCopy.loadPlanCta);
    expect(enHtml).toContain(enCopy.removePlanCta);
    expect(enHtml).toContain(enCopy.nonLiveHotelDisclosure);
    expect(enHtml).toContain(enCopy.epistemicBadges.OBSERVED_FLIGHT);
    expect(enHtml).toContain(enCopy.epistemicBadges.ASSUMED_REFERENCE);
    expect(enHtml).toContain(enCopy.epistemicBadges.UNKNOWN);
    expect(enHtml).toContain(enCopy.budgetCategoryLabels.flight);
    expect(enHtml).toContain(enCopy.hotelSectionTitle);
    expect(enHtml).toContain(enCopy.hotelAssumedBadge);
    expect(enHtml).toContain(enCopy.visaSectionTitle);
    expect(enHtml).toContain(enCopy.visaStatusLabels.VISA_REQUIRED);
    expect(enHtml).toContain(enCopy.transitWarningSelfTransfer);
    expect(enHtml).toContain(enCopy.visaDisclaimerPrefix);
    expect(enHtml).toContain("IATA Timatic");
    expect(enHtml).toContain(enCopy.epistemicDisclaimerNote);
    expect(enHtml).toContain(enCopy.viewDealCta);
    expect(enHtml).toContain('data-testid="trip-advisor-currency-disclaimer"');
    expect(enHtml).toContain(REFERENCE_RATE_DISCLAIMER);
  });

  it("reads stored EN locale via readStoredLocale, dispatches LOCALE_CHANGE_EVENT, and localizes empty states", () => {
    const storage = createMemoryStorage();
    const dispatchEvent = vi.fn();
    saveUserPreferences(
      { homeAirport: "HAN", budget: 25_000_000, preferredCurrency: "VND" },
      storage,
    );
    vi.stubGlobal("document", { documentElement: { lang: "vi" } });
    vi.stubGlobal("window", {
      localStorage: storage,
      dispatchEvent,
    });

    persistLocale("en", storage);
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    const event = dispatchEvent.mock.calls[0]?.[0] as CustomEvent<{ locale: Locale }>;
    expect(event.type).toBe(LOCALE_CHANGE_EVENT);
    expect(event.detail).toEqual({ locale: "en" });

    const enEmptyHtml = renderTripAdvisorPage({ initialDeals: [] });
    const enCopy = LOCALE_DICTIONARIES.en.tripAdvisor;
    expect(enEmptyHtml).toContain(enCopy.title);
    expect(enEmptyHtml).toContain(enCopy.savedPlansEmpty);
    expect(enEmptyHtml).toContain(enCopy.emptyPrefix);
    expect(enEmptyHtml).toContain(enCopy.emptySuffix);
    expect(enEmptyHtml).not.toContain('data-testid="trip-advisor-currency-disclaimer"');
  });
});
