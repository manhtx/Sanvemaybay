import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import { buildTripAdvice } from "../domain/tripAdvisor";
import {
  TRIP_PLAN_ASSUMPTION_DISCLAIMER,
  TRIP_PLAN_NON_LIVE_DISCLAIMER,
  buildTripPlanDownloadFilename,
  formatTripPlanJson,
  formatTripPlanText,
} from "../domain/tripPlanShare";
import {
  TripAdvisorPage,
  buildAdviceSharePayload,
  type TripAdvisorPageProps,
} from "./TripAdvisorPage";

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-advisor-share-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 3_200_000,
    normalPrice: 5_200_000,
    discount: 38,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-10-10",
    returnDate: "2026-10-14",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/bkk.jpg",
    flightNumber: "VN611",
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
    advertisedTotal: 3_200_000,
    realTotal: 3_200_000,
    tripType: "international",
    freshnessMinutes: 15,
    ...overrides,
  };
}

function renderTripAdvisorPage(props: TripAdvisorPageProps): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/advisor"] },
      createElement(TripAdvisorPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"');
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("TripAdvisorPage direct share and export actions", () => {
  it("renders copy-summary, Markdown download, and JSON download actions in vi locale", () => {
    const html = renderTripAdvisorPage({
      initialDeals: [createSampleDeal()],
      locale: "vi",
    });

    expect(html).toContain('data-testid="trip-advisor-share-actions-deal-advisor-share-1"');
    expect(html).toContain('aria-label="Sao chép tóm tắt hành trình HAN → Bangkok (BKK)"');
    expect(html).toContain('aria-label="Tải xuống Markdown hành trình HAN → Bangkok (BKK)"');
    expect(html).toContain('aria-label="Tải xuống JSON hành trình HAN → Bangkok (BKK)"');
    expect(html).toContain("Sao chép tóm tắt");
    expect(html).toContain("Tải .md");
    expect(html).toContain("Tải JSON");
    expect(html).toContain("Tóm tắt tham khảo (non-live):");
  });

  it("renders copy-summary, Markdown download, and JSON download actions in en locale", () => {
    const html = renderTripAdvisorPage({
      initialDeals: [createSampleDeal()],
      locale: "en",
    });

    expect(html).toContain('data-testid="trip-advisor-share-actions-deal-advisor-share-1"');
    expect(html).toContain('aria-label="Copy itinerary summary for HAN → Bangkok (BKK)"');
    expect(html).toContain('aria-label="Download Markdown summary for HAN → Bangkok (BKK)"');
    expect(html).toContain('aria-label="Download JSON for HAN → Bangkok (BKK)"');
    expect(html).toContain("Copy summary");
    expect(html).toContain("Download .md");
    expect(html).toContain("Download JSON");
    expect(html).toContain("Reference summary (non-live):");
  });

  it("does not render share or export actions when no generated trip plans match", () => {
    const html = renderTripAdvisorPage({
      initialDeals: [],
      locale: "en",
    });

    expect(html).not.toContain("trip-advisor-share-actions-");
    expect(html).not.toContain("Copy summary");
    expect(html).not.toContain("Download .md");
    expect(html).not.toContain("Download JSON");
  });

  it("builds deterministic non-live Markdown, JSON, and filenames from generated TripAdvice", () => {
    const deal = createSampleDeal();
    const adviceList = buildTripAdvice([deal], {
      origin: "HAN",
      budget: 20_000_000,
      days: 4,
      travelers: 2,
      useDestinationReferences: true,
    });
    expect(adviceList).toHaveLength(1);

    const exportedAt = "2026-12-17T08:00:00.000Z";
    const { plan, options } = buildAdviceSharePayload(adviceList[0], {
      budget: 20_000_000,
      preferredCurrency: "USD",
      exportedAt,
    });

    const markdown = formatTripPlanText(plan, options);
    expect(markdown).toContain("HAN → Bangkok (BKK)");
    expect(markdown).toContain("2026-10-10");
    expect(markdown).toContain("2026-10-14");
    expect(markdown).toContain(TRIP_PLAN_NON_LIVE_DISCLAIMER);
    expect(markdown).toContain(TRIP_PLAN_ASSUMPTION_DISCLAIMER);

    const parsedJson = JSON.parse(formatTripPlanJson(plan, options)) as {
      isLiveQuote: boolean;
      isOta: boolean;
      exportedAt: string;
      plan: {
        origin: string;
        destination: string | null;
        dates: { departureDate: string | null; returnDate: string | null };
      };
      disclaimers: { nonLive: string; assumptions: string };
    };
    expect(parsedJson.isLiveQuote).toBe(false);
    expect(parsedJson.isOta).toBe(false);
    expect(parsedJson.exportedAt).toBe(exportedAt);
    expect(parsedJson.plan.origin).toBe("HAN");
    expect(parsedJson.plan.destination).toBe("Bangkok (BKK)");
    expect(parsedJson.plan.dates.departureDate).toBe("2026-10-10");
    expect(parsedJson.plan.dates.returnDate).toBe("2026-10-14");
    expect(parsedJson.disclaimers.nonLive).toBe(TRIP_PLAN_NON_LIVE_DISCLAIMER);
    expect(parsedJson.disclaimers.assumptions).toBe(TRIP_PLAN_ASSUMPTION_DISCLAIMER);

    expect(buildTripPlanDownloadFilename(plan, "md")).toBe(
      "farely-trip-plan-deal-advisor-share-1.md",
    );
    expect(buildTripPlanDownloadFilename(plan, "json")).toBe(
      "farely-trip-plan-deal-advisor-share-1.json",
    );
  });

  it("keeps vi and en tripAdvisor share/export dictionary keys symmetrical", () => {
    expect(Object.keys(LOCALE_DICTIONARIES.vi.tripAdvisor).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.tripAdvisor).sort(),
    );
  });
});
