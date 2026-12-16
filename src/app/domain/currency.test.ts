import { describe, expect, it } from "vitest";
import {
  CURRENCY_CONFIG,
  CURRENCY_OPTIONS,
  DEFAULT_CURRENCY,
  REFERENCE_RATE_AS_OF,
  REFERENCE_RATE_DISCLAIMER,
  SUPPORTED_CURRENCIES,
  convertFromVnd,
  formatCurrencyAmount,
  isSupportedCurrency,
  normalizeCurrency,
} from "./currency";

describe("currency domain module", () => {
  it("supports VND, USD, SGD, THB, JPY, and KRW with explicit reference metadata", () => {
    expect(DEFAULT_CURRENCY).toBe("VND");
    expect(SUPPORTED_CURRENCIES).toEqual(["VND", "USD", "SGD", "THB", "JPY", "KRW"]);
    expect(CURRENCY_OPTIONS).toHaveLength(6);
    expect(REFERENCE_RATE_AS_OF).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(REFERENCE_RATE_DISCLAIMER).toContain(REFERENCE_RATE_AS_OF);
  });

  it("converts and formats positive finite VND fares deterministically across all supported currencies", () => {
    const fareVnd = 2_540_000;

    const vnd = convertFromVnd(fareVnd, "VND");
    expect(vnd.amount).toBe(2_540_000);
    expect(vnd.formatted).toBe("2.540.000₫");
    expect(vnd.isReferenceConversion).toBe(false);
    expect(vnd.rateVndPerUnit).toBe(1);
    expect(vnd.rateAsOf).toBe(REFERENCE_RATE_AS_OF);
    expect(vnd.disclaimer).toBe(REFERENCE_RATE_DISCLAIMER);

    const usd = convertFromVnd(fareVnd, "USD");
    expect(usd.amount).toBe(100);
    expect(usd.formatted).toBe("$100.00");
    expect(usd.isReferenceConversion).toBe(true);
    expect(usd.rateVndPerUnit).toBe(CURRENCY_CONFIG.USD.vndPerUnit);

    const sgd = convertFromVnd(1_890_000, "SGD");
    expect(sgd.amount).toBe(100);
    expect(sgd.formatted).toBe("S$100.00");
    expect(sgd.isReferenceConversion).toBe(true);

    const thb = convertFromVnd(730_000, "THB");
    expect(thb.amount).toBe(1000);
    expect(thb.formatted).toBe("฿1,000.00");
    expect(thb.isReferenceConversion).toBe(true);

    const jpy = convertFromVnd(1_650_000, "JPY");
    expect(jpy.amount).toBe(10_000);
    expect(jpy.formatted).toBe("¥10,000");
    expect(jpy.isReferenceConversion).toBe(true);

    const krw = convertFromVnd(1_800_000, "KRW");
    expect(krw.amount).toBe(100_000);
    expect(krw.formatted).toBe("₩100,000");
    expect(krw.isReferenceConversion).toBe(true);
  });

  it("rejects non-finite, zero, or negative amounts", () => {
    const invalidFares = [0, -1, -500_000, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

    for (const bad of invalidFares) {
      expect(() => convertFromVnd(bad, "USD")).toThrow();
    }

    const negativeOrNonFinite = [-1, -500_000, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (const bad of negativeOrNonFinite) {
      expect(() => formatCurrencyAmount(bad, "VND")).toThrow();
    }
  });

  it("rejects unsupported currency codes in conversion and formatting", () => {
    expect(() => convertFromVnd(1_000_000, "EUR" as "USD")).toThrow();
    expect(() => formatCurrencyAmount(100, "EUR" as "USD")).toThrow();
  });

  it("normalizes and validates supported currency codes safely", () => {
    expect(isSupportedCurrency("USD")).toBe(true);
    expect(isSupportedCurrency("EUR")).toBe(false);
    expect(normalizeCurrency("  jpy ")).toBe("JPY");
    expect(normalizeCurrency("eur")).toBe("VND");
    expect(normalizeCurrency(null, "SGD")).toBe("SGD");
  });
});
