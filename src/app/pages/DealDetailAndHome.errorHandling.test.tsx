import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";

const apiMocks = vi.hoisted(() => ({
  getDealById: vi.fn(),
  getPriceHistory: vi.fn(),
  getFareObservations: vi.fn(),
  getObservedFares: vi.fn(),
  getDeals: vi.fn(),
  getTrackedRoutes: vi.fn(),
}));

vi.mock("../data/api", () => apiMocks);

import { DealDetailPage, loadDealDetail } from "./DealDetailPage";
import { HomePage, loadHomeDeals, type HomePageProps } from "./HomePage";

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-error-test-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Tokyo Narita",
    toCode: "NRT",
    country: "Nhật Bản",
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
    expiresIn: "2 ngày",
    image: "/images/nrt.jpg",
    flightNumber: "VN300",
    confidence: 0.88,
    freshnessMinutes: 30,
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
    advertisedTotal: 7_500_000,
    realTotal: 7_500_000,
    tripType: "international",
    ...overrides,
  };
}

function createDealDetailHarness(id = "deal-error-test-1") {
  const state = {
    deal: null as Deal | null,
    loading: true,
    loadError: false,
    budgetNights: 3,
    budgetAssumptions: {},
    hotelSeasonOverride: undefined as unknown,
    connectionTypeOverride: null as unknown,
    bookmarked: false,
    priceHistory: [] as unknown[],
    fareObservations: [] as unknown[],
    vnComparableFare: null as number | null,
    cheaperAlternative: null as unknown,
  };

  return {
    state,
    run: () =>
      loadDealDetail({
        id,
        setDeal: (deal) => {
          state.deal = deal;
        },
        setLoading: (loading) => {
          state.loading = loading;
        },
        setLoadError: (hasError) => {
          state.loadError = hasError;
        },
        setBudgetNights: (nights) => {
          state.budgetNights = nights;
        },
        setBudgetAssumptions: (assumptions) => {
          state.budgetAssumptions = assumptions;
        },
        setHotelSeasonOverride: (season) => {
          state.hotelSeasonOverride = season;
        },
        setConnectionTypeOverride: (override) => {
          state.connectionTypeOverride = override;
        },
        setBookmarked: (bookmarked) => {
          state.bookmarked = bookmarked;
        },
        setPriceHistory: (history) => {
          state.priceHistory = history;
        },
        setFareObservations: (observations) => {
          state.fareObservations = observations;
        },
        setVnComparableFare: (fare) => {
          state.vnComparableFare = fare;
        },
        setCheaperAlternative: (alt) => {
          state.cheaperAlternative = alt;
        },
      }),
  };
}

function createHomeHarness() {
  const state = {
    deals: [] as Deal[],
    isLoading: true,
    loadError: false,
    feedStatus: "healthy",
    feedAgeMinutes: undefined as number | undefined,
  };

  return {
    state,
    run: () =>
      loadHomeDeals({
        setDeals: (deals) => {
          state.deals = deals;
        },
        setIsLoading: (loading) => {
          state.isLoading = loading;
        },
        setLoadError: (hasError) => {
          state.loadError = hasError;
        },
        setFeedStatus: (status) => {
          state.feedStatus = status;
        },
        setFeedAgeMinutes: (ageMinutes) => {
          state.feedAgeMinutes = ageMinutes;
        },
      }),
  };
}

