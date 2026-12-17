import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { WatchPage, type WatchPageProps } from "../pages/WatchPage";
import { saveUserPreferences } from "../lib/preferences";
import { formatCurrencyDisplay } from "./currencyDisplay";
import { LOCALE_DICTIONARIES } from "./i18n";
import type { WatchIntent } from "./watch";
import {
  evaluateWatchAgainstDeals,
  evaluateWatchesAgainstDeals,
} from "./watchEvaluationView";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function makeWatch(overrides: Partial<WatchIntent> = {}): WatchIntent {
  return {
    id: overrides.id ?? "watch-han-bkk",
    originCode: overrides.originCode ?? "HAN",
    originName: overrides.originName ?? "Hà Nội",
    destinationCode: overrides.destinationCode ?? "BKK",
    destinationName: overrides.destinationName ?? "Bangkok",
    dateFrom: overrides.dateFrom ?? null,
    dateTo: overrides.dateTo ?? null,
    returnDate: overrides.returnDate ?? null,
    tripType: overrides.tripType ?? null,
    cabin: overrides.cabin ?? null,
    passengers: overrides.passengers ?? 1,
    currency: overrides.currency ?? "VND",
    locationScope: overrides.locationScope ?? "exact",
    targetPrice: "targetPrice" in overrides ? overrides.targetPrice : 3_000_000,
    latestPrice: overrides.latestPrice ?? null,
    maxStops: "maxStops" in overrides ? overrides.maxStops : null,
    status: overrides.status ?? "monitoring",
    frequency: overrides.frequency ?? "daily",
    email: overrides.email ?? "user@example.com",
    channel: overrides.channel ?? "email",
    lastCheckedAt: overrides.lastCheckedAt ?? new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    createdAt: overrides.createdAt ?? "2026-12-01T00:00:00Z",
    updatedAt: overrides.updatedAt ?? "2026-12-01T00:00:00Z",
  };
}

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: overrides.id ?? "deal-vj-1",
    from: overrides.from ?? "Hà Nội",
    fromCode: overrides.fromCode ?? "HAN",
    to: overrides.to ?? "Bangkok",
    toCode: overrides.toCode ?? "BKK",
    country: overrides.country ?? "Thailand",
    region: overrides.region ?? "asia",
    price: overrides.price ?? 2_800_000,
    normalPrice: overrides.normalPrice ?? 4_200_000,
    discount: overrides.discount ?? 33,
    currency: overrides.currency ?? "VND",
    airline: overrides.airline ?? "Vietjet Air",
    airlineCode: overrides.airlineCode ?? "VJ",
    departDate: overrides.departDate ?? "2026-12-20",
    returnDate: overrides.returnDate,
    duration: overrides.duration ?? "1h 55m",
    stops: overrides.stops ?? 0,
    stopCity: overrides.stopCity ?? null,
    seatsLeft: overrides.seatsLeft ?? 5,
    expiresIn: overrides.expiresIn ?? "24h",
    image: overrides.image ?? "",
    flightNumber: overrides.flightNumber ?? "VJ901",
    aiInsight: overrides.aiInsight ?? {
      reason: "Giá tốt",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "buy_now",
      recommendationNote: "",
      savingScore: 80,
    },
    hiddenCosts: overrides.hiddenCosts ?? [],
    advertisedTotal: overrides.advertisedTotal ?? 2_800_000,
    realTotal: overrides.realTotal ?? 2_800_000,
    tripType: overrides.tripType ?? "international",
    freshnessMinutes: overrides.freshnessMinutes ?? 45,
    linkKind: overrides.linkKind ?? "indicative",
    dealScore: overrides.dealScore ?? 75,
  };
}

