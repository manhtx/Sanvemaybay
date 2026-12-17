import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  TRIP_PLAN_ASSUMPTION_DISCLAIMER,
  TRIP_PLAN_NON_LIVE_DISCLAIMER,
  formatTripPlanJson,
  formatTripPlanText,
} from "../domain/tripPlanShare";
import { saveTripPlan, type SavedTripPlan } from "../lib/savedTripPlans";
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

describe("SavedDealsPage SavedTripPlansSection share and export actions", () => {
  it("renders accessible copy, Markdown download, and JSON download buttons for each saved trip plan", () => {
    const plans: SavedTripPlan[] = [
      {
        id: "HAN-12000000-4-2",
        origin: "HAN",
        budget: 12_000_000,
        days: 4,
        travelers: 2,
        name: "Đà Nẵng cuối tuần",
        savedAt: "2026-12-16T08:30:00.000Z",
      },
      {
        id: "SGN-18000000-5-1",
        origin: "SGN",
        budget: 18_000_000,
        days: 5,
        travelers: 1,
        savedAt: "2026-12-16T09:00:00.000Z",
      },
    ];

    const html = renderWithRouter(
      createElement(SavedTripPlansSection, {
        plans,
        onDeletePlan: vi.fn(),
        preferredCurrency: "USD",
      }),
    );

    expect(html).toContain('aria-label="Sao chép tóm tắt kế hoạch Đà Nẵng cuối tuần"');
    expect(html).toContain(
      'aria-label="Tải xuống tóm tắt văn bản kế hoạch Đà Nẵng cuối tuần"',
    );
    expect(html).toContain('aria-label="Tải xuống JSON kế hoạch Đà Nẵng cuối tuần"');

    expect(html).toContain('aria-label="Sao chép tóm tắt kế hoạch SGN"');
    expect(html).toContain('aria-label="Tải xuống tóm tắt văn bản kế hoạch SGN"');
    expect(html).toContain('aria-label="Tải xuống JSON kế hoạch SGN"');

    expect(html).toContain("Sao chép");
    expect(html).toContain("Tải .md");
    expect(html).toContain("Tải JSON");
    expect(html).toContain("non-live");
  });

  it("wires SavedDealsPage persisted trip plans with copy/download actions and valid non-live summaries", () => {
    const storage = createMemoryStorage();
    const saved = saveTripPlan(
      {
        origin: "DAD",
        budget: 15_000_000,
        days: 3,
        travelers: 2,
        name: "Huế 3 ngày",
      },
      storage,
    );
    expect(saved).not.toBeNull();

    vi.stubGlobal("window", { localStorage: storage });

    const html = renderWithRouter(createElement(SavedDealsPage));
    expect(html).toContain('aria-label="Sao chép tóm tắt kế hoạch Huế 3 ngày"');
    expect(html).toContain(
      'aria-label="Tải xuống tóm tắt văn bản kế hoạch Huế 3 ngày"',
    );
    expect(html).toContain('aria-label="Tải xuống JSON kế hoạch Huế 3 ngày"');

    const textExport = formatTripPlanText(saved!);
    const jsonExport = JSON.parse(formatTripPlanJson(saved!)) as {
      isLiveQuote: boolean;
      disclaimers: { nonLive: string; assumptions: string };
    };

    expect(textExport).toContain("Huế 3 ngày");
    expect(textExport).toContain(TRIP_PLAN_NON_LIVE_DISCLAIMER);
    expect(textExport).toContain(TRIP_PLAN_ASSUMPTION_DISCLAIMER);
    expect(jsonExport.isLiveQuote).toBe(false);
    expect(jsonExport.disclaimers.nonLive).toBe(TRIP_PLAN_NON_LIVE_DISCLAIMER);
    expect(jsonExport.disclaimers.assumptions).toBe(TRIP_PLAN_ASSUMPTION_DISCLAIMER);
  });

  it("does not render copy/download actions when no trip plans are saved", () => {
    const html = renderWithRouter(
      createElement(SavedTripPlansSection, {
        plans: [],
        onDeletePlan: vi.fn(),
      }),
    );

    expect(html).not.toContain("Tải .md");
    expect(html).not.toContain("Tải JSON");
    expect(html).not.toContain("Sao chép tóm tắt kế hoạch");
  });
});
