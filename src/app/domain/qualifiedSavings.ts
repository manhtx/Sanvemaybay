import { Deal } from "../data/deals";
import { CURRENCY_CONFIG, SupportedCurrency } from "./currency";

export const DEFAULT_MIN_QUALIFIED_CONFIDENCE = 60;
export const DEFAULT_MAX_QUALIFIED_FRESHNESS_MINUTES = 720;
export const DEFAULT_MAX_QUALIFIED_DISCOUNT_PERCENT = 80;

export type QualifiedExclusionReason =
  | "indicative_or_unverified"
  | "stale"
  | "suspicious"
  | "low_confidence"
  | "no_savings"
  | "invalid_price";

export interface QualifiedSavingsOptions {
  /** Deterministic reference ISO timestamp for evaluating observedAt / validUntil. */
  nowIso?: string;
  /** Minimum confidence score (0-100 scale) required for qualification (default: 60). */
  minConfidence?: number;
  /** Maximum age in minutes before a deal is considered stale (default: 720). */
  maxFreshnessMinutes?: number;
  /** Discount percentage threshold (>=) treated as suspicious baseline (default: 80). */
  maxDiscountPercent?: number;
}

export interface QualifiedSavingsBreakdown {
  dealCount: number;
  totalSavingsVnd: number;
  medianSavingsVnd: number | null;
  averageSavingsVnd: number | null;
  maxSavingsVnd: number | null;
  dealIds: string[];
}

export interface IndicativeExcludedBreakdown {
  dealCount: number;
  indicativeSavingsVnd: number;
  byReason: Record<QualifiedExclusionReason, number>;
}

export interface QualifiedSavingsSummary {
  totalDealsEvaluated: number;
  qualified: QualifiedSavingsBreakdown;
  indicativeOrExcluded: IndicativeExcludedBreakdown;
  qualificationRatePercent: number | null;
}

function toVndAmount(amount: unknown, currency: unknown): number | null {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  const code =
    typeof currency === "string" && currency.trim()
      ? currency.trim().toUpperCase()
      : "VND";
  if (code === "VND") {
    return Math.round(amount);
  }
  if (code in CURRENCY_CONFIG) {
    const cfg = CURRENCY_CONFIG[code as SupportedCurrency];
    return Math.round(amount * cfg.vndPerUnit);
  }
  return null;
}

function resolveBaselineVnd(deal: Deal): number | null {
  const rawBaseline =
    typeof deal.baselinePrice === "number" && Number.isFinite(deal.baselinePrice) && deal.baselinePrice > 0
      ? deal.baselinePrice
      : deal.normalPrice;
  return toVndAmount(rawBaseline, deal.currency);
}

function resolveConfidencePercent(deal: Deal): number | null {
  if (typeof deal.confidence !== "number" || !Number.isFinite(deal.confidence) || deal.confidence < 0) {
    return null;
  }
  const normalized = deal.confidence <= 1 ? deal.confidence * 100 : deal.confidence;
  return Math.max(0, Math.min(100, Math.round(normalized * 10) / 10));
}

function resolveAgeMinutes(deal: Deal, nowMs: number | null): number | null {
  if (
    typeof deal.freshnessMinutes === "number" &&
    Number.isFinite(deal.freshnessMinutes) &&
    deal.freshnessMinutes >= 0
  ) {
    return Math.floor(deal.freshnessMinutes);
  }
  if (nowMs !== null && typeof deal.observedAt === "string" && deal.observedAt.trim()) {
    const observedMs = Date.parse(deal.observedAt);
    if (Number.isFinite(observedMs)) {
      return Math.max(0, Math.floor((nowMs - observedMs) / 60_000));
    }
  }
  return null;
}

function isExpired(deal: Deal, nowMs: number | null): boolean {
  if (nowMs === null || typeof deal.validUntil !== "string" || !deal.validUntil.trim()) {
    return false;
  }
  const validUntilMs = Date.parse(deal.validUntil);
  return Number.isFinite(validUntilMs) && validUntilMs < nowMs;
}

function computeMedianRounded(sortedAsc: readonly number[]): number | null {
  const n = sortedAsc.length;
  if (n === 0) return null;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) {
    return sortedAsc[mid];
  }
  return Math.round((sortedAsc[mid - 1] + sortedAsc[mid]) / 2);
}

function createEmptyReasons(): Record<QualifiedExclusionReason, number> {
  return {
    indicative_or_unverified: 0,
    stale: 0,
    suspicious: 0,
    low_confidence: 0,
    no_savings: 0,
    invalid_price: 0,
  };
}

/**
 * Computes the North Star proxy metric (Qualified Savings Opportunity) from deals/observed fares.
 *
 * Strictly separates verified `live_source` / `live_affiliate` deals with fresh timestamps,
 * sufficient confidence, and non-suspicious baselines from indicative, stale, suspicious,
 * or low-confidence offers.
 */
