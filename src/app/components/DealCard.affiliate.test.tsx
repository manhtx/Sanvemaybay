import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { DealCard, type SavedCardMeta } from "./DealCard";
import type { Deal } from "../data/deals";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-1",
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
    ...overrides,
  };
}

function renderCard(deal: Deal, savedMeta?: SavedCardMeta): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/deals"] },
      createElement(DealCard, { deal, savedMeta }),
    ),
  );
}

describe("DealCard partner affiliate disclosure (R5)", () => {
  it("renders 'Liên kết đối tác' on feed/search cards when linkKind is 'live_affiliate'", () => {
    const html = renderCard(
      makeDeal({
        linkKind: "live_affiliate",
        affiliateNetwork: "travelpayouts",
        affiliateUrl: "https://tp.media/r?marker=554433&trs=123",
      }),
    );

    expect(html).toContain('data-testid="deal-card-affiliate-disclosure"');
    expect(html).toContain("Liên kết đối tác");
  });

  it("renders 'Liên kết đối tác' on saved cards when savedMeta is provided", () => {
    const html = renderCard(
      makeDeal({
        linkKind: "live_affiliate",
        affiliateNetwork: "travelpayouts",
        affiliateUrl: "https://tp.media/r?marker=554433&trs=123",
      }),
      {
        savedPrice: 1_300_000,
        savedAt: "2026-09-01T00:00:00Z",
        priceDiff: -100_000,
        priceDiffPercent: -7.7,
        hasCurrentObservation: true,
      },
    );

    expect(html).toContain('data-testid="deal-card-affiliate-disclosure"');
    expect(html).toContain("Liên kết đối tác");
  });

  it("omits 'Liên kết đối tác' for indicative deals without an approved partner affiliate link", () => {
    const html = renderCard(
      makeDeal({
        linkKind: "indicative",
        affiliateNetwork: undefined,
        affiliateUrl: undefined,
      }),
    );

    expect(html).not.toContain('data-testid="deal-card-affiliate-disclosure"');
    expect(html).not.toContain("Liên kết đối tác");
  });

  it("omits 'Liên kết đối tác' for historical deals even if affiliate fields are present", () => {
    const html = renderCard(
      makeDeal({
        linkKind: "historical",
        affiliateNetwork: "travelpayouts",
        affiliateUrl: "https://tp.media/r?marker=554433&trs=123",
      }),
    );

    expect(html).not.toContain('data-testid="deal-card-affiliate-disclosure"');
    expect(html).not.toContain("Liên kết đối tác");
  });

  it("omits 'Liên kết đối tác' for stale deals even if affiliate fields are present", () => {
    const html = renderCard(
      makeDeal({
        linkKind: "stale",
        affiliateNetwork: "travelpayouts",
        affiliateUrl: "https://tp.media/r?marker=554433&trs=123",
      }),
    );

    expect(html).not.toContain('data-testid="deal-card-affiliate-disclosure"');
    expect(html).not.toContain("Liên kết đối tác");
  });

  it("omits 'Liên kết đối tác' when live_affiliate deal is missing affiliateUrl or affiliateNetwork", () => {
    const missingUrlHtml = renderCard(
      makeDeal({
        linkKind: "live_affiliate",
        affiliateNetwork: "travelpayouts",
        affiliateUrl: undefined,
      }),
    );
    const missingNetworkHtml = renderCard(
      makeDeal({
        linkKind: "live_affiliate",
        affiliateNetwork: undefined,
        affiliateUrl: "https://tp.media/r?marker=554433&trs=123",
      }),
    );

    expect(missingUrlHtml).not.toContain("Liên kết đối tác");
    expect(missingNetworkHtml).not.toContain("Liên kết đối tác");
  });
});
