import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { LOCALE_DICTIONARIES, type Locale } from "../domain/i18n";
import { AuthPage } from "./AuthPage";
import { DealsPage } from "./DealsPage";
import { ExplorePage } from "./ExplorePage";
import { HomePage } from "./HomePage";
import { MetricsDashboardPage } from "./MetricsDashboardPage";
import { PrivacyPage } from "./PrivacyPage";
import { Root } from "./Root";
import { RouteCalendarPage } from "./RouteCalendarPage";
import { SavedDealsPage } from "./SavedDealsPage";
import { SearchPage } from "./SearchPage";
import { TermsPage } from "./TermsPage";
import { Tet2027Page } from "./Tet2027Page";
import { TravelCalendarPage } from "./TravelCalendarPage";
import { TripAdvisorPage } from "./TripAdvisorPage";
import { WatchPage } from "./WatchPage";

interface RouteSpec {
  name: string;
  path: string;
  routePattern: string;
  element: ReactElement;
}

const CORE_ROUTES: RouteSpec[] = [
  { name: "HomePage", path: "/", routePattern: "/", element: createElement(HomePage) },
  { name: "DealsPage", path: "/deals", routePattern: "/deals", element: createElement(DealsPage) },
  { name: "SearchPage", path: "/search", routePattern: "/search", element: createElement(SearchPage) },
  { name: "ExplorePage", path: "/explore", routePattern: "/explore", element: createElement(ExplorePage) },
  {
    name: "RouteCalendarPage",
    path: "/route/HAN-SGN",
    routePattern: "/route/:routePair",
    element: createElement(RouteCalendarPage),
  },
  { name: "Tet2027Page", path: "/tet-2027", routePattern: "/tet-2027", element: createElement(Tet2027Page) },
  { name: "TravelCalendarPage", path: "/calendar", routePattern: "/calendar", element: createElement(TravelCalendarPage) },
  { name: "TripAdvisorPage", path: "/advisor", routePattern: "/advisor", element: createElement(TripAdvisorPage) },
  { name: "WatchPage", path: "/watch", routePattern: "/watch", element: createElement(WatchPage) },
  { name: "SavedDealsPage", path: "/saved", routePattern: "/saved", element: createElement(SavedDealsPage) },
  { name: "MetricsDashboardPage", path: "/metrics", routePattern: "/metrics", element: createElement(MetricsDashboardPage) },
  { name: "AuthPage", path: "/auth", routePattern: "/auth", element: createElement(AuthPage) },
  { name: "PrivacyPage", path: "/privacy", routePattern: "/privacy", element: createElement(PrivacyPage) },
  { name: "TermsPage", path: "/terms", routePattern: "/terms", element: createElement(TermsPage) },
];

function decodeHtmlEntities(html: string): string {
  return html
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function renderRouteInRoot(route: RouteSpec, locale: Locale): string {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [route.path] },
      createElement(
        Routes,
        null,
        createElement(
          Route,
          { path: "/", element: createElement(Root, { initialLocale: locale }) },
          createElement(Route, {
            path: route.routePattern === "/" ? undefined : route.routePattern.replace(/^\//, ""),
            index: route.routePattern === "/",
            element: route.element,
          }),
        ),
      ),
    ),
  );
  return decodeHtmlEntities(html);
}

function getAttr(attrs: string, name: string): string | null {
  const match = attrs.match(new RegExp(`\\b${name}="([^"]*)"`, "i"));
  return match ? match[1].trim() : null;
}

