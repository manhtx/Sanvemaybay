import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import { DealDetailPage, type DealDetailPageProps } from "./DealDetailPage";

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-decision-panels-i18n-1",
    from: "Ho Chi Minh City",
    fromCode: "SGN",
    to: "Tokyo Narita",
    toCode: "NRT",
    country: "Japan",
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
    expiresIn: "2 days",
    image: "/images/nrt.jpg",
    flightNumber: "VN300",
    confidence: 0.88,
    freshnessMinutes: 30,
    aiInsight: {
      reason: "Below 30-day median",
      tags: ["Direct"],
      risk: "low",
      riskDetails: "Stable direct flight.",
      recommendation: "buy_now",
      recommendationNote: "Book early.",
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
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<");
}

function extractSectionHtml(html: string, testId: string): string {
  const orderedSections = [
    "trip-budget-estimator",
    "hotel-intelligence-section",
    "visa-requirements-section",
  ];
  const marker = `data-testid="${testId}"`;
  const start = html.indexOf(marker);
  expect(start).toBeGreaterThan(-1);
  const idx = orderedSections.indexOf(testId);
  const nextTestId = idx >= 0 && idx + 1 < orderedSections.length ? orderedSections[idx + 1] : null;
  const end = nextTestId ? html.indexOf(`data-testid="${nextTestId}"`, start + marker.length) : -1;
  return end === -1 ? html.slice(start) : html.slice(start, end);
}