export function computeQualifiedSavingsSummary(
  deals: readonly Deal[],
  options: QualifiedSavingsOptions = {},
): QualifiedSavingsSummary {
  const minConfidence =
    typeof options.minConfidence === "number" &&
    Number.isFinite(options.minConfidence) &&
    options.minConfidence >= 0
      ? options.minConfidence <= 1 && options.minConfidence > 0
        ? options.minConfidence * 100
        : options.minConfidence
      : DEFAULT_MIN_QUALIFIED_CONFIDENCE;

  const maxFreshnessMinutes =
    typeof options.maxFreshnessMinutes === "number" &&
    Number.isFinite(options.maxFreshnessMinutes) &&
    options.maxFreshnessMinutes >= 0
      ? options.maxFreshnessMinutes
      : DEFAULT_MAX_QUALIFIED_FRESHNESS_MINUTES;

  const maxDiscountPercent =
    typeof options.maxDiscountPercent === "number" &&
    Number.isFinite(options.maxDiscountPercent) &&
    options.maxDiscountPercent > 0
      ? options.maxDiscountPercent
      : DEFAULT_MAX_QUALIFIED_DISCOUNT_PERCENT;

  const parsedNowMs =
    typeof options.nowIso === "string" && options.nowIso.trim()
      ? Date.parse(options.nowIso)
      : NaN;
  const nowMs = Number.isFinite(parsedNowMs) ? parsedNowMs : null;

  const qualifiedSavings: number[] = [];
  const qualifiedDealIds: string[] = [];
  const byReason = createEmptyReasons();
  let indicativeExcludedCount = 0;
  let indicativeSavingsVnd = 0;

  for (const deal of deals) {
    const priceVnd = toVndAmount(deal.price, deal.currency);
    const baselineVnd = resolveBaselineVnd(deal);

    if (priceVnd === null || baselineVnd === null) {
      indicativeExcludedCount += 1;
      byReason.invalid_price += 1;
      continue;
    }

    const savingsVnd = baselineVnd - priceVnd;
    if (savingsVnd <= 0) {
      indicativeExcludedCount += 1;
      byReason.no_savings += 1;
      continue;
    }

    const exclude = (reason: QualifiedExclusionReason) => {
      indicativeExcludedCount += 1;
      indicativeSavingsVnd += savingsVnd;
      byReason[reason] += 1;
    };

    if (deal.linkKind === "stale") {
      exclude("stale");
      continue;
    }

    if (deal.linkKind !== "live_source" && deal.linkKind !== "live_affiliate") {
      exclude("indicative_or_unverified");
      continue;
    }

    const ageMinutes = resolveAgeMinutes(deal, nowMs);
    if (ageMinutes === null || ageMinutes > maxFreshnessMinutes || isExpired(deal, nowMs)) {
      exclude("stale");
      continue;
    }

    const discountPercent = (1 - priceVnd / baselineVnd) * 100;
    const isSuspicious =
      discountPercent >= maxDiscountPercent ||
      priceVnd < baselineVnd * 0.1 ||
      (typeof deal.dealLabel === "string" &&
        deal.dealLabel.toUpperCase().includes("SUSPICIOUS"));
    if (isSuspicious) {
      exclude("suspicious");
      continue;
    }

    const confidencePercent = resolveConfidencePercent(deal);
    if (
      confidencePercent === null ||
      confidencePercent < minConfidence ||
      deal.comparator?.isSufficient === false
    ) {
      exclude("low_confidence");
      continue;
    }

    qualifiedSavings.push(savingsVnd);
    if (typeof deal.id === "string" && deal.id.trim()) {
      qualifiedDealIds.push(deal.id);
    }
  }

  qualifiedSavings.sort((a, b) => a - b);
  const qualifiedCount = qualifiedSavings.length;
  const totalQualifiedSavingsVnd = qualifiedSavings.reduce((sum, v) => sum + v, 0);
  const totalDealsEvaluated = deals.length;

  return {
    totalDealsEvaluated,
    qualified: {
      dealCount: qualifiedCount,
      totalSavingsVnd: totalQualifiedSavingsVnd,
      medianSavingsVnd: computeMedianRounded(qualifiedSavings),
      averageSavingsVnd:
        qualifiedCount > 0 ? Math.round(totalQualifiedSavingsVnd / qualifiedCount) : null,
      maxSavingsVnd: qualifiedCount > 0 ? qualifiedSavings[qualifiedCount - 1] : null,
      dealIds: qualifiedDealIds,
    },
    indicativeOrExcluded: {
      dealCount: indicativeExcludedCount,
      indicativeSavingsVnd,
      byReason,
    },
    qualificationRatePercent:
      totalDealsEvaluated > 0
        ? Math.round((qualifiedCount / totalDealsEvaluated) * 1000) / 10
        : null,
  };
}
