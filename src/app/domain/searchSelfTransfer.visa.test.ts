import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { SearchPage, type SearchPageProps } from "../pages/SearchPage";
import { LOCALE_DICTIONARIES } from "./i18n";
import type { RouteOption } from "./routeOptimization";
import { buildSelfTransferItineraries } from "./searchSelfTransfer";

function makeLegOption(overrides: {
  origin: string;
  destination: string;
  price: number;
  departureAt: string;
  arrivalAt: string;
  durationMinutes?: number;
  airportChange?: boolean;
  requiresVisaTransit?: boolean;
}): RouteOption {
  return {
    type: "DIRECT",
    dataFresh: true,
    airportChange: overrides.airportChange,
    requiresVisaTransit: overrides.requiresVisaTransit,
    legs: [
      {
        origin: overrides.origin,
        destination: overrides.destination,
        price: overrides.price,
        durationMinutes: overrides.durationMinutes ?? 180,
        departureAt: overrides.departureAt,
        arrivalAt: overrides.arrivalAt,
        baggageIncluded: true,
      },
    ],
  };
}

function makeDeal(overrides: Partial<Deal>): Deal {
  return {
    id: "deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Seoul",
    toCode: "ICN",
    country: "Hàn Quốc",
    region: "asia",
    price: 3_000_000,
    normalPrice: 4_500_000,
    discount: 33,
    currency: "VND",
    airline: "Test Air",
    airlineCode: "TA",
    departDate: "2026-12-15T01:00:00Z",
    duration: "4h 00m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 giờ",
    image: "",
    flightNumber: "TA101",
    aiInsight: {
      reason: "Observed fare",
      tags: ["Nonstop"],
      risk: "low",
      riskDetails: "",
      recommendation: "buy_now",
      recommendationNote: "",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 3_000_000,
    realTotal: 3_000_000,
    tripType: "international",
    linkKind: "live_source",
    ...overrides,
  };
}

function renderSearchPage(
  initialEntry: string,
  props: SearchPageProps,
): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [initialEntry] },
      createElement<SearchPageProps>(SearchPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

describe("buildSelfTransferItineraries transit-visa evaluation", () => {
  it.each([
    { hub: "ICN", destination: "SFO", label: "VISA_REQUIRED (ICN)" },
    { hub: "NRT", destination: "LAX", label: "VISA_REQUIRED (NRT)" },
    { hub: "TPE", destination: "SFO", label: "EVISA_OR_CONDITIONAL (TPE)" },
    { hub: "HKG", destination: "LHR", label: "EVISA_OR_CONDITIONAL (HKG)" },
    { hub: "ZZZ", destination: "SFO", label: "UNKNOWN (ZZZ)" },
  ])(
    "sets requiresVisaTransit=true and adds transit-visa risk reason for $label",
    ({ hub, destination }) => {
      const leg1 = makeLegOption({
        origin: "HAN",
        destination: hub,
        price: 3_500_000,
        departureAt: "2026-12-10T01:00:00Z",
        arrivalAt: "2026-12-10T05:00:00Z",
        durationMinutes: 240,
      });
      const leg2 = makeLegOption({
        origin: hub,
        destination,
        price: 7_500_000,
        departureAt: "2026-12-10T08:00:00Z", // 180 min buffer
        arrivalAt: "2026-12-10T18:00:00Z",
        durationMinutes: 600,
      });

      const itineraries = buildSelfTransferItineraries([leg1, leg2]);
      expect(itineraries).toHaveLength(1);
      expect(itineraries[0].hub).toBe(hub);
      expect(itineraries[0].requiresVisaTransit).toBe(true);
      expect(itineraries[0].riskReasons).toContain(
        "Cần xác minh visa transit.",
      );
    },
  );

  it.each(["BKK", "SIN", "KUL"])(
    "keeps visa-exempt ASEAN hub %s without airport change as non-visa-risk",
    (hub) => {
      const leg1 = makeLegOption({
        origin: "HAN",
        destination: hub,
        price: 1_800_000,
        departureAt: "2026-12-10T01:00:00Z",
        arrivalAt: "2026-12-10T03:00:00Z",
        durationMinutes: 120,
      });
      const leg2 = makeLegOption({
        origin: hub,
        destination: "DPS",
        price: 2_100_000,
        departureAt: "2026-12-10T06:00:00Z", // 180 min buffer
        arrivalAt: "2026-12-10T09:30:00Z",
        durationMinutes: 210,
      });

      const itineraries = buildSelfTransferItineraries([leg1, leg2]);
      expect(itineraries).toHaveLength(1);
      expect(itineraries[0].hub).toBe(hub);
      expect(itineraries[0].requiresVisaTransit).toBe(false);
      expect(itineraries[0].riskReasons).not.toContain(
        "Cần xác minh visa transit.",
      );
    },
  );

  it("flags visa-exempt ASEAN hub with airportChange=true as requiring transit-visa verification", () => {
    const leg1 = makeLegOption({
      origin: "HAN",
      destination: "BKK",
      price: 1_800_000,
      departureAt: "2026-12-10T01:00:00Z",
      arrivalAt: "2026-12-10T03:00:00Z",
      durationMinutes: 120,
      airportChange: true,
    });
    const leg2 = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_400_000,
      departureAt: "2026-12-10T06:00:00Z",
      arrivalAt: "2026-12-10T08:30:00Z",
      durationMinutes: 150,
    });

    const itineraries = buildSelfTransferItineraries([leg1, leg2]);
    expect(itineraries).toHaveLength(1);
    expect(itineraries[0].airportChange).toBe(true);
    expect(itineraries[0].requiresVisaTransit).toBe(true);
    expect(itineraries[0].riskReasons).toContain("Cần xác minh visa transit.");
  });
});

