import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { DEFAULT_ORIGIN_HUBS } from "../data/origins";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { GLOBAL_HUBS } from "../domain/globalHubs";
import { LOCALE_DICTIONARIES, persistLocale, type Locale } from "../domain/i18n";
import { REGIONAL_ORIGIN_HUBS } from "../domain/regionalHubs";
import {
  buildTravelCalendar,
  buildTravelCalendarSearchParams,
  parseTravelCalendarSearchParams,
} from "../domain/travelCalendar";
import { saveUserPreferences } from "../lib/preferences";
import { TravelCalendarPage, type TravelCalendarPageProps } from "./TravelCalendarPage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  const observedAt = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  return {
    id: "deal-params-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP. Hồ Chí Minh",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_500_000,
    normalPrice: 2_500_000,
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
    expiresIn: "2 giờ trước",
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
    advertisedTotal: 1_500_000,
    realTotal: 1_500_000,
    tripType: "domestic",
    freshnessMinutes: 120,
    observedAt,
    confidence: 0.9,
    ...overrides,
  };
}

function renderWithUrl(url: string, props: TravelCalendarPageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [url] },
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
}

describe("TravelCalendarPage hub parity and URL search parameter state", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("exposes DEFAULT_ORIGIN_HUBS, REGIONAL_ORIGIN_HUBS, and GLOBAL_HUBS in the origin selector without duplicate codes", () => {
    stubBrowserStorage("vi");
    const html = renderWithUrl("/calendar", { initialFares: [makeDeal()] });

    const optionMatches = [...html.matchAll(/<option value="([A-Z]{3})"[^>]*>/g)].map(
      (match) => match[1],
    );

    expect(optionMatches.length).toBeGreaterThanOrEqual(
      DEFAULT_ORIGIN_HUBS.length + REGIONAL_ORIGIN_HUBS.length + GLOBAL_HUBS.length,
    );
    expect(new Set(optionMatches).size).toBe(optionMatches.length);

    for (const hub of DEFAULT_ORIGIN_HUBS) {
      expect(optionMatches).toContain(hub.code);
    }
    for (const hub of REGIONAL_ORIGIN_HUBS) {
      expect(optionMatches).toContain(hub.code);
    }
    for (const hub of GLOBAL_HUBS) {
      expect(optionMatches).toContain(hub.code);
    }

    const calendar = buildTravelCalendar([
      makeDeal({ fromCode: "HAN", from: "Hà Nội" }),
      makeDeal({ id: "pqc-1", fromCode: "PQC", from: "Phú Quốc" }),
    ]);
    const calendarCodes = calendar.origins.map((o) => o.code);
    expect(new Set(calendarCodes).size).toBe(calendarCodes.length);
    expect(calendarCodes).toContain("PQC");
  });

  it("initializes origin, maxBudget, include20kg, and onlyConfident from URL search params and filters fares", () => {
    stubBrowserStorage("vi");
    const fares: Deal[] = [
      // Matches SIN, under 3.5M even with 20kg baggage, high confidence
      makeDeal({
        id: "sin-bkk-match",
        fromCode: "SIN",
        from: "Singapore",
        toCode: "BKK",
        to: "Bangkok",
        country: "Thái Lan",
        region: "asia",
        tripType: "international",
        airline: "Vietnam Airlines",
        airlineCode: "VN",
        departDate: "2027-03-10",
        price: 2_100_000,
        advertisedTotal: 2_100_000,
        realTotal: 2_100_000,
        confidence: 0.9,
      }),
      // Excluded by origin=SIN
      makeDeal({
        id: "han-dad-other-origin",
        fromCode: "HAN",
        from: "Hà Nội",
        toCode: "DAD",
        to: "Đà Nẵng",
        departDate: "2027-03-12",
        price: 1_100_000,
        confidence: 0.92,
      }),
      // Excluded by onlyConfident=true (confidence < 50)
      makeDeal({
        id: "sin-kul-low-conf",
        fromCode: "SIN",
        from: "Singapore",
        toCode: "KUL",
        to: "Kuala Lumpur",
        country: "Malaysia",
        region: "asia",
        tripType: "international",
        departDate: "2027-03-14",
        price: 1_900_000,
        confidence: 0.25,
        needsVerification: true,
        freshnessMinutes: undefined,
        observedAt: undefined,
      }),
      // Excluded by maxBudget=3500000 when include20kg=true adds Vietjet international baggage
      makeDeal({
        id: "sin-sgn-over-budget",
        fromCode: "SIN",
        from: "Singapore",
        toCode: "SGN",
        to: "TP. Hồ Chí Minh",
        country: "Việt Nam",
        region: "asia",
        tripType: "international",
        airline: "Vietjet Air",
        airlineCode: "VJ",
        departDate: "2027-03-16",
        price: 3_200_000,
        confidence: 0.9,
      }),
    ];

    const html = renderWithUrl(
      "/calendar?origin=sin&maxBudget=3500000&include20kg=true&onlyConfident=1",
      { initialFares: fares },
    );

    expect(html).toContain('<option value="SIN" selected="">');
    expect(html).toContain('<option value="3500000" selected="">');
    expect(html).toContain("Bangkok");
    expect(html).not.toContain("Kuala Lumpur");
    expect(html).toContain("1 quan sát hợp lệ");
  });

  it("falls back safely when URL search params contain invalid or out-of-range values", () => {
    stubBrowserStorage("en");
    const parsed = parseTravelCalendarSearchParams(
      new URLSearchParams(
        "origin=invalid_hub&maxBudget=-5000&include20kg=maybe&onlyConfident=nope",
      ),
    );
    expect(parsed).toEqual({
      originCode: "ALL",
      maxBudget: 0,
      include20kg: false,
      onlyConfident: false,
    });

    const html = renderWithUrl(
      "/calendar?origin=1234&maxBudget=abc&include20kg=no&onlyConfident=0",
      { initialFares: [makeDeal()] },
    );
    expect(html).toContain('<option value="ALL" selected="">');
    expect(html).toContain('<option value="0" selected="">');
    expect(html).toContain("1 valid observations");
  });

  it("serializes filter state into URLSearchParams cleanly while preserving unrelated params", () => {
    const base = new URLSearchParams("utm_source=share&origin=HAN");
    const withFilters = buildTravelCalendarSearchParams(
      {
        originCode: "lhr",
        maxBudget: 5_000_000,
        include20kg: true,
        onlyConfident: true,
      },
      base,
    );
    expect(withFilters.get("utm_source")).toBe("share");
    expect(withFilters.get("origin")).toBe("LHR");
    expect(withFilters.get("maxBudget")).toBe("5000000");
    expect(withFilters.get("include20kg")).toBe("true");
    expect(withFilters.get("onlyConfident")).toBe("true");

    const reset = buildTravelCalendarSearchParams(
      {
        originCode: "ALL",
        maxBudget: 0,
        include20kg: false,
        onlyConfident: false,
      },
      withFilters,
    );
    expect(reset.toString()).toBe("utm_source=share");
  });

  it("keeps bilingual VI/EN localization and currency disclaimer intact with URL filters", () => {
    const fares = [makeDeal({ fromCode: "LHR", from: "London", toCode: "SGN", to: "TP. Hồ Chí Minh" })];

    stubBrowserStorage("vi", "VND");
    const viHtml = renderWithUrl("/calendar?origin=LHR", { initialFares: fares });
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.travelCalendar.title);
    expect(viHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    stubBrowserStorage("en", "USD");
    const enHtml = renderWithUrl("/calendar?origin=LHR&onlyConfident=true", { initialFares: fares });
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.travelCalendar.title);
    expect(enHtml).toContain(REFERENCE_RATE_DISCLAIMER);
  });
});
