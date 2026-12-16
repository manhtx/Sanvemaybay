import type { Deal } from "../data/deals";
import { evaluateWatchMatch, type WatchEvaluationInput, type WatchIntent } from "./watch";

export type WatchEvaluationStatus = "target_met" | "above_target" | "no_recent_data";

export interface WatchEvaluationView {
  watchId: string;
  status: WatchEvaluationStatus;
  bestDeal: Deal | null;
  lowestObservedPriceVnd: number | null;
  priceDeltaVnd: number | null;
  observedMatchCount: number;
}

export interface WatchEvaluationOptions {
  maxFreshnessMinutes?: number;
}

function isEligibleDeal(deal: Deal, maxFreshnessMinutes?: number): boolean {
  if (!Number.isFinite(deal.price) || deal.price <= 0) {
    return false;
  }
  if (deal.linkKind === "stale" || deal.linkKind === "historical") {
    return false;
  }
  if (
    typeof maxFreshnessMinutes === "number" &&
    typeof deal.freshnessMinutes === "number" &&
    Number.isFinite(deal.freshnessMinutes) &&
    deal.freshnessMinutes > maxFreshnessMinutes
  ) {
    return false;
  }
  return true;
}

function toWatchEvaluationInput(deal: Deal): WatchEvaluationInput {
  return {
    originCode: deal.fromCode,
    destinationCode: deal.toCode,
    price: deal.price,
    departDate: deal.departDate || null,
    returnDate: deal.returnDate ?? null,
    stops: deal.stops,
    currency: deal.currency,
  };
}

function pickLowestPriceDeal(deals: Deal[]): Deal | null {
  if (deals.length === 0) return null;
  let best = deals[0];
  for (let i = 1; i < deals.length; i++) {
    const candidate = deals[i];
    if (candidate.price < best.price) {
      best = candidate;
    } else if (
      candidate.price === best.price &&
      (candidate.dealScore ?? 0) > (best.dealScore ?? 0)
    ) {
      best = candidate;
    }
  }
  return best;
}

export function evaluateWatchAgainstDeals(
  watch: WatchIntent,
  deals: Deal[],
  options?: WatchEvaluationOptions,
): WatchEvaluationView {
  const targetMetDeals: Deal[] = [];
  const aboveTargetDeals: Deal[] = [];
  const watchWithoutPriceCeiling =
    watch.targetPrice != null ? { ...watch, targetPrice: null } : watch;

  for (const deal of deals) {
    if (!isEligibleDeal(deal, options?.maxFreshnessMinutes)) {
      continue;
    }
    const candidate = toWatchEvaluationInput(deal);
    if (evaluateWatchMatch(watch, candidate)) {
      targetMetDeals.push(deal);
    } else if (
      watch.targetPrice != null &&
      evaluateWatchMatch(watchWithoutPriceCeiling, candidate)
    ) {
      aboveTargetDeals.push(deal);
    }
  }

  if (targetMetDeals.length > 0) {
    const bestDeal = pickLowestPriceDeal(targetMetDeals)!;
    return {
      watchId: watch.id,
      status: "target_met",
      bestDeal,
      lowestObservedPriceVnd: bestDeal.price,
      priceDeltaVnd:
        watch.targetPrice != null ? bestDeal.price - watch.targetPrice : null,
      observedMatchCount: targetMetDeals.length + aboveTargetDeals.length,
    };
  }

  if (aboveTargetDeals.length > 0) {
    const bestDeal = pickLowestPriceDeal(aboveTargetDeals)!;
    return {
      watchId: watch.id,
      status: "above_target",
      bestDeal,
      lowestObservedPriceVnd: bestDeal.price,
      priceDeltaVnd:
        watch.targetPrice != null ? bestDeal.price - watch.targetPrice : null,
      observedMatchCount: aboveTargetDeals.length,
    };
  }

  return {
    watchId: watch.id,
    status: "no_recent_data",
    bestDeal: null,
    lowestObservedPriceVnd: null,
    priceDeltaVnd: null,
    observedMatchCount: 0,
  };
}

export function evaluateWatchesAgainstDeals(
  watches: WatchIntent[],
  deals: Deal[],
  options?: WatchEvaluationOptions,
): Map<string, WatchEvaluationView> {
  const results = new Map<string, WatchEvaluationView>();
  for (const watch of watches) {
    results.set(watch.id, evaluateWatchAgainstDeals(watch, deals, options));
  }
  return results;
}
