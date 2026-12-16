import { type OriginOption } from "../data/origins";
import {
  CURRENCY_CONFIG,
  REFERENCE_RATE_AS_OF,
  REFERENCE_RATE_DISCLAIMER,
} from "./currency";

export type GlobalHubRegion =
  | "middle-east"
  | "europe"
  | "oceania"
  | "north-america";

export type GlobalHubCurrency = "AED" | "QAR" | "GBP" | "EUR" | "AUD" | "USD";

export interface GlobalHub extends OriginOption {
  country: string;
  region: GlobalHubRegion;
  currency: GlobalHubCurrency;
  isLongHaul: true;
}

export interface GlobalHubCurrencyConfig {
  code: GlobalHubCurrency;
  symbol: string;
  label: string;
  vndPerUnit: number;
  fractionDigits: number;
  locale: string;
  rateAsOf: string;
  disclaimer: string;
}

export interface GlobalHubFilter {
  currency?: GlobalHubCurrency | "ALL" | string;
  region?: GlobalHubRegion | "ALL" | string;
  query?: string;
}

export interface GlobalHubCurrencyConversion {
  hubCode: string;
  hubName: string;
  region: GlobalHubRegion;
  sourceCurrency: "VND";
  sourceAmountVnd: number;
  currency: GlobalHubCurrency;
  amount: number;
  formatted: string;
  rateVndPerUnit: number;
  rateAsOf: string;
  disclaimer: string;
  isReferenceConversion: true;
}

export const GLOBAL_HUB_REFERENCE_RATE_AS_OF = REFERENCE_RATE_AS_OF;

export const GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER = REFERENCE_RATE_DISCLAIMER;

export const GLOBAL_HUB_REGIONS: readonly GlobalHubRegion[] = [
  "middle-east",
  "europe",
  "oceania",
  "north-america",
] as const;

export const GLOBAL_HUB_CURRENCIES: readonly GlobalHubCurrency[] = [
  "AED",
  "QAR",
  "GBP",
  "EUR",
  "AUD",
  "USD",
] as const;

/**
 * Deterministic reference VND conversion rates for global long-haul hub currencies.
 * VND remains the canonical source-of-truth fare currency; all rates carry explicit
 * fixed timestamps and disclaimers.
 */
export const GLOBAL_HUB_CURRENCY_CONFIG: Record<
  GlobalHubCurrency,
  GlobalHubCurrencyConfig
> = {
  AED: {
    code: "AED",
    symbol: "AED ",
    label: "AED — Dirham UAE",
    vndPerUnit: 6_915,
    fractionDigits: 2,
    locale: "en-US",
    rateAsOf: GLOBAL_HUB_REFERENCE_RATE_AS_OF,
    disclaimer: GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
  },
  QAR: {
    code: "QAR",
    symbol: "QAR ",
    label: "QAR — Riyal Qatar",
    vndPerUnit: 6_978,
    fractionDigits: 2,
    locale: "en-US",
    rateAsOf: GLOBAL_HUB_REFERENCE_RATE_AS_OF,
    disclaimer: GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    label: "GBP — Bảng Anh",
    vndPerUnit: 32_200,
    fractionDigits: 2,
    locale: "en-US",
    rateAsOf: GLOBAL_HUB_REFERENCE_RATE_AS_OF,
    disclaimer: GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    label: "EUR — Euro",
    vndPerUnit: 26_800,
    fractionDigits: 2,
    locale: "en-US",
    rateAsOf: GLOBAL_HUB_REFERENCE_RATE_AS_OF,
    disclaimer: GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
  },
  AUD: {
    code: "AUD",
    symbol: "A$",
    label: "AUD — Đô la Úc",
    vndPerUnit: 16_200,
    fractionDigits: 2,
    locale: "en-US",
    rateAsOf: GLOBAL_HUB_REFERENCE_RATE_AS_OF,
    disclaimer: GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
  },
  USD: {
    code: "USD",
    symbol: CURRENCY_CONFIG.USD.symbol,
    label: CURRENCY_CONFIG.USD.label,
    vndPerUnit: CURRENCY_CONFIG.USD.vndPerUnit,
    fractionDigits: CURRENCY_CONFIG.USD.fractionDigits,
    locale: CURRENCY_CONFIG.USD.locale,
    rateAsOf: GLOBAL_HUB_REFERENCE_RATE_AS_OF,
    disclaimer: GLOBAL_HUB_REFERENCE_RATE_DISCLAIMER,
  },
};

/**
 * Long-haul global origin/destination hub catalog across Middle East, Europe,
 * Oceania, and North America (Milestone 6 & Milestone 8).
 */
export const GLOBAL_HUBS: ReadonlyArray<GlobalHub> = [
  {
    code: "DXB",
    name: "Dubai",
    country: "UAE",
    region: "middle-east",
    currency: "AED",
    isLongHaul: true,
  },
  {
    code: "DOH",
    name: "Doha",
    country: "Qatar",
    region: "middle-east",
    currency: "QAR",
    isLongHaul: true,
  },
  {
    code: "LHR",
    name: "London (Heathrow)",
    country: "Vương quốc Anh",
    region: "europe",
    currency: "GBP",
    isLongHaul: true,
  },
  {
    code: "CDG",
    name: "Paris (Charles de Gaulle)",
    country: "Pháp",
    region: "europe",
    currency: "EUR",
    isLongHaul: true,
  },
  {
    code: "FRA",
    name: "Frankfurt",
    country: "Đức",
    region: "europe",
    currency: "EUR",
    isLongHaul: true,
  },
  {
    code: "SYD",
    name: "Sydney",
    country: "Úc",
    region: "oceania",
    currency: "AUD",
    isLongHaul: true,
  },
  {
    code: "MEL",
    name: "Melbourne",
    country: "Úc",
    region: "oceania",
    currency: "AUD",
    isLongHaul: true,
  },
  {
    code: "LAX",
    name: "Los Angeles",
    country: "Hoa Kỳ",
    region: "north-america",
    currency: "USD",
    isLongHaul: true,
  },
  {
    code: "SFO",
    name: "San Francisco",
    country: "Hoa Kỳ",
    region: "north-america",
    currency: "USD",
    isLongHaul: true,
  },
] as const;

