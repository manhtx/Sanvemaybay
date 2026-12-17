import { formatVND } from "../data/deals";
import { CheapDestinationItem } from "./cheapDestinations";
import {
  calculateTripBudget,
  getDestinationCostReference,
  TripBudgetEpistemic,
} from "./tripBudget";
import {
  evaluateVisaRequirements,
  inferDealConnectionType,
  VisaEntryStatus,
  VisaFeeEpistemic,
} from "./visaRequirements";

export const DEFAULT_EXPLORE_CONTEXT_NIGHTS = 3;

export type ExploreVisaFilter =
  | "ALL"
  | "DOMESTIC_OR_VISA_FREE"
  | "EVISA_INCLUDED";

export const DEFAULT_EXPLORE_VISA_FILTER: ExploreVisaFilter = "ALL";

export type VisaBadgeTone = "neutral" | "positive" | "caution" | "warning" | "unknown";

export interface ExploreDestinationContextInput {
  destinationCode: string;
  country?: string | null;
  isDomestic?: boolean;
  observedFlightFareVnd?: number | null;
  nights?: number;
  stops?: number;
  stopCity?: string | null;
  tags?: readonly string[];
  riskDetails?: string;
}

export interface ExploreVisaBadgeContext {
  entryStatus: VisaEntryStatus;
  badgeLabelVi: string;
  entryStatusLabelVi: string;
  tone: VisaBadgeTone;
  referenceFeeVnd: number | null;
  feeEpistemic: VisaFeeEpistemic;
  isUnknown: boolean;
  isUnknownFee: boolean;
  maxStayDays: number | null;
  summaryVi: string;
}

export interface ExploreDestinationCostContext {
  nights: number;
  accommodationPerNightVnd: number | null;
  dailyMealsAndTransportVnd: number | null;
  assumedDailyCostPerNightVnd: number | null;
  assumedNightsTotalVnd: number | null;
  epistemic: Extract<TripBudgetEpistemic, "ASSUMED_REFERENCE" | "UNKNOWN">;
  isUnknown: boolean;
  dailyLabelVi: string;
  nightsTotalLabelVi: string;
  assumptionNoteVi: string;
}

export interface ExploreEpistemicSeparation {
  observedFlightFareVnd: number | null;
  observedFlightEpistemic: "OBSERVED_FLIGHT" | "UNKNOWN";
  assumedDailyCostPerNightVnd: number | null;
  assumedNights: number;
  assumedDestinationTotalVnd: number | null;
  assumedCostEpistemic: "ASSUMED_REFERENCE" | "UNKNOWN";
  indicativeCombinedTotalVnd: number | null;
  isPartialOrUnknown: boolean;
  disclaimerVi: string;
}

export interface ExploreDestinationContext {
  destinationCode: string;
  isUnknownDestination: boolean;
  visa: ExploreVisaBadgeContext;
  cost: ExploreDestinationCostContext;
  epistemic: ExploreEpistemicSeparation;
}

export interface ExploreRankedDestinationWithContext {
  item: CheapDestinationItem;
  context: ExploreDestinationContext;
}

function getVisaBadgeMeta(
  entryStatus: VisaEntryStatus,
  maxStayDays: number | null,
): { badgeLabelVi: string; tone: VisaBadgeTone } {
  switch (entryStatus) {
    case "DOMESTIC":
      return { badgeLabelVi: "Nội địa · Không cần visa", tone: "neutral" };
    case "VISA_EXEMPT":
      return {
        badgeLabelVi:
          maxStayDays !== null ? `Miễn visa (≤${maxStayDays} ngày)` : "Miễn visa",
        tone: "positive",
      };
    case "EVISA_OR_CONDITIONAL":
      return { badgeLabelVi: "E-visa / Có điều kiện", tone: "caution" };
    case "VISA_REQUIRED":
      return { badgeLabelVi: "Cần xin visa", tone: "warning" };
    case "UNKNOWN":
    default:
      return { badgeLabelVi: "Chưa rõ visa", tone: "unknown" };
  }
}

function normalizeNights(nights?: number): number {
  if (typeof nights === "number" && Number.isFinite(nights) && nights >= 1) {
    return Math.min(30, Math.round(nights));
  }
  return DEFAULT_EXPLORE_CONTEXT_NIGHTS;
}

