import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { DealDetailPage } from "../pages/DealDetailPage";
import { AIInsightPanel } from "./AIInsightPanel";
import { HiddenCostAnalyzer } from "./HiddenCostAnalyzer";

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-decision-panels-i18n",
    from: "TP. Hồ Chí Minh",
    fromCode: "SGN",
    to: "Singapore",
    toCode: "SIN",
    country: "Singapore",
    region: "asia",
    price: 2_100_000,
    normalPrice: 4_200_000,
    discount: 50,
    currency: "VND",
    airline: "Vietjet Air",
    airlineCode: "VJ",
    departDate: "2026-10-10",
    returnDate: "2026-10-14",
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 days",
    image: "/images/sin.jpg",
    flightNumber: "VJ811",
    confidence: 0.88,
    freshnessMinutes: 30,
    aiInsight: {
      reason: "Fare is 50% below the 30-day median.",
      tags: ["Nonstop", "LCC"],
      risk: "medium",
      riskDetails: "Checked baggage is not included in Eco fare.",
      recommendation: "buy_now",
      recommendationNote: "Good value even after adding 20kg baggage.",
      savingScore: 86,
    },
    hiddenCosts: [],
    advertisedTotal: 2_100_000,
    realTotal: 2_900_000,
    tripType: "international",
    ...overrides,
  };
}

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

