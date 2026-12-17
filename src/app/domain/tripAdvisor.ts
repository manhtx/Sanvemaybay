import { Deal } from "../data/deals";
import {
  CURRENCY_CONFIG,
  isSupportedCurrency,
  type SupportedCurrency,
} from "./currency";
import {
  estimateHotelIntelligence,
  type HotelStayTierId,
} from "./hotelIntelligence";
import {
  calculateTripBudget,
  DESTINATION_COST_REFERENCES,
  getDestinationCostReference,
  type TripBudgetAssumptionsInput,
  type TripBudgetCategory,
  type TripBudgetResult,
} from "./tripBudget";

export const DEFAULT_MAX_FRESHNESS_MINUTES = 48 * 60;

export type TripAdvisorHotelTier = Extract<
  HotelStayTierId,
  "budget" | "three_star" | "four_star"
>;

function isValidHotelTier(value: unknown): value is TripAdvisorHotelTier {
  return value === "budget" || value === "three_star" || value === "four_star";
}

export interface TripAdvisorInput {
  origin: string;
  budget: number;
  days: number;
  travelers?: number;
  maxFreshnessMinutes?: number;
  assumptions?: TripBudgetAssumptionsInput;
  /** Opt in to itemized destination-reference budgeting via calculateTripBudget. */
  useDestinationReferences?: boolean;
  /** Optional hotel tier used to derive accommodationPerNightVnd when useDestinationReferences is enabled. */
  hotelTier?: TripAdvisorHotelTier;
}

export interface TripAdvice {
  deal: Deal;
  observedFlightTotalVnd: number;
  assumedDestinationTotalVnd: number;
  estimatedTripBudget: number;
  budgetRemaining: number;
  fitScore: number;
  reason: string;
  isPartialEstimate: boolean;
  hasUnknownAssumptions: boolean;
  unknownCategories: TripBudgetCategory[];
  hasDestinationReference: boolean;
  tripBudget: TripBudgetResult;
  epistemicDisclaimerVi: string;
}

function resolveDealCurrency(currency: unknown): SupportedCurrency | null {
  if (currency === undefined || currency === null || currency === "") {
    return "VND";
  }
  if (typeof currency !== "string") return null;
  if (currency === "VND") return "VND";
  const normalized = currency.trim().toUpperCase();
  return isSupportedCurrency(normalized) ? normalized : null;
}

function normalizeDealFareToVnd(deal: Deal): number | null {
  const currency = resolveDealCurrency(deal.currency);
  if (!currency) return null;
  const config = CURRENCY_CONFIG[currency];
  if (!config || !Number.isFinite(config.vndPerUnit) || config.vndPerUnit <= 0) {
    return null;
  }
  const vnd = currency === "VND" ? deal.realTotal : Math.round(deal.realTotal * config.vndPerUnit);
  return Number.isFinite(vnd) && vnd > 0 ? vnd : null;
}

export function isDealFreshAndValid(deal: Deal, maxFreshnessMinutes: number): boolean {
  if (!deal || typeof deal !== "object") return false;
  if (!deal.id || !deal.fromCode?.trim() || !deal.toCode?.trim()) return false;
  if (!Number.isFinite(deal.realTotal) || deal.realTotal <= 0) return false;
  if (!Number.isFinite(deal.price) || deal.price <= 0) return false;
  if (normalizeDealFareToVnd(deal) === null) return false;
  if (deal.linkKind === "stale" || deal.linkKind === "historical") return false;
  if (
    typeof deal.freshnessMinutes === "number" &&
    (!Number.isFinite(deal.freshnessMinutes) ||
      deal.freshnessMinutes < 0 ||
      deal.freshnessMinutes > maxFreshnessMinutes)
  ) {
    return false;
  }
  return true;
}

const LEGACY_UNKNOWN_CATEGORIES: TripBudgetCategory[] = [];
const LEGACY_DISCLAIMER_VI =
  "Giá vé máy bay là dữ liệu quan sát; chi phí sinh hoạt theo ngày là mức ước tính tham khảo.";
