import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCALE,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  formatFreshnessLabel,
  getDictionary,
  getNextLocale,
  isSupportedLocale,
  normalizeLocale,
  persistLocale,
  readStoredLocale,
  syncDocumentLang,
  type StorageLike,
} from "./i18n";

function collectLeafEntries(
  obj: Record<string, unknown>,
  prefix = "",
): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") {
      entries.push([path, value]);
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      entries.push(...collectLeafEntries(value as Record<string, unknown>, path));
    }
  }
  return entries;
}

function makeMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

describe("i18n domain module", () => {
  it("defaults to Vietnamese and supports only vi and en", () => {
    expect(DEFAULT_LOCALE).toBe("vi");
    expect(SUPPORTED_LOCALES).toEqual(["vi", "en"]);
    expect(isSupportedLocale("vi")).toBe(true);
    expect(isSupportedLocale("en")).toBe(true);
    expect(isSupportedLocale("fr")).toBe(false);
    expect(isSupportedLocale(null)).toBe(false);
  });

  it("maintains strict key parity and non-empty strings across vi and en dictionaries", () => {
    const viEntries = collectLeafEntries(
      LOCALE_DICTIONARIES.vi as unknown as Record<string, unknown>,
    );
    const enEntries = collectLeafEntries(
      LOCALE_DICTIONARIES.en as unknown as Record<string, unknown>,
    );

    const viKeys = viEntries.map(([k]) => k).sort();
    const enKeys = enEntries.map(([k]) => k).sort();

    expect(viKeys).toEqual(enKeys);
    expect(viKeys.length).toBeGreaterThan(20);

    for (const [key, value] of [...viEntries, ...enEntries]) {
      expect(value.trim().length, `empty translation for ${key}`).toBeGreaterThan(0);
    }
  });

  it("normalizes locale variants and falls back safely for unsupported inputs", () => {
    expect(normalizeLocale("vi")).toBe("vi");
    expect(normalizeLocale("vi-VN")).toBe("vi");
    expect(normalizeLocale("en")).toBe("en");
    expect(normalizeLocale("en-US")).toBe("en");
    expect(normalizeLocale(" EN-GB ")).toBe("en");

    expect(normalizeLocale("fr")).toBe("vi");
    expect(normalizeLocale("")).toBe("vi");
    expect(normalizeLocale(undefined)).toBe("vi");
    expect(normalizeLocale(null)).toBe("vi");
    expect(normalizeLocale(42)).toBe("vi");
    expect(normalizeLocale("ja", "en")).toBe("en");
  });

  it("returns the matching dictionary or falls back to vi", () => {
    expect(getDictionary("vi")).toBe(LOCALE_DICTIONARIES.vi);
    expect(getDictionary("en")).toBe(LOCALE_DICTIONARIES.en);
    expect(getDictionary("en-US")).toBe(LOCALE_DICTIONARIES.en);
    expect(getDictionary("unknown")).toBe(LOCALE_DICTIONARIES.vi);
  });

  it("toggles between vi and en via getNextLocale", () => {
    expect(getNextLocale("vi")).toBe("en");
    expect(getNextLocale("en")).toBe("vi");
    expect(getNextLocale("unknown")).toBe("en");
  });

  it("reads and persists locale in storage with graceful fallback", () => {
    expect(readStoredLocale(undefined)).toBe("vi");

    const storage = makeMemoryStorage();
    expect(readStoredLocale(storage)).toBe("vi");

    expect(persistLocale("en", storage)).toBe("en");
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(readStoredLocale(storage)).toBe("en");

    const corrupted = makeMemoryStorage({ [LOCALE_STORAGE_KEY]: "de-DE" });
    expect(readStoredLocale(corrupted)).toBe("vi");

    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(readStoredLocale(throwingStorage)).toBe("vi");
    expect(persistLocale("en", throwingStorage)).toBe("en");
  });

  it("syncs documentElement.lang safely", () => {
    const fakeDoc = { documentElement: { lang: "vi" } };
    expect(syncDocumentLang("en", fakeDoc)).toBe("en");
    expect(fakeDoc.documentElement.lang).toBe("en");

    expect(syncDocumentLang("unknown", fakeDoc)).toBe("vi");
    expect(fakeDoc.documentElement.lang).toBe("vi");

    expect(syncDocumentLang("en", undefined)).toBe("en");
  });

  it("formats freshness labels in both vi and en", () => {
    expect(formatFreshnessLabel(Number.NaN, "vi")).toBe("Cập nhật gần đây");
    expect(formatFreshnessLabel(25, "vi")).toBe("Cập nhật dưới 1 giờ trước");
    expect(formatFreshnessLabel(180, "vi")).toBe("Cập nhật 3 giờ trước");

    expect(formatFreshnessLabel(Number.NaN, "en")).toBe("Updated recently");
    expect(formatFreshnessLabel(25, "en")).toBe("Updated under 1 hour ago");
    expect(formatFreshnessLabel(180, "en")).toBe("Updated 3 hours ago");
  });
});