describe("DealDetailPage and HomePage async error handling", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("DealDetailPage.loadDeal catches getDealById rejection, clears loading, and sets recoverable error state", async () => {
    apiMocks.getDealById.mockRejectedValueOnce(new Error("network down"));

    const harness = createDealDetailHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.loading).toBe(false);
    expect(harness.state.deal).toBeNull();
    expect(harness.state.loadError).toBe(true);
  });

  it("DealDetailPage.loadDeal catches getPriceHistory rejection in Promise.all and clears loading", async () => {
    const deal = createSampleDeal();
    apiMocks.getDealById.mockResolvedValueOnce(deal);
    apiMocks.getPriceHistory.mockRejectedValueOnce(new Error("history timeout"));
    apiMocks.getFareObservations.mockResolvedValueOnce([{ price: 7_500_000 }]);
    apiMocks.getObservedFares.mockResolvedValueOnce({ fares: [], status: "healthy" });

    const harness = createDealDetailHarness(deal.id);
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.loading).toBe(false);
    expect(harness.state.deal).toEqual(deal);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.priceHistory).toEqual([]);
    expect(harness.state.fareObservations).toEqual([]);
  });

  it("DealDetailPage.loadDeal catches getFareObservations rejection in Promise.all and clears loading", async () => {
    const deal = createSampleDeal();
    apiMocks.getDealById.mockResolvedValueOnce(deal);
    apiMocks.getPriceHistory.mockResolvedValueOnce([{ date: "2026-10-01", price: 8_000_000 }]);
    apiMocks.getFareObservations.mockRejectedValueOnce(new Error("observations unavailable"));
    apiMocks.getObservedFares.mockResolvedValueOnce({ fares: [], status: "healthy" });

    const harness = createDealDetailHarness(deal.id);
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.loading).toBe(false);
    expect(harness.state.deal).toEqual(deal);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.priceHistory).toEqual([]);
    expect(harness.state.fareObservations).toEqual([]);
  });

  it("DealDetailPage.loadDeal recovers when retried after a failure", async () => {
    const deal = createSampleDeal();
    apiMocks.getDealById.mockRejectedValueOnce(new Error("temporary 503"));

    const harness = createDealDetailHarness(deal.id);
    await harness.run();
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.loading).toBe(false);

    apiMocks.getDealById.mockResolvedValueOnce(deal);
    apiMocks.getPriceHistory.mockResolvedValueOnce([]);
    apiMocks.getFareObservations.mockResolvedValueOnce([]);
    apiMocks.getObservedFares.mockResolvedValueOnce({ fares: [], status: "healthy" });

    harness.state.loading = true;
    await harness.run();

    expect(harness.state.loadError).toBe(false);
    expect(harness.state.loading).toBe(false);
    expect(harness.state.deal).toEqual(deal);
  });

  it("DealDetailPage renders a non-spinning error state instead of spinner when loadError is true", () => {
    for (const locale of ["en", "vi"] as const) {
      const html = renderToStaticMarkup(
        createElement(
          MemoryRouter,
          { initialEntries: ["/deal/deal-error-test-1"] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/deal/:id",
              element: createElement(DealDetailPage, {
                initialDeal: null,
                initialLoadError: true,
                locale,
              }),
            }),
          ),
        ),
      );

      expect(html).not.toContain("animate-spin");
      expect(html).toContain('data-testid="deal-load-error"');
      expect(html).toContain(locale === "en" ? "Try again" : "Thử lại");
    }
  });

  it("HomePage.loadDeals falls back to getDeals when getObservedFares rejects and clears isLoading", async () => {
    const fallbackDeal = createSampleDeal({ id: "fallback-1" });
    apiMocks.getObservedFares.mockRejectedValueOnce(new Error("observed fares down"));
    apiMocks.getDeals.mockResolvedValueOnce([fallbackDeal]);

    const harness = createHomeHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.deals.map((d) => d.id)).toEqual(["fallback-1"]);
  });

  it("HomePage.loadDeals catches rejections from both getObservedFares and fallback getDeals without unhandled rejections", async () => {
    apiMocks.getObservedFares.mockRejectedValueOnce(new Error("observed fares down"));
    apiMocks.getDeals.mockRejectedValueOnce(new Error("fallback deals down"));

    const harness = createHomeHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.deals).toEqual([]);
  });

  it("HomePage.loadDeals catches fallback getDeals rejection when getObservedFares returns empty fares", async () => {
    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [],
      status: "healthy",
      feedAgeMinutes: 5,
    });
    apiMocks.getDeals.mockRejectedValueOnce(new Error("fallback deals down"));

    const harness = createHomeHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(apiMocks.getDeals).toHaveBeenCalledTimes(1);
    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.deals).toEqual([]);
  });

  it("HomePage.loadDeals recovers when retried after both observed and fallback calls failed", async () => {
    apiMocks.getObservedFares.mockRejectedValueOnce(new Error("observed fares down"));
    apiMocks.getDeals.mockRejectedValueOnce(new Error("fallback deals down"));

    const harness = createHomeHarness();
    await harness.run();
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.isLoading).toBe(false);

    const recoveredDeal = createSampleDeal({ id: "recovered-1" });
    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [recoveredDeal],
      status: "healthy",
      feedAgeMinutes: 10,
    });

    harness.state.isLoading = true;
    await harness.run();

    expect(harness.state.loadError).toBe(false);
    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.deals.map((d) => d.id)).toEqual(["recovered-1"]);
  });

  it("HomePage renders a non-spinning recoverable error state when initialLoadError is true", () => {
    for (const locale of ["en", "vi"] as const) {
      const html = renderToStaticMarkup(
        createElement(
          MemoryRouter,
          { initialEntries: ["/"] },
          createElement<HomePageProps>(HomePage, {
            initialDeals: [],
            initialLoadError: true,
            locale,
          }),
        ),
      );

      expect(html).not.toContain("animate-pulse");
      expect(html).toContain('data-testid="home-load-error"');
      expect(html).toContain(locale === "en" ? "Try again" : "Thử lại");
    }
  });
});