function stubLocaleStorage(locale: Locale) {
  const store = new Map<string, string>();
  const dispatched: Event[] = [];
  const storage = {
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
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
  return { store, dispatched };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Decision panels bilingual vi/en localization", () => {
  it("defines symmetric vi and en dictionary keys for hiddenCostAnalyzer and aiInsightPanel", () => {
    const viHca = LOCALE_DICTIONARIES.vi.hiddenCostAnalyzer;
    const enHca = LOCALE_DICTIONARIES.en.hiddenCostAnalyzer;
    expect(Object.keys(viHca).sort()).toEqual(Object.keys(enHca).sort());
    expect(Object.keys(viHca.userFields).sort()).toEqual(Object.keys(enHca.userFields).sort());
    expect(Object.keys(viHca.feeCategories).sort()).toEqual(
      Object.keys(enHca.feeCategories).sort(),
    );

    const viAi = LOCALE_DICTIONARIES.vi.aiInsightPanel;
    const enAi = LOCALE_DICTIONARIES.en.aiInsightPanel;
    expect(Object.keys(viAi).sort()).toEqual(Object.keys(enAi).sort());
    expect(Object.keys(viAi.riskLabels).sort()).toEqual(Object.keys(enAi.riskLabels).sort());
    expect(Object.keys(viAi.recommendations).sort()).toEqual(
      Object.keys(enAi.recommendations).sort(),
    );
  });

  it("renders HiddenCostAnalyzer in vi and en with translated headings, fee categories, and true-cost labels", () => {
    const deal = createSampleDeal();
    const viDict = LOCALE_DICTIONARIES.vi.hiddenCostAnalyzer;
    const enDict = LOCALE_DICTIONARIES.en.hiddenCostAnalyzer;

    const viHtml = renderStatic(
      createElement(HiddenCostAnalyzer, {
        deal,
        vietnamAirlinesComparableFare: 3_800_000,
        locale: "vi",
      }),
    );
    expect(viHtml).toContain(viDict.title);
    expect(viHtml).toContain(viDict.fairComparisonTitle);
    expect(viHtml).toContain(viDict.knownSectionTitle);
    expect(viHtml).toContain(viDict.estimatedSectionTitle);
    expect(viHtml).toContain(viDict.unknownSectionTitle);
    expect(viHtml).toContain(viDict.userFields.baggage);
    expect(viHtml).toContain(viDict.userFields.seat);
    expect(viHtml).toContain(viDict.userFields.payment);
    expect(viHtml).toContain(viDict.epistemicDisclaimer);

    const enHtml = renderStatic(
      createElement(HiddenCostAnalyzer, {
        deal,
        vietnamAirlinesComparableFare: 3_800_000,
        locale: "en",
      }),
    );
    expect(enHtml).toContain(enDict.title);
    expect(enHtml).toContain(enDict.fairComparisonTitle);
    expect(enHtml).toContain(enDict.knownSectionTitle);
    expect(enHtml).toContain(enDict.estimatedSectionTitle);
    expect(enHtml).toContain(enDict.unknownSectionTitle);
    expect(enHtml).toContain(enDict.feeCategories.checked_baggage);
    expect(enHtml).toContain(enDict.feeCategories.taxes_fees);
    expect(enHtml).toContain(enDict.feeCategories.payment_fee);
    expect(enHtml).toContain(enDict.userFields.baggage);
    expect(enHtml).toContain(enDict.userFields.seat);
    expect(enHtml).toContain(enDict.userFields.payment);
    expect(enHtml).toContain(enDict.totalEstimatedLabel);
    expect(enHtml).toContain(enDict.epistemicDisclaimer);
    expect(enHtml).not.toContain(viDict.title);
  });

  it("renders AIInsightPanel in vi and en across risk levels and recommendations", () => {
    const viDict = LOCALE_DICTIONARIES.vi.aiInsightPanel;
    const enDict = LOCALE_DICTIONARIES.en.aiInsightPanel;

    for (const risk of ["low", "medium", "high"] as const) {
      const recommendation =
        risk === "low" ? "buy_now" : risk === "medium" ? "wait" : "book_alternative";
      const deal = createSampleDeal({
        aiInsight: {
          reason: "Test reason",
          tags: ["Tag"],
          risk,
          riskDetails: "Risk details",
          recommendation,
          recommendationNote: "Note",
          savingScore: 80,
        },
      });

      const viHtml = renderStatic(createElement(AIInsightPanel, { deal, locale: "vi" }));
      expect(viHtml).toContain(viDict.title);
      expect(viHtml).toContain(viDict.riskLevelLabel);
      expect(viHtml).toContain(viDict.riskLabels[risk]);
      expect(viHtml).toContain(viDict.recommendations[recommendation]);

      const enHtml = renderStatic(createElement(AIInsightPanel, { deal, locale: "en" }));
      expect(enHtml).toContain(enDict.title);
      expect(enHtml).toContain(enDict.subtitle);
      expect(enHtml).toContain(enDict.reasonTitle);
      expect(enHtml).toContain(enDict.riskLevelLabel);
      expect(enHtml).toContain(enDict.riskLabels[risk]);
      expect(enHtml).toContain(enDict.recommendationTitle);
      expect(enHtml).toContain(enDict.recommendations[recommendation]);
      expect(enHtml).toContain(enDict.savingScoreLabel);
      expect(enHtml).toContain(enDict.expiresPrefix);
      expect(enHtml).toContain(enDict.seatsLeftSuffix);
      expect(enHtml).not.toContain(viDict.title);
    }
  });

  it("subscribes HiddenCostAnalyzer and AIInsightPanel to stored locale and LOCALE_CHANGE_EVENT", () => {
    const deal = createSampleDeal();
    const { dispatched } = stubLocaleStorage("en");
    expect(dispatched.some((event) => event.type === LOCALE_CHANGE_EVENT)).toBe(true);

    const hcaHtml = renderStatic(createElement(HiddenCostAnalyzer, { deal }));
    expect(hcaHtml).toContain(LOCALE_DICTIONARIES.en.hiddenCostAnalyzer.title);
    expect(hcaHtml).toContain(LOCALE_DICTIONARIES.en.hiddenCostAnalyzer.knownSectionTitle);

    const aiHtml = renderStatic(createElement(AIInsightPanel, { deal }));
    expect(aiHtml).toContain(LOCALE_DICTIONARIES.en.aiInsightPanel.title);
    expect(aiHtml).toContain(LOCALE_DICTIONARIES.en.aiInsightPanel.riskLabels.medium);
  });

  it("passes activeLocale from DealDetailPage to HiddenCostAnalyzer", () => {
    const deal = createSampleDeal();
    const html = renderStatic(
      createElement(
        MemoryRouter,
        { initialEntries: [`/deal/${deal.id}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: "/deal/:id",
            element: createElement(DealDetailPage, { initialDeal: deal, locale: "en" }),
          }),
        ),
      ),
    );
    expect(html).toContain(LOCALE_DICTIONARIES.en.hiddenCostAnalyzer.title);
    expect(html).toContain(LOCALE_DICTIONARIES.en.hiddenCostAnalyzer.fairComparisonTitle);
  });
});
