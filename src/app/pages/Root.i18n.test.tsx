import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Navbar } from "../components/Navbar";
import {
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  syncDocumentLang,
  type Locale,
} from "../domain/i18n";
import { Root } from "./Root";

function renderRoot(initialLocale?: Locale): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/deals"] },
      createElement(Root, { initialLocale }),
    ),
  );
}

function renderNavbar(locale?: Locale): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/deals"] },
      createElement(Navbar, { locale }),
    ),
  );
}

describe("Root and Navbar bilingual vi/en rendering", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the vi/en toggle in Navbar and defaults to Vietnamese in Root", () => {
    const html = renderRoot();

    expect(html).toContain('data-testid="locale-toggle"');
    expect(html).toContain('data-locale="vi"');
    expect(html).toContain(LOCALE_DICTIONARIES.vi.nav.findFlights);
    expect(html).toContain(LOCALE_DICTIONARIES.vi.nav.skipToContent);
    expect(html).toContain('data-testid="footer-freshness-disclosure"');
    expect(html).toContain(LOCALE_DICTIONARIES.vi.footer.freshnessDisclosure);
    expect(html).toContain('data-testid="footer-affiliate-disclosure"');
    expect(html).toContain(LOCALE_DICTIONARIES.vi.footer.affiliateDisclosure);
    expect(html).toContain('data-testid="footer-currency-disclosure"');
    expect(html).toContain(LOCALE_DICTIONARIES.vi.footer.currencyDisclosure);
  });

  it("renders English navigation and preserves affiliate, freshness, and currency disclosures in English", () => {
    const html = renderRoot("en");

    expect(html).toContain('data-testid="locale-toggle"');
    expect(html).toContain('data-locale="en"');
    expect(html).toContain(LOCALE_DICTIONARIES.en.nav.findFlights);
    expect(html).toContain(LOCALE_DICTIONARIES.en.nav.skipToContent);
    expect(html).toContain(LOCALE_DICTIONARIES.en.bottomNav.deals);
    expect(html).toContain(LOCALE_DICTIONARIES.en.footer.freshnessDisclosure);
    expect(html).toContain(LOCALE_DICTIONARIES.en.footer.affiliateDisclosure);
    expect(html).toContain(LOCALE_DICTIONARIES.en.footer.currencyDisclosure);
  });

  it("renders Navbar independently in both vi and en", () => {
    const viHtml = renderNavbar("vi");
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.nav.createAlert);
    expect(viHtml).toContain('data-locale="vi"');

    const enHtml = renderNavbar("en");
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.nav.createAlert);
    expect(enHtml).toContain('data-locale="en"');
  });

  it("updates document.documentElement.lang and reads persisted locale from localStorage", () => {
    const store = new Map<string, string>();
    const mockDocument = { documentElement: { lang: "vi" } };
    const mockWindow = {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
      dispatchEvent: vi.fn(),
    };

    vi.stubGlobal("document", mockDocument);
    vi.stubGlobal("window", mockWindow);

    persistLocale("en");
    expect(store.get(LOCALE_STORAGE_KEY)).toBe("en");
    expect(mockDocument.documentElement.lang).toBe("en");

    const htmlFromStorage = renderRoot();
    expect(htmlFromStorage).toContain('data-locale="en"');
    expect(htmlFromStorage).toContain(LOCALE_DICTIONARIES.en.footer.affiliateDisclosure);
    expect(htmlFromStorage).toContain(LOCALE_DICTIONARIES.en.footer.freshnessDisclosure);

    syncDocumentLang("vi");
    expect(mockDocument.documentElement.lang).toBe("vi");
  });
});
