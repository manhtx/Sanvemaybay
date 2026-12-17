import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { DealsPage, type DealsPageProps } from "../pages/DealsPage";
import { buildDealsCatalogView } from "./dealsCatalogView";
import { LOCALE_DICTIONARIES } from "./i18n";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-1",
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

function renderDealsPage(props: DealsPageProps): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/deals"] },
      createElement<DealsPageProps>(DealsPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

describe("buildDealsCatalogView with include20kgBaggage", () => {
  it("re-ranks price_asc fairly when include20kgBaggage=true without mutating raw Deal.price", () => {
    const vjDeal = Object.freeze(
      makeDeal({
        id: "vj-cheap-base",
        airline: "Vietjet Air",
        airlineCode: "VJ",
        flightNumber: "VJ121",
        price: 1_100_000,
        advertisedTotal: 1_100_000,
        realTotal: 1_100_000,
      }),
    );
    const vnDeal = Object.freeze(
      makeDeal({
        id: "vn-full-service",
        airline: "Vietnam Airlines",
        airlineCode: "VN",
        flightNumber: "VN211",
        price: 1_250_000,
        advertisedTotal: 1_250_000,
        realTotal: 1_250_000,
      }),
    );

    const baseSorted = buildDealsCatalogView([vnDeal, vjDeal], {
      sort: "price_asc",
      include20kgBaggage: false,
    });
    expect(baseSorted.map((entry) => entry.deal.id)).toEqual([
      "vj-cheap-base",
      "vn-full-service",
    ]);
    expect(baseSorted[0].baggage20kg).toBeNull();

    const baggageSorted = buildDealsCatalogView([vjDeal, vnDeal], {
      sort: "price_asc",
      include20kgBaggage: true,
    });
    expect(baggageSorted.map((entry) => entry.deal.id)).toEqual([
      "vn-full-service",
      "vj-cheap-base",
    ]);

    expect(baggageSorted[0].baggage20kg).toMatchObject({
      hasKnownTariff: true,
      feeVnd: 0,
      effectiveTotalVnd: 1_250_000,
      tariffUpdatedAt: "2026-12-03",
    });
    expect(baggageSorted[1].baggage20kg).toMatchObject({
      hasKnownTariff: true,
      feeVnd: 216_000,
      effectiveTotalVnd: 1_316_000,
      tariffUpdatedAt: "2026-12-03",
    });

    // Raw Deal.price facts remain completely untouched
    expect(vjDeal.price).toBe(1_100_000);
    expect(vnDeal.price).toBe(1_250_000);
  });

  it("accounts for round-trip international 20kg baggage legs and never assumes unknown-as-zero", () => {
    const scootIntlRt = makeDeal({
      id: "tr-intl-rt",
      to: "Singapore",
      toCode: "SIN",
      country: "Singapore",
      region: "asia",
      tripType: "international",
      airline: "Scoot",
      airlineCode: "TR",
      price: 2_500_000,
      returnDate: "2026-09-15",
    });
    const unknownCarrier = makeDeal({
      id: "xx-unknown",
      airline: "Mystery Air",
      airlineCode: "XX",
      price: 2_900_000,
    });

    const [scootEntry, unknownEntry] = buildDealsCatalogView([scootIntlRt, unknownCarrier], {
      include20kgBaggage: true,
    });

    expect(scootEntry.baggage20kg).toMatchObject({
      hasKnownTariff: true,
      isInternational: true,
      tripLegs: 2,
      feeVnd: 1_160_000,
      effectiveTotalVnd: 3_660_000,
    });

    expect(unknownEntry.baggage20kg).toMatchObject({
      hasKnownTariff: false,
      feeVnd: null,
      effectiveTotalVnd: 2_900_000,
    });
  });
});

describe("DealsPage 20kg baggage toggle and tariff disclosure (VI/EN)", () => {
  it("renders localized toggle, tariff reference note, and unknown-carrier warning in VI and EN", () => {
    const vjDeal = makeDeal({
      id: "vj-1",
      airline: "Vietjet Air",
      airlineCode: "VJ",
      price: 1_100_000,
    });
    const vnDeal = makeDeal({
      id: "vn-1",
      airline: "Vietnam Airlines",
      airlineCode: "VN",
      price: 1_250_000,
    });
    const unknownDeal = makeDeal({
      id: "xx-1",
      airline: "Mystery Air",
      airlineCode: "XX",
      price: 1_400_000,
    });

    const viHtml = renderDealsPage({
      locale: "vi",
      initialDeals: [vjDeal, vnDeal, unknownDeal],
      initialTotalCount: 3,
      initialSort: "price_asc",
      initialInclude20kgBaggage: true,
    });

    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.baggageToggleActive);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.baggageTariffNote);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.baggageIncludedLabel);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.baggageUnknownLabel);
    expect(viHtml).toContain("2026-12-03");
    expect(viHtml.indexOf("deal-baggage-badge-vn-1")).toBeLessThan(
      viHtml.indexOf("deal-baggage-badge-vj-1"),
    );

    const enHtml = renderDealsPage({
      locale: "en",
      initialDeals: [vjDeal, vnDeal, unknownDeal],
      initialTotalCount: 3,
      initialSort: "price_asc",
      initialInclude20kgBaggage: true,
    });

    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.baggageToggleActive);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.baggageTariffNote);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.baggageIncludedLabel);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.dealsPage.baggageUnknownLabel);
    expect(enHtml).toContain("2026-12-03");

    const viDefaultOffHtml = renderDealsPage({
      locale: "vi",
      initialDeals: [vjDeal, vnDeal],
      initialTotalCount: 2,
      initialSort: "price_asc",
      initialInclude20kgBaggage: false,
    });
    expect(viDefaultOffHtml).toContain(LOCALE_DICTIONARIES.vi.dealsPage.baggageToggleLabel);
    expect(viDefaultOffHtml).not.toContain('data-testid="baggage-tariff-note"');
    expect(viDefaultOffHtml).not.toContain("tham chiếu");
  });
});