function stripTags(html: string): string {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function collectLabelForIds(html: string): Set<string> {
  const ids = new Set<string>();
  const labelRegex = /<label\b([^>]*)>[\s\S]*?<\/label>/gi;
  for (const match of html.matchAll(labelRegex)) {
    const forAttr = getAttr(match[1], "for");
    if (forAttr) ids.add(forAttr);
  }
  return ids;
}

function collectWrappedControlIdsOrSnippets(html: string): string[] {
  const wrapped: string[] = [];
  const labelRegex = /<label\b[^>]*>([\s\S]*?)<\/label>/gi;
  for (const match of html.matchAll(labelRegex)) {
    wrapped.push(match[1]);
  }
  return wrapped;
}

describe("WCAG 2.1 AA SSR accessibility contract across core routes", () => {
  for (const locale of ["vi", "en"] as const) {
    const dict = LOCALE_DICTIONARIES[locale];

    describe(`locale: ${locale}`, () => {
      for (const route of CORE_ROUTES) {
        it(`${route.name} (${route.path}) satisfies landmarks, single h1, skip-to-content, form labels, and accessible names`, () => {
          const html = renderRouteInRoot(route, locale);

          // 1. Landmarks: header, footer, single main, and all <nav> elements have non-empty aria-label
          expect(html).toMatch(/<header\b/);
          expect(html.match(/<main\b/g)?.length ?? 0).toBe(1);
          expect(html.match(/<footer\b/g)?.length ?? 0).toBe(1);

          const navMatches = Array.from(html.matchAll(/<nav\b([^>]*)>/gi));
          expect(navMatches.length).toBeGreaterThanOrEqual(2);
          for (const navMatch of navMatches) {
            const ariaLabel = getAttr(navMatch[1], "aria-label");
            expect(ariaLabel, `<nav ${navMatch[1]}> missing aria-label`).toBeTruthy();
          }
          expect(html).toContain(`<nav aria-label="${dict.nav.ariaLabel}"`);
          expect(html).toContain(`<nav aria-label="${dict.bottomNav.ariaLabel}"`);

          // 2. Single h1 with non-empty text
          const h1Matches = Array.from(html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi));
          expect(h1Matches.length).toBe(1);
          expect(stripTags(h1Matches[0][1]).length).toBeGreaterThan(0);

          // 3. Skip-to-content link and matching #main-content target
          expect(html).toContain('href="#main-content"');
          expect(html).toContain(dict.nav.skipToContent);
          expect(html).toContain('id="main-content"');

          // 4. Form controls have accessible labels
          const labelForIds = collectLabelForIds(html);
          const wrappedLabelBodies = collectWrappedControlIdsOrSnippets(html);
          const controlRegex = /<(input|select|textarea)\b([^>]*)>/gi;
          for (const controlMatch of html.matchAll(controlRegex)) {
            const tag = controlMatch[1].toLowerCase();
            const attrs = controlMatch[2];
            if (tag === "input" && getAttr(attrs, "type")?.toLowerCase() === "hidden") {
              continue;
            }
            const id = getAttr(attrs, "id");
            const ariaLabel = getAttr(attrs, "aria-label");
            const ariaLabelledBy = getAttr(attrs, "aria-labelledby");
            const title = getAttr(attrs, "title");
            const hasExplicitFor = id ? labelForIds.has(id) : false;
            const isWrappedInLabel = wrappedLabelBodies.some((body) =>
              body.includes(controlMatch[0]),
            );

            expect(
              Boolean(ariaLabel || ariaLabelledBy || title || hasExplicitFor || isWrappedInLabel),
              `Unlabeled <${tag} ${attrs}> on ${route.name} (${locale})`,
            ).toBe(true);
          }

          // 5. Buttons and links have accessible names
          const buttonRegex = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
          for (const btnMatch of html.matchAll(buttonRegex)) {
            const attrs = btnMatch[1];
            const text = stripTags(btnMatch[2]);
            const ariaLabel = getAttr(attrs, "aria-label");
            const ariaLabelledBy = getAttr(attrs, "aria-labelledby");
            const title = getAttr(attrs, "title");

            expect(
              Boolean(text || ariaLabel || ariaLabelledBy || title),
              `Button without accessible name <button ${attrs}> on ${route.name} (${locale})`,
            ).toBe(true);
          }

          const linkRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
          for (const linkMatch of html.matchAll(linkRegex)) {
            const attrs = linkMatch[1];
            const text = stripTags(linkMatch[2]);
            const ariaLabel = getAttr(attrs, "aria-label");
            const ariaLabelledBy = getAttr(attrs, "aria-labelledby");
            const title = getAttr(attrs, "title");

            expect(
              Boolean(text || ariaLabel || ariaLabelledBy || title),
              `Link without accessible name <a ${attrs}> on ${route.name} (${locale})`,
            ).toBe(true);
          }
        });
      }
    });
  }
});
