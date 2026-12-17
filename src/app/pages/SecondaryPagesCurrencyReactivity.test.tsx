import { afterEach, describe, expect, it, vi } from "vitest";

interface HookRuntimeState {
  active: boolean;
  callCounts: Map<string, number>;
  states: Map<string, unknown>;
  effects: Map<string, { deps: unknown[] | undefined; cleanup: void | (() => void) }>;
  pendingEffects: Array<() => void>;
}

const hookRuntime: HookRuntimeState = {
  active: false,
  callCounts: new Map(),
  states: new Map(),
  effects: new Map(),
  pendingEffects: [],
};

function nextHookKey(): string {
  const caller = new Error().stack?.split("\n")[3]?.trim() ?? "unknown";
  const count = hookRuntime.callCounts.get(caller) ?? 0;
  hookRuntime.callCounts.set(caller, count + 1);
  return `${caller}#${count}`;
}

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useState<T>(initial: T | (() => T)) {
      if (!hookRuntime.active || new Error().stack?.includes("node_modules/react-router")) {
        return actual.useState(initial);
      }
      const key = nextHookKey();
      if (!hookRuntime.states.has(key)) {
        hookRuntime.states.set(
          key,
          typeof initial === "function" ? (initial as () => T)() : initial,
        );
      }
      const setState = (next: T | ((prev: T) => T)) => {
        const prev = hookRuntime.states.get(key) as T;
        hookRuntime.states.set(
          key,
          typeof next === "function" ? (next as (prev: T) => T)(prev) : next,
        );
      };
      return [hookRuntime.states.get(key) as T, setState] as const;
    },
    useEffect(effect: () => void | (() => void), deps?: unknown[]) {
      if (!hookRuntime.active || new Error().stack?.includes("node_modules/react-router")) {
        return actual.useEffect(effect, deps);
      }
      const key = nextHookKey();
      const prev = hookRuntime.effects.get(key);
      const depsChanged =
        !prev ||
        !deps ||
        !prev.deps ||
        deps.length !== prev.deps.length ||
        deps.some((dep, i) => !Object.is(dep, prev.deps![i]));
      if (depsChanged) {
        hookRuntime.pendingEffects.push(() => {
          if (typeof prev?.cleanup === "function") {
            prev.cleanup();
          }
          const cleanup = effect();
          hookRuntime.effects.set(key, { deps, cleanup });
        });
      }
    },
    useMemo<T>(factory: () => T, deps?: unknown[]) {
      return actual.useMemo(factory, (deps ?? []) as readonly unknown[]);
    },
    useCallback<T extends (...args: never[]) => unknown>(fn: T, deps?: unknown[]) {
      return actual.useCallback(fn, (deps ?? []) as readonly unknown[]);
    },
    useRef<T>(initial: T) {
      return actual.useRef(initial);
    },
  };
});

import type { ObservedFaresCacheEntry } from "../lib/feedCache";

const apiMocks = vi.hoisted(() => ({
  getObservedFares: vi.fn().mockResolvedValue({ fares: [], total: 0, status: "healthy" }),
  getDeals: vi.fn().mockResolvedValue([]),
  getTrackedRoutes: vi.fn().mockResolvedValue([]),
}));

vi.mock("../data/api", () => apiMocks);

const feedCacheMocks = vi.hoisted(() => ({
  readObservedFaresCache: vi.fn<() => ObservedFaresCacheEntry | undefined>(() => undefined),
}));