/**
 * Pure deterministic helper joining a destination IATA code (and optional observed flight fare)
 * with Vietnamese-passport visa requirements and destination daily/N-night cost references.
 *
 * Epistemic invariants:
 * - Never mutates inputs.
 * - Keeps observed flight fares strictly separate from assumed destination costs.
 * - Explicitly flags unknown destinations/costs as UNKNOWN (null) instead of defaulting to 0.
 */
export function getExploreDestinationContext(
  input: ExploreDestinationContextInput,
): ExploreDestinationContext {
  const normalizedCode = (input.destinationCode || "").trim().toUpperCase() || "UNKNOWN";
  const nights = normalizeNights(input.nights);

  const observedFlightFareVnd =
    typeof input.observedFlightFareVnd === "number" &&
    Number.isFinite(input.observedFlightFareVnd) &&
    input.observedFlightFareVnd > 0
      ? Math.round(input.observedFlightFareVnd)
      : null;

  const stops = typeof input.stops === "number" && Number.isFinite(input.stops) ? input.stops : 0;
  const connectionType = inferDealConnectionType({
    stops,
    tags: input.tags ? [...input.tags] : undefined,
    riskDetails: input.riskDetails,
  });

  const visaResult = evaluateVisaRequirements({
    destinationCode: normalizedCode,
    country: input.country,
    isDomestic: input.isDomestic,
    stops,
    stopCity: input.stopCity,
    connectionType,
    observedFareVnd: observedFlightFareVnd,
  });

  const visaBadgeMeta = getVisaBadgeMeta(visaResult.entryStatus, visaResult.maxStayDays);
  const isUnknownVisa = visaResult.entryStatus === "UNKNOWN";

  const visa: ExploreVisaBadgeContext = {
    entryStatus: visaResult.entryStatus,
    badgeLabelVi: visaBadgeMeta.badgeLabelVi,
    entryStatusLabelVi: visaResult.entryStatusLabelVi,
    tone: visaBadgeMeta.tone,
    referenceFeeVnd: visaResult.referenceFeeVnd,
    feeEpistemic: visaResult.feeEpistemic,
    isUnknown: isUnknownVisa,
    isUnknownFee: visaResult.isUnknownFee,
    maxStayDays: visaResult.maxStayDays,
    summaryVi: visaResult.summaryVi,
  };

  const inferredDomestic =
    typeof input.isDomestic === "boolean"
      ? input.isDomestic
      : visaResult.entryStatus === "DOMESTIC";

  const costRef = getDestinationCostReference(normalizedCode, inferredDomestic);
  const hasKnownCostReference =
    !costRef.isFallbackReference &&
    costRef.accommodationPerNightVnd !== null &&
    costRef.dailyMealsAndTransportVnd !== null;

  let accommodationPerNightVnd: number | null = null;
  let dailyMealsAndTransportVnd: number | null = null;
  let assumedDailyCostPerNightVnd: number | null = null;
  let assumedNightsTotalVnd: number | null = null;
  let costEpistemic: "ASSUMED_REFERENCE" | "UNKNOWN" = "UNKNOWN";
  let assumptionNoteVi =
    "Chưa có dữ liệu chi phí tham chiếu cho điểm đến này (không mặc định 0đ).";

  if (hasKnownCostReference) {
    accommodationPerNightVnd = costRef.accommodationPerNightVnd;
    dailyMealsAndTransportVnd = costRef.dailyMealsAndTransportVnd;
    assumedDailyCostPerNightVnd =
      (accommodationPerNightVnd ?? 0) + (dailyMealsAndTransportVnd ?? 0);

    const budget = calculateTripBudget({
      flightFareVnd: observedFlightFareVnd,
      destinationCode: normalizedCode,
      isDomestic: inferredDomestic,
      nights,
      travelers: 1,
    });
    assumedNightsTotalVnd = budget.estimatedDestinationTotalVnd;
    costEpistemic = assumedNightsTotalVnd !== null ? "ASSUMED_REFERENCE" : "UNKNOWN";
    assumptionNoteVi = costRef.assumptionNoteVi;
  }

  const isUnknownCost = costEpistemic === "UNKNOWN";
  const cost: ExploreDestinationCostContext = {
    nights,
    accommodationPerNightVnd,
    dailyMealsAndTransportVnd,
    assumedDailyCostPerNightVnd,
    assumedNightsTotalVnd,
    epistemic: costEpistemic,
    isUnknown: isUnknownCost,
    dailyLabelVi:
      assumedDailyCostPerNightVnd !== null
        ? `~${formatVND(assumedDailyCostPerNightVnd)}/đêm`
        : "Chưa rõ chi phí/đêm",
    nightsTotalLabelVi:
      assumedNightsTotalVnd !== null
        ? `~${formatVND(assumedNightsTotalVnd)}/${nights} đêm`
        : `Chưa rõ chi phí ${nights} đêm`,
    assumptionNoteVi,
  };

  const observedFlightEpistemic =
    observedFlightFareVnd !== null ? "OBSERVED_FLIGHT" : "UNKNOWN";

  const indicativeCombinedTotalVnd =
    observedFlightFareVnd !== null && assumedNightsTotalVnd !== null
      ? observedFlightFareVnd + assumedNightsTotalVnd
      : null;

  const isUnknownDestination = isUnknownVisa || isUnknownCost;
  const isPartialOrUnknown =
    observedFlightEpistemic === "UNKNOWN" || isUnknownDestination;

  const epistemic: ExploreEpistemicSeparation = {
    observedFlightFareVnd,
    observedFlightEpistemic,
    assumedDailyCostPerNightVnd,
    assumedNights: nights,
    assumedDestinationTotalVnd: assumedNightsTotalVnd,
    assumedCostEpistemic: costEpistemic,
    indicativeCombinedTotalVnd,
    isPartialOrUnknown,
    disclaimerVi: isPartialOrUnknown
      ? "Giá vé máy bay là dữ liệu quan sát thực tế; thông tin visa và chi phí lưu trú/ăn uống là tham chiếu giả định (mục chưa có dữ liệu được giữ Chưa rõ, không mặc định 0đ)."
      : "Giá vé máy bay là dữ liệu quan sát thực tế và tách biệt hoàn toàn với chi phí lưu trú/ăn uống giả định tại điểm đến.",
  };

  return {
    destinationCode: normalizedCode,
    isUnknownDestination,
    visa,
    cost,
    epistemic,
  };
}

