import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { saveUserPreferences } from "../lib/preferences";
import { saveTripPlan } from "../lib/savedTripPlans";
import { SavedDealsPage } from "./SavedDealsPage";
import {
  TripAdvisorPage,
  parseTripAdvisorSearchParams,
} from "./TripAdvisorPage";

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
    id: "deal-params-test-1",
    from: "Hồ Chí Minh",
    fromCode: "SGN",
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

function renderSavedDealsPage(): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/saved"] },
      createElement(SavedDealsPage),
    ),
  ).replaceAll("&amp;", "&");
}

function renderTripAdvisorWithEntry(entry: string, deals: Deal[] = [createSampleDeal()]): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [entry] },
      createElement(TripAdvisorPage, { initialDeals: deals, locale: "vi" }),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SavedDealsPage -> TripAdvisorPage parameter continuity", () => {
  it("links each saved trip plan Continue in Advisor action to /advisor with origin, budget, days, and travelers params", () => {
    const storage = createMemoryStorage();
    saveTripPlan(
      {
        origin: "HAN",
        budget: 12_000_000,
        days: 4,
        travelers: 2,
        name: "Đà Nẵng cuối tuần",
      },
      storage,
    );
    saveTripPlan(
      {
        origin: "SGN",
        budget: 25_000_000,
        days: 7,
        travelers: 3,
      },
      storage,
    );

    vi.stubGlobal("window", { localStorage: storage });

    const html = renderSavedDealsPage();

    expect(html).toContain(
      'href="/advisor?origin=HAN&budget=12000000&days=4&travelers=2"',
    );
    expect(html).toContain(
      'href="/advisor?origin=SGN&budget=25000000&days=7&travelers=3"',
    );
  });

  it("initializes TripAdvisorPage state from valid URL search parameters", () => {
    const storage = createMemoryStorage();
    saveUserPreferences(
      {
        homeAirport: "HAN",
        budget: 15_000_000,
      },
      storage,
    );
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderTripAdvisorWithEntry(
      "/advisor?origin=sgn&budget=22000000&days=7&travelers=3",
    );

    expect(html).toContain('<option value="SGN" selected="">');
    expect(html).toContain('value="22000000"');
    expect(html).toContain('value="7"');
    expect(html).toContain('value="3"');
  });

  it("falls back to getUserPreferences() and defaults when URL search parameters are missing", () => {
    const storage = createMemoryStorage();
    saveUserPreferences(
      {
        homeAirport: "DAD",
        budget: 19_500_000,
      },
      storage,
    );
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderTripAdvisorWithEntry("/advisor");

    expect(html).toContain('<option value="DAD" selected="">');
    expect(html).toContain('value="19500000"');
    expect(html).toContain('value="4"');
    expect(html).toContain('value="1"');
  });

  it("falls back to getUserPreferences() and defaults when URL search parameters are invalid", () => {
    const storage = createMemoryStorage();
    saveUserPreferences(
      {
        homeAirport: "HAN",
        budget: 14_000_000,
      },
      storage,
    );
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderTripAdvisorWithEntry(
      "/advisor?origin=INVALID-CODE!&budget=-500&days=31&travelers=0",
    );

    expect(html).toContain('<option value="HAN" selected="">');
    expect(html).toContain('value="14000000"');
    expect(html).toContain('value="4"');
    expect(html).toContain('value="1"');
  });

  it("validates partial parameters independently in parseTripAdvisorSearchParams", () => {
    const prefs = { homeAirport: "HAN", budget: 15_000_000 };

    expect(
      parseTripAdvisorSearchParams(
        new URLSearchParams("origin= dad &budget=abc&days=3.5&travelers=5"),
        prefs,
      ),
    ).toEqual({
      origin: "DAD",
      budget: 15_000_000,
      days: 4,
      travelers: 5,
    });

    expect(
      parseTripAdvisorSearchParams(
        new URLSearchParams("origin=X&budget=Infinity&days=0&travelers=21"),
        prefs,
      ),
    ).toEqual({
      origin: "HAN",
      budget: 15_000_000,
      days: 4,
      travelers: 1,
    });

    expect(
      parseTripAdvisorSearchParams(
        new URLSearchParams("origin=SGN&budget=18500000&days=1&travelers=20"),
        prefs,
      ),
    ).toEqual({
      origin: "SGN",
      budget: 18_500_000,
      days: 1,
      travelers: 20,
    });
  });
});
