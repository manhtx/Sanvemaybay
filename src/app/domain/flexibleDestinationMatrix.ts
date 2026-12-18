import { Deal } from "../data/deals";
import {
  buildTripMatrix,
  DEFAULT_MATRIX_MAX_FRESHNESS_HOURS,
  DEFAULT_TRIP_DURATIONS,
  TripMatrixCombination,
  TripMatrixSummary,
} from "./tripMatrix";

export interface FlexibleDestinationOpportunity {
  id: string;
  origin: string;
  destination: string;
  outboundDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD
  durationDays: number;
  totalPrice: number;
  currency: string;
  outboundDeal: Deal;
  returnDeal: Deal;
  outboundFreshnessHours: number | null;
  returnFreshnessHours: number | null;
  combinedFreshnessHours: number | null;
  freshnessLabel: string;
  needsVerification: boolean;
  rank: number;
}

export interface FlexibleDestinationSummary {
  destination: string;
  matrix: TripMatrixSummary;
  cheapestCombination: TripMatrixCombination | null;
  eligibleCombinationCount: number;
  budgetExcludedCount: number;
}

export interface FlexibleDestinationMatrixSummary {
  origin: string;
  destinations: string[];
  durations: number[];
  maxFreshnessHours: number;
  maxBudget: number | null;
  opportunities: FlexibleDestinationOpportunity[];
  cheapestOpportunity: FlexibleDestinationOpportunity | null;
  destinationSummaries: FlexibleDestinationSummary[];
  totalObservedCombinations: number;
  eligibleOpportunityCount: number;
  budgetExcludedCount: number;
  staleExcludedCount: number;
  invalidExcludedCount: number;
}

export interface BuildFlexibleDestinationMatrixInput {
  origin: string;
  destinations?: string[];
  outboundFares: Deal[];
  returnFares: Deal[];
  durations?: number[];
  maxFreshnessHours?: number;
  maxBudget?: number | null;
  directOnly?: boolean;
  nowIso?: string;
  startDate?: string;
  limit?: number;
}

function normalizeDestinations(
  origin: string,
  destinations: string[] | undefined,
  outboundFares: Deal[],
): string[] {
  const unique = new Set<string>();

  if (destinations !== undefined) {
    for (const raw of destinations) {
      const code = raw.trim().toUpperCase();
      if (code && code !== origin) {
        unique.add(code);
      }
    }
    return [...unique];
  }

  for (const fare of outboundFares) {
    const fromCode = fare.fromCode?.trim().toUpperCase();
    const toCode = fare.toCode?.trim().toUpperCase();
    if (fromCode === origin && toCode && toCode !== origin) {
      unique.add(toCode);
    }
  }

  return [...unique].sort((a, b) => a.localeCompare(b));
}

function normalizeMaxBudget(raw?: number | null): number | null {
  if (raw === null || raw === undefined) return null;
  if (!Number.isFinite(raw) || raw < 0) return null;
  return raw;
}

function compareCombinations(
  a: TripMatrixCombination,
  b: TripMatrixCombination,
): number {
  if (a.totalPrice !== b.totalPrice) return a.totalPrice - b.totalPrice;

  const aAge = a.combinedFreshnessHours ?? Number.POSITIVE_INFINITY;
  const bAge = b.combinedFreshnessHours ?? Number.POSITIVE_INFINITY;
  if (aAge !== bAge) return aAge - bAge;

  const aVerify = a.needsVerification ? 1 : 0;
  const bVerify = b.needsVerification ? 1 : 0;
  if (aVerify !== bVerify) return aVerify - bVerify;

  if (a.destination !== b.destination) {
    return a.destination.localeCompare(b.destination);
  }
  if (a.outboundDate !== b.outboundDate) {
    return a.outboundDate.localeCompare(b.outboundDate);
  }
  if (a.durationDays !== b.durationDays) {
    return a.durationDays - b.durationDays;
  }
  return a.id.localeCompare(b.id);
}

/**
 * Composes `buildTripMatrix` across multiple candidate destinations from a given
 * origin, enforces freshness and optional max-budget filtering, and deterministically
 * ranks destination-window opportunities by total round-trip cost and freshness.
 */
