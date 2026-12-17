import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { LOCALE_DICTIONARIES, type Locale } from "../domain/i18n";

const apiMocks = vi.hoisted(() => ({
  getObservedFares: vi.fn(),
  getDealsResult: vi.fn(),
  getTrackedRoutes: vi.fn().mockResolvedValue([]),
}));

vi.mock("../data/api", () => apiMocks);

import {
  DealsPage,
  loadDealsOpportunities,
  type DealsPageProps,
} from "./DealsPage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-han-sgn-1",
    from: "Hanoi",
    fromCode: "HAN",
    to: "Ho Chi Minh City",
    toCode: "SGN",
    country: "Vietnam",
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
    expiresIn: "",
    image: "",
    flightNumber: "VN211",
    aiInsight: {
      reason: "Below 90-day median.",
      tags: ["Good value"],
      risk: "low",
      riskDetails: "Low risk.",
      recommendation: "buy_now",
      recommendationNote: "Check soon.",
      savingScore: 85,
    },
    hiddenCosts: [],
    advertisedTotal: 1_200_000,
    realTotal: 1_200_000,
    tripType: "domestic",
    confidence: 0.85,
    freshnessMinutes: 30,
    linkKind: "live_affiliate",
    affiliateNetwork: "travelpayouts",
    affiliateUrl: "https://tp.media/r?marker=554433&trs=123",
    ...overrides,
  };
}

interface HarnessOptions {
  currentPage?: number;
  pageSize?: number;
  originFilter?: string;
  selectedMonth?: string;
  maxBudget?: number | "all";
  directOnly?: boolean;
}

function createDealsHarness(options: HarnessOptions = {}) {
  const state = {
    opportunities: [] as Deal[],
    totalCount: 0,
    feedStatus: "healthy",
    feedAgeMinutes: undefined as number | undefined,
    isLoading: true,
    loadError: false,
    cancelled: false,
  };

  return {
    state,
    run: (overridePage?: number) =>
      loadDealsOpportunities({
        sort: "score",
        currentPage: overridePage ?? options.currentPage ?? 1,
        pageSize: options.pageSize ?? 60,
        originFilter: options.originFilter ?? "all",
        selectedMonth: options.selectedMonth ?? "all",
        maxBudget: options.maxBudget ?? "all",
        directOnly: options.directOnly ?? false,
        setOpportunities: (deals) => {
          state.opportunities = deals;
        },
        setTotalCount: (count) => {
          state.totalCount = count;
        },
        setFeedStatus: (status) => {
          state.feedStatus = status;
        },
        setFeedAgeMinutes: (minutes) => {
          state.feedAgeMinutes = minutes;
        },
        setIsLoading: (loading) => {
          state.isLoading = loading;
        },
        setLoadError: (hasError) => {
          state.loadError = hasError;
        },
        isCancelled: () => state.cancelled,
      }),
  };
}

