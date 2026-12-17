import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { GLOBAL_HUBS } from "../domain/globalHubs";
import { LOCALE_DICTIONARIES, type Locale } from "../domain/i18n";
import { REGIONAL_ORIGIN_HUBS } from "../domain/regionalHubs";
import { RouteCalendarPage, type RouteCalendarPageProps } from "./RouteCalendarPage";

const EXTRA_GLOBAL_PARITY_HUBS = ["AMS"] as const;

const REQUIRED_HUB_CODES = Array.from(
  new Set([
    ...REGIONAL_ORIGIN_HUBS.map((hub) => hub.code),
    ...GLOBAL_HUBS.map((hub) => hub.code),
    ...EXTRA_GLOBAL_PARITY_HUBS,
  ]),
);

function renderRouteCalendar(
  props: RouteCalendarPageProps = {},
  routePath = "/route/HAN-SGN",
): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [routePath] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/route/:routePair",
          element: createElement<RouteCalendarPageProps>(RouteCalendarPage, props),
        }),
      ),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<");
}

function extractSelectHtml(html: string, ariaLabel: string): string {
  const escaped = ariaLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = html.match(new RegExp(`<select[^>]*aria-label="${escaped}"[^>]*>([\\s\\S]*?)</select>`));
  expect(match).not.toBeNull();
  return match![1];
}

function extractOptionValues(selectInnerHtml: string): string[] {
  return [...selectInnerHtml.matchAll(/<option value="([A-Z]{3})"[^>]*>/g)].map(
    (match) => match[1],
  );
}

describe("RouteCalendarPage regional and global hub parity", () => {
  it("defines vi and en routeCalendar.airportLabels for every REGIONAL_ORIGIN_HUBS, GLOBAL_HUBS, and AMS code", () => {
    const viLabels = LOCALE_DICTIONARIES.vi.routeCalendar.airportLabels;
    const enLabels = LOCALE_DICTIONARIES.en.routeCalendar.airportLabels;

    expect(Object.keys(viLabels).sort()).toEqual(Object.keys(enLabels).sort());

    for (const code of REQUIRED_HUB_CODES) {
      expect(viLabels[code]).toBeDefined();
      expect(enLabels[code]).toBeDefined();
      expect(viLabels[code]).toContain(`${code} — `);
      expect(enLabels[code]).toContain(`${code} — `);
    }
  });

  it.each<Locale>(["vi", "en"])(
    "exposes all REGIONAL_ORIGIN_HUBS, GLOBAL_HUBS, and AMS in origin and destination selectors with localized city labels (%s)",
    (locale) => {
      const rc = LOCALE_DICTIONARIES[locale].routeCalendar;
      const html = renderRouteCalendar({
        locale,
        initialFares: [],
        initialReturnFares: [],
      });

      const originSelectHtml = extractSelectHtml(html, rc.originAriaLabel);
      const destSelectHtml = extractSelectHtml(html, rc.destinationAriaLabel);

      const originCodes = extractOptionValues(originSelectHtml);
      const destCodes = extractOptionValues(destSelectHtml);

      expect(new Set(originCodes).size).toBe(originCodes.length);
      expect(new Set(destCodes).size).toBe(destCodes.length);
      expect(originCodes).toEqual(destCodes);

      for (const code of REQUIRED_HUB_CODES) {
        expect(originCodes).toContain(code);
        expect(destCodes).toContain(code);

        const label = rc.airportLabels[code];
        expect(originSelectHtml).toContain(`${rc.fromPrefix} ${label}`);
        expect(destSelectHtml).toContain(`${rc.toPrefix} ${label}`);
      }
    },
  );

  it("renders localized city names in the route heading for regional and global hub pairs", () => {
    const viHtml = renderRouteCalendar(
      { locale: "vi", initialFares: [], initialReturnFares: [] },
      "/route/HND-LHR",
    );
    expect(viHtml).toContain("Lịch giá vé Tokyo (Haneda) (HND) → London (LHR)");

    const enHtml = renderRouteCalendar(
      { locale: "en", initialFares: [], initialReturnFares: [] },
      "/route/PUS-AMS",
    );
    expect(enHtml).toContain("Fare calendar Busan (PUS) → Amsterdam (AMS)");
  });
});
