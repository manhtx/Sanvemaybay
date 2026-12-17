import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import {
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { RouteCalendarPage, type RouteCalendarPageProps } from "./RouteCalendarPage";

function isoDaysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  const departDate = isoDaysFromNow(10);
  const returnDate = isoDaysFromNow(14);
  return {
    id: "deal-han-sgn-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP. Hồ Chí Minh",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_250_000,
    normalPrice: 2_100_000,
    discount: 40,
    discountPercent: 40,
    currency: "VND",
    airline: "VietJet Air",
    airlineCode: "VJ",
    departDate,
    returnDate,
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "1 giờ trước",
    image: "",
    flightNumber: "VJ123",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 90 ngày.",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Không có rủi ro tự nối chuyến",
      recommendation: "buy_now",
      recommendationNote: "Nên kiểm tra sớm.",
      savingScore: 86,
    },
    hiddenCosts: [],
    advertisedTotal: 1_250_000,
    realTotal: 1_250_000,
    tripType: "domestic",
    freshnessMinutes: 60,
    observedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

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

describe("RouteCalendarPage bilingual vi/en localization", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("defines complete and symmetric vi and en routeCalendar dictionary entries", () => {
    const viCal = LOCALE_DICTIONARIES.vi.routeCalendar;
    const enCal = LOCALE_DICTIONARIES.en.routeCalendar;

    expect(viCal).toBeDefined();
    expect(enCal).toBeDefined();

    expect(Object.keys(viCal).sort()).toEqual(Object.keys(enCal).sort());
    expect(viCal.weekdayHeaders).toHaveLength(7);
    expect(enCal.weekdayHeaders).toHaveLength(7);
    expect(viCal.monthNames).toHaveLength(12);
    expect(enCal.monthNames).toHaveLength(12);
    expect(Object.keys(viCal.airportLabels).sort()).toEqual(
      Object.keys(enCal.airportLabels).sort(),
    );
  });

  it("renders Vietnamese heatmap, weekday headers, and true-cost inspector when locale is vi", () => {
    const departDate = isoDaysFromNow(10);
    const deal = makeDeal({ departDate });
    const html = renderRouteCalendar({
      locale: "vi",
      initialFares: [deal],
      initialReturnFares: [],
      initialSelectedDate: departDate,
    });

    expect(html).toContain(LOCALE_DICTIONARIES.vi.routeCalendar.heroBadge);
    expect(html).toContain("Lịch giá vé Hà Nội (HAN) → TP. Hồ Chí Minh (SGN)");
    expect(html).toContain("Lịch 90 ngày");
    expect(html).toContain("Ma trận 3–7 ngày");
    expect(html).toContain("Giá thấp nhất 90 ngày tới");
    expect(html).toContain("Trung vị các ngày đã quan sát");
    expect(html).toContain("Thang màu heatmap");
    expect(html).toContain("Giá tốt (≤P25)");
    expect(html).toContain("Cao (>P75)");
    for (const day of LOCALE_DICTIONARIES.vi.routeCalendar.weekdayHeaders) {
      expect(html).toContain(`>${day}<`);
    }
    expect(html).toContain(`Ngày chọn: ${departDate}`);
    expect(html).toContain("Tổng ước tính kèm 20kg ký gửi:");
    expect(html).toContain("Xem chi tiết & đặt vé");
  });

  it("renders English heatmap, weekday headers, and true-cost inspector when locale is en", () => {
    const departDate = isoDaysFromNow(10);
    const deal = makeDeal({ departDate });
    const html = renderRouteCalendar({
      locale: "en",
      initialFares: [deal],
      initialReturnFares: [],
      initialSelectedDate: departDate,
    });

    expect(html).toContain(LOCALE_DICTIONARIES.en.routeCalendar.heroBadge);
    expect(html).toContain("Fare calendar Hanoi (HAN) → Ho Chi Minh City (SGN)");
    expect(html).toContain("90-day calendar");
    expect(html).toContain("3–7 day matrix");
    expect(html).toContain("Lowest fare next 90 days");
    expect(html).toContain("Median of observed days");
    expect(html).toContain("Heatmap color scale");
    expect(html).toContain("Good price (≤P25)");
    expect(html).toContain("High (>P75)");
    for (const day of LOCALE_DICTIONARIES.en.routeCalendar.weekdayHeaders) {
      expect(html).toContain(`>${day}<`);
    }
    expect(html).toContain(`Selected date: ${departDate}`);
    expect(html).toContain("Estimated total with 20kg checked bag:");
    expect(html).toContain("View details & book");
  });

  it("renders localized 3-7 day trip matrix labels in both vi and en", () => {
    const outboundDate = isoDaysFromNow(10);
    const returnDate = isoDaysFromNow(14);
    const outbound = makeDeal({
      id: "out-1",
      fromCode: "HAN",
      toCode: "SGN",
      departDate: outboundDate,
      returnDate: undefined,
      price: 1_200_000,
    });
    const inbound = makeDeal({
      id: "ret-1",
      from: "TP. Hồ Chí Minh",
      fromCode: "SGN",
      to: "Hà Nội",
      toCode: "HAN",
      departDate: returnDate,
      returnDate: undefined,
      price: 1_100_000,
    });

    const viHtml = renderRouteCalendar({
      locale: "vi",
      initialFares: [outbound],
      initialReturnFares: [inbound],
      initialViewMode: "matrix",
    });
    expect(viHtml).toContain("Ma trận ngày đi × thời lượng chuyến (3–7 ngày)");
    expect(viHtml).toContain("Tổ hợp khứ hồi rẻ nhất (3–7 ngày)");
    expect(viHtml).toContain(">Ngày đi<");
    expect(viHtml).toContain(">4 ngày<");

    const enHtml = renderRouteCalendar({
      locale: "en",
      initialFares: [outbound],
      initialReturnFares: [inbound],
      initialViewMode: "matrix",
    });
    expect(enHtml).toContain("Departure date × trip duration matrix (3–7 days)");
    expect(enHtml).toContain("Cheapest round-trip combo (3–7 days)");
    expect(enHtml).toContain(">Departure<");
    expect(enHtml).toContain(">4 days<");
  });

  it("renders localized empty and loading states in both vi and en", () => {
    const viEmpty = renderRouteCalendar({
      locale: "vi",
      initialFares: [],
      initialReturnFares: [],
    });
    expect(viEmpty).toContain("Chưa có giá tươi ≤ 48h cho tuyến HAN → SGN");
    expect(viEmpty).toContain("Đặt cảnh báo giá cho HAN → SGN");

    const enEmpty = renderRouteCalendar({
      locale: "en",
      initialFares: [],
      initialReturnFares: [],
    });
    expect(enEmpty).toContain("No fresh fares ≤ 48h for HAN → SGN");
    expect(enEmpty).toContain("Set fare alert for HAN → SGN");

    const viLoading = renderRouteCalendar({
      locale: "vi",
      initialFares: [],
      initialReturnFares: [],
      initialLoading: true,
    });
    expect(viLoading).toContain(`aria-label="${LOCALE_DICTIONARIES.vi.routeCalendar.loadingAriaLabel}"`);

    const enLoading = renderRouteCalendar({
      locale: "en",
      initialFares: [],
      initialReturnFares: [],
      initialLoading: true,
    });
    expect(enLoading).toContain(`aria-label="${LOCALE_DICTIONARIES.en.routeCalendar.loadingAriaLabel}"`);
  });

  it("uses persisted locale from localStorage when locale prop is omitted", () => {
    stubLocaleStorage("en");
    const enHtml = renderRouteCalendar({
      initialFares: [],
      initialReturnFares: [],
    });
    expect(enHtml).toContain("Fare calendar Hanoi (HAN) → Ho Chi Minh City (SGN)");
    expect(enHtml).toContain("No fresh fares ≤ 48h for HAN → SGN");

    stubLocaleStorage("vi");
    const viHtml = renderRouteCalendar({
      initialFares: [],
      initialReturnFares: [],
    });
    expect(viHtml).toContain("Lịch giá vé Hà Nội (HAN) → TP. Hồ Chí Minh (SGN)");
    expect(viHtml).toContain("Chưa có giá tươi ≤ 48h cho tuyến HAN → SGN");
  });
});