vi.mock("../lib/feedCache", () => feedCacheMocks);

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import type { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { CURRENCY_CHANGE_EVENT, saveUserPreferences } from "../lib/preferences";
import {
  MetricsDashboardPage,
  type MetricsDashboardPageProps,
} from "./MetricsDashboardPage";
import { RouteCalendarPage, type RouteCalendarPageProps } from "./RouteCalendarPage";
import { Tet2027Page, type Tet2027PageProps } from "./Tet2027Page";
import { TravelCalendarPage, type TravelCalendarPageProps } from "./TravelCalendarPage";
import { TripAdvisorPage, type TripAdvisorPageProps } from "./TripAdvisorPage";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

function createMockWindow(storage: Storage) {
  const listeners = new Map<string, Set<EventListener>>();
  const mockWindow = {
    localStorage: storage,
    addEventListener(type: string, listener: EventListener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: EventListener) {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent(event: Event) {
      for (const listener of listeners.get(event.type) ?? []) {
        listener(event);
      }
      return true;
    },
  };
  return { mockWindow, listeners };
}

function resetHookRuntime() {
  for (const entry of hookRuntime.effects.values()) {
    if (typeof entry?.cleanup === "function") {
      entry.cleanup();
    }
  }
  hookRuntime.active = false;
  hookRuntime.callCounts.clear();
  hookRuntime.states.clear();
  hookRuntime.effects.clear();
  hookRuntime.pendingEffects = [];
}

function mountHarness(renderElement: () => ReturnType<typeof createElement>) {
  resetHookRuntime();

  const render = (): string => {
    hookRuntime.active = true;
    hookRuntime.callCounts.clear();
    hookRuntime.pendingEffects = [];
    try {
      const html = renderToStaticMarkup(renderElement())
        .replaceAll("&amp;", "&")
        .replaceAll("&#x27;", "'");
      const effectsToRun = hookRuntime.pendingEffects.splice(0);
      for (const run of effectsToRun) {
        run();
      }
      return html;
    } finally {
      hookRuntime.active = false;
    }
  };

  return {
    render,
    unmount: resetHookRuntime,
  };
}

function makeTestDeal(overrides: Partial<Deal> = {}): Deal {
  const futureDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  return {
    id: "deal-secondary-reactive",
    opportunityId: "opp-secondary-reactive",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 2_500_000,
    normalPrice: 4_200_000,
    discount: 40,
    discountPercent: 40,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: futureDate,
    duration: "1h 55m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "Cập nhật 1 giờ trước",
    image: "",
    flightNumber: "VN611",
    confidence: 0.9,
    freshnessMinutes: 30,
    observedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    linkKind: "live_source",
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
    advertisedTotal: 2_500_000,
    realTotal: 2_500_000,
    tripType: "international",
    ...overrides,
  };
}

describe("usePreferredCurrency reactivity on secondary discovery and intelligence pages", () => {
  afterEach(() => {
    resetHookRuntime();
    vi.unstubAllGlobals();
    apiMocks.getObservedFares.mockReset();
    apiMocks.getObservedFares.mockResolvedValue({ fares: [], total: 0, status: "healthy" });
    apiMocks.getDeals.mockReset();
    apiMocks.getDeals.mockResolvedValue([]);
    apiMocks.getTrackedRoutes.mockReset();
    apiMocks.getTrackedRoutes.mockResolvedValue([]);
    feedCacheMocks.readObservedFaresCache.mockReset();
    feedCacheMocks.readObservedFaresCache.mockReturnValue(undefined);
  });

  it("updates Tet2027Page fares when currency-change fires", async () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    const tetDeal = makeTestDeal({
      id: "tet-sgn-han",
      from: "TP. Hồ Chí Minh",
      fromCode: "SGN",
      to: "Hà Nội",
      toCode: "HAN",
      country: "Việt Nam",
      region: "domestic",
      tripType: "domestic",
      departDate: "2027-02-01",
      price: 2_650_000,
      advertisedTotal: 2_650_000,
      realTotal: 2_650_000,
    });
    apiMocks.getObservedFares.mockResolvedValue({
      fares: [tetDeal],
      total: 1,
      status: "healthy",
    });
    const usdDisplay = formatCurrencyDisplay(2_650_000, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/tet-2027"] },
        createElement<Tet2027PageProps>(Tet2027Page, {
          locale: "vi",
          initialFares: [tetDeal],
          initialLoading: false,
        }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("2.650.000₫");
    expect(initialHtml).not.toContain(usdDisplay.referenceText!);

    await new Promise((resolve) => setTimeout(resolve, 0));
    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain(usdDisplay.referenceText!);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });

  it("updates TripAdvisorPage budget and currency disclaimer when currency-change fires", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND", budget: 15_000_000 }, storage);

    const deal = makeTestDeal({ price: 2_500_000 });
    const usdBudget = formatCurrencyDisplay(15_000_000, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/trip-advisor"] },
        createElement<TripAdvisorPageProps>(TripAdvisorPage, {
          locale: "vi",
          initialDeals: [deal],
        }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("2.500.000₫");
    expect(initialHtml).not.toContain(usdBudget.referenceText!);
    expect(initialHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "USD", budget: 15_000_000 }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain(usdBudget.referenceText!);
    expect(updatedHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });

  it("updates TravelCalendarPage fares and disclaimer when currency-change fires", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    const deal = makeTestDeal({ price: 2_500_000 });
    const usdFare = formatCurrencyDisplay(2_500_000, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/travel-calendar"] },
        createElement<TravelCalendarPageProps>(TravelCalendarPage, {
          locale: "vi",
          initialFares: [deal],
          initialLoading: false,
        }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("2.500.000₫");
    expect(initialHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain(usdFare.referenceText!);
    expect(updatedHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });

  it("updates RouteCalendarPage fares and disclaimer when currency-change fires", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    const deal = makeTestDeal({
      from: "Hà Nội",
      fromCode: "HAN",
      to: "TP. Hồ Chí Minh",
      toCode: "SGN",
      country: "Việt Nam",
      region: "domestic",
      tripType: "domestic",
      price: 1_500_000,
      advertisedTotal: 1_500_000,
      realTotal: 1_500_000,
    });
    const usdFare = formatCurrencyDisplay(1_500_000, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/route-calendar/HAN-SGN"] },
        createElement<RouteCalendarPageProps>(RouteCalendarPage, {
          locale: "vi",
          initialFares: [deal],
          initialReturnFares: [],
          initialLoading: false,
        }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("1.500.000₫");
    expect(initialHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain(usdFare.referenceText!);
    expect(updatedHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });

  it("updates MetricsDashboardPage savings metrics and disclaimer when currency-change fires", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    const nowIso = new Date().toISOString();
    const observedDeal = makeTestDeal({
      price: 1_350_000,
      normalPrice: 2_200_000,
      advertisedTotal: 1_350_000,
      realTotal: 1_350_000,
      observedAt: nowIso,
      freshnessMinutes: 30,
      confidence: 0.9,
      linkKind: "live_source",
    });
    feedCacheMocks.readObservedFaresCache.mockReturnValue({
      fares: [observedDeal],
      savedAt: Date.now(),
      total: 1,
      status: "healthy",
      latestObservedAt: nowIso,
    });
    const usdSavings = formatCurrencyDisplay(850_000, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/metrics"] },
        createElement<MetricsDashboardPageProps>(MetricsDashboardPage, { locale: "vi" }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("850.000₫");
    expect(initialHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain(usdSavings.referenceText!);
    expect(updatedHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });
});
