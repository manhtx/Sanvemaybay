/**
 * Deterministic reference currency conversion and formatting for Farely.
 * VND remains the canonical source-of-truth fare currency; all other currencies
 * are explicit reference conversions with a fixed rate timestamp and disclaimer.
 */

export type SupportedCurrency = "VND" | "USD" | "SGD" | "THB" | "JPY" | "KRW";

export const DEFAULT_CURRENCY: SupportedCurrency = "VND";

export const SUPPORTED_CURRENCIES: readonly SupportedCurrency[] = [
  "VND",
  "USD",
  "SGD",
  "THB",
  "JPY",
  "KRW",
] as const;

export const REFERENCE_RATE_AS_OF = "2026-12-16T00:00:00Z";

export const REFERENCE_RATE_DISCLAIMER =
  `Tỷ giá tham chiếu cố định (cập nhật ${REFERENCE_RATE_AS_OF}), chỉ mang tính tham khảo; giá gốc và thanh toán thực tế tính theo VND hoặc đơn vị tiền tệ của nhà cung cấp.`;

export interface CurrencyConfig {
  code: SupportedCurrency;
  symbol: string;
  label: string;
  vndPerUnit: number;
  fractionDigits: number;
  locale: string;
}

export const CURRENCY_CONFIG: Record<SupportedCurrency, CurrencyConfig> = {
  VND: {
    code: "VND",
    symbol: "₫",
    label: "VND — Việt Nam Đồng",
    vndPerUnit: 1,
    fractionDigits: 0,
    locale: "vi-VN",
  },
  USD: {
    code: "USD",
    symbol: "$",
    label: "USD — Đô la Mỹ",
    vndPerUnit: 25_400,
    fractionDigits: 2,
    locale: "en-US",
  },
  SGD: {
    code: "SGD",
    symbol: "S$",
    label: "SGD — Đô la Singapore",
    vndPerUnit: 18_900,
    fractionDigits: 2,
    locale: "en-SG",
  },
  THB: {
    code: "THB",
    symbol: "฿",
    label: "THB — Baht Thái",
    vndPerUnit: 730,
    fractionDigits: 2,
    locale: "en-US",
  },
  JPY: {
    code: "JPY",
    symbol: "¥",
    label: "JPY — Yên Nhật",
    vndPerUnit: 165,
    fractionDigits: 0,
    locale: "en-US",
  },
  KRW: {
    code: "KRW",
    symbol: "₩",
    label: "KRW — Won Hàn Quốc",
    vndPerUnit: 18,
    fractionDigits: 0,
    locale: "en-US",
  },
};

export const CURRENCY_OPTIONS: readonly CurrencyConfig[] = SUPPORTED_CURRENCIES.map(
  (code) => CURRENCY_CONFIG[code],
);

export interface ConvertedCurrencyAmount {
  sourceCurrency: "VND";
  sourceAmountVnd: number;
  currency: SupportedCurrency;
  amount: number;
  formatted: string;
  rateVndPerUnit: number;
  rateAsOf: string;
  disclaimer: string;
  isReferenceConversion: boolean;
}

/**
 * Type guard checking whether a value is one of the supported currency codes.
 */
export function isSupportedCurrency(value: unknown): value is SupportedCurrency {
  return (
    typeof value === "string" &&
    (SUPPORTED_CURRENCIES as readonly string[]).includes(value)
  );
}

/**
 * Normalizes an unknown currency input to a supported currency code, falling back safely.
 */
export function normalizeCurrency(
  value: unknown,
  fallback: SupportedCurrency = DEFAULT_CURRENCY,
): SupportedCurrency {
  if (typeof value !== "string") return fallback;
  const upper = value.trim().toUpperCase();
  return isSupportedCurrency(upper) ? upper : fallback;
}

/**
 * Validates that a fare or currency amount is a positive finite number.
 */
export function assertPositiveFiniteAmount(amount: number, context = "amount"): number {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    throw new RangeError(`Invalid ${context}: expected a positive finite number, got ${amount}`);
  }
  return amount;
}

/**
 * Formats a non-negative finite amount in the given supported currency.
 */
export function formatCurrencyAmount(amount: number, currency: SupportedCurrency): string {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
    throw new RangeError(`Invalid currency amount: expected a non-negative finite number, got ${amount}`);
  }
  if (!isSupportedCurrency(currency)) {
    throw new RangeError(`Unsupported currency: ${String(currency)}`);
  }

  const config = CURRENCY_CONFIG[currency];
  const factor = 10 ** config.fractionDigits;
  const rounded = Math.round(amount * factor) / factor;

  if (currency === "VND") {
    return `${Math.round(rounded).toLocaleString("vi-VN")}₫`;
  }

  const formattedNumber = rounded.toLocaleString(config.locale, {
    minimumFractionDigits: config.fractionDigits,
    maximumFractionDigits: config.fractionDigits,
  });

  return `${config.symbol}${formattedNumber}`;
}

/**
 * Converts a positive finite VND fare into the target supported currency
 * using deterministic reference rates and attaches timestamp/disclaimer metadata.
 */
export function convertFromVnd(
  amountVnd: number,
  targetCurrency: SupportedCurrency,
): ConvertedCurrencyAmount {
  assertPositiveFiniteAmount(amountVnd, "VND fare amount");
  if (!isSupportedCurrency(targetCurrency)) {
    throw new RangeError(`Unsupported target currency: ${String(targetCurrency)}`);
  }

  const config = CURRENCY_CONFIG[targetCurrency];
  const factor = 10 ** config.fractionDigits;
  const rawConverted = targetCurrency === "VND" ? amountVnd : amountVnd / config.vndPerUnit;
  const amount = Math.round(rawConverted * factor) / factor;

  return {
    sourceCurrency: "VND",
    sourceAmountVnd: amountVnd,
    currency: targetCurrency,
    amount,
    formatted: formatCurrencyAmount(amount, targetCurrency),
    rateVndPerUnit: config.vndPerUnit,
    rateAsOf: REFERENCE_RATE_AS_OF,
    disclaimer: REFERENCE_RATE_DISCLAIMER,
    isReferenceConversion: targetCurrency !== "VND",
  };
}
