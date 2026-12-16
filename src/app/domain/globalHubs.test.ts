import { describe, expect, it } from "vitest";
import { DEFAULT_ORIGIN_HUBS } from "../data/origins";
import { CURRENCY_CONFIG } from "./currency";
import { REGIONAL_ORIGIN_HUBS } from "./regionalHubs";
import {
  convertVndToGlobalHubCurrency,
  filterGlobalHubs,
  getGlobalHubByCode,
  GLOBAL_HUB_CURRENCY_CONFIG,
  GLOBAL_HUB_REFERENCE_RATE_AS_OF,
  GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
  GLOBAL_HUBS,
  isGlobalHub,
  isGlobalHubCurrency,
  isGlobalHubRegion,
} from "./globalHubs";

describe("globalHubs", () => {
  it("defines the 9 long-haul global hubs across Middle East, Europe, Oceania, and North America", () => {
    expect(GLOBAL_HUBS.map((hub) => hub.code)).toEqual([
      "DXB",
      "DOH",
      "LHR",
      "CDG",
      "FRA",
      "SYD",
      "MEL",
      "LAX",
      "SFO",
    ]);

    const domesticCodes = new Set(DEFAULT_ORIGIN_HUBS.map((hub) => hub.code));
    const regionalCodes = new Set(REGIONAL_ORIGIN_HUBS.map((hub) => hub.code));

    for (const hub of GLOBAL_HUBS) {
      expect(domesticCodes.has(hub.code)).toBe(false);
      expect(regionalCodes.has(hub.code)).toBe(false);
      expect(hub.isLongHaul).toBe(true);
      expect(isGlobalHubRegion(hub.region)).toBe(true);
      expect(isGlobalHubCurrency(hub.currency)).toBe(true);
      expect(isGlobalHub(hub.code)).toBe(true);
    }

    expect(GLOBAL_HUB_REFERENCE_RATE_AS_OF).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER).toContain(
      GLOBAL_HUB_REFERENCE_RATE_AS_OF,
    );
    expect(GLOBAL_HUB_CURRENCY_CONFIG.USD.vndPerUnit).toBe(
      CURRENCY_CONFIG.USD.vndPerUnit,
    );
  });

  it("resolves global hubs by code deterministically and returns defensive copies", () => {
    const lhr = getGlobalHubByCode(" lhr ");
    expect(lhr).toEqual({
      code: "LHR",
      name: "London (Heathrow)",
      country: "Vương quốc Anh",
      region: "europe",
      currency: "GBP",
      isLongHaul: true,
    });

    if (lhr) {
      lhr.name = "Mutated";
    }
    expect(getGlobalHubByCode("LHR")?.name).toBe("London (Heathrow)");

    expect(getGlobalHubByCode("dxb")?.currency).toBe("AED");
    expect(getGlobalHubByCode("doh")?.currency).toBe("QAR");
    expect(getGlobalHubByCode("syd")?.currency).toBe("AUD");
    expect(getGlobalHubByCode("lax")?.currency).toBe("USD");

    expect(getGlobalHubByCode("HAN")).toBeNull();
    expect(getGlobalHubByCode("SIN")).toBeNull();
    expect(getGlobalHubByCode("ZZZ")).toBeNull();
    expect(getGlobalHubByCode("")).toBeNull();
    expect(getGlobalHubByCode(null)).toBeNull();
    expect(getGlobalHubByCode(undefined)).toBeNull();
  });

  it("filters global hubs deterministically by region, currency, and search query", () => {
    expect(filterGlobalHubs().map((h) => h.code)).toEqual([
      "DXB",
      "DOH",
      "LHR",
      "CDG",
      "FRA",
      "SYD",
      "MEL",
      "LAX",
      "SFO",
    ]);

    expect(
      filterGlobalHubs({ region: "middle-east" }).map((h) => h.code),
    ).toEqual(["DXB", "DOH"]);
    expect(filterGlobalHubs({ region: "europe" }).map((h) => h.code)).toEqual([
      "LHR",
      "CDG",
      "FRA",
    ]);
    expect(filterGlobalHubs({ region: "oceania" }).map((h) => h.code)).toEqual([
      "SYD",
      "MEL",
    ]);
    expect(
      filterGlobalHubs({ region: "north-america" }).map((h) => h.code),
    ).toEqual(["LAX", "SFO"]);

    expect(filterGlobalHubs({ currency: "eur" }).map((h) => h.code)).toEqual([
      "CDG",
      "FRA",
    ]);
    expect(filterGlobalHubs({ currency: "aud" }).map((h) => h.code)).toEqual([
      "SYD",
      "MEL",
    ]);
    expect(filterGlobalHubs({ query: "paris" }).map((h) => h.code)).toEqual([
      "CDG",
    ]);
    expect(
      filterGlobalHubs({ region: "north-america", query: "san" }).map(
        (h) => h.code,
      ),
    ).toEqual(["SFO"]);

    expect(filterGlobalHubs({ currency: "VND" })).toEqual([]);
    expect(filterGlobalHubs({ region: "antarctica" })).toEqual([]);

    const filtered = filterGlobalHubs({ region: "oceania" });
    filtered[0].name = "Mutated";
    expect(getGlobalHubByCode("SYD")?.name).toBe("Sydney");
  });

  it("converts positive VND fares to each global hub currency with explicit reference metadata", () => {
    const dxb = convertVndToGlobalHubCurrency(6_915_000, " dxb ");
    expect(dxb).toEqual({
      hubCode: "DXB",
      hubName: "Dubai",
      region: "middle-east",
      sourceCurrency: "VND",
      sourceAmountVnd: 6_915_000,
      currency: "AED",
      amount: 1000,
      formatted: "AED 1,000.00",
      rateVndPerUnit: GLOBAL_HUB_CURRENCY_CONFIG.AED.vndPerUnit,
      rateAsOf: GLOBAL_HUB_REFERENCE_RATE_AS_OF,
      disclaimer: GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
      isReferenceConversion: true,
    });

    const doh = convertVndToGlobalHubCurrency(6_978_000, "DOH");
    expect(doh?.amount).toBe(1000);
    expect(doh?.formatted).toBe("QAR 1,000.00");
    expect(doh?.rateAsOf).toBe(GLOBAL_HUB_REFERENCE_RATE_AS_OF);
    expect(doh?.disclaimer).toBe(GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER);

    const lhr = convertVndToGlobalHubCurrency(32_200_000, "LHR");
    expect(lhr?.amount).toBe(1000);
    expect(lhr?.formatted).toBe("£1,000.00");

    const cdg = convertVndToGlobalHubCurrency(26_800_000, "CDG");
    expect(cdg?.amount).toBe(1000);
    expect(cdg?.formatted).toBe("€1,000.00");

    const syd = convertVndToGlobalHubCurrency(16_200_000, "SYD");
    expect(syd?.amount).toBe(1000);
    expect(syd?.formatted).toBe("A$1,000.00");

    const lax = convertVndToGlobalHubCurrency(25_400_000, "LAX");
    expect(lax?.amount).toBe(1000);
    expect(lax?.formatted).toBe("$1,000.00");
    expect(lax?.rateVndPerUnit).toBe(CURRENCY_CONFIG.USD.vndPerUnit);
  });

  it("returns null deterministically for unknown hubs and non-positive or non-finite VND amounts", () => {
    expect(convertVndToGlobalHubCurrency(10_000_000, "ZZZ")).toBeNull();
    expect(convertVndToGlobalHubCurrency(10_000_000, "HAN")).toBeNull();
    expect(convertVndToGlobalHubCurrency(10_000_000, "SIN")).toBeNull();
    expect(convertVndToGlobalHubCurrency(10_000_000, "")).toBeNull();
    expect(convertVndToGlobalHubCurrency(10_000_000, null)).toBeNull();
    expect(convertVndToGlobalHubCurrency(10_000_000, undefined)).toBeNull();

    const invalidAmounts = [
      0,
      -1,
      -25_400_000,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];
    for (const badAmount of invalidAmounts) {
      expect(convertVndToGlobalHubCurrency(badAmount, "LHR")).toBeNull();
    }
  });
});
