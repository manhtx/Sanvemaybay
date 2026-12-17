import { afterEach, describe, expect, it, vi } from "vitest";

interface HookRuntimeState {
  active: boolean;
  hookIndex: number;
  states: unknown[];
  effects: Array<{ deps: unknown[] | undefined; cleanup: void | (() => void) }>;
  pendingEffects: Array<() => void>;
}

const hookRuntime: HookRuntimeState = {
  active: false,
  hookIndex: 0,
  states: [],
  effects: [],
  pendingEffects: [],
};

vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    useState<T>(initial: T | (() => T)) {
      if (!hookRuntime.active) {
        return actual.useState(initial);
      }
      const idx = hookRuntime.hookIndex++;
      if (!(idx in hookRuntime.states)) {
        hookRuntime.states[idx] =
          typeof initial === "function" ? (initial as () => T)() : initial;
      }
      const setState = (next: T | ((prev: T) => T)) => {
        const prev = hookRuntime.states[idx] as T;
        hookRuntime.states[idx] =
          typeof next === "function" ? (next as (prev: T) => T)(prev) : next;
      };
      return [hookRuntime.states[idx] as T, setState] as const;
    },
    useEffect(effect: () => void | (() => void), deps?: unknown[]) {
      if (!hookRuntime.active) {
        return actual.useEffect(effect, deps);
      }
      const idx = hookRuntime.hookIndex++;
      const prev = hookRuntime.effects[idx];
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
          hookRuntime.effects[idx] = { deps, cleanup };
        });
      }
    },
    useMemo<T>(factory: () => T, deps?: unknown[]) {
      if (!hookRuntime.active) {
        return actual.useMemo(factory, (deps ?? []) as readonly unknown[]);
      }
      const idx = hookRuntime.hookIndex++;
      const prev = hookRuntime.states[idx] as
        | { value: T; deps: unknown[] | undefined }
        | undefined;
      const depsChanged =
        !prev ||
        !deps ||
        !prev.deps ||
        deps.length !== prev.deps.length ||
        deps.some((dep, i) => !Object.is(dep, prev.deps![i]));
      if (depsChanged) {
        const value = factory();
        hookRuntime.states[idx] = { value, deps };
        return value;
      }
      return prev.value;
    },
    useCallback<T extends (...args: never[]) => unknown>(fn: T, deps?: unknown[]) {
      if (!hookRuntime.active) {
        return actual.useCallback(fn, (deps ?? []) as readonly unknown[]);
      }
      return fn;
    },
    useRef<T>(initial: T) {
      if (!hookRuntime.active) {
        return actual.useRef(initial);
      }
      const idx = hookRuntime.hookIndex++;
      if (!(idx in hookRuntime.states)) {
        hookRuntime.states[idx] = { current: initial };
      }
      return hookRuntime.states[idx] as { current: T };
    },
  };
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import type { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  CURRENCY_CHANGE_EVENT,
  saveUserPreferences,
  usePreferredCurrency,
} from "../lib/preferences";
import { DealsPage, type DealsPageProps } from "./DealsPage";
import { HomePage, type HomePageProps } from "./HomePage";
import { SavedDealsPage, type SavedDealsPageProps } from "./SavedDealsPage";
import { SearchPage, type SearchPageProps } from "./SearchPage";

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
  for (const entry of hookRuntime.effects) {
    if (typeof entry?.cleanup === "function") {
      entry.cleanup();
    }
  }
  hookRuntime.active = false;
  hookRuntime.hookIndex = 0;
  hookRuntime.states = [];
  hookRuntime.effects = [];
  hookRuntime.pendingEffects = [];
}

