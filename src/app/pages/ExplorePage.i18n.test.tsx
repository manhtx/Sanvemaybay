import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { ExplorePage, type ExplorePageProps } from "./ExplorePage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  return {
    id: "deal-han-bkk",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 1_950_000,
    normalPrice: 3_100_000,
    discount: 37,
    discountPercent: 37,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: futureDate,
    duration: "1h 55m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VN611",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 90 ngày.",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Không có rủi ro tự nối chuyến",
      recommendation: "buy_now",
      recommendationNote: "Nên kiểm tra sớm.",
      savingScore: 88,
    },
    hiddenCosts: [],
    advertisedTotal: 1_950_000,
    realTotal: 1_950_000,
    tripType: "international",
    freshnessMinutes: 45,
    observedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

function renderExplorePage(props: ExplorePageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/explore"] },
      createElement<ExplorePageProps>(ExplorePage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

function stubLocaleStorage(locale: Locale) {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  persistLocale(locale, storage);
  vi.stubGlobal("window", { localStorage: storage });
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
}

describe("ExplorePage bilingual vi/en localization", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defines complete and symmetric vi and en explorePage dictionary entries", () => {
    const viExplore = LOCALE_DICTIONARIES.vi.explorePage;
    const enExplore = LOCALE_DICTIONARIES.en.explorePage;

    expect(viExplore).toBeDefined();
    expect(enExplore).toBeDefined();

    expect(Object.keys(viExplore).sort()).toEqual(Object.keys(enExplore).sort());
    expect(Object.keys(viExplore.originLabels).sort()).toEqual(
      Object.keys(enExplore.originLabels).sort(),
    );
    expect(Object.keys(viExplore.budgetOptions).sort()).toEqual(
      Object.keys(enExplore.budgetOptions).sort(),
    );
    expect(Object.keys(viExplore.visaStatus).sort()).toEqual(
      Object.keys(enExplore.visaStatus).sort(),
    );
  });

  it("renders Vietnamese copy when locale is vi", () => {
    const deal = makeDeal();
    const html = renderExplorePage({
      locale: "vi",
      initialOriginCode: "HAN",
      initialFares: [deal],
    });

    expect(html).toContain(LOCALE_DICTIONARIES.vi.explorePage.heroBadge);
    expect(html).toContain("Đi đâu rẻ từ");
    expect(html).toContain("Hà Nội (HAN)");
    expect(html).toContain("Mọi sân bay xuất phát");
    expect(html).toContain("Không giới hạn ngân sách");
    expect(html).toContain("90 ngày tới (mọi tháng)");
    expect(html).toContain("Hub khu vực Châu Á - Thái Bình Dương:");
    expect(html).toContain("Hub đường dài toàn cầu:");
    expect(html).toContain("Điểm đến rẻ nhất theo sân bay & tháng");
    expect(html).toContain("Lịch 90 ngày");
    expect(html).toContain("Xem vé rẻ nhất →");
  });

  it("renders English copy when locale is en", () => {
    const deal = makeDeal();
    const html = renderExplorePage({
      locale: "en",
      initialOriginCode: "HAN",
      initialFares: [deal],
    });

    expect(html).toContain(LOCALE_DICTIONARIES.en.explorePage.heroBadge);
    expect(html).toContain("Where to fly cheap from");
    expect(html).toContain("in the next 90 days?");
    expect(html).toContain("Hanoi (HAN)");
    expect(html).toContain("All departure airports");
    expect(html).toContain("Unlimited budget");
    expect(html).toContain("Under 2,000,000₫");
    expect(html).toContain("Next 90 days (all months)");
    expect(html).toContain("Asia-Pacific (Regional Hubs)");
    expect(html).toContain("Global Long-Haul Hubs");
    expect(html).toContain("Asia-Pacific regional hubs:");
    expect(html).toContain("Global long-haul hubs:");
    expect(html).toContain("Cheapest destinations by airport & month");
    expect(html).toContain("Direct available");
    expect(html).toContain("Departing from HAN");
    expect(html).toContain("90-day calendar");
    expect(html).toContain("View cheapest fare →");
  });

  it("reads persisted en locale from storage and localizes global hub reference label and empty state", () => {
    stubLocaleStorage("en");

    const html = renderExplorePage({
      initialOriginCode: "LHR",
      initialFares: [],
    });

    expect(html).toContain("Reference currency: GBP");
    expect(html).toContain("Reference conversion London (Heathrow) (LHR) · GBP:");
    expect(html).toContain("Fixed rate: 1 GBP =");
    expect(html).toContain("No destinations match the current filters");
    expect(html).toContain("Clear filters");
    expect(html).toContain("View HAN → SGN fare calendar");
  });

  it("dispatches LOCALE_CHANGE_EVENT when persistLocale switches locale", () => {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { dispatchEvent });

    persistLocale("en", undefined);

    expect(dispatchEvent).toHaveBeenCalledTimes(1);
    const event = dispatchEvent.mock.calls[0][0] as CustomEvent<{ locale: Locale }>;
    expect(event.type).toBe(LOCALE_CHANGE_EVENT);
    expect(event.detail).toEqual({ locale: "en" });
  });
});
