import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import { SearchPage, type SearchPageProps } from "./SearchPage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "search-deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP.HCM",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_250_000,
    normalPrice: 2_000_000,
    discount: 37,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-09-10",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2h",
    image: "/destinations/SGN.webp",
    flightNumber: "VN211",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 90 ngày.",
      tags: ["direct"],
      risk: "low",
      riskDetails: "Bay thẳng.",
      recommendation: "buy_now",
      recommendationNote: "Nên kiểm tra sớm.",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 1_250_000,
    realTotal: 1_250_000,
    tripType: "domestic",
    confidence: 0.85,
    dealScore: 80,
    ...overrides,
  };
}

function renderSearchPage(props: SearchPageProps): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/search"] },
      createElement<SearchPageProps>(SearchPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

describe("SearchPage 20kg baggage toggle and tariff disclosure (VI/EN)", () => {
  const vjDeal = makeDeal({
    id: "vj-1",
    airline: "Vietjet Air",
    airlineCode: "VJ",
    flightNumber: "VJ121",
    price: 1_100_000,
  });
  const vnDeal = makeDeal({
    id: "vn-1",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    flightNumber: "VN211",
    price: 1_250_000,
  });
  const unknownDeal = makeDeal({
    id: "xx-1",
    airline: "Mystery Air",
    airlineCode: "XX",
    flightNumber: "XX101",
    price: 1_400_000,
  });

  it("renders accessible toggle off by default without conditional tariff note", () => {
    const html = renderSearchPage({
      locale: "vi",
      initialDeals: [vjDeal, vnDeal],
      initialInclude20kgBaggage: false,
    });

    expect(html).toContain('data-testid="toggle-20kg-baggage"');
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="false"');
    expect(html).toContain(LOCALE_DICTIONARIES.vi.searchPage.baggageToggleLabel);
    expect(html).not.toContain('data-testid="baggage-tariff-note"');
    expect(html).not.toContain("tham chiếu");
    expect(html).not.toContain('data-testid="search-baggage-badge-vj-1"');
  });

  it("renders conditional tariff note and per-result fee, total, source, and unknown disclosures in VI and EN", () => {
    const viHtml = renderSearchPage({
      locale: "vi",
      initialDeals: [vjDeal, vnDeal, unknownDeal],
      initialInclude20kgBaggage: true,
    });

    expect(viHtml).toContain('aria-checked="true"');
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.searchPage.baggageToggleActive);
    expect(viHtml).toContain('data-testid="baggage-tariff-note"');
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.searchPage.baggageTariffNote);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.searchPage.baggageIncludedLabel);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.searchPage.baggageUnknownLabel);
    expect(viHtml).toContain("+216.000₫");
    expect(viHtml).toContain("1.316.000₫");
    expect(viHtml).toContain("2026-12-03");
    expect(viHtml.indexOf("search-baggage-badge-vn-1")).toBeLessThan(
      viHtml.indexOf("search-baggage-badge-vj-1"),
    );

    const enHtml = renderSearchPage({
      locale: "en",
      initialDeals: [vjDeal, vnDeal, unknownDeal],
      initialInclude20kgBaggage: true,
    });

    expect(enHtml).toContain('aria-checked="true"');
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.baggageToggleActive);
    expect(enHtml).toContain('data-testid="baggage-tariff-note"');
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.baggageTariffNote);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.baggageIncludedLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.baggageUnknownLabel);
    expect(enHtml).toContain("+216.000₫");
    expect(enHtml).toContain("1.316.000₫");
    expect(enHtml).toContain("2026-12-03");
  });
});
