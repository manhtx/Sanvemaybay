import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import {
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { DealsPage, type DealsPageProps } from "./DealsPage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-han-sgn",
    from: "Hanoi",
    fromCode: "HAN",
    to: "Ho Chi Minh City",
    toCode: "SGN",
    country: "Vietnam",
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
    expiresIn: "",
    image: "",
    flightNumber: "VN211",
    aiInsight: {
      reason: "Below 90-day median.",
      tags: ["Good value"],
      risk: "low",
      riskDetails: "Low risk.",
      recommendation: "buy_now",
      recommendationNote: "Check soon.",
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

function renderDealsPage(props: DealsPageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/deals"] },
      createElement<DealsPageProps>(DealsPage, props),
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

describe("DealsPage bilingual vi/en localization", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defines complete and symmetric vi and en dealsPage dictionary entries", () => {
    const viDeals = LOCALE_DICTIONARIES.vi.dealsPage;
    const enDeals = LOCALE_DICTIONARIES.en.dealsPage;

    expect(viDeals).toBeDefined();
    expect(enDeals).toBeDefined();

    expect(Object.keys(viDeals).sort()).toEqual(Object.keys(enDeals).sort());
    expect(Object.keys(viDeals.sortOptions).sort()).toEqual(
      Object.keys(enDeals.sortOptions).sort(),
    );

    for (const key of Object.keys(viDeals) as Array<keyof typeof viDeals>) {
      if (key === "sortOptions") {
        for (const sortKey of Object.keys(viDeals.sortOptions) as Array<
          keyof typeof viDeals.sortOptions
        >) {
          expect(viDeals.sortOptions[sortKey].trim().length).toBeGreaterThan(0);
          expect(enDeals.sortOptions[sortKey].trim().length).toBeGreaterThan(0);
        }
      } else {
        expect(String(viDeals[key]).trim().length).toBeGreaterThan(0);
        expect(String(enDeals[key]).trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("renders DealsPage in Vietnamese by default and in English when farely.locale is 'en'", () => {
    const deal = makeDeal();
    const viHtml = renderDealsPage({
      initialDeals: [deal],
      initialTotalCount: 120,
      initialFeedStatus: "stale_only",
      initialFeedAgeMinutes: 420,
      initialSort: "personalized",
    });

    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.title);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.originLabel);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.sortOptions.score);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.staleBannerTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.personalizedNote);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.prevPageAriaLabel);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.nextPageAriaLabel);

    stubLocaleStorage("en");
    const enHtml = renderDealsPage({
      initialDeals: [deal],
      initialTotalCount: 120,
      initialFeedStatus: "stale_only",
      initialFeedAgeMinutes: 420,
      initialSort: "personalized",
    });

    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.title);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.createAlert);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.filtersButton);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.originLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.allOrigins);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.monthLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.allMonths);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.budgetLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.allBudgets);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.stopsLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.allStops);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.sortLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.sortOptions.score);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.sortOptions.personalized);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.sortOptions.discount);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.sortOptions.price_asc);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.sortOptions.date_near);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.staleBannerTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.staleBannerBody);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.personalizedNote);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.prevPageAriaLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.nextPageAriaLabel);

    const forbiddenVietnameseUiCopy = [
      "Cơ hội giá vé đã ghi nhận",
      "Tạo cảnh báo giá",
      "Bộ lọc",
      "Điểm khởi hành",
      "Tất cả điểm đi",
      "Thời gian bay",
      "Tất cả các tháng",
      "Ngân sách tối đa",
      "Tất cả ngân sách",
      "Số điểm dừng",
      "Tất cả điểm dừng",
      "Sắp xếp",
      "Đề xuất tốt nhất",
      "Phù hợp với bạn",
      "Mức giảm nhiều nhất",
      "Giá thấp đến cao",
      "Bay sớm nhất",
      "Dữ liệu quan sát đã quá 6 giờ",
      "Xếp hạng theo ưu tiên cá nhân",
      "Trang trước",
      "Trang tiếp",
      "Hiển thị",
      "hành trình",
    ];

    for (const phrase of forbiddenVietnameseUiCopy) {
      expect(enHtml).not.toContain(phrase);
    }
  });

  it("renders English monitoring banner, empty state, and loading state when locale is 'en'", () => {
    const unqualifiedDeal = makeDeal({
      id: "deal-unqualified",
      discount: 0,
      discountPercent: null,
      confidence: 0.35,
    });

    const monitoringHtml = renderDealsPage({
      locale: "en",
      initialDeals: [unqualifiedDeal],
      initialTotalCount: 1,
    });
    expect(monitoringHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.monitoringBannerTitle);
    expect(monitoringHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.monitoringBannerBody);
    expect(monitoringHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.monitoringBannerCta);
    expect(monitoringHtml).not.toContain("Giá thấp nhất đang theo dõi:");
    expect(monitoringHtml).not.toContain("Nhận cảnh báo khi giá giảm");

    const emptyHtml = renderDealsPage({
      locale: "en",
      initialDeals: [],
      initialTotalCount: 0,
    });
    expect(emptyHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.emptyTitle);
    expect(emptyHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.emptyBody);
    expect(emptyHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.subtitleEmpty);
    expect(emptyHtml).not.toContain("Hiện chưa có bản ghi giá đạt chuẩn");

    const loadingHtml = renderDealsPage({ locale: "en" });
    expect(loadingHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.loadingText);
    expect(loadingHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.subtitleLoading);
    expect(loadingHtml).not.toContain("Đang nạp dữ liệu quan sát");
    expect(loadingHtml).not.toContain("Đang đối chiếu mức giá quan sát");
  });
});
