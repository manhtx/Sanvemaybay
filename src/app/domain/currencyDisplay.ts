import {
  convertFromVnd,
  DEFAULT_CURRENCY,
  formatCurrencyAmount,
  normalizeCurrency,
  type ConvertedCurrencyAmount,
  type SupportedCurrency,
} from "./currency";

export interface CurrencyDisplayResult {
  /** Canonical VND formatted string (e.g. "1.500.000₫" or "0₫"). */
  vndFormatted: string;
  /** Normalized target currency code ("VND" when no reference conversion applies). */
  currency: SupportedCurrency;
  /** Deterministic reference conversion metadata, or null when VND or non-positive/non-finite. */
  reference: ConvertedCurrencyAmount | null;
  /** Short reference conversion label (e.g. "≈ $59.06 (tham chiếu)"), or null. */
  referenceText: string | null;
  /** Reference conversion label including rate date (e.g. "≈ $59.06 (tham chiếu · 2026-12-16)"), or null. */
  referenceTextWithDate: string | null;
  /** Reference rate disclaimer when a reference conversion is returned, otherwise null. */
  disclaimer: string | null;
}

/**
 * Formats a VND amount canonically without throwing on zero, negative, or non-finite inputs.
 */
export function formatCanonicalVnd(amountVnd: number): string {
  if (typeof amountVnd !== "number" || !Number.isFinite(amountVnd)) {
    return "0₫";
  }
  if (amountVnd < 0) {
    return `-${formatCurrencyAmount(Math.abs(amountVnd), "VND")}`;
  }
  return formatCurrencyAmount(amountVnd, "VND");
}

/**
 * Formats a canonical VND amount alongside an optional deterministic reference conversion.
 * Reference conversion text and disclaimer are returned only when `preferredCurrency`
 * is non-VND and `amountVnd` is a positive finite number.
 */
export function formatCurrencyDisplay(
  amountVnd: number,
  preferredCurrency: SupportedCurrency = DEFAULT_CURRENCY,
): CurrencyDisplayResult {
  const vndFormatted = formatCanonicalVnd(amountVnd);
  const currency = normalizeCurrency(preferredCurrency, DEFAULT_CURRENCY);

  if (
    currency === "VND" ||
    typeof amountVnd !== "number" ||
    !Number.isFinite(amountVnd) ||
    amountVnd <= 0
  ) {
    return {
      vndFormatted,
      currency: "VND",
      reference: null,
      referenceText: null,
      referenceTextWithDate: null,
      disclaimer: null,
    };
  }

  const reference = convertFromVnd(amountVnd, currency);
  return {
    vndFormatted,
    currency,
    reference,
    referenceText: `≈ ${reference.formatted} (tham chiếu)`,
    referenceTextWithDate: `≈ ${reference.formatted} (tham chiếu · ${reference.rateAsOf.slice(0, 10)})`,
    disclaimer: reference.disclaimer,
  };
}

/**
 * Convenience wrapper for nullable VND amounts (returns null when amount is null/undefined).
 */
export function formatOptionalCurrencyDisplay(
  amountVnd: number | null | undefined,
  preferredCurrency: SupportedCurrency = DEFAULT_CURRENCY,
): CurrencyDisplayResult | null {
  if (amountVnd === null || amountVnd === undefined) {
    return null;
  }
  return formatCurrencyDisplay(amountVnd, preferredCurrency);
}
