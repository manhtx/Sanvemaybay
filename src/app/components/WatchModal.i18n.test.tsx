import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { saveUserPreferences } from "../lib/preferences";
import { WatchModal } from "./WatchModal";

function unescapeHtml(html: string): string {
  return html
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function renderStatic(element: ReturnType<typeof createElement>): string {
  return unescapeHtml(renderToStaticMarkup(element));
}

function stubLocaleAndCurrencyStorage(
  locale: Locale,
  preferredCurrency: "VND" | "USD" | "SGD" = "VND",
) {
  const store = new Map<string, string>();
  const dispatched: Event[] = [];
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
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
  saveUserPreferences({ preferredCurrency }, storage);
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
  return { store, dispatched };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WatchModal bilingual vi/en localization and preferred currency support", () => {
  it("defines symmetric vi and en dictionary keys for watchModal and airports", () => {
    const viDict = LOCALE_DICTIONARIES.vi.watchModal;
    const enDict = LOCALE_DICTIONARIES.en.watchModal;

    expect(Object.keys(viDict).sort()).toEqual(Object.keys(enDict).sort());
    expect(Object.keys(viDict.airports).sort()).toEqual(Object.keys(enDict.airports).sort());

    for (const [key, value] of Object.entries(viDict)) {
      if (typeof value === "string") {
        expect(value.trim().length, `empty vi.watchModal.${key}`).toBeGreaterThan(0);
      }
    }
    for (const [key, value] of Object.entries(enDict)) {
      if (typeof value === "string") {
        expect(value.trim().length, `empty en.watchModal.${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("renders Vietnamese copy by default and switches all labels, airports, and channel copy to English when locale is en", () => {
    const viDict = LOCALE_DICTIONARIES.vi.watchModal;
    const enDict = LOCALE_DICTIONARIES.en.watchModal;

    const viHtml = renderStatic(
      createElement(WatchModal, {
        isOpen: true,
        onClose: () => {},
        initialOrigin: "HAN",
        initialDestination: "SGN",
        currentPrice: 2_500_000,
      }),
    );

    expect(viHtml).toContain(viDict.eyebrow);
    expect(viHtml).toContain(viDict.originLabel);
    expect(viHtml).toContain(viDict.destinationLabel);
    expect(viHtml).toContain(viDict.airports.HAN);
    expect(viHtml).toContain(viDict.airports.SGN);
    expect(viHtml).toContain(viDict.airports.TPE);
    expect(viHtml).toContain(viDict.airports.HKG);
    expect(viHtml).toContain(viDict.targetLabel);
    expect(viHtml).toContain(viDict.discount5);
    expect(viHtml).toContain(viDict.discount10);
    expect(viHtml).toContain(viDict.discount15);
    expect(viHtml).toContain(viDict.notifyViaLabel);
    expect(viHtml).toContain(viDict.channelEmail);
    expect(viHtml).toContain(viDict.channelEmailTelegram);
    expect(viHtml).toContain(viDict.advancedToggle);
    expect(viHtml).toContain(viDict.noSpamNote);
    expect(viHtml).toContain(viDict.submitButton);
    expect(viHtml).toContain(`aria-label="${viDict.closeAriaLabel}"`);
    expect(viHtml).not.toContain(enDict.eyebrow);

    const enHtml = renderStatic(
      createElement(WatchModal, {
        isOpen: true,
        onClose: () => {},
        initialOrigin: "HAN",
        initialDestination: "SGN",
        currentPrice: 2_500_000,
        locale: "en",
      }),
    );

    expect(enHtml).toContain(enDict.eyebrow);
    expect(enHtml).toContain(enDict.originLabel);
    expect(enHtml).toContain(enDict.destinationLabel);
    expect(enHtml).toContain(enDict.airports.HAN);
    expect(enHtml).toContain(enDict.airports.SGN);
    expect(enHtml).toContain(enDict.airports.DAD);
    expect(enHtml).toContain(enDict.airports.TPE);
    expect(enHtml).toContain(enDict.airports.HKG);
    expect(enHtml).toContain(enDict.targetLabel);
    expect(enHtml).toContain(enDict.discount5);
    expect(enHtml).toContain(enDict.discount10);
    expect(enHtml).toContain(enDict.discount15);
    expect(enHtml).toContain(enDict.notifyViaLabel);
    expect(enHtml).toContain(enDict.channelEmail);
    expect(enHtml).toContain(enDict.channelEmailTelegram);
    expect(enHtml).toContain(enDict.advancedToggle);
    expect(enHtml).toContain(enDict.noSpamNote);
    expect(enHtml).toContain(enDict.submitButton);
    expect(enHtml).toContain(`aria-label="${enDict.closeAriaLabel}"`);
    expect(enHtml).not.toContain(viDict.eyebrow);
    expect(enHtml).not.toContain(viDict.submitButton);
    expect(enHtml).not.toContain(viDict.airports.SGN);
  });

  it("reads stored locale and dispatches LOCALE_CHANGE_EVENT when locale switches", () => {
    const { dispatched } = stubLocaleAndCurrencyStorage("en", "VND");
    expect(dispatched.some((event) => event.type === LOCALE_CHANGE_EVENT)).toBe(true);

    const html = renderStatic(
      createElement(WatchModal, {
        isOpen: true,
        onClose: () => {},
        initialOrigin: "HAN",
        initialDestination: "DAD",
        currentPrice: 2_000_000,
      }),
    );

    const enDict = LOCALE_DICTIONARIES.en.watchModal;
    expect(html).toContain(enDict.eyebrow);
    expect(html).toContain(enDict.airports.HAN);
    expect(html).toContain(enDict.airports.DAD);
    expect(html).toContain(enDict.submitButton);
    expect(html).not.toContain(LOCALE_DICTIONARIES.vi.watchModal.eyebrow);
  });

  it("displays canonical VND only when preferredCurrency is VND, and includes reference conversion + disclaimer when USD or SGD", () => {
    stubLocaleAndCurrencyStorage("en", "VND");
    const vndHtml = renderStatic(
      createElement(WatchModal, {
        isOpen: true,
        onClose: () => {},
        initialOrigin: "HAN",
        initialDestination: "SGN",
        currentPrice: 2_500_000,
        targetPrice: 2_250_000,
      }),
    );
    const vndDisplay = formatCurrencyDisplay(2_500_000, "VND");
    expect(vndHtml).toContain(vndDisplay.vndFormatted);
    expect(vndHtml).not.toContain('data-testid="watch-target-reference"');
    expect(vndHtml).not.toContain('data-testid="watch-currency-disclaimer"');

    for (const currency of ["USD", "SGD"] as const) {
      stubLocaleAndCurrencyStorage("en", currency);
      const html = renderStatic(
        createElement(WatchModal, {
          isOpen: true,
          onClose: () => {},
          initialOrigin: "HAN",
          initialDestination: "SGN",
          currentPrice: 2_500_000,
          targetPrice: 2_250_000,
        }),
      );
      const expectedCurrent = formatCurrencyDisplay(2_500_000, currency);
      const expectedTarget = formatCurrencyDisplay(2_250_000, currency);
      expect(html).toContain(expectedCurrent.vndFormatted);
      expect(html).toContain(expectedCurrent.referenceText!);
      expect(html).toContain(expectedTarget.referenceText!);
      expect(html).toContain(expectedCurrent.disclaimer!);
    }
  });
});