describe("DealDetailPage decision panels English i18n parity", () => {
  it("renders English Trip Budget, Hotel Intelligence, and Visa panels without raw Vietnamese *Vi strings for a direct flight", () => {
    const deal = createSampleDeal();
    const enDetail = LOCALE_DICTIONARIES.en.dealDetail;
    const html = renderDealDetail({ initialDeal: deal, locale: "en" });

    const budgetHtml = extractSectionHtml(html, "trip-budget-estimator");
    expect(budgetHtml).toContain(enDetail.budgetTitlePrefix);
    expect(budgetHtml).toContain("Tokyo Narita (NRT)");
    expect(budgetHtml).toContain(enDetail.budgetCategoryLabels.flight);
    expect(budgetHtml).toContain(enDetail.budgetCategoryLabels.lodging);
    expect(budgetHtml).toContain(enDetail.budgetCategoryLabels.daily_living);
    expect(budgetHtml).toContain(enDetail.budgetCategoryLabels.visa_entry);
    expect(budgetHtml).toContain(enDetail.budgetCategoryLabels.insurance);
    expect(budgetHtml).toContain(enDetail.budgetCategoryLabels.contingency);
    expect(budgetHtml).toContain(enDetail.budgetAssumptionNote);
    expect(budgetHtml).toContain(enDetail.budgetEpistemicDisclaimer);
    expect(budgetHtml).not.toContain("Vé máy bay quan sát");
    expect(budgetHtml).not.toContain("Lưu trú (khách sạn)");
    expect(budgetHtml).not.toContain("Tokyo (Nhật Bản)");

    const hotelHtml = extractSectionHtml(html, "hotel-intelligence-section");
    expect(hotelHtml).toContain(enDetail.hotelTitlePrefix);
    expect(hotelHtml).toContain(enDetail.hotelTierLabels.budget);
    expect(hotelHtml).toContain(enDetail.hotelTierDescriptions.budget);
    expect(hotelHtml).toContain(enDetail.hotelTierLabels.three_star);
    expect(hotelHtml).toContain(enDetail.hotelTierDescriptions.three_star);
    expect(hotelHtml).toContain(enDetail.hotelTierLabels.four_star);
    expect(hotelHtml).toContain(enDetail.hotelTierDescriptions.four_star);
    expect(hotelHtml).toContain(enDetail.hotelTierLabels.overnight_transit);
    expect(hotelHtml).toContain(enDetail.hotelTierDescriptions.overnight_transit);
    expect(hotelHtml).toContain(enDetail.hotelTierAssumptionLabel);
    expect(hotelHtml).toContain(enDetail.overnightTransitReasons.NOT_NEEDED);
    expect(hotelHtml).toContain(enDetail.overnightTransitGuidances.NOT_NEEDED);
    expect(hotelHtml).toContain(enDetail.hotelAssumptionNote);
    expect(hotelHtml).toContain(enDetail.nonLiveHotelDisclosure);
    expect(hotelHtml).not.toContain("Bay thẳng — không cần khách sạn quá cảnh");
    expect(hotelHtml).not.toContain("Phòng cơ bản hoặc hostel");
    expect(hotelHtml).not.toContain("Giả định 1 phòng cho 1 khách");

    const visaHtml = extractSectionHtml(html, "visa-requirements-section");
    expect(visaHtml).toContain(enDetail.visaTitle);
    expect(visaHtml).toContain("Tokyo Narita (NRT)");
    expect(visaHtml).toContain(enDetail.visaStatuses.VISA_REQUIRED);
    expect(visaHtml).toContain(enDetail.visaStatusSummaries.VISA_REQUIRED);
    expect(visaHtml).toContain(enDetail.visaEntryNotesByStatus.VISA_REQUIRED);
    expect(visaHtml).toContain(enDetail.visaMaxStayLabel);
    expect(visaHtml).toContain(enDetail.visaPassportLabel);
    expect(visaHtml).toContain(enDetail.visaEpistemicDisclaimer);
    expect(visaHtml).not.toContain("Nhật Bản (NRT)");
    expect(visaHtml).not.toContain("Bắt buộc có visa Nhật Bản");
    expect(visaHtml).not.toContain("Hộ chiếu Việt Nam");
  });

  it("renders English overnight-transit guidance and transit-visa warnings/checklist for self-transfer layovers", () => {
    const deal = createSampleDeal({
      id: "deal-decision-panels-i18n-layover",
      to: "Seoul Incheon",
      toCode: "ICN",
      country: "South Korea",
      stops: 1,
      stopCity: "SIN",
      aiInsight: {
        reason: "35% cheaper",
        tags: ["Tự nối chuyến"],
        risk: "high",
        riskDetails: "Self-transfer via SIN.",
        recommendation: "wait",
        recommendationNote: "Verify transit rules.",
        savingScore: 76,
      },
    });
    const enDetail = LOCALE_DICTIONARIES.en.dealDetail;
    const html = renderDealDetail({ initialDeal: deal, locale: "en" });

    const hotelHtml = extractSectionHtml(html, "hotel-intelligence-section");
    expect(hotelHtml).toContain(enDetail.overnightTransitReasons.CHECK_LAYOVER);
    expect(hotelHtml).toContain(enDetail.overnightTransitGuidances.CHECK_LAYOVER);
    expect(hotelHtml).not.toContain("cần kiểm tra giờ quá cảnh thực tế");

    const visaHtml = extractSectionHtml(html, "visa-requirements-section");
    expect(visaHtml).toContain(enDetail.transitWarningSelfTransfer);
    expect(visaHtml).toContain(enDetail.transitWarningSelfTransferDetail);
    expect(visaHtml).toContain(enDetail.transitChecklistHeading);
    for (const item of enDetail.transitChecklistItems) {
      expect(visaHtml).toContain(item);
    }
    expect(visaHtml).not.toContain("Hàn Quốc (ICN)");
    expect(visaHtml).not.toContain("Cần xin visa du lịch Hàn Quốc");
  });

  it("preserves Vietnamese *Vi copy when locale is vi", () => {
    const deal = createSampleDeal();
    const html = renderDealDetail({ initialDeal: deal, locale: "vi" });

    expect(html).toContain("Vé máy bay quan sát");
    expect(html).toContain("Bay thẳng — không cần khách sạn quá cảnh qua đêm.");
    expect(html).toContain("Nhật Bản (NRT)");
  });
});
