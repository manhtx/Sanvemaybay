import type { Deal } from "../data/deals";
import {
  compareTrueCostWithVietnamAirlines,
  getCarrier20kgBaggageTariff,
} from "./costEpistemic";

export interface SearchBaggage20kgComparison {
  hasKnownTariff: boolean;
  feeVnd: number | null;
  effectiveTotalVnd: number;
  isInternational: boolean;
  tripLegs: 1 | 2;
  tariffSourceName: string;
  tariffSourceUrl: string;
  tariffUpdatedAt: string;
  tariffNote: string;
}

export interface SearchBaggageResultEntry {
  deal: Deal;
  baggage20kg: SearchBaggage20kgComparison | null;
}

export interface BuildSearchBaggageViewOptions {
  include20kgBaggage?: boolean;
  sortByEffectiveTotal?: boolean;
}

/**
 * Computes a 20kg checked-baggage true-cost comparison entry for a single search
 * result without mutating the Deal, its Deal Score, or its observed base fare.
 * Never treats an unknown carrier's baggage fee as 0 VND.
 */
export function computeSearchBaggage20kgComparison(
  deal: Deal,
): SearchBaggage20kgComparison {
  const isInternational =
    deal.tripType === "international" ||
    (deal.region !== "domestic" &&
      deal.country !== "Việt Nam" &&
      deal.country !== "Vietnam");
  const tripLegs: 1 | 2 = deal.returnDate ? 2 : 1;
  const tariff = getCarrier20kgBaggageTariff(deal.airlineCode || deal.airline);
  const hasKnownTariff = tariff !== null;

  const comparison = compareTrueCostWithVietnamAirlines({
    basePrice: deal.price,
    airlineCode: deal.airlineCode,
    airline: deal.airline,
    isInternational,
    tripLegs,
  });

  // Never treat an unknown carrier's baggage fee as 0 VND.
  const feeVnd = hasKnownTariff
    ? comparison.candidateBaggage20kgVnd
    : comparison.candidateBaggage20kgVnd > 0
      ? comparison.candidateBaggage20kgVnd
      : null;

  const effectiveTotalVnd = feeVnd !== null ? deal.price + feeVnd : deal.price;

  return {
    hasKnownTariff,
    feeVnd,
    effectiveTotalVnd,
    isInternational,
    tripLegs,
    tariffSourceName: comparison.tariffSourceName,
    tariffSourceUrl: comparison.tariffSourceUrl,
    tariffUpdatedAt: comparison.tariffUpdatedAt,
    tariffNote: comparison.tariffNote,
  };
}

/**
 * Builds a pure 20kg checked-baggage view for SearchPage results by attaching
 * optional baggage comparison disclosures (`compareTrueCostWithVietnamAirlines`
 * & `getCarrier20kgBaggageTariff`) and optionally sorting by effective total
 * without mutating input deals or altering Deal Score / observed base fare.
 */
export function buildSearchBaggageView(
  deals: readonly Deal[],
  options: BuildSearchBaggageViewOptions = {},
): SearchBaggageResultEntry[] {
  if (!Array.isArray(deals) || deals.length === 0) {
    return [];
  }

  const include20kgBaggage = options.include20kgBaggage ?? false;
  const sortByEffectiveTotal = options.sortByEffectiveTotal ?? false;

  const entries: SearchBaggageResultEntry[] = deals.map((deal) => ({
    deal,
    baggage20kg: include20kgBaggage ? computeSearchBaggage20kgComparison(deal) : null,
  }));

  if (sortByEffectiveTotal) {
    entries.sort((a, b) => {
      const aPrice = a.baggage20kg ? a.baggage20kg.effectiveTotalVnd : a.deal.price;
      const bPrice = b.baggage20kg ? b.baggage20kg.effectiveTotalVnd : b.deal.price;
      return aPrice - bPrice;
    });
  }

  return entries;
}
