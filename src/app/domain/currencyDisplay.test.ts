import { describe, expect, it } from "vitest";
import {
  REFERENCE_RATE_AS_OF,
  REFERENCE_RATE_DISCLAIMER,
  type SupportedCurrency,
} from "./currency";
import {
  formatCanonicalVnd,
  formatCurrencyDisplay,
  formatOptionalCurrencyDisplay,
} from "./currencyDisplay";

describe("currencyDisplay domain helper", () => {
  it("formats canonical VND amounts safely including zero, negative, and non-finite inputs", () => {
    expect(formatCanonicalVnd(2_540_000)).toBe("2.540.000₫");
    expect(formatCanonicalVnd(0)).toBe("0₫");
    expect(formatCanonicalVnd(-150_000)).toBe("-150.000₫");
    expect(formatCanonicalVnd(Number.NaN)).toBe("0₫");
    expect(formatCanonicalVnd(Number.POSITIVE_INFINITY)).toBe("0₫");
    expect(formatCanonicalVnd(Number.NEGATIVE_INFINITY)).toBe("0₫");
  });

  it("omits reference conversion and disclaimer when preferredCurrency is VND", () => {
    const result = formatCurrencyDisplay(2_540_000, "VND");

    expect(result.vndFormatted).toBe("2.540.000₫");
    expect(result.currency).toBe("VND");
    expect(result.reference).toBeNull();
    expect(result.referenceText).toBeNull();
    expect(result.referenceTextWithDate).toBeNull();
    expect(result.disclaimer).toBeNull();
  });

  it("returns canonical VND alongside reference conversion and disclaimer for positive finite non-VND requests", () => {
    const usd = formatCurrencyDisplay(2_540_000, "USD");
    expect(usd.vndFormatted).toBe("2.540.000₫");
    expect(usd.currency).toBe("USD");
    expect(usd.reference).not.toBeNull();
    expect(usd.reference?.formatted).toBe("$100.00");
    expect(usd.referenceText).toBe("≈ $100.00 (tham chiếu)");
    expect(usd.referenceTextWithDate).toBe(
      `≈ $100.00 (tham chiếu · ${REFERENCE_RATE_AS_OF.slice(0, 10)})`,
    );
    expect(usd.disclaimer).toBe(REFERENCE_RATE_DISCLAIMER);

    const jpy = formatCurrencyDisplay(1_650_000, "JPY");
    expect(jpy.vndFormatted).toBe("1.650.000₫");
    expect(jpy.currency).toBe("JPY");
    expect(jpy.reference?.formatted).toBe("¥10,000");
    expect(jpy.referenceText).toBe("≈ ¥10,000 (tham chiếu)");
    expect(jpy.disclaimer).toBe(REFERENCE_RATE_DISCLAIMER);
  });

  it("omits reference conversion and disclaimer for zero, negative, or non-finite amounts even when preferredCurrency is non-VND", () => {
    for (const amount of [0, -500_000, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const result = formatCurrencyDisplay(amount, "USD");
      expect(result.reference).toBeNull();
      expect(result.referenceText).toBeNull();
      expect(result.referenceTextWithDate).toBeNull();
      expect(result.disclaimer).toBeNull();
    }
  });

  it("falls back safely to VND when given an unsupported currency at runtime", () => {
    const result = formatCurrencyDisplay(2_540_000, "EUR" as SupportedCurrency);
    expect(result.vndFormatted).toBe("2.540.000₫");
    expect(result.currency).toBe("VND");
    expect(result.reference).toBeNull();
    expect(result.referenceText).toBeNull();
    expect(result.disclaimer).toBeNull();
  });

  it("handles nullable amounts via formatOptionalCurrencyDisplay", () => {
    expect(formatOptionalCurrencyDisplay(null, "USD")).toBeNull();
    expect(formatOptionalCurrencyDisplay(undefined, "USD")).toBeNull();

    const valid = formatOptionalCurrencyDisplay(1_890_000, "SGD");
    expect(valid?.vndFormatted).toBe("1.890.000₫");
    expect(valid?.referenceText).toBe("≈ S$100.00 (tham chiếu)");
    expect(valid?.disclaimer).toBe(REFERENCE_RATE_DISCLAIMER);
  });
});