const VND_FORMATTER = new Intl.NumberFormat("vi-VN");

function buildLegacyTripBudget(
  destinationCode: string,
  isDomestic: boolean,
  nights: number,
  days: number,
  observedFlightTotalVnd: number,
  assumedDestinationTotalVnd: number,
  estimatedTotalTripBudgetVnd: number,
): TripBudgetResult {
  const reference = getDestinationCostReference(destinationCode, isDomestic);
  return {
    destinationCode: reference.destinationCode,
    nights,
    days,
    travelers: 1,
    reference,
    observedFlightTotalVnd,
    lodgingTotalVnd: null,
    dailyLivingTotalVnd: assumedDestinationTotalVnd,
    visaEntryTotalVnd: null,
    insuranceTotalVnd: null,
    destinationKnownSubtotalVnd: assumedDestinationTotalVnd,
    contingencyPercent: 0,
    contingencyBufferVnd: 0,
    estimatedDestinationTotalVnd: assumedDestinationTotalVnd,
    estimatedTotalTripBudgetVnd,
    hasUnknownFlightFare: false,
    hasUnknownAssumptions: false,
    unknownCategories: LEGACY_UNKNOWN_CATEGORIES,
    isPartialEstimate: false,
    items: [],
    epistemicDisclaimerVi: LEGACY_DISCLAIMER_VI,
  };
}

