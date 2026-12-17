import type { Deal } from "../data/deals";
import { compareTrueCostWithVietnamAirlines } from "./costEpistemic";
import { evaluateWatchMatch, type WatchEvaluationInput, type WatchIntent } from "./watch";

export type WatchEvaluationStatus = "target_met" | "above_target" | "no_recent_data";

export interface WatchEvaluationView {
  watchId: string;
  status: WatchEvaluationStatus;
  bestDeal: Deal | null;
  lowestObservedPriceVnd: number | null;
  priceDeltaVnd: number | null;
  observedMatchCount: number;
  bestDealBaggageFeeVnd?: number | null;
}

export interface WatchEvaluationOptions {
  maxFreshnessMinutes?: number;
  include20kgBaggage?: boolean;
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

function isInternationalDeal(deal: Deal): boolean {
  return (
    deal.tripType === "international" ||
    (deal.region !== "domestic" &&
      deal.country !== "Việt Nam" &&
      deal.country !== "Vietnam")
  );
}

interface EvaluatedDealCandidate {
  deal: Deal;
  effectivePriceVnd: number;
  baggageFeeVnd: number | null;
}

function evaluateDealCandidate(
  deal: Deal,
  include20kgBaggage: boolean,
): EvaluatedDealCandidate {
  if (!include20kgBaggage) {
    return {
      deal,
      effectivePriceVnd: deal.price,
      baggageFeeVnd: null,
    };
  }
  const tripLegs: 1 | 2 = deal.returnDate ? 2 : 1;
  const comparison = compareTrueCostWithVietnamAirlines({
    basePrice: deal.price,
    airlineCode: deal.airlineCode,
    airline: deal.airline,
    isInternational: isInternationalDeal(deal),
    tripLegs,
  });
  return {
    deal,
    effectivePriceVnd: comparison.candidateAllInWith20kgVnd,
    baggageFeeVnd: comparison.candidateBaggage20kgVnd,
  };
}

function toWatchEvaluationInput(
  deal: Deal,
  effectivePriceVnd: number,
): WatchEvaluationInput {
  return {
    originCode: deal.fromCode,
    destinationCode: deal.toCode,
    price: effectivePriceVnd,
    departDate: deal.departDate || null,
    returnDate: deal.returnDate ?? null,
    stops: deal.stops,
    currency: deal.currency,
  };
}

function pickLowestPriceCandidate(
  candidates: EvaluatedDealCandidate[],
): EvaluatedDealCandidate | null {
  if (candidates.length === 0) return null;
  let best = candidates[0];
  for (let i = 1; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (candidate.effectivePriceVnd < best.effectivePriceVnd) {
      best = candidate;
    } else if (
      candidate.effectivePriceVnd === best.effectivePriceVnd &&
      (candidate.deal.dealScore ?? 0) > (best.deal.dealScore ?? 0)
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
  const include20kgBaggage = options?.include20kgBaggage ?? false;
  const targetMetCandidates: EvaluatedDealCandidate[] = [];
  const aboveTargetCandidates: EvaluatedDealCandidate[] = [];
  const watchWithoutPriceCeiling =
    watch.targetPrice != null ? { ...watch, targetPrice: null } : watch;

  for (const deal of deals) {
    if (!isEligibleDeal(deal, options?.maxFreshnessMinutes)) {
      continue;
    }
    const evaluated = evaluateDealCandidate(deal, include20kgBaggage);
    const candidate = toWatchEvaluationInput(deal, evaluated.effectivePriceVnd);
    if (evaluateWatchMatch(watch, candidate)) {
      targetMetCandidates.push(evaluated);
    } else if (
      watch.targetPrice != null &&
      evaluateWatchMatch(watchWithoutPriceCeiling, candidate)
    ) {
      aboveTargetCandidates.push(evaluated);
    }
  }

  if (targetMetCandidates.length > 0) {
    const best = pickLowestPriceCandidate(targetMetCandidates)!;
    return {
      watchId: watch.id,
      status: "target_met",
      bestDeal: best.deal,
      lowestObservedPriceVnd: best.effectivePriceVnd,
      priceDeltaVnd:
        watch.targetPrice != null ? best.effectivePriceVnd - watch.targetPrice : null,
      observedMatchCount: targetMetCandidates.length + aboveTargetCandidates.length,
      ...(include20kgBaggage ? { bestDealBaggageFeeVnd: best.baggageFeeVnd } : {}),
    };
  }

  if (aboveTargetCandidates.length > 0) {
    const best = pickLowestPriceCandidate(aboveTargetCandidates)!;
    return {
      watchId: watch.id,
      status: "above_target",
      bestDeal: best.deal,
      lowestObservedPriceVnd: best.effectivePriceVnd,
      priceDeltaVnd:
        watch.targetPrice != null ? best.effectivePriceVnd - watch.targetPrice : null,
      observedMatchCount: aboveTargetCandidates.length,
      ...(include20kgBaggage ? { bestDealBaggageFeeVnd: best.baggageFeeVnd } : {}),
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
