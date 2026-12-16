import { Deal } from "../data/deals";
import { CalendarPriceTier } from "./routeCalendar";

export const DEFAULT_TRIP_DURATIONS = [3, 4, 5, 6, 7] as const;
export const DEFAULT_MATRIX_MAX_FRESHNESS_HOURS = 48;

export interface TripMatrixCombination {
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
}

export interface TripMatrixCell {
  durationDays: number;
  outboundDate: string;
  returnDate: string;
  combination: TripMatrixCombination | null;
  tier: CalendarPriceTier;
}

export interface TripMatrixRow {
  outboundDate: string;
  bestOutboundPrice: number;
  outboundFreshnessHours: number | null;
  outboundFreshnessLabel: string;
  cells: Record<number, TripMatrixCell>;
}

export interface TripMatrixSummary {
  origin: string;
  destination: string;
  durations: number[];
  rows: TripMatrixRow[];
  combinations: TripMatrixCombination[];
  cheapestCombination: TripMatrixCombination | null;
  medianTotalPrice: number | null;
  observedCombinationCount: number;
  staleExcludedCount: number;
  invalidExcludedCount: number;
}

export interface BuildTripMatrixInput {
  origin: string;
  destination: string;
  outboundFares: Deal[];
  returnFares: Deal[];
  durations?: number[];
  maxFreshnessHours?: number;
  directOnly?: boolean;
  nowIso?: string;
  startDate?: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateUtc(raw?: string): Date | null {
  if (!raw) return null;
  const trimmed = raw.trim().slice(0, 10);
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [year, month, day] = trimmed.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function addDaysIso(isoDate: string, days: number): string {
  const base = parseIsoDateUtc(isoDate);
  if (!base) return isoDate;
  const shifted = new Date(base.getTime() + days * 86_400_000);
  return shifted.toISOString().slice(0, 10);
}

function computeFreshnessHours(deal: Deal, nowMs: number): number | null {
  if (typeof deal.freshnessMinutes === "number" && Number.isFinite(deal.freshnessMinutes)) {
    return Math.max(0, Math.round((deal.freshnessMinutes / 60) * 10) / 10);
  }
  if (deal.observedAt) {
    const obs = Date.parse(deal.observedAt);
    if (Number.isFinite(obs)) {
      return Math.max(0, Math.round(((nowMs - obs) / (1000 * 3600)) * 10) / 10);
    }
  }
  return null;
}

function formatFreshnessLabel(hours: number | null): string {
  if (hours === null) return "Đã quan sát";
  if (hours < 1) return "<1h trước";
  return `${Math.round(hours)}h trước`;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function normalizeDurations(durations?: number[]): number[] {
  const source = durations && durations.length > 0 ? durations : [...DEFAULT_TRIP_DURATIONS];
  const unique = new Set<number>();
  for (const d of source) {
    if (Number.isInteger(d) && d >= 1 && d <= 30) {
      unique.add(d);
    }
  }
  return unique.size > 0
    ? [...unique].sort((a, b) => a - b)
    : [...DEFAULT_TRIP_DURATIONS];
}

interface BestDailyFare {
  deal: Deal;
  freshnessHours: number | null;
}

function indexBestFaresByDate(input: {
  fares: Deal[];
  expectedOrigin: string;
  expectedDestination: string;
  maxFreshnessHours: number;
  directOnly: boolean;
  nowMs: number;
  minDate: string | null;
}): {
  byDate: Map<string, BestDailyFare>;
  staleExcludedCount: number;
  invalidExcludedCount: number;
} {
  let staleExcludedCount = 0;
  let invalidExcludedCount = 0;
  const buckets = new Map<string, Array<{ deal: Deal; freshnessHours: number | null }>>();

  for (const fare of input.fares) {
    const fromCode = fare.fromCode?.trim().toUpperCase();
    const toCode = fare.toCode?.trim().toUpperCase();
    if (fromCode !== input.expectedOrigin || toCode !== input.expectedDestination) {
      continue;
    }

    if (!Number.isFinite(fare.price) || fare.price <= 0) {
      invalidExcludedCount += 1;
      continue;
    }
    if (!Number.isFinite(fare.stops) || fare.stops < 0) {
      invalidExcludedCount += 1;
      continue;
    }
    if (input.directOnly && fare.stops > 0) {
      continue;
    }

    const parsedDate = parseIsoDateUtc(fare.departDate);
    if (!parsedDate) {
      invalidExcludedCount += 1;
      continue;
    }
    const dateKey = parsedDate.toISOString().slice(0, 10);
    if (input.minDate && dateKey < input.minDate) {
      continue;
    }

    const ageHours = computeFreshnessHours(fare, input.nowMs);
    if (ageHours !== null && ageHours > input.maxFreshnessHours) {
      staleExcludedCount += 1;
      continue;
    }

    const list = buckets.get(dateKey) ?? [];
    list.push({ deal: fare, freshnessHours: ageHours });
    buckets.set(dateKey, list);
  }

  const byDate = new Map<string, BestDailyFare>();
  for (const [dateKey, entries] of buckets.entries()) {
    entries.sort((a, b) => {
      if (a.deal.price !== b.deal.price) return a.deal.price - b.deal.price;
      const aVerify = a.deal.needsVerification ? 1 : 0;
      const bVerify = b.deal.needsVerification ? 1 : 0;
      if (aVerify !== bVerify) return aVerify - bVerify;
      const aAge = a.freshnessHours ?? Number.POSITIVE_INFINITY;
      const bAge = b.freshnessHours ?? Number.POSITIVE_INFINITY;
      if (aAge !== bAge) return aAge - bAge;
      return a.deal.id.localeCompare(b.deal.id);
    });
    byDate.set(dateKey, entries[0]);
  }

  return { byDate, staleExcludedCount, invalidExcludedCount };
}

function combineFreshness(a: number | null, b: number | null): number | null {
  if (a !== null && b !== null) return Math.max(a, b);
  return a ?? b ?? null;
}

export function buildTripMatrix(input: BuildTripMatrixInput): TripMatrixSummary {
  const origin = input.origin.trim().toUpperCase();
  const destination = input.destination.trim().toUpperCase();
  const durations = normalizeDurations(input.durations);
  const maxFreshnessHours = input.maxFreshnessHours ?? DEFAULT_MATRIX_MAX_FRESHNESS_HOURS;
  const directOnly = Boolean(input.directOnly);
  const nowDate = input.nowIso ? new Date(input.nowIso) : new Date();
  const nowMs = Number.isFinite(nowDate.getTime()) ? nowDate.getTime() : Date.now();
  const minDate = parseIsoDateUtc(input.startDate)?.toISOString().slice(0, 10) ?? null;

  if (!origin || !destination || origin === destination) {
    return {
      origin,
      destination,
      durations,
      rows: [],
      combinations: [],
      cheapestCombination: null,
      medianTotalPrice: null,
      observedCombinationCount: 0,
      staleExcludedCount: 0,
      invalidExcludedCount: 0,
    };
  }

  const outboundIndex = indexBestFaresByDate({
    fares: input.outboundFares,
    expectedOrigin: origin,
    expectedDestination: destination,
    maxFreshnessHours,
    directOnly,
    nowMs,
    minDate,
  });

  const returnIndex = indexBestFaresByDate({
    fares: input.returnFares,
    expectedOrigin: destination,
    expectedDestination: origin,
    maxFreshnessHours,
    directOnly,
    nowMs,
    minDate,
  });

  const combinations: TripMatrixCombination[] = [];
  const sortedOutboundDates = [...outboundIndex.byDate.keys()].sort();

  for (const outboundDate of sortedOutboundDates) {
    const outEntry = outboundIndex.byDate.get(outboundDate)!;
    for (const durationDays of durations) {
      const returnDate = addDaysIso(outboundDate, durationDays);
      const retEntry = returnIndex.byDate.get(returnDate);
      if (!retEntry) continue;

      const outCurrency = (outEntry.deal.currency || "VND").trim().toUpperCase();
      const retCurrency = (retEntry.deal.currency || "VND").trim().toUpperCase();
      if (outCurrency !== retCurrency) continue;

      const combinedFreshnessHours = combineFreshness(
        outEntry.freshnessHours,
        retEntry.freshnessHours,
      );

      combinations.push({
        id: `${outboundDate}_${durationDays}d_${outEntry.deal.id}_${retEntry.deal.id}`,
        origin,
        destination,
        outboundDate,
        returnDate,
        durationDays,
        totalPrice: outEntry.deal.price + retEntry.deal.price,
        currency: outCurrency,
        outboundDeal: outEntry.deal,
        returnDeal: retEntry.deal,
        outboundFreshnessHours: outEntry.freshnessHours,
        returnFreshnessHours: retEntry.freshnessHours,
        combinedFreshnessHours,
        freshnessLabel: formatFreshnessLabel(combinedFreshnessHours),
        needsVerification: Boolean(
          outEntry.deal.needsVerification || retEntry.deal.needsVerification,
        ),
      });
    }
  }

  combinations.sort((a, b) => {
    if (a.totalPrice !== b.totalPrice) return a.totalPrice - b.totalPrice;
    const aVerify = a.needsVerification ? 1 : 0;
    const bVerify = b.needsVerification ? 1 : 0;
    if (aVerify !== bVerify) return aVerify - bVerify;
    const aAge = a.combinedFreshnessHours ?? Number.POSITIVE_INFINITY;
    const bAge = b.combinedFreshnessHours ?? Number.POSITIVE_INFINITY;
    if (aAge !== bAge) return aAge - bAge;
    if (a.outboundDate !== b.outboundDate) {
      return a.outboundDate.localeCompare(b.outboundDate);
    }
    return a.durationDays - b.durationDays;
  });

  const cheapestCombination = combinations[0] ?? null;
  const sortedPrices = combinations.map((c) => c.totalPrice).sort((a, b) => a - b);
  const lowestPrice = sortedPrices.length > 0 ? sortedPrices[0] : null;
  const p25 = sortedPrices.length > 0 ? quantile(sortedPrices, 0.25) : 0;
  const p50 = sortedPrices.length > 0 ? Math.round(quantile(sortedPrices, 0.5)) : null;
  const p75 = sortedPrices.length > 0 ? quantile(sortedPrices, 0.75) : 0;

  const comboLookup = new Map<string, TripMatrixCombination>();
  for (const combo of combinations) {
    comboLookup.set(`${combo.outboundDate}|${combo.durationDays}`, combo);
  }

  const rows: TripMatrixRow[] = [];
  for (const outboundDate of sortedOutboundDates) {
    const outEntry = outboundIndex.byDate.get(outboundDate)!;
    const cells: Record<number, TripMatrixCell> = {};
    let hasAnyCombination = false;

    for (const durationDays of durations) {
      const returnDate = addDaysIso(outboundDate, durationDays);
      const combo = comboLookup.get(`${outboundDate}|${durationDays}`) ?? null;
      let tier: CalendarPriceTier = "empty";
      if (combo) {
        hasAnyCombination = true;
        if (lowestPrice !== null && combo.totalPrice === lowestPrice) {
          tier = "cheapest";
        } else if (combo.totalPrice <= p25) {
          tier = "low";
        } else if (combo.totalPrice <= p75) {
          tier = "typical";
        } else {
          tier = "high";
        }
      }
      cells[durationDays] = {
        durationDays,
        outboundDate,
        returnDate,
        combination: combo,
        tier,
      };
    }

    if (hasAnyCombination) {
      rows.push({
        outboundDate,
        bestOutboundPrice: outEntry.deal.price,
        outboundFreshnessHours: outEntry.freshnessHours,
        outboundFreshnessLabel: formatFreshnessLabel(outEntry.freshnessHours),
        cells,
      });
    }
  }

  return {
    origin,
    destination,
    durations,
    rows,
    combinations,
    cheapestCombination,
    medianTotalPrice: p50,
    observedCombinationCount: combinations.length,
    staleExcludedCount:
      outboundIndex.staleExcludedCount + returnIndex.staleExcludedCount,
    invalidExcludedCount:
      outboundIndex.invalidExcludedCount + returnIndex.invalidExcludedCount,
  };
}
