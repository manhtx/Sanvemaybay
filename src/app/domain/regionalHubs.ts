import {
  DEFAULT_ORIGIN_HUBS,
  formatOriginLabel,
  type OriginOption,
} from "../data/origins";
import {
  DEFAULT_CURRENCY,
  isSupportedCurrency,
  normalizeCurrency,
  type SupportedCurrency,
} from "./currency";

export type RegionalHubRegion = "southeast-asia" | "east-asia";

export interface RegionalHub extends OriginOption {
  country: string;
  currency: SupportedCurrency;
  region: RegionalHubRegion;
}

export interface ExploreOriginSelectOption {
  code: string;
  label: string;
  currency: SupportedCurrency;
  isRegional: boolean;
}

export interface RegionalHubFilter {
  currency?: SupportedCurrency | "ALL" | string;
  region?: RegionalHubRegion | "ALL";
  query?: string;
}

const VIETNAM_DOMESTIC_CODES = new Set(
  DEFAULT_ORIGIN_HUBS.map((hub) => hub.code.trim().toUpperCase()),
);

/**
 * Asia-Pacific origin hubs beyond Vietnam's four domestic hubs (HAN, SGN, DAD, HPH),
 * each paired with its canonical SupportedCurrency from currency.ts.
 */
export const REGIONAL_ORIGIN_HUBS: ReadonlyArray<RegionalHub> = [
  {
    code: "SIN",
    name: "Singapore",
    country: "Singapore",
    currency: "SGD",
    region: "southeast-asia",
  },
  {
    code: "BKK",
    name: "Bangkok",
    country: "Thái Lan",
    currency: "THB",
    region: "southeast-asia",
  },
  {
    code: "HKT",
    name: "Phuket",
    country: "Thái Lan",
    currency: "THB",
    region: "southeast-asia",
  },
  {
    code: "NRT",
    name: "Tokyo (Narita)",
    country: "Nhật Bản",
    currency: "JPY",
    region: "east-asia",
  },
  {
    code: "HND",
    name: "Tokyo (Haneda)",
    country: "Nhật Bản",
    currency: "JPY",
    region: "east-asia",
  },
  {
    code: "KIX",
    name: "Osaka",
    country: "Nhật Bản",
    currency: "JPY",
    region: "east-asia",
  },
  {
    code: "ICN",
    name: "Seoul",
    country: "Hàn Quốc",
    currency: "KRW",
    region: "east-asia",
  },
  {
    code: "PUS",
    name: "Busan",
    country: "Hàn Quốc",
    currency: "KRW",
    region: "east-asia",
  },
] as const;

const REGIONAL_HUB_BY_CODE = new Map<string, RegionalHub>(
  REGIONAL_ORIGIN_HUBS.map((hub) => [hub.code, hub]),
);

/**
 * Normalizes an airport IATA code to trimmed uppercase, returning "" for non-string/empty inputs.
 */
export function normalizeHubCode(code: string | null | undefined): string {
  if (typeof code !== "string") return "";
  return code.trim().toUpperCase();
}

/**
 * Returns true if the code is one of Vietnam's four default domestic hubs (HAN, SGN, DAD, HPH).
 */
export function isVietnamDomesticHub(code: string | null | undefined): boolean {
  const normalized = normalizeHubCode(code);
  return normalized.length > 0 && VIETNAM_DOMESTIC_CODES.has(normalized);
}

/**
 * Returns true if the code belongs to the Asia-Pacific regional origin hub catalog.
 */
export function isRegionalHub(code: string | null | undefined): boolean {
  const normalized = normalizeHubCode(code);
  return normalized.length > 0 && REGIONAL_HUB_BY_CODE.has(normalized);
}

/**
 * Resolves a regional hub entry by IATA code, returning a fresh shallow copy or null.
 */
export function getRegionalHubByCode(
  code: string | null | undefined,
): RegionalHub | null {
  const normalized = normalizeHubCode(code);
  if (!normalized || isVietnamDomesticHub(normalized)) {
    return null;
  }
  const hub = REGIONAL_HUB_BY_CODE.get(normalized);
  return hub ? { ...hub } : null;
}

/**
 * Resolves the canonical SupportedCurrency for an origin hub code.
 * Vietnam domestic hubs resolve to VND; regional hubs resolve to their paired currency;
 * unknown or empty codes fall back deterministically to the normalized fallback currency.
 */
export function resolveHubCurrency(
  code: string | null | undefined,
  fallback: SupportedCurrency = DEFAULT_CURRENCY,
): SupportedCurrency {
  const safeFallback = normalizeCurrency(fallback, DEFAULT_CURRENCY);
  const normalized = normalizeHubCode(code);
  if (!normalized) return safeFallback;
  if (isVietnamDomesticHub(normalized)) return DEFAULT_CURRENCY;

  const regional = REGIONAL_HUB_BY_CODE.get(normalized);
  if (regional) return regional.currency;

  return safeFallback;
}

/**
 * Deterministically filters regional origin hubs by currency, region, and search query,
 * returning fresh copies in catalog order.
 */
export function filterRegionalHubs(
  filter: RegionalHubFilter = {},
): RegionalHub[] {
  const rawCurrency =
    typeof filter.currency === "string"
      ? filter.currency.trim().toUpperCase()
      : "ALL";
  const hasCurrencyFilter = rawCurrency.length > 0 && rawCurrency !== "ALL";
  if (hasCurrencyFilter && !isSupportedCurrency(rawCurrency)) {
    return [];
  }

  const regionFilter = filter.region ?? "ALL";
  const query = (filter.query ?? "").trim().toLocaleLowerCase("vi");

  return REGIONAL_ORIGIN_HUBS.filter((hub) => {
    if (hasCurrencyFilter && hub.currency !== rawCurrency) {
      return false;
    }
    if (regionFilter !== "ALL" && hub.region !== regionFilter) {
      return false;
    }
    if (query) {
      const haystack = `${hub.code} ${hub.name} ${hub.country} ${hub.currency}`.toLocaleLowerCase("vi");
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  }).map((hub) => ({ ...hub }));
}

/**
 * Combines domestic origin options with regional Asia-Pacific hubs for ExplorePage selectors,
 * deduplicating by normalized IATA code while preserving domestic order first.
 */
export function buildExploreOriginOptions(
  domesticOrigins: ReadonlyArray<{ code: string; label: string }>,
  filter: RegionalHubFilter = {},
): ExploreOriginSelectOption[] {
  const merged = new Map<string, ExploreOriginSelectOption>();

  for (const option of domesticOrigins) {
    const code = normalizeHubCode(option.code);
    if (!code || merged.has(code)) continue;
    merged.set(code, {
      code,
      label: option.label,
      currency: resolveHubCurrency(code, DEFAULT_CURRENCY),
      isRegional: false,
    });
  }

  for (const hub of filterRegionalHubs(filter)) {
    if (merged.has(hub.code)) continue;
    merged.set(hub.code, {
      code: hub.code,
      label: `${formatOriginLabel(hub)} · ${hub.currency}`,
      currency: hub.currency,
      isRegional: true,
    });
  }

  return [...merged.values()];
}
