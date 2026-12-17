import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import { DealDetailPage, type DealDetailPageProps } from "./DealDetailPage";

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-discovery-links-1",
    from: "TP. Hồ Chí Minh",
    fromCode: "SGN",
    to: "Tokyo Narita",
    toCode: "NRT",
    country: "Nhật Bản",
    region: "asia",
    price: 7_500_000,
    normalPrice: 12_000_000,
    discount: 38,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-10-10",
    returnDate: "2026-10-14",
    duration: "5h 45m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/nrt.jpg",
    flightNumber: "VN300",
    confidence: 0.88,
    freshnessMinutes: 30,
    aiInsight: {
      reason: "Giá tốt hơn trung vị 30 ngày",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Chuyến bay thẳng ổn định.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 88,
    },
    hiddenCosts: [],
    advertisedTotal: 7_500_000,
    realTotal: 7_500_000,
    tripType: "international",
    ...overrides,
  };
}

function renderDealDetail(props: DealDetailPageProps): string {
  const pathId = props.initialDeal?.id ?? "missing-deal";
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/deal/${pathId}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/deal/:id",
          element: createElement(DealDetailPage, props),
        }),
      ),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"');
}

describe("DealDetailPage discovery CTAs (/advisor and /calendar)", () => {
  it("renders localized /advisor and /calendar links prefilled with fromCode alongside /route link in vi", () => {
    const deal = createSampleDeal({ fromCode: "SGN", toCode: "NRT" });
    const html = renderDealDetail({ initialDeal: deal, locale: "vi" });
    const vi = LOCALE_DICTIONARIES.vi.dealDetail;

    expect(html).toContain('href="/route/SGN-NRT"');
    expect(html).toContain(vi.calendar90d);
    expect(html).toContain('href="/advisor?origin=SGN"');
    expect(html).toContain(vi.tripAdvisorCta);
    expect(html).toContain('href="/calendar?origin=SGN"');
    expect(html).toContain(vi.travelCalendarCta);
  });

  it("renders localized /advisor and /calendar links prefilled with fromCode alongside /route link in en", () => {
    const deal = createSampleDeal({
      id: "deal-discovery-links-2",
      from: "Hà Nội",
      fromCode: "HAN",
      to: "Bangkok",
      toCode: "BKK",
    });
    const html = renderDealDetail({ initialDeal: deal, locale: "en" });
    const en = LOCALE_DICTIONARIES.en.dealDetail;

    expect(html).toContain('href="/route/HAN-BKK"');
    expect(html).toContain(en.calendar90d);
    expect(html).toContain('href="/advisor?origin=HAN"');
    expect(html).toContain(en.tripAdvisorCta);
    expect(html).toContain('href="/calendar?origin=HAN"');
    expect(html).toContain(en.travelCalendarCta);
  });
});
