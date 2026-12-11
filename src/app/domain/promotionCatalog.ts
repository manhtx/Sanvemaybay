import { Promotion } from "./promotionMatching";

export interface SourceCitedPromotion extends Promotion {
  /** Official provider or partner URL where the promotion terms are published. */
  sourceUrl: string;
  /** Human-readable source attribution label. */
  sourceLabel: string;
  /** Explicit minimum fare spend in VND (0 when no minimum spend applies). */
  minimumFare: number;
  /** Explicit non-empty list of eligibility and usage conditions. */
  conditions: string[];
}

export interface RawPromotionCatalogEntry {
  id: string;
  provider: string;
  code?: string;
  originCodes?: string[];
  destinationCodes?: string[];
  airlineCodes?: string[];
  validFrom: string;
  validUntil: string;
  departureFrom?: string;
  departureUntil?: string;
  kind: "fixed" | "percent";
  amount: number;
  maxDiscount?: number;
  minimumFare?: number | null;
  conditions?: string[];
  sourceUrl?: string;
  sourceLabel?: string;
}

function isValidHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function parseTimestamp(value: unknown): number {
  if (typeof value !== "string" || !value.trim()) return NaN;
  return Date.parse(value.trim());
}

function normalizeCodeList(values?: string[]): string[] | undefined {
  if (!Array.isArray(values) || values.length === 0) return undefined;
  const normalized = Array.from(
    new Set(
      values
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim().toUpperCase())
        .filter((v) => v.length > 0),
    ),
  );
  return normalized.length > 0 ? normalized : undefined;
}

function normalizeConditions(values?: string[]): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter((v) => v.length > 0);
}

/**
 * Normalizes and validates raw promotion entries into source-cited promotions
 * compatible with `matchPromotions`. Entries missing a valid HTTPS source URL,
 * explicit validity window, explicit minimumFare, or condition disclosures are omitted.
 */
export function normalizePromotionCatalog(
  entries: readonly RawPromotionCatalogEntry[],
): SourceCitedPromotion[] {
  const seenIds = new Set<string>();
  const normalized: SourceCitedPromotion[] = [];

  for (const entry of entries) {
    const id = typeof entry.id === "string" ? entry.id.trim() : "";
    const provider = typeof entry.provider === "string" ? entry.provider.trim() : "";
    if (!id || !provider || seenIds.has(id)) continue;

    if (!isValidHttpsUrl(entry.sourceUrl)) continue;
    const sourceUrl = entry.sourceUrl.trim();

    const validFromTs = parseTimestamp(entry.validFrom);
    const validUntilTs = parseTimestamp(entry.validUntil);
    if (!Number.isFinite(validFromTs) || !Number.isFinite(validUntilTs) || validFromTs > validUntilTs) {
      continue;
    }

    if (entry.departureFrom !== undefined) {
      const depFromTs = parseTimestamp(entry.departureFrom);
      if (!Number.isFinite(depFromTs)) continue;
    }
    if (entry.departureUntil !== undefined) {
      const depUntilTs = parseTimestamp(entry.departureUntil);
      if (!Number.isFinite(depUntilTs)) continue;
    }
    if (entry.departureFrom !== undefined && entry.departureUntil !== undefined) {
      if (parseTimestamp(entry.departureFrom) > parseTimestamp(entry.departureUntil)) {
        continue;
      }
    }

    if (entry.kind !== "fixed" && entry.kind !== "percent") continue;
    if (typeof entry.amount !== "number" || !Number.isFinite(entry.amount) || entry.amount <= 0) {
      continue;
    }
    if (entry.kind === "percent" && entry.amount > 100) continue;

    if (
      entry.maxDiscount !== undefined &&
      (typeof entry.maxDiscount !== "number" || !Number.isFinite(entry.maxDiscount) || entry.maxDiscount <= 0)
    ) {
      continue;
    }

    if (
      typeof entry.minimumFare !== "number" ||
      !Number.isFinite(entry.minimumFare) ||
      entry.minimumFare < 0
    ) {
      continue;
    }

    const conditions = normalizeConditions(entry.conditions);
    if (conditions.length === 0) continue;

    const code = typeof entry.code === "string" && entry.code.trim() ? entry.code.trim() : undefined;
    const sourceLabel =
      typeof entry.sourceLabel === "string" && entry.sourceLabel.trim()
        ? entry.sourceLabel.trim()
        : provider;

    seenIds.add(id);
    normalized.push({
      id,
      provider,
      ...(code ? { code } : {}),
      ...(normalizeCodeList(entry.originCodes) ? { originCodes: normalizeCodeList(entry.originCodes) } : {}),
      ...(normalizeCodeList(entry.destinationCodes)
        ? { destinationCodes: normalizeCodeList(entry.destinationCodes) }
        : {}),
      ...(normalizeCodeList(entry.airlineCodes) ? { airlineCodes: normalizeCodeList(entry.airlineCodes) } : {}),
      validFrom: entry.validFrom.trim(),
      validUntil: entry.validUntil.trim(),
      ...(entry.departureFrom ? { departureFrom: entry.departureFrom.trim() } : {}),
      ...(entry.departureUntil ? { departureUntil: entry.departureUntil.trim() } : {}),
      kind: entry.kind,
      amount: entry.amount,
      ...(entry.maxDiscount !== undefined ? { maxDiscount: entry.maxDiscount } : {}),
      minimumFare: entry.minimumFare,
      conditions,
      sourceUrl,
      sourceLabel,
    });
  }

  return normalized;
}

/**
 * Filters a promotion catalog to offers active at `now`.
 */
export function getActivePromotions(
  catalog: readonly SourceCitedPromotion[],
  now = new Date(),
): SourceCitedPromotion[] {
  const current = now.getTime();
  if (!Number.isFinite(current)) return [];
  return catalog.filter((promo) => {
    const from = parseTimestamp(promo.validFrom);
    const until = parseTimestamp(promo.validUntil);
    return Number.isFinite(from) && Number.isFinite(until) && current >= from && current <= until;
  });
}

/**
 * Type guard verifying a Promotion carries normalized source-citation metadata.
 */
export function isSourceCitedPromotion(promotion: Promotion): promotion is SourceCitedPromotion {
  const candidate = promotion as Partial<SourceCitedPromotion>;
  return (
    isValidHttpsUrl(candidate.sourceUrl) &&
    typeof candidate.sourceLabel === "string" &&
    candidate.sourceLabel.trim().length > 0 &&
    typeof candidate.minimumFare === "number" &&
    Number.isFinite(candidate.minimumFare) &&
    candidate.minimumFare >= 0 &&
    Array.isArray(candidate.conditions) &&
    candidate.conditions.length > 0
  );
}

/**
 * Verified, source-cited promotion catalog.
 * Remains empty unless populated with verified, source-cited offers;
 * unverified or fabricated promotions are never included.
 */
const RAW_PROMOTION_CATALOG: RawPromotionCatalogEntry[] = [];

export const PROMOTION_CATALOG: SourceCitedPromotion[] = normalizePromotionCatalog(RAW_PROMOTION_CATALOG);
