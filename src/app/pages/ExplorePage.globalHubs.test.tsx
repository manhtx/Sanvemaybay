import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { type Deal } from "../data/deals";
import { DEFAULT_ORIGIN_HUBS } from "../data/origins";
import {
  convertVndToGlobalHubCurrency,
  GLOBAL_HUB_REFERENCE_RATE_AS_OF,
  GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
  GLOBAL_HUBS,
} from "../domain/globalHubs";
import { REGIONAL_ORIGIN_HUBS } from "../domain/regionalHubs";
import { ExplorePage, type ExplorePageProps } from "./ExplorePage";

function createGlobalHubFare(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-lhr-han-1",
    from: "London (Heathrow)",
    fromCode: "LHR",
    to: "Hà Nội",
    toCode: "HAN",
    country: "Việt Nam",
    region: "asia",
    price: 16_100_000,
    normalPrice: 22_000_000,
    discount: 27,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2027-01-20",
    duration: "11h 45m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/destinations/han.webp",
    flightNumber: "VN56",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 27%",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Không có rủi ro tự nối chuyến",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm",
      savingScore: 86,
    },
    hiddenCosts: [],
    advertisedTotal: 16_100_000,
    realTotal: 16_100_000,
    tripType: "international",
    ...overrides,
  };
}

function renderExplore(props: ExplorePageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/explore"] },
      createElement<ExplorePageProps>(ExplorePage, props),
    ),
  );
}

describe("ExplorePage global long-haul hubs integration", () => {
  it("renders all 9 GLOBAL_HUBS options alongside domestic and Asia-Pacific hubs", () => {
    const html = renderExplore();

    for (const hub of DEFAULT_ORIGIN_HUBS) {
      expect(html).toContain(`value="${hub.code}"`);
    }
    for (const hub of REGIONAL_ORIGIN_HUBS) {
      expect(html).toContain(`value="${hub.code}"`);
    }
    for (const hub of GLOBAL_HUBS) {
      expect(html).toContain(`value="${hub.code}"`);
      expect(html).toContain(`${hub.name} (${hub.code}) · ${hub.currency}`);
    }

    expect(html).toContain('data-testid="explore-global-hubs"');
    expect(html).not.toContain('data-testid="explore-global-hub-disclaimer"');
  });

  it("displays convertVndToGlobalHubCurrency reference amounts and disclaimer metadata when a global hub is selected", () => {
    const lhrFare = createGlobalHubFare({
      id: "deal-lhr-han",
      from: "London (Heathrow)",
      fromCode: "LHR",
      price: 16_100_000,
      realTotal: 16_100_000,
    });
    const expected = convertVndToGlobalHubCurrency(16_100_000, "LHR");
    expect(expected).not.toBeNull();

    const html = renderExplore({
      initialOriginCode: "LHR",
      initialFares: [lhrFare],
    });

    expect(html).toContain('data-testid="explore-active-global-hub-currency"');
    expect(html).toContain("Tiền tệ tham chiếu: GBP");
    expect(html).toContain('data-testid="explore-global-hub-conversion"');
    expect(html).toContain(`≈ ${expected!.formatted}`);
    expect(html).toContain('data-testid="explore-global-hub-disclaimer"');
    expect(html).toContain(GLOBAL_HUB_REFERENCE_RATE_AS_OF);
    expect(html).toContain(GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER);
  });

  it("supports all global hub currencies (AED, QAR, EUR, AUD, USD) with explicit timestamp and disclaimer", () => {
    const cases: Array<{ code: string; price: number }> = [
      { code: "DXB", price: 13_830_000 },
      { code: "DOH", price: 13_956_000 },
      { code: "CDG", price: 21_440_000 },
      { code: "SYD", price: 12_960_000 },
      { code: "LAX", price: 25_400_000 },
    ];

    for (const testCase of cases) {
      const fare = createGlobalHubFare({
        id: `deal-${testCase.code.toLowerCase()}`,
        from: testCase.code,
        fromCode: testCase.code,
        price: testCase.price,
        realTotal: testCase.price,
      });
      const expected = convertVndToGlobalHubCurrency(testCase.price, testCase.code);
      expect(expected).not.toBeNull();

      const html = renderExplore({
        initialOriginCode: testCase.code,
        initialFares: [fare],
      });

      expect(html).toContain(`Tiền tệ tham chiếu: ${expected!.currency}`);
      expect(html).toContain(`≈ ${expected!.formatted}`);
      expect(html).toContain(expected!.rateAsOf);
      expect(html).toContain(expected!.disclaimer);
    }
  });

  it("renders benchmark reference conversion and disclaimer even when no fares match the selected global hub", () => {
    const expectedBenchmark = convertVndToGlobalHubCurrency(10_000_000, "SFO");
    expect(expectedBenchmark).not.toBeNull();

    const html = renderExplore({
      initialOriginCode: "SFO",
      initialFares: [],
    });

    expect(html).toContain('data-testid="explore-global-hub-disclaimer"');
    expect(html).toContain(expectedBenchmark!.formatted);
    expect(html).toContain(GLOBAL_HUB_REFERENCE_RATE_AS_OF);
    expect(html).toContain(GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER);
  });
});
