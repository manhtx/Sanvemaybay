import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WatchModalProps } from "../components/WatchModal";
import { DEFAULT_ORIGIN_HUBS, formatOriginLabel, mergeOriginOptions } from "../data/origins";
import { saveUserPreferences } from "../lib/preferences";
import { SearchPage } from "./SearchPage";
import { WatchPage } from "./WatchPage";

vi.mock("../components/WatchModal", () => ({
  WatchModal: (props: WatchModalProps) =>
    createElement("div", {
      "data-testid": "watch-modal-mock",
      "data-initial-origin": props.initialOrigin,
      "data-initial-destination": props.initialDestination,
    }),
}));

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

function renderPage(element: ReturnType<typeof createElement>, initialEntry: string): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [initialEntry] }, element),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Origin hub parity across SearchPage and WatchPage", () => {
  it("renders all DEFAULT_ORIGIN_HUBS (HAN, SGN, DAD, HPH) in SearchPage departure selector", () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderPage(createElement(SearchPage), "/search");

    for (const hub of DEFAULT_ORIGIN_HUBS) {
      expect(html).toContain(`value="${hub.code}"`);
      expect(html).toContain(formatOriginLabel(hub));
    }
    expect(html).toContain("Hải Phòng (HPH)");
  });

  it("merges tracked-route and regional origins without duplicating default hubs", () => {
    const merged = mergeOriginOptions([
      { originCode: "han", originName: "Hanoi Duplicate" },
      { originCode: "HPH", originName: "Hai Phong Duplicate" },
      { originCode: "SIN", originName: "Singapore" },
      { originCode: "cxr", originName: "Nha Trang" },
    ]);

    expect(merged.map((o) => o.code)).toEqual(["HAN", "SGN", "DAD", "HPH", "SIN", "CXR"]);
    expect(merged.find((o) => o.code === "HAN")?.name).toBe("Hà Nội");
    expect(merged.find((o) => o.code === "HPH")?.name).toBe("Hải Phòng");
  });

  it("initializes WatchPage WatchModal initialOrigin from getUserPreferences().homeAirport", () => {
    const storage = createMemoryStorage();
    saveUserPreferences({ homeAirport: "HPH" }, storage);
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderPage(createElement(WatchPage), "/watch");

    expect(html).toContain('data-testid="watch-modal-mock"');
    expect(html).toContain('data-initial-origin="HPH"');
  });

  it("falls back WatchPage WatchModal initialOrigin to HAN when homeAirport is unset", () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("window", { localStorage: storage });

    const html = renderPage(createElement(WatchPage), "/watch");

    expect(html).toContain('data-testid="watch-modal-mock"');
    expect(html).toContain('data-initial-origin="HAN"');
  });
});
