import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { filterDeals } from "../data/api";
import { type Deal } from "../data/deals";
import { GLOBAL_HUBS } from "../domain/globalHubs";
import {
  destinationEntities,
  SearchPage,
  type SearchPageProps,
} from "./SearchPage";

function createHubDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-han-lhr-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "London (Heathrow)",
    toCode: "LHR",
    country: "Vương quốc Anh",
    region: "europe",
    price: 16_500_000,
    normalPrice: 22_000_000,
    discount: 25,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2027-02-10",
    duration: "12h 30m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/destinations/lhr.webp",
    flightNumber: "VN55",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 25%",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Không có rủi ro tự nối chuyến",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm",
      savingScore: 84,
    },
    hiddenCosts: [],
    advertisedTotal: 16_500_000,
    realTotal: 16_500_000,
    tripType: "international",
    ...overrides,
  };
}

function renderSearchPage(
  initialEntry = "/search",
  props: SearchPageProps = {},
): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [initialEntry] },
      createElement<SearchPageProps>(SearchPage, props),
    ),
  );
}

describe("SearchPage global long-haul hubs integration", () => {
  it("includes all GLOBAL_HUBS airport codes in destinationEntities and the destination selector options", () => {
    const html = renderSearchPage("/search");

    expect(html).toContain('id="search-destination"');
    expect(html).toContain('list="search-destination-options"');
    expect(html).toContain('data-testid="search-destination-options"');

    const entityCodes = destinationEntities.map((entity) => entity.code);
    for (const hub of GLOBAL_HUBS) {
      expect(entityCodes).toContain(hub.code);
      expect(html).toContain(`value="${hub.code}"`);
      expect(html).toContain(`${hub.name} - ${hub.country} (${hub.code})`);
    }
  });

  it("displays the selected global hub label and matching deals when a global hub destination is chosen", () => {
    const lhrDeal = createHubDeal({
      id: "deal-han-lhr-direct",
      to: "London (Heathrow)",
      toCode: "LHR",
      price: 16_500_000,
    });
    const dxbDeal = createHubDeal({
      id: "deal-han-dxb-direct",
      to: "Dubai",
      toCode: "DXB",
      country: "UAE",
      region: "middle_east",
      price: 12_500_000,
    });

    const filteredForLhr = filterDeals([lhrDeal, dxbDeal], {
      from: "HAN",
      destination: "LHR",
      budget: 20_000_000,
    });
    expect(filteredForLhr.map((d) => d.id)).toEqual(["deal-han-lhr-direct"]);

    const html = renderSearchPage("/search?from=HAN&destination=LHR", {
      initialDeals: filteredForLhr,
      initialBudget: 20_000_000,
    });

    expect(html).toContain("London (Heathrow) - Vương quốc Anh (LHR)");
    expect(html).toContain("1 Deal Khớp");
    expect(html).toContain("HAN → LHR");
    expect(html).toContain("Vietnam Airlines");
  });

  it("builds self-transfer itineraries for a selected global hub destination from observed legs", () => {
    const leg1 = createHubDeal({
      id: "leg-han-dxb",
      from: "Hà Nội",
      fromCode: "HAN",
      to: "Dubai",
      toCode: "DXB",
      country: "UAE",
      region: "middle_east",
      price: 8_200_000,
      departDate: "2027-02-10T01:00:00Z",
      duration: "7h 00m",
      flightNumber: "EK395",
    });
    const leg2 = createHubDeal({
      id: "leg-dxb-lhr",
      from: "Dubai",
      fromCode: "DXB",
      to: "London (Heathrow)",
      toCode: "LHR",
      country: "Vương quốc Anh",
      region: "europe",
      price: 9_100_000,
      departDate: "2027-02-10T11:00:00Z",
      duration: "7h 30m",
      flightNumber: "EK001",
    });

    const html = renderSearchPage("/search?from=HAN&destination=LHR", {
      initialDeals: [],
      initialObservedPool: [leg1, leg2],
      initialBudget: 25_000_000,
    });

    expect(html).toContain('data-testid="self-transfer-section"');
    expect(html).toContain("HAN → DXB → LHR");
    expect(html).toContain('data-testid="self-transfer-risk-badge"');
  });
});