export function buildTripAdvice(deals: readonly Deal[], input: TripAdvisorInput): TripAdvice[] {
  const budget = input.budget;
  const days = input.days;
  if (!Number.isFinite(budget) || budget <= 0 || !Number.isInteger(days) || days < 1) {
    return [];
  }

  const origin = (input.origin || "").trim().toUpperCase();
  if (!origin) return [];

  const useEpistemicBudget = Boolean(
    input.useDestinationReferences ||
      input.travelers !== undefined ||
      input.assumptions !== undefined,
  );
  const travelers =
    input.travelers !== undefined && Number.isFinite(input.travelers) && input.travelers >= 1
      ? Math.min(20, Math.round(input.travelers))
      : 1;
  const nights = Math.max(1, days - 1);
  const maxFreshnessMinutes =
    typeof input.maxFreshnessMinutes === "number" &&
    Number.isFinite(input.maxFreshnessMinutes) &&
    input.maxFreshnessMinutes >= 0
      ? input.maxFreshnessMinutes
      : DEFAULT_MAX_FRESHNESS_MINUTES;

  const results: TripAdvice[] = [];

  for (let i = 0; i < deals.length; i++) {
    const deal = deals[i];
    if (!isDealFreshAndValid(deal, maxFreshnessMinutes)) continue;
    if (deal.fromCode.trim().toUpperCase() !== origin) continue;

    const observedFlightTotalVnd = normalizeDealFareToVnd(deal);
    if (observedFlightTotalVnd === null) continue;

    const destinationCode = deal.toCode.trim().toUpperCase();
    const isDomestic = deal.tripType === "domestic";
    const hasDestinationReference = Boolean(DESTINATION_COST_REFERENCES[destinationCode]);

    if (!useEpistemicBudget) {
      const dailyCost = isDomestic ? 700_000 : 1_200_000;
      const assumedDestinationTotalVnd = days * dailyCost;
      const estimatedTripBudget = observedFlightTotalVnd + assumedDestinationTotalVnd;
      const budgetRemaining = budget - estimatedTripBudget;
      if (budgetRemaining < 0) continue;

      const baseScore = Number(deal.dealScore ?? deal.aiInsight?.savingScore) || 0;
      const budgetPenalty = Math.min(10, Math.max(0, (estimatedTripBudget / budget) * 10));
      const fitScore = Math.max(0, Math.min(100, Math.round(baseScore - budgetPenalty)));
      const dailyRateLabel = isDomestic ? "700.000 VND/ngày" : "1.200.000 VND/ngày";
      const reason =
        `${deal.to} phù hợp vì giá vé tốt (${observedFlightTotalVnd} VND) ` +
        `và tổng chi phí ước tính (gồm ${dailyRateLabel} sinh hoạt) vẫn nằm trong ngân sách.`;

      results.push({
        deal,
        observedFlightTotalVnd,
        assumedDestinationTotalVnd,
        estimatedTripBudget,
        budgetRemaining,
        fitScore,
        reason,
        isPartialEstimate: false,
        hasUnknownAssumptions: false,
        unknownCategories: LEGACY_UNKNOWN_CATEGORIES,
        hasDestinationReference,
        tripBudget: buildLegacyTripBudget(
          destinationCode,
          isDomestic,
          nights,
          days,
          observedFlightTotalVnd,
          assumedDestinationTotalVnd,
          estimatedTripBudget,
        ),
        epistemicDisclaimerVi: LEGACY_DISCLAIMER_VI,
      });
      continue;
    }

    let effectiveAssumptions = input.assumptions;
    if (
      input.useDestinationReferences &&
      isValidHotelTier(input.hotelTier) &&
      input.assumptions?.accommodationPerNightVnd === undefined
    ) {
      const hotelIntel = estimateHotelIntelligence({
        destinationCode,
        isDomestic,
        nights,
        travelers,
        departDate: deal.departDate,
      });
      const selectedTier = hotelIntel.tiers.find((tier) => tier.tier === input.hotelTier);
      if (selectedTier) {
        effectiveAssumptions = {
          ...input.assumptions,
          accommodationPerNightVnd: selectedTier.adjustedNightlyVnd * hotelIntel.rooms,
        };
      }
    }

    const tripBudget = calculateTripBudget({
      flightFareVnd: observedFlightTotalVnd,
      destinationCode,
      isDomestic,
      nights,
      travelers,
      assumptions: effectiveAssumptions,
    });

    if (
      tripBudget.observedFlightTotalVnd === null ||
      tripBudget.estimatedDestinationTotalVnd === null ||
      tripBudget.estimatedTotalTripBudgetVnd === null
    ) {
      continue;
    }

    const estimatedTripBudget = tripBudget.estimatedTotalTripBudgetVnd;
    const budgetRemaining = budget - estimatedTripBudget;
    if (budgetRemaining < 0) continue;

    const baseScore = Number(deal.dealScore ?? deal.aiInsight?.savingScore) || 0;
    const budgetPenalty = Math.min(10, Math.max(0, (estimatedTripBudget / budget) * 10));
    const fitScore = Math.max(0, Math.min(100, Math.round(baseScore - budgetPenalty)));

    const partialNote = tripBudget.isPartialEstimate
      ? " (ước tính một phần: có khoản mục chưa rõ, không ép về 0 đ)"
      : "";
    const reason =
      `${deal.to} phù hợp vì giá vé quan sát (${VND_FORMATTER.format(tripBudget.observedFlightTotalVnd)} đ) ` +
      `và chi phí giả định tại ${tripBudget.reference.labelVi} (${nights} đêm) nằm trong ngân sách${partialNote}.`;

    results.push({
      deal,
      observedFlightTotalVnd: tripBudget.observedFlightTotalVnd,
      assumedDestinationTotalVnd: tripBudget.estimatedDestinationTotalVnd,
      estimatedTripBudget,
      budgetRemaining,
      fitScore,
      reason,
      isPartialEstimate: tripBudget.isPartialEstimate,
      hasUnknownAssumptions: tripBudget.hasUnknownAssumptions,
      unknownCategories: tripBudget.unknownCategories,
      hasDestinationReference,
      tripBudget,
      epistemicDisclaimerVi: tripBudget.epistemicDisclaimerVi,
    });
  }

  results.sort((a, b) => b.fitScore - a.fitScore || a.estimatedTripBudget - b.estimatedTripBudget);
  return results;
}