describe("SearchPage self-transfer transit-visa badge localization", () => {
  const visaRiskDeals: Deal[] = [
    makeDeal({
      id: "leg-han-icn",
      from: "Hà Nội",
      fromCode: "HAN",
      to: "Seoul (Incheon)",
      toCode: "ICN",
      country: "Hàn Quốc",
      price: 3_500_000,
      departDate: "2026-12-15T01:00:00Z",
      duration: "4h 00m",
    }),
    makeDeal({
      id: "leg-icn-sfo",
      from: "Seoul (Incheon)",
      fromCode: "ICN",
      to: "San Francisco",
      toCode: "SFO",
      country: "Hoa Kỳ",
      region: "americas",
      price: 9_000_000,
      departDate: "2026-12-15T08:00:00Z", // 180 min after 05:00Z
      duration: "11h 00m",
    }),
  ];

  const aseanSafeDeals: Deal[] = [
    makeDeal({
      id: "leg-han-bkk",
      from: "Hà Nội",
      fromCode: "HAN",
      to: "Bangkok",
      toCode: "BKK",
      country: "Thái Lan",
      price: 1_800_000,
      departDate: "2026-12-15T01:00:00Z",
      duration: "2h 00m",
    }),
    makeDeal({
      id: "leg-bkk-sin",
      from: "Bangkok",
      fromCode: "BKK",
      to: "Singapore",
      toCode: "SIN",
      country: "Singapore",
      price: 1_400_000,
      departDate: "2026-12-15T06:00:00Z", // 180 min after 03:00Z
      duration: "2h 30m",
    }),
  ];

  it("renders explicit localized transit-visa warning badge in VI and EN when requiresVisaTransit is true", () => {
    const viHtml = renderSearchPage("/search?from=HAN&to=SFO", {
      locale: "vi",
      initialDeals: visaRiskDeals,
      initialObservedPool: visaRiskDeals,
      initialBudget: 25_000_000,
    });
    expect(viHtml).toContain('data-testid="self-transfer-card"');
    expect(viHtml).toContain('data-testid="visa-transit-warning"');
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.searchPage.visaTransitBadge);

    const enHtml = renderSearchPage("/search?from=HAN&to=SFO", {
      locale: "en",
      initialDeals: visaRiskDeals,
      initialObservedPool: visaRiskDeals,
      initialBudget: 25_000_000,
    });
    expect(enHtml).toContain('data-testid="self-transfer-card"');
    expect(enHtml).toContain('data-testid="visa-transit-warning"');
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.searchPage.visaTransitBadge);
  });

  it("omits transit-visa warning badge on visa-exempt ASEAN self-transfer cards", () => {
    const html = renderSearchPage("/search?from=HAN&to=SIN", {
      locale: "en",
      initialDeals: aseanSafeDeals,
      initialObservedPool: aseanSafeDeals,
      initialBudget: 25_000_000,
    });
    expect(html).toContain('data-testid="self-transfer-card"');
    expect(html).not.toContain('data-testid="visa-transit-warning"');
  });
});