function renderDealsPage(props: DealsPageProps = {}): string {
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

describe("DealsPage error handling and recovery", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("populates opportunities and clears isLoading when getObservedFares succeeds", async () => {
    const deal = makeDeal();
    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [deal],
      total: 1,
      status: "healthy",
      feedAgeMinutes: 15,
    });

    const harness = createDealsHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.opportunities).toEqual([deal]);
    expect(harness.state.totalCount).toBe(1);
    expect(harness.state.feedStatus).toBe("healthy");
    expect(harness.state.feedAgeMinutes).toBe(15);
    expect(apiMocks.getDealsResult).not.toHaveBeenCalled();
  });

  it("falls back to getDealsResult when getObservedFares returns provider_unavailable", async () => {
    const matching = makeDeal({ id: "fallback-han", fromCode: "HAN", stops: 0, price: 1_500_000 });
    const filteredOut = makeDeal({ id: "fallback-sgn", fromCode: "SGN", stops: 1, price: 3_500_000 });

    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [],
      total: 0,
      status: "provider_unavailable",
    });
    apiMocks.getDealsResult.mockResolvedValueOnce({
      deals: [matching, filteredOut],
      status: "stale_only",
    });

    const harness = createDealsHarness({
      originFilter: "HAN",
      directOnly: true,
      maxBudget: 2_000_000,
    });
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.feedStatus).toBe("stale_only");
    expect(harness.state.opportunities.map((d) => d.id)).toEqual(["fallback-han"]);
    expect(harness.state.totalCount).toBe(1);
  });

  it("falls back to getDealsResult when getObservedFares rejects", async () => {
    const fallbackDeal = makeDeal({ id: "fallback-recovered" });
    apiMocks.getObservedFares.mockRejectedValueOnce(new Error("observed-fares 502"));
    apiMocks.getDealsResult.mockResolvedValueOnce({
      deals: [fallbackDeal],
      status: "stale_only",
    });

    const harness = createDealsHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.opportunities.map((d) => d.id)).toEqual(["fallback-recovered"]);
    expect(harness.state.totalCount).toBe(1);
  });

  it("clears isLoading and sets loadError when both getObservedFares and fallback getDealsResult fail", async () => {
    apiMocks.getObservedFares.mockRejectedValueOnce(new Error("network timeout"));
    apiMocks.getDealsResult.mockRejectedValueOnce(new Error("fallback unavailable"));

    const harness = createDealsHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.opportunities).toEqual([]);
  });

  it("sets loadError on paginated fetch failure when provider_unavailable and fallback both fail", async () => {
    const page1Deal = makeDeal({ id: "page-1-deal" });
    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [page1Deal],
      total: 120,
      status: "healthy",
    });

    const harness = createDealsHarness();
    await harness.run(1);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.opportunities.map((d) => d.id)).toEqual(["page-1-deal"]);

    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [],
      total: 0,
      status: "provider_unavailable",
    });
    apiMocks.getDealsResult.mockRejectedValueOnce(new Error("page 2 fallback failed"));

    await harness.run(2);
    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(true);
  });

  it("recovers from loadError when retried after a failure", async () => {
    apiMocks.getObservedFares.mockRejectedValueOnce(new Error("503 unavailable"));
    apiMocks.getDealsResult.mockRejectedValueOnce(new Error("fallback 503"));

    const harness = createDealsHarness();
    await harness.run();
    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(true);

    const recovered = makeDeal({ id: "deal-recovered-1" });
    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [recovered],
      total: 1,
      status: "healthy",
    });

    await harness.run();
    expect(harness.state.isLoading).toBe(false);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.opportunities.map((d) => d.id)).toEqual(["deal-recovered-1"]);
    expect(harness.state.totalCount).toBe(1);
  });

  it("does not mutate state after cancellation", async () => {
    apiMocks.getObservedFares.mockImplementationOnce(async () => {
      harness.state.cancelled = true;
      return {
        fares: [makeDeal({ id: "late-deal" })],
        total: 1,
        status: "healthy",
      };
    });

    const harness = createDealsHarness();
    await harness.run();

    expect(harness.state.opportunities).toEqual([]);
    expect(harness.state.loadError).toBe(false);
  });

  it("renders a non-spinning retryable error state in vi and en", () => {
    const locales: Locale[] = ["vi", "en"];

    for (const locale of locales) {
      const dict = LOCALE_DICTIONARIES[locale].dealsPage;
      const html = renderDealsPage({
        locale,
        initialLoadError: true,
      });

      expect(html).toContain('data-testid="deals-load-error"');
      expect(html).toContain('data-testid="deals-retry-button"');
      expect(html).toContain('role="alert"');
      expect(html).toContain(dict.loadErrorTitle);
      expect(html).toContain(dict.loadErrorBody);
      expect(html).toContain(dict.retryCta);
      expect(html).not.toContain("animate-spin");
      expect(html).not.toContain("animate-pulse");
      expect(html).not.toContain(dict.loadingText);
      expect(html).not.toContain(dict.emptyTitle);
    }
  });
});
