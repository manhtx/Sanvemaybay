import { describe, expect, it } from "vitest";
import { matchPromotions } from "./promotionMatching";
import {
  PROMOTION_CATALOG,
  RawPromotionCatalogEntry,
  getActivePromotions,
  isSourceCitedPromotion,
  normalizePromotionCatalog,
} from "./promotionCatalog";

const validEntry: RawPromotionCatalogEntry = {
  id: "promo_vn_han_sgn",
  provider: "Vietnam Airlines",
  code: "  VN2026  ",
  originCodes: ["han", "sgn"],
  destinationCodes: ["bkk"],
  airlineCodes: ["vn"],
  validFrom: "2026-12-01T00:00:00Z",
  validUntil: "2026-12-31T23:59:59Z",
  departureFrom: "2026-12-05",
  departureUntil: "2027-03-31",
  kind: "percent",
  amount: 10,
  maxDiscount: 500_000,
  minimumFare: 2_000_000,
  conditions: ["  Áp dụng cho vé phổ thông  ", "Thanh toán trực tuyến"],
  sourceUrl: "https://www.vietnamairlines.com/vn/vi/plan-book/promotions",
  sourceLabel: "Vietnam Airlines Official",
};

const sampleDeal = {
  fromCode: "HAN",
  toCode: "BKK",
  airlineCode: "VN",
  departDate: "2026-12-20",
  price: 3_500_000,
};

describe("Promotion Catalog Normalization & Source Citation", () => {
  it("normalizes valid source-cited entries with explicit validFrom, validUntil, minimumFare, and conditions", () => {
    const catalog = normalizePromotionCatalog([validEntry]);

    expect(catalog).toHaveLength(1);
    const promo = catalog[0];
    expect(promo.id).toBe("promo_vn_han_sgn");
    expect(promo.code).toBe("VN2026");
    expect(promo.originCodes).toEqual(["HAN", "SGN"]);
    expect(promo.destinationCodes).toEqual(["BKK"]);
    expect(promo.airlineCodes).toEqual(["VN"]);
    expect(promo.validFrom).toBe("2026-12-01T00:00:00Z");
    expect(promo.validUntil).toBe("2026-12-31T23:59:59Z");
    expect(promo.minimumFare).toBe(2_000_000);
    expect(promo.conditions).toEqual(["Áp dụng cho vé phổ thông", "Thanh toán trực tuyến"]);
    expect(promo.sourceUrl).toBe("https://www.vietnamairlines.com/vn/vi/plan-book/promotions");
    expect(promo.sourceLabel).toBe("Vietnam Airlines Official");
    expect(isSourceCitedPromotion(promo)).toBe(true);
  });

  it("rejects entries with missing, non-HTTPS, or invalid sourceUrl", () => {
    const catalog = normalizePromotionCatalog([
      { ...validEntry, id: "no_url", sourceUrl: undefined },
      { ...validEntry, id: "http_url", sourceUrl: "http://example.com/promo" },
      { ...validEntry, id: "bad_url", sourceUrl: "not-a-url" },
    ]);

    expect(catalog).toEqual([]);
  });

  it("rejects entries with missing, negative, or non-finite minimumFare", () => {
    const catalog = normalizePromotionCatalog([
      { ...validEntry, id: "missing_min", minimumFare: undefined },
      { ...validEntry, id: "null_min", minimumFare: null },
      { ...validEntry, id: "neg_min", minimumFare: -100_000 },
      { ...validEntry, id: "nan_min", minimumFare: Number.NaN },
    ]);

    expect(catalog).toEqual([]);
  });

  it("rejects entries with empty conditions or invalid validity windows", () => {
    const catalog = normalizePromotionCatalog([
      { ...validEntry, id: "empty_cond", conditions: ["   "] },
      { ...validEntry, id: "inverted_valid", validFrom: "2026-12-31T00:00:00Z", validUntil: "2026-12-01T00:00:00Z" },
      { ...validEntry, id: "bad_valid", validFrom: "not-a-date" },
      { ...validEntry, id: "inverted_dep", departureFrom: "2027-02-01", departureUntil: "2027-01-01" },
    ]);

    expect(catalog).toEqual([]);
  });

  it("rejects invalid discount amounts and deduplicates by id", () => {
    const catalog = normalizePromotionCatalog([
      { ...validEntry, id: "zero_amt", amount: 0 },
      { ...validEntry, id: "over_pct", kind: "percent", amount: 120 },
      validEntry,
      { ...validEntry, amount: 5 },
    ]);

    expect(catalog).toHaveLength(1);
    expect(catalog[0].amount).toBe(10);
  });

  it("integrates seamlessly with matchPromotions and enforces minimumFare and validity windows", () => {
    const catalog = normalizePromotionCatalog([validEntry]);
    const activeNow = new Date("2026-12-15T12:00:00Z");
    const expiredNow = new Date("2027-01-05T12:00:00Z");

    const matches = matchPromotions(sampleDeal, catalog, activeNow);
    expect(matches).toHaveLength(1);
    expect(matches[0].estimatedSaving).toBe(350_000);
    expect(isSourceCitedPromotion(matches[0].promotion)).toBe(true);

    // Below minimumFare (2,000,000)
    expect(matchPromotions({ ...sampleDeal, price: 1_500_000 }, catalog, activeNow)).toEqual([]);

    // Expired
    expect(matchPromotions(sampleDeal, catalog, expiredNow)).toEqual([]);
    expect(getActivePromotions(catalog, activeNow)).toHaveLength(1);
    expect(getActivePromotions(catalog, expiredNow)).toEqual([]);
  });

  it("exports PROMOTION_CATALOG with every entry satisfying source-cited invariants", () => {
    for (const promo of PROMOTION_CATALOG) {
      expect(isSourceCitedPromotion(promo)).toBe(true);
      expect(Number.isFinite(Date.parse(promo.validFrom))).toBe(true);
      expect(Number.isFinite(Date.parse(promo.validUntil))).toBe(true);
      expect(Date.parse(promo.validFrom)).toBeLessThanOrEqual(Date.parse(promo.validUntil));
      expect(promo.minimumFare).toBeGreaterThanOrEqual(0);
      expect(promo.conditions.length).toBeGreaterThan(0);
    }

    expect(() => matchPromotions(sampleDeal, PROMOTION_CATALOG)).not.toThrow();
  });
});