export function buildFlexibleDestinationMatrix(
  input: BuildFlexibleDestinationMatrixInput,
): FlexibleDestinationMatrixSummary {
  const origin = input.origin.trim().toUpperCase();
  const maxFreshnessHours =
    input.maxFreshnessHours ?? DEFAULT_MATRIX_MAX_FRESHNESS_HOURS;
  const maxBudget = normalizeMaxBudget(input.maxBudget);

  if (!origin) {
    return {
      origin: "",
      destinations: [],
      durations: [...DEFAULT_TRIP_DURATIONS],
      maxFreshnessHours,
      maxBudget,
      opportunities: [],
      cheapestOpportunity: null,
      destinationSummaries: [],
      totalObservedCombinations: 0,
      eligibleOpportunityCount: 0,
      budgetExcludedCount: 0,
      staleExcludedCount: 0,
      invalidExcludedCount: 0,
    };
  }

  const destinations = normalizeDestinations(
    origin,
    input.destinations,
    input.outboundFares,
  );

  if (destinations.length === 0) {
    return {
      origin,
      destinations: [],
      durations: [...DEFAULT_TRIP_DURATIONS],
      maxFreshnessHours,
      maxBudget,
      opportunities: [],
      cheapestOpportunity: null,
      destinationSummaries: [],
      totalObservedCombinations: 0,
      eligibleOpportunityCount: 0,
      budgetExcludedCount: 0,
      staleExcludedCount: 0,
      invalidExcludedCount: 0,
    };
  }

  let resolvedDurations: number[] = [...DEFAULT_TRIP_DURATIONS];
  let totalObservedCombinations = 0;
  let budgetExcludedCount = 0;
  let staleExcludedCount = 0;
  let invalidExcludedCount = 0;

  const destinationSummaries: FlexibleDestinationSummary[] = [];
  const allEligibleCombinations: TripMatrixCombination[] = [];

  for (const destination of destinations) {
    const matrix = buildTripMatrix({
      origin,
      destination,
      outboundFares: input.outboundFares,
      returnFares: input.returnFares,
      durations: input.durations,
      maxFreshnessHours,
      directOnly: input.directOnly,
      nowIso: input.nowIso,
      startDate: input.startDate,
    });

    resolvedDurations = matrix.durations;
    totalObservedCombinations += matrix.observedCombinationCount;
    staleExcludedCount += matrix.staleExcludedCount;
    invalidExcludedCount += matrix.invalidExcludedCount;

    const eligibleForDestination =
      maxBudget === null
        ? [...matrix.combinations]
        : matrix.combinations.filter((combo) => combo.totalPrice <= maxBudget);

    const destBudgetExcluded =
      matrix.combinations.length - eligibleForDestination.length;
    budgetExcludedCount += destBudgetExcluded;

    eligibleForDestination.sort(compareCombinations);
    allEligibleCombinations.push(...eligibleForDestination);

    destinationSummaries.push({
      destination,
      matrix,
      cheapestCombination: eligibleForDestination[0] ?? null,
      eligibleCombinationCount: eligibleForDestination.length,
      budgetExcludedCount: destBudgetExcluded,
    });
  }

  allEligibleCombinations.sort(compareCombinations);

  const normalizedLimit =
    input.limit !== undefined && Number.isInteger(input.limit) && input.limit >= 0
      ? input.limit
      : null;

  const sliced =
    normalizedLimit === null
      ? allEligibleCombinations
      : allEligibleCombinations.slice(0, normalizedLimit);

  const opportunities: FlexibleDestinationOpportunity[] = sliced.map(
    (combo, idx) => ({
      id: `${combo.destination}_${combo.id}`,
      origin: combo.origin,
      destination: combo.destination,
      outboundDate: combo.outboundDate,
      returnDate: combo.returnDate,
      durationDays: combo.durationDays,
      totalPrice: combo.totalPrice,
      currency: combo.currency,
      outboundDeal: combo.outboundDeal,
      returnDeal: combo.returnDeal,
      outboundFreshnessHours: combo.outboundFreshnessHours,
      returnFreshnessHours: combo.returnFreshnessHours,
      combinedFreshnessHours: combo.combinedFreshnessHours,
      freshnessLabel: combo.freshnessLabel,
      needsVerification: combo.needsVerification,
      rank: idx + 1,
    }),
  );

  destinationSummaries.sort((a, b) => {
    if (a.cheapestCombination && b.cheapestCombination) {
      return compareCombinations(a.cheapestCombination, b.cheapestCombination);
    }
    if (a.cheapestCombination) return -1;
    if (b.cheapestCombination) return 1;
    return a.destination.localeCompare(b.destination);
  });

  return {
    origin,
    destinations,
    durations: resolvedDurations,
    maxFreshnessHours,
    maxBudget,
    opportunities,
    cheapestOpportunity: opportunities[0] ?? null,
    destinationSummaries,
    totalObservedCombinations,
    eligibleOpportunityCount: allEligibleCombinations.length,
    budgetExcludedCount,
    staleExcludedCount,
    invalidExcludedCount,
  };
}
