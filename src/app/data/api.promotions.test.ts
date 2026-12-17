import { describe, expect, it } from "vitest";
import { PROMOTION_CATALOG, type RawPromotionCatalogEntry } from "../domain/promotionCatalog";
import {
  mergeActivePromotions,
  normalizeFeedPromotions,
  parseFeedEnvelope,
} from "./api";

const FIXED_NOW = new Date("2026-12-17T08:00:00Z");

const VALID_ACTIVE_RAW_PROMO: RawPromotionCatalogEntry = {
  id: "feed-promo-vn-han-sgn",
  provider: "Vietnam Airlines",
  code: "VNAIR150",
  originCodes: ["han"],
  destinationCodes: ["sgn"],
  airlineCodes: ["vn"],
  validFrom: "2026-12-01T00:00:00Z",
  validUntil: "2026-12-31T23:59:59Z",
  kind: "fixed",
  amount: 150_000,
  minimumFare: 1_500_000,
  conditions: ["Áp dụng cho vé khứ hồi nội địa Vietnam Airlines."],
  sourceUrl: "https://www.vietnamairlines.com/vn/vi/promotions",
  sourceLabel: "Vietnam Airlines Official",
};

const EXPIRED_RAW_PROMO: RawPromotionCatalogEntry = {
  ...VALID_ACTIVE_RAW_PROMO,
  id: "feed-promo-expired",
  validFrom: "2026-10-01T00:00:00Z",
  validUntil: "2026-10-31T23:59:59Z",
};

const UNVERIFIED_RAW_PROMO: RawPromotionCatalogEntry = {
  ...VALID_ACTIVE_RAW_PROMO,
  id: "feed-promo-http-only",
  sourceUrl: "http://example.com/unverified",
};

describe("normalizeFeedPromotions", () => {
  it("returns an empty array without fabricating offers when feed promotions are absent or malformed", () => {
    expect(normalizeFeedPromotions(undefined, FIXED_NOW)).toEqual([]);
    expect(normalizeFeedPromotions(null, FIXED_NOW)).toEqual([]);
    expect(normalizeFeedPromotions({}, FIXED_NOW)).toEqual([]);
    expect(normalizeFeedPromotions("invalid", FIXED_NOW)).toEqual([]);
    expect(normalizeFeedPromotions([], FIXED_NOW)).toEqual([]);
    expect(normalizeFeedPromotions([null, undefined, 42, "bad", []], FIXED_NOW)).toEqual([]);
  });

  it("normalizes valid active source-cited promotions and filters out expired or unverified entries", () => {
    const result = normalizeFeedPromotions(
      [VALID_ACTIVE_RAW_PROMO, EXPIRED_RAW_PROMO, UNVERIFIED_RAW_PROMO, null],
      FIXED_NOW,
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: "feed-promo-vn-han-sgn",
      provider: "Vietnam Airlines",
      code: "VNAIR150",
      originCodes: ["HAN"],
      destinationCodes: ["SGN"],
      airlineCodes: ["VN"],
      amount: 150_000,
      minimumFare: 1_500_000,
      sourceUrl: "https://www.vietnamairlines.com/vn/vi/promotions",
      sourceLabel: "Vietnam Airlines Official",
    });
  });
});

describe("mergeActivePromotions", () => {
  it("fails closed to active PROMOTION_CATALOG entries when feed promotions are absent or empty", () => {
    expect(mergeActivePromotions(undefined, FIXED_NOW)).toEqual(PROMOTION_CATALOG);
    expect(mergeActivePromotions(null, FIXED_NOW)).toEqual(PROMOTION_CATALOG);
    expect(mergeActivePromotions([], FIXED_NOW)).toEqual(PROMOTION_CATALOG);
  });

  it("merges active feed-supplied promotions with PROMOTION_CATALOG and deduplicates by id", () => {
    const normalized = normalizeFeedPromotions([VALID_ACTIVE_RAW_PROMO], FIXED_NOW);
    const merged = mergeActivePromotions([...normalized, ...normalized], FIXED_NOW);

    expect(merged.map((promo) => promo.id)).toContain("feed-promo-vn-han-sgn");
    expect(merged.filter((promo) => promo.id === "feed-promo-vn-han-sgn")).toHaveLength(1);
  });
});

describe("parseFeedEnvelope promotions", () => {
  it("normalizes optional promotions from feed snapshot envelopes and returns [] when absent", () => {
    const withoutPromos = parseFeedEnvelope(
      {
        status: "healthy",
        deals: [],
        source: "feed_snapshot",
        message: "OK",
      },
      FIXED_NOW,
    );
    expect(withoutPromos?.promotions).toEqual([]);

    const withPromos = parseFeedEnvelope(
      {
        status: "healthy",
        deals: [],
        promotions: [VALID_ACTIVE_RAW_PROMO, EXPIRED_RAW_PROMO],
        source: "feed_snapshot",
        message: "OK",
      },
      FIXED_NOW,
    );
    expect(withPromos?.promotions).toHaveLength(1);
    expect(withPromos?.promotions?.[0]?.id).toBe("feed-promo-vn-han-sgn");
  });
});
