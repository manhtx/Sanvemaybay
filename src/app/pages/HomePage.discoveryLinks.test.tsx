import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { Navbar } from "../components/Navbar";
import { LOCALE_DICTIONARIES, type Locale } from "../domain/i18n";
import { HomePage, type HomePageProps } from "./HomePage";

function renderNavbar(locale: Locale, initialEntry = "/"): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [initialEntry] },
      createElement(Navbar, { locale }),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

function renderHome(locale: Locale): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      createElement<HomePageProps>(HomePage, { initialDeals: [], locale }),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

describe("Travel Calendar (/calendar) and Trip Budget Advisor (/advisor) discovery links", () => {
  it("defines non-empty vi and en dictionary labels for Navbar and HomePage discovery links", () => {
    for (const locale of ["vi", "en"] as const) {
      const dict = LOCALE_DICTIONARIES[locale];
      expect(dict.nav.travelCalendar.trim().length).toBeGreaterThan(0);
      expect(dict.nav.tripAdvisor.trim().length).toBeGreaterThan(0);
      expect(dict.home.ctaTravelCalendar.trim().length).toBeGreaterThan(0);
      expect(dict.home.ctaTripAdvisor.trim().length).toBeGreaterThan(0);
    }
  });

  it("renders localized /calendar and /advisor links in Navbar for both vi and en", () => {
    const viHtml = renderNavbar("vi");
    expect(viHtml).toContain('href="/calendar"');
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.nav.travelCalendar);
    expect(viHtml).toContain('href="/advisor"');
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.nav.tripAdvisor);

    const enHtml = renderNavbar("en");
    expect(enHtml).toContain('href="/calendar"');
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.nav.travelCalendar);
    expect(enHtml).toContain('href="/advisor"');
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.nav.tripAdvisor);
  });

  it("marks /calendar and /advisor as active in Navbar when visiting those routes", () => {
    const calendarActiveHtml = renderNavbar("en", "/calendar");
    expect(calendarActiveHtml).toContain(`href="/calendar"`);
    expect(calendarActiveHtml).toContain("font-semibold text-[#222222] bg-[#f7f7f7]");

    const advisorActiveHtml = renderNavbar("vi", "/advisor");
    expect(advisorActiveHtml).toContain(`href="/advisor"`);
    expect(advisorActiveHtml).toContain("font-semibold text-[#222222] bg-[#f7f7f7]");
  });

  it("renders localized /calendar and /advisor hero CTAs in HomePage for both vi and en", () => {
    const viHtml = renderHome("vi");
    expect(viHtml).toContain('href="/calendar"');
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.home.ctaTravelCalendar);
    expect(viHtml).toContain('href="/advisor"');
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.home.ctaTripAdvisor);

    const enHtml = renderHome("en");
    expect(enHtml).toContain('href="/calendar"');
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.home.ctaTravelCalendar);
    expect(enHtml).toContain('href="/advisor"');
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.home.ctaTripAdvisor);
  });
});
