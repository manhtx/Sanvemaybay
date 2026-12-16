import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { saveUserPreferences } from "../lib/preferences";
import { DealsPage } from "./DealsPage";
import { RouteCalendarPage } from "./RouteCalendarPage";
import { SearchPage } from "./SearchPage";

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

function renderPage(element: ReturnType<typeof createElement>, initialEntry: string): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [initialEntry] }, element),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Currency display integration on SearchPage, DealsPage, and RouteCalendarPage", () => {
  it("renders canonical VND without reference conversion or disclaimer when preferredCurrency is VND", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND", budget: 10_000_000 }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const searchHtml = renderPage(createElement(SearchPage), "/search");
    const dealsHtml = renderPage(createElement(DealsPage), "/deals");
    const calendarHtml = renderPage(createElement(RouteCalendarPage), "/calendar/HAN-SGN");

    expect(searchHtml).toContain("10.000.000₫");
    expect(searchHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(searchHtml).not.toContain("tham chiếu");

    expect(dealsHtml).toContain("3.000.000₫");
    expect(dealsHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(dealsHtml).not.toContain("tham chiếu");

    expect(calendarHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);
  });

  it("renders canonical VND plus USD reference conversion and disclaimer when preferredCurrency is USD", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "USD", budget: 10_000_000 }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const expectedBudget = formatCurrencyDisplay(10_000_000, "USD");
    const expectedDealsBudget = formatCurrencyDisplay(3_000_000, "USD");

    const searchHtml = renderPage(createElement(SearchPage), "/search");
    const dealsHtml = renderPage(createElement(DealsPage), "/deals");
    const calendarHtml = renderPage(createElement(RouteCalendarPage), "/calendar/HAN-SGN");

    expect(searchHtml).toContain(expectedBudget.vndFormatted);
    expect(searchHtml).toContain(expectedBudget.referenceText!);
    expect(searchHtml).toContain(REFERENCE_RATE_DISCLAIMER);
    expect(searchHtml).toContain('data-testid="search-currency-disclaimer"');

    expect(dealsHtml).toContain(expectedDealsBudget.vndFormatted);
    expect(dealsHtml).toContain(expectedDealsBudget.referenceText!);
    expect(dealsHtml).toContain(REFERENCE_RATE_DISCLAIMER);
    expect(dealsHtml).toContain('data-testid="deals-currency-disclaimer"');

    expect(calendarHtml).toContain(REFERENCE_RATE_DISCLAIMER);
    expect(calendarHtml).toContain('data-testid="route-calendar-currency-disclaimer"');
  });

  it("supports non-USD currencies such as SGD across all three pages", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "SGD", budget: 5_000_000 }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const expectedBudget = formatCurrencyDisplay(5_000_000, "SGD");

    const searchHtml = renderPage(createElement(SearchPage), "/search");
    const dealsHtml = renderPage(createElement(DealsPage), "/deals");
    const calendarHtml = renderPage(createElement(RouteCalendarPage), "/calendar/HAN-SGN");

    expect(searchHtml).toContain(expectedBudget.vndFormatted);
    expect(searchHtml).toContain(expectedBudget.referenceText!);
    expect(searchHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    expect(dealsHtml).toContain(expectedBudget.vndFormatted);
    expect(dealsHtml).toContain(expectedBudget.referenceText!);
    expect(dealsHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    expect(calendarHtml).toContain(REFERENCE_RATE_DISCLAIMER);
  });
});
