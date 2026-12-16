import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  FAVORITE_REGION_OPTIONS,
  HOME_AIRPORT_OPTIONS,
  MAX_STOPS_OPTIONS,
  persistUserPreferences,
  PreferencesPanel,
  toggleFavoriteRegion,
} from "../components/PreferencesPanel";
import { defaultPreferences, getUserPreferences, saveUserPreferences } from "./preferences";

function createMockStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
    key: () => null,
    get length() {
      return values.size;
    },
  };
}

describe("PreferencesPanel", () => {
  it("exposes HAN, SGN, DAD, and HPH home airport options", () => {
    expect(HOME_AIRPORT_OPTIONS.map((opt) => opt.code)).toEqual(["HAN", "SGN", "DAD", "HPH"]);
    expect(MAX_STOPS_OPTIONS.map((opt) => opt.value)).toEqual([0, 1, 2]);
    expect(FAVORITE_REGION_OPTIONS.some((opt) => opt.id === "asia")).toBe(true);
  });

  it("normalizes and saves preferences locally for guest users without calling remote sync", async () => {
    const store = createMockStorage();
    const saveRemote = vi.fn(async () => true);

    const result = await persistUserPreferences(
      {
        homeAirport: " sgn ",
        budget: 22_000_000,
        maxStops: 0,
        favoriteRegions: ["asia", "europe"],
        allowSelfTransfer: true,
      },
      false,
      {
        storage: store,
        saveRemote,
      },
    );

    expect(saveRemote).not.toHaveBeenCalled();
    expect(result.remoteSaved).toBe(false);
    expect(result.preferences).toEqual({
      ...defaultPreferences,
      homeAirport: "SGN",
      budget: 22_000_000,
      maxStops: 0,
      favoriteRegions: ["asia", "europe"],
      allowSelfTransfer: true,
    });
    expect(getUserPreferences(store)).toEqual(result.preferences);
  });

  it("normalizes invalid draft fields to safe defaults and preserves existing unrelated preferences", async () => {
    const store = createMockStorage();
    saveUserPreferences(
      {
        cabinClass: "BUSINESS",
        preferredAirlines: ["VN"],
      },
      store,
    );

    const result = await persistUserPreferences(
      {
        homeAirport: "   ",
        budget: -100,
        maxStops: -2,
        favoriteRegions: [],
        allowSelfTransfer: false,
      },
      false,
      { storage: store },
    );

    expect(result.preferences).toEqual({
      ...defaultPreferences,
      homeAirport: "HAN",
      budget: 15_000_000,
      maxStops: 1,
      favoriteRegions: ["asia"],
      allowSelfTransfer: false,
      cabinClass: "BUSINESS",
      preferredAirlines: ["VN"],
    });
  });

  it("calls saveRemoteUserPreferences with normalized preferences when authenticated", async () => {
    const store = createMockStorage();
    const saveRemote = vi.fn(async () => true);

    const result = await persistUserPreferences(
      {
        homeAirport: "hph",
        budget: 18_500_000,
        maxStops: 2,
        favoriteRegions: ["domestic", "asia"],
        allowSelfTransfer: true,
      },
      true,
      {
        storage: store,
        saveRemote,
      },
    );

    expect(saveRemote).toHaveBeenCalledTimes(1);
    expect(saveRemote).toHaveBeenCalledWith(result.preferences);
    expect(result.remoteSaved).toBe(true);
    expect(result.preferences.homeAirport).toBe("HPH");
    expect(getUserPreferences(store)).toEqual(result.preferences);
  });

  it("reports remoteSaved=false when remote sync fails while keeping local save intact", async () => {
    const store = createMockStorage();
    const saveRemote = vi.fn(async () => false);

    const result = await persistUserPreferences(
      {
        homeAirport: "dad",
        budget: 12_000_000,
        maxStops: 1,
        favoriteRegions: ["asia"],
        allowSelfTransfer: false,
      },
      true,
      {
        storage: store,
        saveRemote,
      },
    );

    expect(saveRemote).toHaveBeenCalledTimes(1);
    expect(result.remoteSaved).toBe(false);
    expect(getUserPreferences(store).homeAirport).toBe("DAD");
  });

  it("toggles favorite regions immutably", () => {
    const added = toggleFavoriteRegion(["asia"], "europe");
    expect(added).toEqual(["asia", "europe"]);
    const removed = toggleFavoriteRegion(added, "asia");
    expect(removed).toEqual(["europe"]);
  });

  it("renders controls for guest and signed-in users", () => {
    const guestHtml = renderToStaticMarkup(createElement(PreferencesPanel, { signedIn: false }));
    expect(guestHtml).toContain("HAN");
    expect(guestHtml).toContain("SGN");
    expect(guestHtml).toContain("DAD");
    expect(guestHtml).toContain("HPH");
    expect(guestHtml).toContain("Ngân sách tối đa");
    expect(guestHtml).toContain("Số điểm dừng tối đa");
    expect(guestHtml).toContain("Khu vực yêu thích");
    expect(guestHtml).toContain("Self-transfer");

    const signedInHtml = renderToStaticMarkup(createElement(PreferencesPanel, { signedIn: true }));
    expect(signedInHtml).toContain("đồng bộ vào tài khoản");
  });
});