function mountHarness(renderElement: () => ReturnType<typeof createElement>) {
  resetHookRuntime();

  const render = (): string => {
    hookRuntime.active = true;
    hookRuntime.hookIndex = 0;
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
    id: "deal-han-bkk-reactive",
    opportunityId: "opp-han-bkk-reactive",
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
    freshnessMinutes: 30,
    observedAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

describe("usePreferredCurrency and core discovery page reactivity", () => {
  afterEach(() => {
    resetHookRuntime();
    vi.unstubAllGlobals();
  });

  it("subscribes to subscribeCurrencyChange on mount, updates on event, and cleans up on unmount", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    function CurrencyProbe() {
      const currency = usePreferredCurrency();
      return createElement("span", { "data-testid": "probe" }, currency);
    }

    const harness = mountHarness(() => createElement(CurrencyProbe));
    expect(harness.render()).toContain(">VND<");
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size).toBe(1);

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    expect(harness.render()).toContain(">USD<");

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size).toBe(0);
  });

  it("updates HomePage rendered reference currency values when currency-change fires", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    const deal = makeTestDeal({ price: 2_500_000 });
    const usdFare = formatCurrencyDisplay(deal.price, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/"] },
        createElement<HomePageProps>(HomePage, {
          locale: "vi",
          initialDeals: [deal],
        }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("2.500.000₫");
    expect(initialHtml).not.toContain('data-testid="deal-card-reference-currency"');
    expect(initialHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain('data-testid="deal-card-reference-currency"');
    expect(updatedHtml).toContain(usdFare.referenceTextWithDate!);
    expect(updatedHtml).toContain('data-testid="home-currency-disclaimer"');
    expect(updatedHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });

  it("updates DealsPage rendered reference currency values when currency-change fires", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    const deal = makeTestDeal({ price: 2_500_000 });
    const usdFare = formatCurrencyDisplay(deal.price, "USD");
    const usdBudget = formatCurrencyDisplay(3_000_000, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/deals"] },
        createElement<DealsPageProps>(DealsPage, {
          locale: "vi",
          initialDeals: [deal],
          initialTotalCount: 1,
        }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("3.000.000₫");
    expect(initialHtml).not.toContain('data-testid="deal-card-reference-currency"');
    expect(initialHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain(usdBudget.referenceText!);
    expect(updatedHtml).toContain('data-testid="deal-card-reference-currency"');
    expect(updatedHtml).toContain(usdFare.referenceTextWithDate!);
    expect(updatedHtml).toContain('data-testid="deals-currency-disclaimer"');
    expect(updatedHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });

  it("updates SearchPage rendered reference currency values when currency-change fires", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND", budget: 10_000_000 }, storage);

    const deal = makeTestDeal({ price: 2_500_000 });
    const usdFare = formatCurrencyDisplay(deal.price, "USD");
    const usdBudget = formatCurrencyDisplay(10_000_000, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/search"] },
        createElement<SearchPageProps>(SearchPage, {
          locale: "vi",
          initialDeals: [deal],
          initialObservedPool: [deal],
          initialBudget: 10_000_000,
        }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("10.000.000₫");
    expect(initialHtml).not.toContain('data-testid="deal-card-reference-currency"');
    expect(initialHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "USD", budget: 10_000_000 }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain(usdBudget.referenceText!);
    expect(updatedHtml).toContain('data-testid="deal-card-reference-currency"');
    expect(updatedHtml).toContain(usdFare.referenceTextWithDate!);
    expect(updatedHtml).toContain('data-testid="search-currency-disclaimer"');
    expect(updatedHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });

  it("updates SavedDealsPage rendered reference currency values when currency-change fires", () => {
    const storage = createMemoryStorage();
    const { mockWindow, listeners } = createMockWindow(storage);
    vi.stubGlobal("window", mockWindow);
    saveUserPreferences({ preferredCurrency: "VND" }, storage);

    const deal = makeTestDeal({ price: 2_500_000 });
    const usdFare = formatCurrencyDisplay(deal.price, "USD");

    const harness = mountHarness(() =>
      createElement(
        MemoryRouter,
        { initialEntries: ["/saved"] },
        createElement<SavedDealsPageProps>(SavedDealsPage, {
          locale: "vi",
          initialDeals: [deal],
        }),
      ),
    );

    const initialHtml = harness.render();
    expect(initialHtml).toContain("2.500.000₫");
    expect(initialHtml).not.toContain('data-testid="deal-card-reference-currency"');
    expect(initialHtml).not.toContain(REFERENCE_RATE_DISCLAIMER);

    saveUserPreferences({ preferredCurrency: "USD" }, storage);
    const updatedHtml = harness.render();
    expect(updatedHtml).toContain('data-testid="deal-card-reference-currency"');
    expect(updatedHtml).toContain(usdFare.referenceTextWithDate!);
    expect(updatedHtml).toContain('data-testid="saved-deals-currency-disclaimer"');
    expect(updatedHtml).toContain(REFERENCE_RATE_DISCLAIMER);

    harness.unmount();
    expect(listeners.get(CURRENCY_CHANGE_EVENT)?.size ?? 0).toBe(0);
  });
});
