import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DealCard, getConfidenceBadgeInfo, type SavedCardMeta } from "../components/DealCard";
import type { Deal } from "../data/deals";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { HomePage, type HomePageProps } from "./HomePage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-han-sgn",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP.HCM",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_200_000,
    normalPrice: 2_000_000,
    discount: 40,
    discountPercent: 40,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-09-10",
    returnDate: "2026-09-14",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VN211",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 90 ngày.",
      tags: ["Giá tốt"],
      risk: "low",
      riskDetails: "Ít rủi ro.",
      recommendation: "buy_now",
      recommendationNote: "Nên kiểm tra sớm.",
      savingScore: 85,
    },
    hiddenCosts: [],
    advertisedTotal: 1_200_000,
    realTotal: 1_200_000,
    tripType: "domestic",
    confidence: 0.85,
    freshnessMinutes: 30,
    linkKind: "live_affiliate",
    affiliateNetwork: "travelpayouts",
    affiliateUrl: "https://tp.media/r?marker=554433&trs=123",
    ...overrides,
  };
}

function renderHome(props: HomePageProps): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      createElement<HomePageProps>(HomePage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

function renderDealCard(deal: Deal, locale?: Locale, savedMeta?: SavedCardMeta): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      createElement(DealCard, { deal, locale, savedMeta }),
    ),
  );
}

describe("HomePage and DealCard bilingual vi/en rendering", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("preserves existing dictionary sections and defines complete vi/en home and dealCard keys", () => {
    for (const locale of ["vi", "en"] as const) {
      const dict = LOCALE_DICTIONARIES[locale];
      expect(dict.nav).toBeDefined();
      expect(dict.bottomNav).toBeDefined();
      expect(dict.footer).toBeDefined();
      expect(dict.freshness).toBeDefined();
      expect(dict.confidence).toBeDefined();
      expect(dict.disclosures).toBeDefined();
      expect(dict.home).toBeDefined();
      expect(dict.dealCard).toBeDefined();
    }

    expect(Object.keys(LOCALE_DICTIONARIES.vi.home).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.home).sort(),
    );
    expect(Object.keys(LOCALE_DICTIONARIES.vi.dealCard).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.dealCard).sort(),
    );
  });

  it("renders HomePage and DealCard in Vietnamese by default and in English when farely.locale is 'en'", () => {
    const deal = makeDeal();
    const viHtml = renderHome({ initialDeals: [deal] });

    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.home.heroBadge);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.home.feedTitleQualified);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.home.principlesTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealCard.nonstop);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealCard.confidenceHigh);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.disclosures.affiliateBadge);
    expect(viHtml).toContain("1.200.000₫");

    const store = new Map<string, string>();
    const dispatchEvent = vi.fn();
    vi.stubGlobal("document", { documentElement: { lang: "vi" } });
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
      dispatchEvent,
    });

    persistLocale("en");
    expect(store.get(LOCALE_STORAGE_KEY)).toBe("en");
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    const dispatchedEvent = dispatchEvent.mock.calls[0]?.[0] as CustomEvent<{ locale: Locale }>;
    expect(dispatchedEvent.type).toBe(LOCALE_CHANGE_EVENT);
    expect(dispatchedEvent.detail).toEqual({ locale: "en" });

    const enHtml = renderHome({ initialDeals: [deal] });
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.home.heroBadge);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.home.heroTitleHighlight);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.home.feedTitleQualified);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.home.principlesTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.home.categories.all);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.nonstop);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.confidenceHigh);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.freshness.underOneHour);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.disclosures.affiliateBadge);
    expect(enHtml).toContain('data-testid="deal-card-affiliate-disclosure"');
    expect(enHtml).toContain("1.200.000₫");
    expect(enHtml).toContain("40.0%");
  });

  it("translates HomePage empty and lowest-observed states in English", () => {
    const emptyEnHtml = renderHome({ initialDeals: [], locale: "en" });
    expect(emptyEnHtml).toContain(LOCALE_DICTIONARIES.en.home.feedTitleLowest);
    expect(emptyEnHtml).toContain(LOCALE_DICTIONARIES.en.home.emptyTitle);
    expect(emptyEnHtml).toContain(LOCALE_DICTIONARIES.en.home.emptyCta);

    const unqualifiedDeal = makeDeal({
      discount: 0,
      discountPercent: null,
      confidence: 0.35,
      freshnessMinutes: 180,
    });
    const lowestEnHtml = renderHome({ initialDeals: [unqualifiedDeal], locale: "en" });
    expect(lowestEnHtml).toContain(LOCALE_DICTIONARIES.en.home.feedTitleLowest);
    expect(lowestEnHtml).toContain(LOCALE_DICTIONARIES.en.home.feedSubtitleLowest);
    expect(lowestEnHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.insufficientHistory);
    expect(lowestEnHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.confidenceLow);
    expect(lowestEnHtml).toContain("Updated 3 hours ago");
  });

  it("translates DealCard stops, confidence levels, verification badge, and saved comparison in vi and en", () => {
    expect(getConfidenceBadgeInfo(0.85, "vi").label).toBe("Tin cậy: Cao");
    expect(getConfidenceBadgeInfo(0.85, "en").label).toBe("Confidence: High");
    expect(getConfidenceBadgeInfo(0.6, "en").label).toBe("Confidence: Med");
    expect(getConfidenceBadgeInfo(0.3, "en").label).toBe("Confidence: Low");

    const oneStopDeal = makeDeal({
      stops: 1,
      duration: "5h 30m",
      needsVerification: true,
      confidence: 0.6,
      freshnessMinutes: 120,
    });

    const savedMeta: SavedCardMeta = {
      savedPrice: 1_350_000,
      savedAt: "2026-09-01T00:00:00Z",
      priceDiff: -150_000,
      priceDiffPercent: -11.1,
      hasCurrentObservation: true,
    };

    const enCardHtml = renderDealCard(oneStopDeal, "en", savedMeta);
    expect(enCardHtml).toContain("1 stop");
    expect(enCardHtml).toContain("5h 30m");
    expect(enCardHtml).toContain("Confidence: Med");
    expect(enCardHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.needsVerification);
    expect(enCardHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.savedPriceLabel);
    expect(enCardHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.priceChangeLabel);
    expect(enCardHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.detailsCta);
    expect(enCardHtml).toContain("Updated 2 hours ago");
    expect(enCardHtml).toContain("1.200.000₫");

    const twoStopDeal = makeDeal({ stops: 2, returnDate: undefined });
    const twoStopEnHtml = renderDealCard(twoStopDeal, "en");
    expect(twoStopEnHtml).toContain("2 stops");
    expect(twoStopEnHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.oneWayPassenger);
  });
});
