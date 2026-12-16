import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { saveUserPreferences } from "../lib/preferences";
import { DealDetailPage } from "./DealDetailPage";
import { HomePage } from "./HomePage";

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
    id: "deal-currency-parity-1",
    from: "Hà Nội",
    fromCode: "HAN",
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

function renderHomePage(): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ["/"] }, createElement(HomePage)),
  );
}

function renderDealDetailPage(deal: Deal): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/deal/${deal.id}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/deal/:id",
          element: createElement(DealDetailPage, { initialDeal: deal }),
        }),
      ),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Currency disclaimer parity on HomePage and DealDetailPage", () => {
  it("omits REFERENCE_RATE_DISCLAIMER when preferredCurrency is VND", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND", budget: 10_000_000 }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const deal = createSampleDeal();
    const homeHtml = renderHomePage();
    const dealDetailHtml = renderDealDetailPage(deal);

    expect(homeHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(homeHtml).not.toContain('data-testid="home-currency-disclaimer"');

    expect(dealDetailHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(dealDetailHtml).not.toContain('data-testid="deal-detail-currency-disclaimer"');
  });

  it("renders REFERENCE_RATE_DISCLAIMER when preferredCurrency is USD", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "USD", budget: 10_000_000 }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const deal = createSampleDeal();
    const homeHtml = renderHomePage();
    const dealDetailHtml = renderDealDetailPage(deal);

    expect(homeHtml).toContain(REFERENCE_RATE_DISCLAIMER);
    expect(homeHtml).toContain('data-testid="home-currency-disclaimer"');

    expect(dealDetailHtml).toContain(REFERENCE_RATE_DISCLAIMER);
    expect(dealDetailHtml).toContain('data-testid="deal-detail-currency-disclaimer"');
  });

  it("renders REFERENCE_RATE_DISCLAIMER for other non-VND currencies such as SGD", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "SGD", budget: 5_000_000 }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const deal = createSampleDeal();
    const homeHtml = renderHomePage();
    const dealDetailHtml = renderDealDetailPage(deal);

    expect(homeHtml).toContain(REFERENCE_RATE_DISCLAIMER);
    expect(dealDetailHtml).toContain(REFERENCE_RATE_DISCLAIMER);
  });
});
