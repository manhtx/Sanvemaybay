import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import {
  REFERENCE_RATE_DISCLAIMER,
  SUPPORTED_CURRENCIES,
  convertFromVnd,
  type SupportedCurrency,
} from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import {
  CURRENCY_CHANGE_EVENT,
  getPreferredCurrency,
  getUserPreferences,
  saveUserPreferences,
  subscribeCurrencyChange,
} from "../lib/preferences";
import { DealDetailPage } from "../pages/DealDetailPage";
import { Navbar, applyNavbarCurrencySelection } from "./Navbar";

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

function createEventTargetWindow(storage: Storage) {
  const listeners = new Map<string, Set<(event: Event) => void>>();
  return {
    localStorage: storage,
    addEventListener(type: string, listener: (event: Event) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: (event: Event) => void) {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent(event: Event) {
      for (const listener of listeners.get(event.type) ?? []) {
        listener(event);
      }
      return true;
    },
  };
}

function renderNavbar(locale?: "vi" | "en", currency?: SupportedCurrency): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      createElement(Navbar, { locale, currency }),
    ),
  );
}

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-navbar-currency-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Singapore",
    toCode: "SIN",
    country: "Singapore",
    region: "asia",
    price: 3_780_000,
    normalPrice: 5_800_000,
    discount: 35,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-10-10",
    returnDate: "2026-10-14",
    duration: "3h 30m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/sin.jpg",
    flightNumber: "VN661",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 30 ngày",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Chuyến bay thẳng ổn định.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 85,
    },
    hiddenCosts: [],
    advertisedTotal: 3_780_000,
    realTotal: 3_780_000,
    tripType: "international",
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Navbar global currency selector & preference sync", () => {
  it("renders an accessible currency selector listing all SUPPORTED_CURRENCIES with localized labels", () => {
    const viHtml = renderNavbar("vi");
    expect(viHtml).toContain('data-testid="currency-selector"');
    expect(viHtml).toContain(`aria-label="${LOCALE_DICTIONARIES.vi.nav.currencySelectorAriaLabel}"`);
    for (const code of SUPPORTED_CURRENCIES) {
      expect(viHtml).toContain(`value="${code}"`);
      expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.nav.currencyLabels[code]);
    }

    const enHtml = renderNavbar("en");
    expect(enHtml).toContain(`aria-label="${LOCALE_DICTIONARIES.en.nav.currencySelectorAriaLabel}"`);
    for (const code of SUPPORTED_CURRENCIES) {
      expect(enHtml).toContain(`value="${code}"`);
      expect(enHtml).toContain(LOCALE_DICTIONARIES.en.nav.currencyLabels[code]);
    }
  });

  it("persists preferredCurrency via saveUserPreferences and dispatches CURRENCY_CHANGE_EVENT to reactive listeners", () => {
    const storage = createMemoryStorage();
    const mockWindow = createEventTargetWindow(storage);
    vi.stubGlobal("window", mockWindow);

    const received: SupportedCurrency[] = [];
    const unsubscribe = subscribeCurrencyChange((currency) => {
      received.push(currency);
    });

    const dispatchedEvents: string[] = [];
    const eventListener = (event: Event) => {
      dispatchedEvents.push(event.type);
    };
    mockWindow.addEventListener(CURRENCY_CHANGE_EVENT, eventListener);

    const selected = applyNavbarCurrencySelection("USD", storage);
    expect(selected).toBe("USD");
    expect(getPreferredCurrency(getUserPreferences(storage))).toBe("USD");
    expect(received).toEqual(["USD"]);
    expect(dispatchedEvents).toEqual([CURRENCY_CHANGE_EVENT]);

    const nextSelected = applyNavbarCurrencySelection("JPY", storage);
    expect(nextSelected).toBe("JPY");
    expect(getPreferredCurrency(getUserPreferences(storage))).toBe("JPY");
    expect(received).toEqual(["USD", "JPY"]);

    unsubscribe();
    mockWindow.removeEventListener(CURRENCY_CHANGE_EVENT, eventListener);

    // Persisted currency survives reload and is reflected in Navbar initial state
    const reloadedHtml = renderNavbar("vi");
    expect(reloadedHtml).toContain('data-currency="JPY"');
  });

  it("does not alter canonical VND source fares when currency preference changes", () => {
    const storage = createMemoryStorage();
    const canonicalFareVnd = 2_540_000;

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    const usdDisplay = formatCurrencyDisplay(canonicalFareVnd, getPreferredCurrency(getUserPreferences(storage)));
    const usdConverted = convertFromVnd(canonicalFareVnd, "USD");

    expect(usdDisplay.vndFormatted).toBe("2.540.000₫");
    expect(usdConverted.sourceCurrency).toBe("VND");
    expect(usdConverted.sourceAmountVnd).toBe(canonicalFareVnd);
    expect(usdDisplay.referenceText).toContain("$100.00");
    expect(usdDisplay.disclaimer).toBe(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "VND" }, storage);
    const vndDisplay = formatCurrencyDisplay(canonicalFareVnd, getPreferredCurrency(getUserPreferences(storage)));
    expect(vndDisplay.vndFormatted).toBe("2.540.000₫");
    expect(vndDisplay.referenceText).toBeNull();
    expect(vndDisplay.disclaimer).toBeNull();
  });

  it("renders DealDetailPage with persisted non-VND currency reference conversion and disclaimer", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "SGD" }, storage);
    vi.stubGlobal("window", createEventTargetWindow(storage));
    const sampleDeal = createSampleDeal();
    const expectedSgd = convertFromVnd(sampleDeal.price, "SGD");

    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/deals/${sampleDeal.id}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: "/deals/:id",
            element: createElement(DealDetailPage, { initialDeal: sampleDeal }),
          }),
        ),
      ),
    );

    expect(html).toContain(expectedSgd.formatted);
    expect(html).toContain('data-testid="deal-detail-currency-disclaimer"');
    expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
  });
});
