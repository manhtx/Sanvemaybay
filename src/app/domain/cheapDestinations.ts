import { Deal } from "../data/deals";
import { getDestinationVisual } from "../data/destinations";
import { compareTrueCostWithVietnamAirlines } from "./costEpistemic";

export interface CheapDestinationItem {
  destinationCode: string;
  destinationName: string;
  country: string;
  flag: string;
  originCode: string;
  originName: string;
  lowestBasePrice: number;
  lowestEffectivePrice: number;
  baggage20kgAddedVnd: number;
  bestDeal: Deal;
  optionCount: number;
  hasDirectFlight: boolean;
  freshnessHours: number | null;
}

export interface CheapDestinationsFilter {
  originCode?: string; // "ALL" or IATA like "HAN"
  departMonth?: string; // "ALL" or "YYYY-MM"
  maxBudgetVnd?: number | null;
  include20kgBaggage?: boolean;
  maxFreshnessHours?: number;
  query?: string;
  nowIso?: string;
}

function getAgeHours(deal: Deal, nowMs: number): number | null {
  if (typeof deal.freshnessMinutes === "number" && Number.isFinite(deal.freshnessMinutes)) {
    return Math.max(0, Math.round((deal.freshnessMinutes / 60) * 10) / 10);
  }
  if (deal.observedAt) {
    const parsed = Date.parse(deal.observedAt);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.round(((nowMs - parsed) / 3_600_000) * 10) / 10);
    }
  }
  return null;
}

export function rankCheapDestinations(
  fares: Deal[],
  filter: CheapDestinationsFilter,
): CheapDestinationItem[] {
  const originFilter = (filter.originCode ?? "ALL").trim().toUpperCase();
  const monthFilter = (filter.departMonth ?? "ALL").trim();
  const maxBudget =
    filter.maxBudgetVnd != null && filter.maxBudgetVnd > 0 ? filter.maxBudgetVnd : null;
  const include20kg = Boolean(filter.include20kgBaggage);
  const maxFreshnessHours = filter.maxFreshnessHours ?? 48;
  const nowMs = filter.nowIso ? Date.parse(filter.nowIso) : Date.now();
  const q = (filter.query ?? "").trim().toLocaleLowerCase("vi");

  const groups = new Map<
    string,
    {
      deals: Array<{
        deal: Deal;
        effectivePrice: number;
        baggage20kgVnd: number;
        ageHours: number | null;
      }>;
    }
  >();

  for (const deal of fares) {
    if (!(deal.price > 0) || !deal.departDate) continue;

    if (originFilter !== "ALL" && deal.fromCode.toUpperCase() !== originFilter) {
      continue;
    }
    if (monthFilter !== "ALL" && !deal.departDate.startsWith(monthFilter)) {
      continue;
    }

    const ageHours = getAgeHours(deal, nowMs);
    if (ageHours !== null && ageHours > maxFreshnessHours) {
      continue;
    }

    if (q) {
      const haystack = `${deal.to} ${deal.toCode} ${deal.country} ${deal.from} ${deal.fromCode}`.toLocaleLowerCase("vi");
      if (!haystack.includes(q)) continue;
    }

    const isInternational =
      deal.tripType === "international" ||
      (deal.region !== "domestic" && deal.country !== "Việt Nam");
    const legs: 1 | 2 = deal.returnDate ? 2 : 1;
    const comp = compareTrueCostWithVietnamAirlines({
      basePrice: deal.price,
      airlineCode: deal.airlineCode,
      airline: deal.airline,
      isInternational,
      tripLegs: legs,
    });
    const baggage20kgVnd = include20kg ? comp.candidateBaggage20kgVnd : 0;
    const effectivePrice = deal.price + baggage20kgVnd;

    if (maxBudget !== null && effectivePrice > maxBudget) {
      continue;
    }

    const groupKey =
      originFilter === "ALL"
        ? `${deal.fromCode.toUpperCase()}:${deal.toCode.toUpperCase()}`
        : deal.toCode.toUpperCase();
    const group = groups.get(groupKey) ?? { deals: [] };
    group.deals.push({ deal, effectivePrice, baggage20kgVnd, ageHours });
    groups.set(groupKey, group);
  }

  const results: CheapDestinationItem[] = [];
  for (const [, group] of groups.entries()) {
    const sorted = [...group.deals].sort((a, b) => {
      if (a.effectivePrice !== b.effectivePrice) return a.effectivePrice - b.effectivePrice;
      const aVerify = a.deal.needsVerification ? 1 : 0;
      const bVerify = b.deal.needsVerification ? 1 : 0;
      return aVerify - bVerify;
    });
    const best = sorted[0];
    results.push({
      destinationCode: best.deal.toCode.toUpperCase(),
      destinationName: best.deal.to,
      country: best.deal.country,
      flag: getDestinationVisual(best.deal.toCode, best.deal.to, best.deal.country).flag,
      originCode: best.deal.fromCode.toUpperCase(),
      originName: best.deal.from,
      lowestBasePrice: best.deal.price,
      lowestEffectivePrice: best.effectivePrice,
      baggage20kgAddedVnd: best.baggage20kgVnd,
      bestDeal: best.deal,
      optionCount: group.deals.length,
      hasDirectFlight: group.deals.some((d) => d.deal.stops === 0),
      freshnessHours: best.ageHours,
    });
  }

  return results.sort((a, b) => a.lowestEffectivePrice - b.lowestEffectivePrice);
}
