import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";
import { LOCALE_DICTIONARIES, type Locale } from "../domain/i18n";

const apiMocks = vi.hoisted(() => ({
  getObservedFares: vi.fn(),
  getDeals: vi.fn(),
}));

vi.mock("../data/api", () => apiMocks);

import {
  ExplorePage,
  loadExploreFares,
  type ExplorePageProps,
} from "./ExplorePage";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-han-bkk-error-test",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 1_950_000,
    normalPrice: 3_100_000,
    discount: 37,
    discountPercent: 37,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-10-10",
    duration: "1h 55m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VN611",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 90 ngày.",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Không có rủi ro tự nối chuyến",
      recommendation: "buy_now",
      recommendationNote: "Nên kiểm tra sớm.",
      savingScore: 88,
    },
    hiddenCosts: [],
    advertisedTotal: 1_950_000,
    realTotal: 1_950_000,
    tripType: "international",
    freshnessMinutes: 45,
    observedAt: "2026-10-01T00:00:00.000Z",
    ...overrides,
  };
}

function createExploreHarness() {
  const state = {
    fares: [] as Deal[],
    loading: true,
    loadError: false,
    cancelled: false,
  };

  return {
    state,
    run: () =>
      loadExploreFares({
        setFares: (fares) => {
          state.fares = fares;
        },
        setLoading: (loading) => {
          state.loading = loading;
        },
        setLoadError: (hasError) => {
          state.loadError = hasError;
        },
        isCancelled: () => state.cancelled,
      }),
  };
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

describe("ExplorePage async error handling and recovery", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("loads observed fares when getObservedFares succeeds without calling getDeals", async () => {
    const deal = makeDeal();
    apiMocks.getObservedFares.mockResolvedValue({
      fares: [deal],
      total: 1,
      status: "healthy",
    });

    const harness = createExploreHarness();
    await harness.run();

    expect(apiMocks.getObservedFares).toHaveBeenCalledWith({
      sort: "price_asc",
      pageSize: 100,
    });
    expect(apiMocks.getDeals).not.toHaveBeenCalled();
    expect(harness.state.fares).toEqual([deal]);
    expect(harness.state.loading).toBe(false);
    expect(harness.state.loadError).toBe(false);
  });

  it("falls back to getDeals when getObservedFares rejects and clears loading", async () => {
    const fallbackDeal = makeDeal({ id: "deal-fallback-1", toCode: "SIN", to: "Singapore" });
    apiMocks.getObservedFares.mockRejectedValue(new Error("Observed feed timeout"));
    apiMocks.getDeals.mockResolvedValue([fallbackDeal]);

    const harness = createExploreHarness();
    await harness.run();

    expect(apiMocks.getObservedFares).toHaveBeenCalledTimes(1);
    expect(apiMocks.getDeals).toHaveBeenCalledTimes(1);
    expect(harness.state.fares).toEqual([fallbackDeal]);
    expect(harness.state.loading).toBe(false);
    expect(harness.state.loadError).toBe(false);
  });

  it("falls back to getDeals when getObservedFares returns empty fares", async () => {
    const fallbackDeal = makeDeal({ id: "deal-fallback-2" });
    apiMocks.getObservedFares.mockResolvedValue({
      fares: [],
      total: 0,
      status: "provider_unavailable",
    });
    apiMocks.getDeals.mockResolvedValue([fallbackDeal]);

    const harness = createExploreHarness();
    await harness.run();

    expect(apiMocks.getDeals).toHaveBeenCalledTimes(1);
    expect(harness.state.fares).toEqual([fallbackDeal]);
    expect(harness.state.loading).toBe(false);
    expect(harness.state.loadError).toBe(false);
  });

  it("sets loadError and clears loading in finally when both getObservedFares and getDeals reject", async () => {
    apiMocks.getObservedFares.mockRejectedValue(new Error("Observed feed down"));
    apiMocks.getDeals.mockRejectedValue(new Error("Fallback cache unavailable"));

    const harness = createExploreHarness();
    await harness.run();

    expect(harness.state.loading).toBe(false);
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.fares).toEqual([]);
  });

  it("recovers and clears loadError when retried after a failure", async () => {
    const recoveredDeal = makeDeal({ id: "deal-recovered-1" });
    apiMocks.getObservedFares
      .mockRejectedValueOnce(new Error("Temporary outage"))
      .mockResolvedValueOnce({
        fares: [recoveredDeal],
        total: 1,
        status: "healthy",
      });
    apiMocks.getDeals.mockRejectedValueOnce(new Error("Cache miss"));

    const harness = createExploreHarness();
    await harness.run();
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.loading).toBe(false);

    await harness.run();
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.loading).toBe(false);
    expect(harness.state.fares).toEqual([recoveredDeal]);
  });

  it("does not mutate state after cancellation", async () => {
    const harness = createExploreHarness();
    apiMocks.getObservedFares.mockImplementation(async () => {
      harness.state.cancelled = true;
      throw new Error("Late rejection");
    });
    apiMocks.getDeals.mockRejectedValue(new Error("Late fallback rejection"));

    await harness.run();

    expect(harness.state.loadError).toBe(false);
    expect(harness.state.loading).toBe(true);
    expect(harness.state.fares).toEqual([]);
  });

  it.each<Locale>(["vi", "en"])(
    "renders localized recoverable error UI in %s locale when initialLoadError is true",
    (locale) => {
      const dict = LOCALE_DICTIONARIES[locale].explorePage;
      const html = renderExplorePage({
        locale,
        initialLoading: false,
        initialLoadError: true,
      });

      expect(html).toContain('data-testid="explore-load-error"');
      expect(html).toContain('role="alert"');
      expect(html).toContain('data-testid="explore-retry-button"');
      expect(html).toContain(dict.loadErrorTitle);
      expect(html).toContain(dict.loadErrorBody);
      expect(html).toContain(dict.retryCta);
      expect(html).not.toContain(dict.emptyTitle);
    },
  );
});