const GLOBAL_HUB_BY_CODE = new Map<string, GlobalHub>(
  GLOBAL_HUBS.map((hub) => [hub.code, hub]),
);

/**
 * Normalizes an airport IATA code to trimmed uppercase, returning "" for non-string inputs.
 */
export function normalizeGlobalHubCode(code: string | null | undefined): string {
  if (typeof code !== "string") return "";
  return code.trim().toUpperCase();
}

/**
 * Type guard checking whether a value is one of the global hub currency codes.
 */
export function isGlobalHubCurrency(value: unknown): value is GlobalHubCurrency {
  return (
    typeof value === "string" &&
    (GLOBAL_HUB_CURRENCIES as readonly string[]).includes(value)
  );
}

/**
 * Type guard checking whether a value is one of the global hub regions.
 */
export function isGlobalHubRegion(value: unknown): value is GlobalHubRegion {
  return (
    typeof value === "string" &&
    (GLOBAL_HUB_REGIONS as readonly string[]).includes(value)
  );
}

/**
 * Returns true if the code belongs to the global long-haul hub catalog.
 */
export function isGlobalHub(code: string | null | undefined): boolean {
  const normalized = normalizeGlobalHubCode(code);
  return normalized.length > 0 && GLOBAL_HUB_BY_CODE.has(normalized);
}

/**
 * Resolves a global hub entry by IATA code, returning a fresh shallow copy or null
 * for unknown, empty, or non-global codes.
 */
export function getGlobalHubByCode(
  code: string | null | undefined,
): GlobalHub | null {
  const normalized = normalizeGlobalHubCode(code);
  if (!normalized) return null;
  const hub = GLOBAL_HUB_BY_CODE.get(normalized);
  return hub ? { ...hub } : null;
}

/**
 * Deterministically filters global hubs by currency, region, and search query,
 * returning fresh copies in catalog order. Unknown currency or region filters yield [].
 */
export function filterGlobalHubs(filter: GlobalHubFilter = {}): GlobalHub[] {
  const rawCurrency =
    typeof filter.currency === "string"
      ? filter.currency.trim().toUpperCase()
      : "ALL";
  const hasCurrencyFilter = rawCurrency.length > 0 && rawCurrency !== "ALL";
  if (hasCurrencyFilter && !isGlobalHubCurrency(rawCurrency)) {
    return [];
  }

  const rawRegion =
    typeof filter.region === "string"
      ? filter.region.trim().toLowerCase()
      : "ALL";
  const hasRegionFilter = rawRegion.length > 0 && rawRegion !== "ALL";
  if (hasRegionFilter && !isGlobalHubRegion(rawRegion)) {
    return [];
  }

  const query =
    typeof filter.query === "string"
      ? filter.query.trim().toLocaleLowerCase("vi")
      : "";

  return GLOBAL_HUBS.filter((hub) => {
    if (hasCurrencyFilter && hub.currency !== rawCurrency) {
      return false;
    }
    if (hasRegionFilter && hub.region !== rawRegion) {
      return false;
    }
    if (query) {
      const haystack =
        `${hub.code} ${hub.name} ${hub.country} ${hub.currency} ${hub.region}`.toLocaleLowerCase(
          "vi",
        );
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  }).map((hub) => ({ ...hub }));
}

function formatGlobalHubAmount(
  amount: number,
  config: GlobalHubCurrencyConfig,
): string {
  const factor = 10 ** config.fractionDigits;
  const rounded = Math.round(amount * factor) / factor;
  const formattedNumber = rounded.toLocaleString(config.locale, {
    minimumFractionDigits: config.fractionDigits,
    maximumFractionDigits: config.fractionDigits,
  });
  return `${config.symbol}${formattedNumber}`;
}

/**
 * Converts a positive finite VND fare into the target global hub's currency using
 * deterministic reference rates with explicit timestamp and disclaimer metadata.
 * Returns null deterministically for unknown hubs or non-positive/non-finite amounts.
 */
export function convertVndToGlobalHubCurrency(
  amountVnd: number,
  hubCode: string | null | undefined,
): GlobalHubCurrencyConversion | null {
  if (typeof amountVnd !== "number" || !Number.isFinite(amountVnd) || amountVnd <= 0) {
    return null;
  }

  const hub = getGlobalHubByCode(hubCode);
  if (!hub) {
    return null;
  }

  const config = GLOBAL_HUB_CURRENCY_CONFIG[hub.currency];
  const factor = 10 ** config.fractionDigits;
  const amount = Math.round((amountVnd / config.vndPerUnit) * factor) / factor;

  return {
    hubCode: hub.code,
    hubName: hub.name,
    region: hub.region,
    sourceCurrency: "VND",
    sourceAmountVnd: amountVnd,
    currency: hub.currency,
    amount,
    formatted: formatGlobalHubAmount(amount, config),
    rateVndPerUnit: config.vndPerUnit,
    rateAsOf: config.rateAsOf,
    disclaimer: config.disclaimer,
    isReferenceConversion: true,
  };
}
