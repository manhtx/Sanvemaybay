import { describe, expect, it } from "vitest";
import { DEFAULT_ORIGIN_HUBS } from "../data/origins";
import { isSupportedCurrency } from "./currency";
import {
  buildExploreOriginOptions,
  filterRegionalHubs,
  getRegionalHubByCode,
  isRegionalHub,
  isVietnamDomesticHub,
  REGIONAL_ORIGIN_HUBS,
  resolveHubCurrency,
} from "./regionalHubs";

describe("regionalHubs", () => {
  it("defines Asia-Pacific origin hubs beyond Vietnam's four domestic hubs without altering DEFAULT_ORIGIN_HUBS", () => {
    expect(DEFAULT_ORIGIN_HUBS.map((hub) => hub.code)).toEqual([
      "HAN",
      "SGN",
      "DAD",
      "HPH",
    ]);

    const domesticCodes = new Set(DEFAULT_ORIGIN_HUBS.map((hub) => hub.code));
    expect(REGIONAL_ORIGIN_HUBS.length).toBeGreaterThanOrEqual(6);

    for (const hub of REGIONAL_ORIGIN_HUBS) {
      expect(domesticCodes.has(hub.code)).toBe(false);
      expect(isSupportedCurrency(hub.currency)).toBe(true);
      expect(hub.currency).not.toBe("VND");
      expect(isVietnamDomesticHub(hub.code)).toBe(false);
      expect(isRegionalHub(hub.code)).toBe(true);
    }
  });

  it("resolves regional hubs and canonical currencies deterministically", () => {
    expect(resolveHubCurrency("sin")).toBe("SGD");
    expect(resolveHubCurrency(" BKK ")).toBe("THB");
    expect(resolveHubCurrency("nrt")).toBe("JPY");
    expect(resolveHubCurrency("ICN")).toBe("KRW");

    expect(resolveHubCurrency("HAN")).toBe("VND");
    expect(resolveHubCurrency("HPH")).toBe("VND");
    expect(resolveHubCurrency("UNKNOWN")).toBe("VND");
    expect(resolveHubCurrency(null, "USD")).toBe("USD");
    expect(resolveHubCurrency("UNKNOWN", "SGD")).toBe("SGD");

    const sin = getRegionalHubByCode(" sin ");
    expect(sin).toEqual({
      code: "SIN",
      name: "Singapore",
      country: "Singapore",
      currency: "SGD",
      region: "southeast-asia",
    });

    if (sin) {
      sin.name = "Mutated";
    }
    expect(getRegionalHubByCode("SIN")?.name).toBe("Singapore");
    expect(getRegionalHubByCode("HAN")).toBeNull();
    expect(getRegionalHubByCode("ZZZ")).toBeNull();
    expect(getRegionalHubByCode(undefined)).toBeNull();
  });

  it("filters regional hubs deterministically by currency, region, and query", () => {
    const jpyHubs = filterRegionalHubs({ currency: "jpy" });
    expect(jpyHubs.map((h) => h.code)).toEqual(["NRT", "HND", "KIX"]);

    const seaHubs = filterRegionalHubs({ region: "southeast-asia" });
    expect(seaHubs.map((h) => h.code)).toEqual(["SIN", "BKK", "HKT"]);

    const koreaHubs = filterRegionalHubs({ query: "Hàn Quốc" });
    expect(koreaHubs.map((h) => h.code)).toEqual(["ICN", "PUS"]);

    const tokyoHubs = filterRegionalHubs({ region: "east-asia", query: "tokyo" });
    expect(tokyoHubs.map((h) => h.code)).toEqual(["NRT", "HND"]);

    expect(filterRegionalHubs({ currency: "EUR" })).toEqual([]);
  });

  it("builds deduplicated ExplorePage origin options with domestic hubs first", () => {
    const domestic = [
      { code: "HAN", label: "Hà Nội (HAN)" },
      { code: "HPH", label: "Hải Phòng (HPH)" },
      { code: "ALL", label: "Mọi sân bay xuất phát" },
    ];

    const options = buildExploreOriginOptions(domestic);
    expect(options.slice(0, 3)).toEqual([
      { code: "HAN", label: "Hà Nội (HAN)", currency: "VND", isRegional: false },
      { code: "HPH", label: "Hải Phòng (HPH)", currency: "VND", isRegional: false },
      { code: "ALL", label: "Mọi sân bay xuất phát", currency: "VND", isRegional: false },
    ]);

    const sinOption = options.find((opt) => opt.code === "SIN");
    expect(sinOption).toEqual({
      code: "SIN",
      label: "Singapore (SIN) · SGD",
      currency: "SGD",
      isRegional: true,
    });

    const jpyOnly = buildExploreOriginOptions(domestic, { currency: "JPY" });
    expect(jpyOnly.filter((opt) => opt.isRegional).map((opt) => opt.code)).toEqual([
      "NRT",
      "HND",
      "KIX",
    ]);
  });
});