/**
 * Joins ranked destinations from `rankCheapDestinations` with deterministic visa &
 * destination cost context without mutating the input array or items.
 */
export function joinRankedDestinationsWithContext(
  items: readonly CheapDestinationItem[],
  options?: { nights?: number },
): ExploreRankedDestinationWithContext[] {
  const nights = normalizeNights(options?.nights);
  return items.map((item) => {
    const isDomestic =
      item.bestDeal.tripType === "domestic" ||
      (item.bestDeal.region === "domestic" && item.country === "Việt Nam");
    const context = getExploreDestinationContext({
      destinationCode: item.destinationCode,
      country: item.country,
      isDomestic,
      observedFlightFareVnd: item.lowestEffectivePrice,
      nights,
      stops: item.bestDeal.stops,
      stopCity: item.bestDeal.stopCity,
      tags: item.bestDeal.aiInsight?.tags,
      riskDetails: item.bestDeal.aiInsight?.riskDetails,
    });
    return { item, context };
  });
}

/**
 * Pure deterministic predicate checking whether a Vietnamese-passport visa entry
 * status satisfies the selected Explore visa filter.
 */
export function matchesExploreVisaFilter(
  entryStatus: VisaEntryStatus,
  filter: ExploreVisaFilter,
): boolean {
  switch (filter) {
    case "ALL":
      return true;
    case "DOMESTIC_OR_VISA_FREE":
      return entryStatus === "DOMESTIC" || entryStatus === "VISA_EXEMPT";
    case "EVISA_INCLUDED":
      return (
        entryStatus === "DOMESTIC" ||
        entryStatus === "VISA_EXEMPT" ||
        entryStatus === "EVISA_OR_CONDITIONAL"
      );
    default:
      return true;
  }
}

/**
 * Filters ranked destinations with context by Vietnamese-passport visa entry status
 * without mutating the input array, destination items, or observed flight fares.
 */
export function filterRankedDestinationsByVisa(
  items: readonly ExploreRankedDestinationWithContext[],
  filter: ExploreVisaFilter,
): ExploreRankedDestinationWithContext[] {
  if (filter === "ALL") {
    return [...items];
  }
  return items.filter((entry) =>
    matchesExploreVisaFilter(entry.context.visa.entryStatus, filter),
  );
}
