import type { WatchStatus } from "./watch";

/**
 * Milestone 8 sustainable monetization architecture:
 * - Deterministic Free vs Premium capability matrix (retaining core opportunity
 *   discovery in the free tier, with zero billing/pricing/payment logic).
 * - Hard 0% Deal Score commission-bias invariant ensuring Deal Score ranking
 *   inputs exclude affiliate commission rates and payout metadata.
 */

export type PlanTier = "free" | "premium";

export const PLAN_TIERS: readonly PlanTier[] = ["free", "premium"] as const;

export type PlanCapability =
  | "core_deal_feed"
  | "price_history"
  | "risk_warnings"
  | "true_cost_breakdown"
  | "deal_comparison"
  | "basic_watch_alerts"
  | "unlimited_watch_alerts"
  | "multi_region_matrix"
  | "advanced_trip_budget_optimizer"
  | "priority_price_forecasts"
  | "intelligence_exports";

export const CORE_DISCOVERY_CAPABILITIES: readonly PlanCapability[] = [
  "core_deal_feed",
  "price_history",
  "risk_warnings",
] as const;

export interface PlanTierDefinition {
  readonly tier: PlanTier;
  readonly label: string;
  readonly description: string;
  readonly retainsCoreDiscovery: boolean;
  readonly maxActiveWatchAlerts: number | null;
  readonly capabilities: Readonly<Record<PlanCapability, boolean>>;
}

export const PLAN_TIER_MATRIX: Readonly<Record<PlanTier, PlanTierDefinition>> =
  Object.freeze({
    free: Object.freeze({
      tier: "free",
      label: "Free",
      description:
        "Core travel opportunity discovery, historical price context, and explicit risk warnings.",
      retainsCoreDiscovery: true,
      maxActiveWatchAlerts: 5,
      capabilities: Object.freeze({
        core_deal_feed: true,
        price_history: true,
        risk_warnings: true,
        true_cost_breakdown: true,
        deal_comparison: true,
        basic_watch_alerts: true,
        unlimited_watch_alerts: false,
        multi_region_matrix: false,
        advanced_trip_budget_optimizer: false,
        priority_price_forecasts: false,
        intelligence_exports: false,
      }),
    }),
    premium: Object.freeze({
      tier: "premium",
      label: "Premium",
      description:
        "Extended multi-region matrix, unlimited watch alerts, and advanced trip intelligence with identical unbiased Deal Scores.",
      retainsCoreDiscovery: true,
      maxActiveWatchAlerts: null,
      capabilities: Object.freeze({
        core_deal_feed: true,
        price_history: true,
        risk_warnings: true,
        true_cost_breakdown: true,
        deal_comparison: true,
        basic_watch_alerts: true,
        unlimited_watch_alerts: true,
        multi_region_matrix: true,
        advanced_trip_budget_optimizer: true,
        priority_price_forecasts: true,
        intelligence_exports: true,
      }),
    }),
  });

/**
 * Returns the deterministic tier definition for the given plan tier.
 */
export function getPlanTierDefinition(tier: PlanTier): PlanTierDefinition {
  return PLAN_TIER_MATRIX[tier];
}

/**
 * Returns whether a given tier enables the requested capability.
 */
export function hasTierCapability(
  tier: PlanTier,
  capability: PlanCapability,
): boolean {
  return PLAN_TIER_MATRIX[tier].capabilities[capability] === true;
}

/**
 * Returns all enabled capabilities for a given plan tier in deterministic order.
 */
export function getEnabledCapabilities(
  tier: PlanTier,
): readonly PlanCapability[] {
  const capabilities = PLAN_TIER_MATRIX[tier].capabilities;
  return (Object.keys(capabilities) as PlanCapability[]).filter(
    (capability) => capabilities[capability],
  );
}

/**
 * Verifies the product invariant that the Free tier retains all core
 * opportunity discovery capabilities (deal feed, price history, risk warnings).
 */
export function assertFreeTierRetainsCoreDiscovery(
  matrix: Readonly<Record<PlanTier, PlanTierDefinition>> = PLAN_TIER_MATRIX,
): void {
  const freeTier = matrix.free;
  const missing = CORE_DISCOVERY_CAPABILITIES.filter(
    (capability) => freeTier.capabilities[capability] !== true,
  );

  if (!freeTier.retainsCoreDiscovery || missing.length > 0) {
    throw new Error(
      `Free tier must retain core opportunity discovery capabilities; missing: ${missing.join(", ") || "retainsCoreDiscovery=false"}`,
    );
  }
}

/**
 * Hard product invariant: Deal Score ranking must have 0% bias toward
 * affiliate commission rates or partner payouts.
 */
export const DEAL_SCORE_COMMISSION_BIAS_PERCENT = 0 as const;

export interface DealScoreRankingInputs {
  readonly price: number;
  readonly historicalMedianPrice: number;
  readonly confidenceScore?: number;
  readonly sampleSize?: number;
  readonly stops?: number;
  readonly durationMinutes?: number;
  readonly isSelfTransfer?: boolean;
  readonly freshnessMinutes?: number;
}

const EXACT_FORBIDDEN_COMMISSION_KEYS = new Set([
  "cpc",
  "cpa",
  "ecpc",
  "kickback",
  "commission",
  "commissionrate",
  "commissionbias",
  "commissionweight",
  "affiliatecommission",
  "affiliatecommissionrate",
  "affiliatepayout",
  "affiliaterevenue",
  "revenueshare",
  "payoutrate",
]);

const FORBIDDEN_COMMISSION_SUBSTRINGS = [
  "commission",
  "kickback",
  "revenueshare",
  "affiliatepayout",
  "affiliaterevenue",
  "payoutrate",
] as const;

function normalizeInputKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/**
 * Returns true if an input key represents an affiliate commission rate,
 * revenue share, or partner payout field that must never enter Deal Score ranking.
 */
export function isCommissionInputKey(key: string): boolean {
  const normalized = normalizeInputKey(key);
  if (EXACT_FORBIDDEN_COMMISSION_KEYS.has(normalized)) {
    return true;
  }
  return FORBIDDEN_COMMISSION_SUBSTRINGS.some((token) =>
    normalized.includes(token),
  );
}

/**
 * Recursively finds any forbidden commission or affiliate-payout keys inside
 * Deal Score ranking inputs, returning deterministic dot-delimited key paths.
 */
export function findCommissionInputKeys(
  inputs: Record<string, unknown>,
  prefix = "",
): string[] {
  const found: string[] = [];

  for (const key of Object.keys(inputs).sort()) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isCommissionInputKey(key)) {
      found.push(path);
      continue;
    }

    const value = inputs[key];
    if (isPlainRecord(value)) {
      found.push(...findCommissionInputKeys(value, path));
    }
  }

  return found;
}

/**
 * Enforces the 0% Deal Score commission-bias invariant by throwing if any
 * affiliate commission rate or payout key is present in ranking inputs.
 */
export function assertZeroCommissionBias(
  inputs: Record<string, unknown>,
): void {
  const offendingKeys = findCommissionInputKeys(inputs);
  if (offendingKeys.length > 0) {
    throw new Error(
      `Deal Score ranking inputs must exclude affiliate commission rates (${DEAL_SCORE_COMMISSION_BIAS_PERCENT}% commission-bias invariant); found: ${offendingKeys.join(", ")}`,
    );
  }
}

/**
 * Returns a pure shallow-cloned copy of ranking inputs with all commission and
 * affiliate-payout keys removed (including from nested plain objects).
 */
export function sanitizeDealScoreRankingInputs<
  T extends Record<string, unknown>,
>(inputs: T): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};

  for (const key of Object.keys(inputs)) {
    if (isCommissionInputKey(key)) {
      continue;
    }
    const value = inputs[key];
    sanitized[key] = isPlainRecord(value)
      ? sanitizeDealScoreRankingInputs(value)
      : value;
  }

  return sanitized;
}

/**
 * Verifies that a Deal Score function produces identical outputs across
 * arbitrary affiliate commission variants after enforcing input sanitization.
 */
export function verifyDealScoreCommissionInvariance<
  T extends DealScoreRankingInputs,
>(
  computeScore: (inputs: T) => number,
  baseInputs: T,
  commissionVariants: readonly Record<string, unknown>[],
): boolean {
  assertZeroCommissionBias(baseInputs as unknown as Record<string, unknown>);
  const baselineScore = computeScore(baseInputs);

  return commissionVariants.every((variant) => {
    const combined = sanitizeDealScoreRankingInputs({
      ...baseInputs,
      ...variant,
    }) as unknown as T;
    const variantScore = computeScore(combined);
    return Object.is(variantScore, baselineScore);
  });
}

const INACTIVE_WATCH_STATUSES: ReadonlySet<WatchStatus> = new Set<WatchStatus>([
  "paused",
  "expired",
]);

/**
 * Returns true if a watch counts toward active alert quota (excludes paused
 * and expired watches).
 */
export function isWatchActiveForQuota(watch: {
  readonly status: WatchStatus;
}): boolean {
  return !INACTIVE_WATCH_STATUSES.has(watch.status);
}

/**
 * Deterministically counts active watches (excluding paused and expired).
 */
export function countActiveWatches(
  watches: readonly { readonly status: WatchStatus }[],
): number {
  let count = 0;
  for (const watch of watches) {
    if (isWatchActiveForQuota(watch)) {
      count += 1;
    }
  }
  return count;
}

export interface WatchQuotaEvaluation {
  readonly tier: PlanTier;
  readonly activeCount: number;
  readonly maxActiveWatchAlerts: number | null;
  readonly remainingSlots: number | null;
  readonly isAtLimit: boolean;
  readonly canCreateWatch: boolean;
}

/**
 * Evaluates active watch quota against the tier's deterministic
 * maxActiveWatchAlerts limit (5 for Free, null/unlimited for Premium).
 */
export function evaluateWatchQuota(
  watchesOrCount: readonly { readonly status: WatchStatus }[] | number,
  tier: PlanTier = "free",
): WatchQuotaEvaluation {
  const activeCount =
    typeof watchesOrCount === "number"
      ? Number.isFinite(watchesOrCount)
        ? Math.max(0, Math.floor(watchesOrCount))
        : 0
      : countActiveWatches(watchesOrCount);
  const maxActiveWatchAlerts = PLAN_TIER_MATRIX[tier].maxActiveWatchAlerts;

  if (maxActiveWatchAlerts === null) {
    return {
      tier,
      activeCount,
      maxActiveWatchAlerts: null,
      remainingSlots: null,
      isAtLimit: false,
      canCreateWatch: true,
    };
  }

  const remainingSlots = Math.max(0, maxActiveWatchAlerts - activeCount);
  const isAtLimit = activeCount >= maxActiveWatchAlerts;

  return {
    tier,
    activeCount,
    maxActiveWatchAlerts,
    remainingSlots,
    isAtLimit,
    canCreateWatch: !isAtLimit,
  };
}

/**
 * Returns whether a new watch can be created under the given plan tier.
 */
export function canCreateWatchForTier(
  watchesOrCount: readonly { readonly status: WatchStatus }[] | number,
  tier: PlanTier = "free",
): boolean {
  return evaluateWatchQuota(watchesOrCount, tier).canCreateWatch;
}
