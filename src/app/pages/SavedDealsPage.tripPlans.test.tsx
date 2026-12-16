import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SAVED_TRIP_PLANS_STORAGE_KEY,
  listSavedTripPlans,
  removeSavedTripPlan,
  saveTripPlan,
} from "../lib/savedTripPlans";
import { SavedDealsPage, SavedTripPlansSection } from "./SavedDealsPage";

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

function renderWithRouter(element: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: ["/saved"] }, element),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SavedDealsPage saved trip plans integration", () => {
  it("loads and renders saved trip plans from listSavedTripPlans with /advisor link and delete action", () => {
    const storage = createMemoryStorage();
    saveTripPlan(
      {
        origin: "HAN",
        budget: 12_000_000,
        days: 4,
        travelers: 2,
        name: "Đà Nẵng cuối tuần",
      },
      storage,
    );
    saveTripPlan(
      {
        origin: "SGN",
        budget: 18_000_000,
        days: 5,
        travelers: 1,
      },
      storage,
    );

    vi.stubGlobal("window", { localStorage: storage });

    const html = renderWithRouter(createElement(SavedDealsPage));

    expect(html).toContain('data-testid="saved-trip-plans-section"');
    expect(html).toContain("2 kế hoạch");
    expect(html).toContain("Đà Nẵng cuối tuần");
    expect(html).toContain("HAN");
    expect(html).toContain("12.000.000₫");
    expect(html).toContain("4 ngày · 2 khách");
    expect(html).toContain("Khởi hành từ SGN");
    expect(html).toContain("18.000.000₫");
    expect(html).toContain("5 ngày · 1 khách");
    expect(html).toContain('href="/advisor"');
    expect(html).toContain("Xóa kế hoạch Đà Nẵng cuối tuần");
    expect(html).toContain("Xóa kế hoạch SGN");
  });

  it("renders empty trip plans state with /advisor CTA when no plans are saved", () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderWithRouter(createElement(SavedDealsPage));

    expect(html).toContain('data-testid="saved-trip-plans-section"');
    expect(html).toContain("0 kế hoạch");
    expect(html).toContain("Chưa có kế hoạch ngân sách nào được lưu");
    expect(html).toContain('href="/advisor"');
  });

  it("deletes a saved trip plan via removeSavedTripPlan and updates rendered plans", () => {
    const storage = createMemoryStorage();
    const first = saveTripPlan(
      {
        origin: "HAN",
        budget: 10_000_000,
        days: 3,
        travelers: 1,
        name: "Phú Quốc 3 ngày",
      },
      storage,
    );
    const second = saveTripPlan(
      {
        origin: "DAD",
        budget: 15_000_000,
        days: 6,
        travelers: 2,
      },
      storage,
    );

    expect(first).not.toBeNull();
    expect(second).not.toBeNull();

    const remaining = removeSavedTripPlan(first!.id, storage);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(second!.id);
    expect(listSavedTripPlans(storage)).toHaveLength(1);

    const html = renderWithRouter(
      createElement(SavedTripPlansSection, {
        plans: remaining,
        onDeletePlan: vi.fn(),
      }),
    );

    expect(html).toContain("1 kế hoạch");
    expect(html).not.toContain("Phú Quốc 3 ngày");
    expect(html).toContain("Khởi hành từ DAD");
    expect(html).toContain("15.000.000₫");
  });

  it("safely ignores corrupted storage data without crashing SavedDealsPage", () => {
    const storage = createMemoryStorage();
    storage.setItem(SAVED_TRIP_PLANS_STORAGE_KEY, "{broken-json");
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderWithRouter(createElement(SavedDealsPage));

    expect(html).toContain('data-testid="saved-trip-plans-section"');
    expect(html).toContain("0 kế hoạch");
  });
});
