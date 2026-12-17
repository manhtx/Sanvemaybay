import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { rankCheapDestinations } from "../domain/cheapDestinations";
import {
  filterRankedDestinationsByVisa,
  joinRankedDestinationsWithContext,
  matchesExploreVisaFilter,
} from "../domain/exploreDestinationContext";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import type { VisaEntryStatus } from "../domain/visaRequirements";
import { ExplorePage, type ExplorePageProps } from "./ExplorePage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  return {
    id: "deal-han-sgn",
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
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: futureDate,
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VN211",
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
    freshnessMinutes: 30,
    observedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

function buildSampleFares(): Deal[] {
  return [
    makeDeal({
      id: "deal-han-sgn",
      to: "TP. Hồ Chí Minh",
      toCode: "SGN",
      country: "Việt Nam",
      region: "domestic",
      tripType: "domestic",
      price: 1_250_000,
      advertisedTotal: 1_250_000,
      realTotal: 1_250_000,
    }),
    makeDeal({
      id: "deal-han-bkk",
      to: "Bangkok",
      toCode: "BKK",
      country: "Thái Lan",
      region: "asia",
      tripType: "international",
      price: 1_950_000,
      advertisedTotal: 1_950_000,
      realTotal: 1_950_000,
    }),
    makeDeal({
      id: "deal-han-tpe",
      to: "Đài Bắc",
      toCode: "TPE",
      country: "Đài Loan",
      region: "asia",
      tripType: "international",
      price: 2_850_000,
      advertisedTotal: 2_850_000,
      realTotal: 2_850_000,
    }),
    makeDeal({
      id: "deal-han-icn",
      to: "Seoul",
      toCode: "ICN",
      country: "Hàn Quốc",
      region: "asia",
      tripType: "international",
      price: 3_650_000,
      advertisedTotal: 3_650_000,
      realTotal: 3_650_000,
    }),
  ];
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

function extractCheapDestinationsGrid(html: string): string {
  const match = html.match(
    /<section data-testid="cheap-destinations-grid"[\s\S]*?<\/section>/,
  );
  if (!match) {
    throw new Error("Expected cheap-destinations-grid section in ExplorePage HTML");
  }
  return match[0];
}

describe("ExplorePage Vietnamese-passport visa-entry filter", () => {
  it("classifies all VisaEntryStatus values deterministically across filter modes", () => {
    const statuses: VisaEntryStatus[] = [
      "DOMESTIC",
      "VISA_EXEMPT",
      "EVISA_OR_CONDITIONAL",
      "VISA_REQUIRED",
      "UNKNOWN",
    ];

    expect(
      statuses.filter((status) => matchesExploreVisaFilter(status, "ALL")),
    ).toEqual(statuses);

    expect(
      statuses.filter((status) =>
        matchesExploreVisaFilter(status, "DOMESTIC_OR_VISA_FREE"),
      ),
    ).toEqual(["DOMESTIC", "VISA_EXEMPT"]);

    expect(
      statuses.filter((status) =>
        matchesExploreVisaFilter(status, "EVISA_INCLUDED"),
      ),
    ).toEqual(["DOMESTIC", "VISA_EXEMPT", "EVISA_OR_CONDITIONAL"]);
  });

  it("filters ranked destinations without mutating inputs or altering observed fares", () => {
    const fares = buildSampleFares();
    const ranked = rankCheapDestinations(fares, { originCode: "HAN" });
    const withContext = joinRankedDestinationsWithContext(ranked, { nights: 3 });

    const originalPrices = new Map(
      withContext.map((entry) => [
        entry.item.destinationCode,
        entry.item.lowestEffectivePrice,
      ]),
    );

    const allFiltered = filterRankedDestinationsByVisa(withContext, "ALL");
    expect(allFiltered.map((e) => e.item.destinationCode)).toEqual([
      "SGN",
      "BKK",
      "TPE",
      "ICN",
    ]);

    const noVisaFiltered = filterRankedDestinationsByVisa(
      withContext,
      "DOMESTIC_OR_VISA_FREE",
    );
    expect(noVisaFiltered.map((e) => e.item.destinationCode)).toEqual([
      "SGN",
      "BKK",
    ]);

    const evisaFiltered = filterRankedDestinationsByVisa(
      withContext,
      "EVISA_INCLUDED",
    );
    expect(evisaFiltered.map((e) => e.item.destinationCode)).toEqual([
      "SGN",
      "BKK",
      "TPE",
    ]);

    for (const entry of evisaFiltered) {
      expect(entry.item.lowestEffectivePrice).toBe(
        originalPrices.get(entry.item.destinationCode),
      );
      expect(entry.context.epistemic.observedFlightFareVnd).toBe(
        originalPrices.get(entry.item.destinationCode),
      );
    }
  });

  it("renders localized vi and en visa-entry filter controls with symmetric keys", () => {
    const viExplore = LOCALE_DICTIONARIES.vi.explorePage;
    const enExplore = LOCALE_DICTIONARIES.en.explorePage;

    expect(Object.keys(viExplore.visaFilterOptions).sort()).toEqual(
      Object.keys(enExplore.visaFilterOptions).sort(),
    );

    const fares = buildSampleFares();
    const viHtml = renderExplorePage({
      locale: "vi",
      initialOriginCode: "HAN",
      initialFares: fares,
    });
    expect(viHtml).toContain(viExplore.visaFilterLabel);
    expect(viHtml).toContain(viExplore.visaFilterOptions.ALL);
    expect(viHtml).toContain(viExplore.visaFilterOptions.DOMESTIC_OR_VISA_FREE);
    expect(viHtml).toContain(viExplore.visaFilterOptions.EVISA_INCLUDED);

    const enHtml = renderExplorePage({
      locale: "en",
      initialOriginCode: "HAN",
      initialFares: fares,
    });
    expect(enHtml).toContain(enExplore.visaFilterLabel);
    expect(enHtml).toContain(enExplore.visaFilterOptions.ALL);
    expect(enHtml).toContain(enExplore.visaFilterOptions.DOMESTIC_OR_VISA_FREE);
    expect(enHtml).toContain(enExplore.visaFilterOptions.EVISA_INCLUDED);
  });

  it("filters displayed destinations in ExplorePage by visa filter without altering observed fares", () => {
    const fares = buildSampleFares();

    const domesticOrVisaFreeHtml = renderExplorePage({
      locale: "en",
      initialOriginCode: "HAN",
      initialFares: fares,
      initialVisaFilter: "DOMESTIC_OR_VISA_FREE",
    });
    expect(domesticOrVisaFreeHtml).toContain("Found 2 matching destinations");
    const domesticOrVisaFreeGrid = extractCheapDestinationsGrid(
      domesticOrVisaFreeHtml,
    );
    expect(domesticOrVisaFreeGrid).toContain("(SGN)");
    expect(domesticOrVisaFreeGrid).toContain("(BKK)");
    expect(domesticOrVisaFreeGrid).not.toContain("(TPE)");
    expect(domesticOrVisaFreeGrid).not.toContain("(ICN)");
    expect(domesticOrVisaFreeGrid).toContain("1.250.000₫");
    expect(domesticOrVisaFreeGrid).toContain("1.950.000₫");

    const evisaIncludedHtml = renderExplorePage({
      locale: "vi",
      initialOriginCode: "HAN",
      initialFares: fares,
      initialVisaFilter: "EVISA_INCLUDED",
    });
    expect(evisaIncludedHtml).toContain("Tìm thấy 3 điểm đến phù hợp");
    const evisaIncludedGrid = extractCheapDestinationsGrid(evisaIncludedHtml);
    expect(evisaIncludedGrid).toContain("(SGN)");
    expect(evisaIncludedGrid).toContain("(BKK)");
    expect(evisaIncludedGrid).toContain("(TPE)");
    expect(evisaIncludedGrid).not.toContain("(ICN)");
    expect(evisaIncludedGrid).toContain("2.850.000₫");
  });

  it("shows empty state when visa filter excludes all available destinations", () => {
    const visaRequiredOnly = [
      makeDeal({
        id: "deal-han-icn",
        to: "Seoul",
        toCode: "ICN",
        country: "Hàn Quốc",
        region: "asia",
        tripType: "international",
        price: 3_650_000,
        advertisedTotal: 3_650_000,
        realTotal: 3_650_000,
      }),
    ];

    const html = renderExplorePage({
      locale: "en",
      initialOriginCode: "HAN",
      initialFares: visaRequiredOnly,
      initialVisaFilter: "DOMESTIC_OR_VISA_FREE",
    });

    expect(html).toContain("Found 0 matching destinations");
    expect(html).toContain(LOCALE_DICTIONARIES.en.explorePage.emptyTitle);
    expect(html).toContain(LOCALE_DICTIONARIES.en.explorePage.emptyClearButton);
  });
});
