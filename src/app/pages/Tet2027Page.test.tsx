import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Deal } from "../data/deals";

const apiMocks = vi.hoisted(() => ({
  getObservedFares: vi.fn(),
}));

const analyticsMocks = vi.hoisted(() => ({
  trackProductEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../data/api", () => apiMocks);
vi.mock("../lib/analytics", () => analyticsMocks);

import { Tet2027Page, loadTet2027Fares, type Tet2027PageProps } from "./Tet2027Page";

function createSampleTetDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "tet-deal-sgn-han-1",
    from: "TP. Hồ Chí Minh",
    fromCode: "SGN",
    to: "Hà Nội",
    toCode: "HAN",
    country: "Việt Nam",
    region: "domestic",
    price: 2_650_000,
    normalPrice: 3_600_000,
    discount: 26,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2027-02-01",
    returnDate: undefined,
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 5,
    expiresIn: "2 ngày",
    image: "/images/han.jpg",
    flightNumber: "VN240",
    confidence: 0.9,
    freshnessMinutes: 30,
    aiInsight: {
      reason: "Giá tốt dịp cao điểm Tết",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Chuyến bay thẳng ổn định.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 84,
    },
    hiddenCosts: [],
    advertisedTotal: 2_650_000,
    realTotal: 2_650_000,
    tripType: "domestic",
    ...overrides,
  };
}

function createTetHarness() {
  const state = {
    fares: [] as Deal[],
    loading: true,
    loadError: false,
    cancelled: false,
  };

  return {
    state,
    run: () =>
      loadTet2027Fares({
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

describe("Tet2027Page", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("loadTet2027Fares populates fares and clears loading on success", async () => {
    const deal = createSampleTetDeal();
    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [deal],
      status: "healthy",
    });

    const harness = createTetHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.loading).toBe(false);
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.fares).toEqual([deal]);
  });

  it("loadTet2027Fares catches getObservedFares rejection, clears loading, and sets loadError", async () => {
    apiMocks.getObservedFares.mockRejectedValueOnce(new Error("network timeout"));

    const harness = createTetHarness();
    await expect(harness.run()).resolves.toBeUndefined();

    expect(harness.state.loading).toBe(false);
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.fares).toEqual([]);
  });

  it("loadTet2027Fares recovers when retried after a failure", async () => {
    apiMocks.getObservedFares.mockRejectedValueOnce(new Error("503 unavailable"));

    const harness = createTetHarness();
    await harness.run();
    expect(harness.state.loadError).toBe(true);
    expect(harness.state.loading).toBe(false);

    const deal = createSampleTetDeal({ id: "tet-recovered-1" });
    apiMocks.getObservedFares.mockResolvedValueOnce({
      fares: [deal],
      status: "healthy",
    });

    await harness.run();
    expect(harness.state.loadError).toBe(false);
    expect(harness.state.loading).toBe(false);
    expect(harness.state.fares.map((f) => f.id)).toEqual(["tet-recovered-1"]);
  });

  it("renders a graceful non-pulsing error state when initialLoadError is true", () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ["/tet-2027"] },
        createElement<Tet2027PageProps>(Tet2027Page, {
          initialFares: [],
          initialLoading: false,
          initialLoadError: true,
        }),
      ),
    );

    expect(html).not.toContain("animate-pulse");
    expect(html).not.toContain('data-testid="tet-2027-route-board"');
    expect(html).toContain('data-testid="tet-2027-load-error"');
    expect(html).toContain("Thử lại");
  });

  it("renders empty route fallback state when loaded with no fares", () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ["/tet-2027"] },
        createElement<Tet2027PageProps>(Tet2027Page, {
          initialFares: [],
          initialLoading: false,
          initialLoadError: false,
        }),
      ),
    );

    expect(html).not.toContain("animate-pulse");
    expect(html).toContain('data-testid="tet-2027-route-board"');
    expect(html).toContain('data-testid="tet-route-SGN-HAN"');
    expect(html).toContain("Đang chờ đợt quét tươi");
  });

  it("renders observed Tet 2027 deal details when fares are present", () => {
    const deal = createSampleTetDeal();
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ["/tet-2027"] },
        createElement<Tet2027PageProps>(Tet2027Page, {
          initialFares: [deal],
          initialLoading: false,
          initialLoadError: false,
        }),
      ),
    );

    expect(html).toContain('data-testid="tet-2027-route-board"');
    expect(html).toContain('data-testid="tet-route-SGN-HAN"');
    expect(html).toContain("Vietnam Airlines");
    expect(html).toContain("2027-02-01");
    expect(html).toContain(`/deals/${deal.id}`);
  });
});
