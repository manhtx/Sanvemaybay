import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MINIMUM_USER_AGE,
  PRIVACY_POLICY_PATH,
  TERMS_OF_SERVICE_PATH,
} from "../domain/consentPolicy";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import type { WatchIntent } from "../domain/watch";
import { saveUserPreferences } from "../lib/preferences";
import { WatchPage, type WatchPageProps } from "./WatchPage";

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

function makeWatch(overrides: Partial<WatchIntent> = {}): WatchIntent {
  return {
    id: "watch-han-bkk",
    originCode: "HAN",
    originName: "Hà Nội",
    destinationCode: "BKK",
    destinationName: "Bangkok",
    dateFrom: "2026-10-01",
    dateTo: "2026-10-15",
    targetPrice: 3_500_000,
    latestPrice: 3_200_000,
    maxStops: 1,
    status: "matched",
    frequency: "daily",
    email: "traveler@example.com",
    channel: "email",
    lastCheckedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    ...overrides,
  };
}

function renderWatchPage(props: WatchPageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/watch"] },
      createElement<WatchPageProps>(WatchPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WatchPage bilingual vi/en rendering and currency display", () => {
  it("defines symmetrical vi and en watchPage dictionary keys", () => {
    expect(LOCALE_DICTIONARIES.vi.watchPage).toBeDefined();
    expect(LOCALE_DICTIONARIES.en.watchPage).toBeDefined();
    expect(Object.keys(LOCALE_DICTIONARIES.vi.watchPage).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.watchPage).sort(),
    );
  });

  it("renders VI by default, switches to EN via stored locale, dispatches LOCALE_CHANGE_EVENT, and preserves consentPolicy disclosures", () => {
    const watch = makeWatch();
    const viHtml = renderWatchPage({ initialWatches: [watch] });

    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.watchPage.title);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.watchPage.createWatchCta);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.watchPage.privacyPolicyLink);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.watchPage.termsOfServiceLink);
    expect(viHtml).toContain(String(MINIMUM_USER_AGE));
    expect(viHtml).toContain(`href="${PRIVACY_POLICY_PATH}"`);
    expect(viHtml).toContain(`href="${TERMS_OF_SERVICE_PATH}"`);

    const storage = createMemoryStorage();
    const dispatchEvent = vi.fn();
    vi.stubGlobal("document", { documentElement: { lang: "vi" } });
    vi.stubGlobal("window", {
      localStorage: storage,
      dispatchEvent,
    });

    persistLocale("en", storage);
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    const dispatchedEvent = dispatchEvent.mock.calls[0]?.[0] as CustomEvent<{ locale: Locale }>;
    expect(dispatchedEvent.type).toBe(LOCALE_CHANGE_EVENT);
    expect(dispatchedEvent.detail).toEqual({ locale: "en" });

    const enHtml = renderWatchPage({ initialWatches: [watch] });
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.watchPage.title);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.watchPage.createWatchCta);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.watchPage.targetLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.watchPage.privacyPolicyLink);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.watchPage.termsOfServiceLink);
    expect(enHtml).toContain(String(MINIMUM_USER_AGE));
    expect(enHtml).toContain(`href="${PRIVACY_POLICY_PATH}"`);
    expect(enHtml).toContain(`href="${TERMS_OF_SERVICE_PATH}"`);
  });

  it("renders canonical VND without reference conversion or disclaimer when preferredCurrency is VND", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderWatchPage({ initialWatches: [makeWatch()] });
    expect(html).toContain("3.500.000₫");
    expect(html).toContain("3.200.000₫");
    expect(html).not.toContain(REFERENCE_RATE_DISCLAIMER);
    expect(html).not.toContain('data-testid="watch-currency-disclaimer"');
    expect(html).not.toContain("tham chiếu");
  });

  it("renders canonical VND plus reference conversion and REFERENCE_RATE_DISCLAIMER when preferredCurrency is USD or SGD", () => {
    for (const currency of ["USD", "SGD"] as const) {
      const storage = createMemoryStorage();
      saveUserPreferences({ preferredCurrency: currency }, storage);
      vi.stubGlobal("window", { localStorage: storage });

      const expectedTarget = formatCurrencyDisplay(3_500_000, currency);
      const expectedLowest = formatCurrencyDisplay(3_200_000, currency);

      const html = renderWatchPage({ initialWatches: [makeWatch()] });
      expect(html).toContain(expectedTarget.vndFormatted);
      expect(html).toContain(expectedTarget.referenceText!);
      expect(html).toContain(expectedLowest.vndFormatted);
      expect(html).toContain(expectedLowest.referenceText!);
      expect(html).toContain(REFERENCE_RATE_DISCLAIMER);
      expect(html).toContain('data-testid="watch-currency-disclaimer"');
    }
  });
});