function renderWatchPage(props: WatchPageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/watch"] },
      createElement<WatchPageProps>(WatchPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("watchEvaluationView 20kg checked-baggage mode", () => {
  it("preserves headline-only target_met by default and prevents false target_met when include20kgBaggage is true", () => {
    const watch = makeWatch({ targetPrice: 3_000_000 });
    const lccDeal = makeDeal({
      id: "vj-intl",
      airline: "Vietjet Air",
      airlineCode: "VJ",
      price: 2_800_000,
      tripType: "international",
    });

    const headlineOnly = evaluateWatchAgainstDeals(watch, [lccDeal]);
    expect(headlineOnly.status).toBe("target_met");
    expect(headlineOnly.lowestObservedPriceVnd).toBe(2_800_000);
    expect(headlineOnly.priceDeltaVnd).toBe(-200_000);

    const withBaggage = evaluateWatchAgainstDeals(watch, [lccDeal], {
      include20kgBaggage: true,
    });
    expect(withBaggage.status).toBe("above_target");
    expect(withBaggage.bestDeal?.id).toBe("vj-intl");
    expect(withBaggage.lowestObservedPriceVnd).toBe(3_230_000);
    expect(withBaggage.priceDeltaVnd).toBe(230_000);
    expect(withBaggage.bestDealBaggageFeeVnd).toBe(430_000);
  });

  it("prefers full-service carrier with included 20kg baggage over LCC when effective total is lower", () => {
    const watch = makeWatch({ targetPrice: 3_000_000 });
    const lccDeal = makeDeal({
      id: "vj-cheap-headline",
      airline: "Vietjet Air",
      airlineCode: "VJ",
      price: 2_750_000,
      tripType: "international",
    });
    const vnDeal = makeDeal({
      id: "vn-all-in",
      airline: "Vietnam Airlines",
      airlineCode: "VN",
      flightNumber: "VN615",
      price: 2_950_000,
      tripType: "international",
    });

    const result = evaluateWatchAgainstDeals(watch, [lccDeal, vnDeal], {
      include20kgBaggage: true,
    });

    expect(result.status).toBe("target_met");
    expect(result.bestDeal?.id).toBe("vn-all-in");
    expect(result.lowestObservedPriceVnd).toBe(2_950_000);
    expect(result.priceDeltaVnd).toBe(-50_000);
    expect(result.bestDealBaggageFeeVnd).toBe(0);
  });

  it("doubles 20kg baggage fee for round-trip deals and propagates in evaluateWatchesAgainstDeals", () => {
    const watch = makeWatch({ id: "w-rt", targetPrice: 5_500_000 });
    const roundTripLcc = makeDeal({
      id: "vj-rt",
      airline: "Vietjet Air",
      airlineCode: "VJ",
      price: 4_800_000,
      returnDate: "2026-12-27",
      tripType: "international",
    });

    const batch = evaluateWatchesAgainstDeals([watch], [roundTripLcc], {
      include20kgBaggage: true,
    });
    const evalResult = batch.get("w-rt");

    expect(evalResult?.status).toBe("above_target");
    expect(evalResult?.lowestObservedPriceVnd).toBe(5_660_000);
    expect(evalResult?.priceDeltaVnd).toBe(160_000);
    expect(evalResult?.bestDealBaggageFeeVnd).toBe(860_000);
  });
});

describe("WatchPage 20kg baggage toggle and localized currency display", () => {
  it("renders localized 20kg baggage toggle in VI and EN and displays effective evaluated price when enabled", () => {
    const watch = makeWatch({ targetPrice: 3_000_000 });
    const lccDeal = makeDeal({
      id: "vj-intl",
      airline: "Vietjet Air",
      airlineCode: "VJ",
      price: 2_800_000,
      tripType: "international",
    });

    const storageVnd = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "VND" }, storageVnd);
    vi.stubGlobal("window", { localStorage: storageVnd });

    const viDefaultOff = renderWatchPage({
      locale: "vi",
      initialWatches: [watch],
      initialObservedFares: [lccDeal],
      initialInclude20kgBaggage: false,
    });
    expect(viDefaultOff).toContain('data-testid="toggle-20kg-baggage"');
    expect(viDefaultOff).toContain(LOCALE_DICTIONARIES.vi.watchPage.baggageToggleLabel);
    expect(viDefaultOff).not.toContain('data-testid="watch-baggage-tariff-note"');
    expect(viDefaultOff).toContain(LOCALE_DICTIONARIES.vi.watchPage.badgeTargetMet);
    expect(viDefaultOff).toContain("2.800.000₫");
    expect(viDefaultOff).not.toContain("tham chiếu");

    const viEnabled = renderWatchPage({
      locale: "vi",
      initialWatches: [watch],
      initialObservedFares: [lccDeal],
      initialInclude20kgBaggage: true,
    });
    expect(viEnabled).toContain(LOCALE_DICTIONARIES.vi.watchPage.baggageToggleActive);
    expect(viEnabled).toContain('data-testid="watch-baggage-tariff-note"');
    expect(viEnabled).toContain(LOCALE_DICTIONARIES.vi.watchPage.baggageTariffNote);
    expect(viEnabled).toContain(LOCALE_DICTIONARIES.vi.watchPage.lowestObservedWithBaggageLabel);
    expect(viEnabled).toContain(LOCALE_DICTIONARIES.vi.watchPage.badgeAboveTarget);
    expect(viEnabled).toContain("3.230.000₫");
    expect(viEnabled).toContain("+430.000₫");

    const storageUsd = createMemoryStorage();
    saveUserPreferences({ preferredCurrency: "USD" }, storageUsd);
    vi.stubGlobal("window", { localStorage: storageUsd });

    const expectedEffective = formatCurrencyDisplay(3_230_000, "USD");
    const expectedFee = formatCurrencyDisplay(430_000, "USD");

    const enUsdEnabled = renderWatchPage({
      locale: "en",
      initialWatches: [watch],
      initialObservedFares: [lccDeal],
      initialInclude20kgBaggage: true,
    });
    expect(enUsdEnabled).toContain(LOCALE_DICTIONARIES.en.watchPage.baggageToggleActive);
    expect(enUsdEnabled).toContain(LOCALE_DICTIONARIES.en.watchPage.baggageTariffNote);
    expect(enUsdEnabled).toContain(LOCALE_DICTIONARIES.en.watchPage.lowestObservedWithBaggageLabel);
    expect(enUsdEnabled).toContain(LOCALE_DICTIONARIES.en.watchPage.badgeAboveTarget);
    expect(enUsdEnabled).toContain(expectedEffective.vndFormatted);
    expect(enUsdEnabled).toContain(expectedEffective.referenceText!);
    expect(enUsdEnabled).toContain(expectedFee.vndFormatted);
    expect(enUsdEnabled).toContain(expectedFee.referenceText!);
  });
});
