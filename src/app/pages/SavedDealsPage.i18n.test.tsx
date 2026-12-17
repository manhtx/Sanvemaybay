import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SavedComparisonPanel } from "../components/SavedComparisonPanel";
import type { Deal } from "../data/deals";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { saveTripPlan, type SavedTripPlan } from "../lib/savedTripPlans";
import { SavedDealsPage, SavedTripPlansSection, type SavedDealsPageProps } from "./SavedDealsPage";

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

function renderWithRouter(element: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ["/saved"] }, element),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

function makeSavedDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-bkk",
    opportunityId: "deal-bkk",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 2_200_000,
    normalPrice: 3_500_000,
    discount: 37,
    currency: "VND",
    airline: "VietJet Air",
    airlineCode: "VJ",
    departDate: "2026-12-20",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VJ901",
    aiInsight: {
      reason: "Giá tốt hơn trung bình.",
      tags: ["Đã lưu"],
      risk: "low",
      riskDetails: "Ít biến động.",
      recommendation: "buy_now",
      recommendationNote: "Nên cân nhắc đặt sớm.",
      savingScore: 84,
    },
    hiddenCosts: [],
    advertisedTotal: 2_200_000,
    realTotal: 2_450_000,
    tripType: "international",
    confidence: 0.88,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SavedDealsPage and SavedComparisonPanel bilingual vi/en localization", () => {
  it("defines symmetrical vi and en savedPage dictionary keys", () => {
    expect(LOCALE_DICTIONARIES.vi.savedPage).toBeDefined();
    expect(LOCALE_DICTIONARIES.en.savedPage).toBeDefined();
    expect(Object.keys(LOCALE_DICTIONARIES.vi.savedPage).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.savedPage).sort(),
    );
    expect(
      Object.keys(LOCALE_DICTIONARIES.vi.savedPage.budgetCategoryLabels).sort(),
    ).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.savedPage.budgetCategoryLabels).sort(),
    );
  });

  it("renders VI by default and switches to EN via stored locale and LOCALE_CHANGE_EVENT", () => {
    const storage = createMemoryStorage();
    saveTripPlan(
      {
        origin: "HAN",
        budget: 12_000_000,
        days: 4,
        travelers: 2,
        name: "Đà Nẵng cuối tuần",
      },
      storage,
    );

    const dispatchEvent = vi.fn();
    vi.stubGlobal("document", { documentElement: { lang: "vi" } });
    vi.stubGlobal("window", {
      localStorage: storage,
      dispatchEvent,
    });

    const viHtml = renderWithRouter(createElement(SavedDealsPage));
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.title);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.loadingText);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.tripPlansTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.copyButton);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.downloadMdButton);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.downloadJsonButton);

    persistLocale("en", storage);
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    const dispatchedEvent = dispatchEvent.mock.calls[0]?.[0] as CustomEvent<{
      locale: Locale;
    }>;
    expect(dispatchedEvent.type).toBe(LOCALE_CHANGE_EVENT);
    expect(dispatchedEvent.detail).toEqual({ locale: "en" });

    const enHtml = renderWithRouter(createElement(SavedDealsPage));
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.title);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.loadingText);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.tripPlansTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.openAdvisorCta);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.copyButton);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.downloadMdButton);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.downloadJsonButton);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.exportDisclaimer);
  });

  it("renders empty trip plans state and export/share controls in both vi and en", () => {
    const emptyViHtml = renderWithRouter(
      createElement(SavedTripPlansSection, {
        plans: [],
        onDeletePlan: vi.fn(),
        locale: "vi",
      }),
    );
    expect(emptyViHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.tripPlansEmptyBody);
    expect(emptyViHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.tripPlansEmptyCta);

    const emptyEnHtml = renderWithRouter(
      createElement(SavedTripPlansSection, {
        plans: [],
        onDeletePlan: vi.fn(),
        locale: "en",
      }),
    );
    expect(emptyEnHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.tripPlansEmptyBody);
    expect(emptyEnHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.tripPlansEmptyCta);

    const plans: SavedTripPlan[] = [
      {
        id: "SGN-18000000-5-1",
        origin: "SGN",
        budget: 18_000_000,
        days: 5,
        travelers: 1,
        savedAt: "2026-12-16T09:00:00.000Z",
      },
    ];
    const plansEnHtml = renderWithRouter(
      createElement(SavedTripPlansSection, {
        plans,
        onDeletePlan: vi.fn(),
        locale: "en",
      }),
    );
    expect(plansEnHtml).toContain(
      `${LOCALE_DICTIONARIES.en.savedPage.departFromPrefix} SGN`,
    );
    expect(plansEnHtml).toContain(
      `5 ${LOCALE_DICTIONARIES.en.savedPage.daysUnit} · 1 ${LOCALE_DICTIONARIES.en.savedPage.travelersUnit}`,
    );
    expect(plansEnHtml).toContain(
      `aria-label="${LOCALE_DICTIONARIES.en.savedPage.copyAriaPrefix} SGN"`,
    );
    expect(plansEnHtml).toContain(
      `aria-label="${LOCALE_DICTIONARIES.en.savedPage.downloadMdAriaPrefix} SGN"`,
    );
    expect(plansEnHtml).toContain(
      `aria-label="${LOCALE_DICTIONARIES.en.savedPage.downloadJsonAriaPrefix} SGN"`,
    );
    expect(plansEnHtml).toContain(
      `aria-label="${LOCALE_DICTIONARIES.en.savedPage.deleteAriaPrefix} SGN"`,
    );
  });

  it("renders SavedComparisonPanel columns, badges, and trip budget labels in both vi and en", () => {
    const bkkDeal = makeSavedDeal({ id: "deal-bkk", toCode: "BKK", price: 2_200_000 });
    const xyzDeal = makeSavedDeal({
      id: "deal-xyz",
      to: "Thành phố XYZ",
      toCode: "XYZ",
      country: "Khác",
      region: "europe",
      tripType: "international",
      price: 11_000_000,
      advertisedTotal: 11_000_000,
      realTotal: 11_200_000,
      stops: 1,
      aiInsight: {
        reason: "Giá tham chiếu.",
        tags: ["Đã lưu"],
        risk: "high",
        riskDetails: "Cần kiểm tra visa.",
        recommendation: "wait",
        recommendationNote: "Theo dõi thêm.",
        savingScore: 55,
      },
    });

    const viHtml = renderWithRouter(
      createElement(SavedComparisonPanel, {
        deals: [bkkDeal, xyzDeal],
        defaultNights: 4,
        locale: "vi",
      }),
    );
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.comparisonTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.colTicketPrice);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.colRealTotal);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.lowestTotalCostBadge);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.epistemicObserved);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.savedPage.epistemicUnknown);

    const enHtml = renderWithRouter(
      createElement(SavedComparisonPanel, {
        deals: [bkkDeal, xyzDeal],
        defaultNights: 4,
        locale: "en",
      }),
    );
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.comparisonTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.colItinerary);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.colTicketPrice);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.colRealTotal);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.colDuration);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.colStops);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.colRisk);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.colRefundPolicy);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.colTradeoff);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.lowestTotalCostBadge);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.tripBudgetTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.epistemicObserved);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.epistemicAssumed);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.epistemicUnknown);
    expect(enHtml).toContain(
      LOCALE_DICTIONARIES.en.savedPage.budgetCategoryLabels.flight,
    );
    expect(enHtml).toContain(
      LOCALE_DICTIONARIES.en.savedPage.budgetCategoryLabels.lodging,
    );
  });

  it("wires locale through SavedDealsPage to SavedComparisonPanel and DealCard", () => {
    const bkkDeal = makeSavedDeal({ id: "deal-bkk", toCode: "BKK", price: 2_200_000 });
    const icnDeal = makeSavedDeal({
      id: "deal-icn",
      to: "Seoul",
      toCode: "ICN",
      country: "Hàn Quốc",
      price: 4_800_000,
      advertisedTotal: 4_800_000,
      realTotal: 5_100_000,
    });

    const enPageHtml = renderWithRouter(
      createElement<SavedDealsPageProps>(SavedDealsPage, {
        locale: "en",
        initialDeals: [bkkDeal, icnDeal],
      }),
    );

    expect(enPageHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.title);
    expect(enPageHtml).toContain(
      `2 ${LOCALE_DICTIONARIES.en.savedPage.itineraryCountSuffix}`,
    );
    expect(enPageHtml).toContain(LOCALE_DICTIONARIES.en.savedPage.comparisonTitle);
    expect(enPageHtml).toContain(LOCALE_DICTIONARIES.en.dealCard.detailsCta);
  });
});
