import type { Deal } from "../data/deals";
import { nightsBetween } from "../lib/format";
import { FRESH_FARE_MINUTES } from "./priceVerdict";

export type ExploreSort = "price" | "saving" | "soonest";

export interface ExploreFilters {
  from: string;
  month: string;
  budget: number | null;
  direct: boolean;
  weekend: boolean;
  region: string;
  q: string;
  sort: ExploreSort;
}

export interface Destination {
  code: string;
  fare: Deal;
  options: number;
}

/** Leaves Thursday to Saturday, back Sunday or Monday, at most 4 nights. */
export function isWeekendTrip(depart: string, back?: string): boolean {
  const nights = nightsBetween(depart, back);
  if (nights == null || nights > 4) return false;
  const day = (date: string) => new Date(`${date.slice(0, 10)}T00:00:00Z`).getUTCDay();
  return [4, 5, 6].includes(day(depart)) && [0, 1].includes(day(back!));
}

/**
 * How far a fare is from its usual price, in percent: negative is cheaper, positive is dearer.
 * Null unless we can defend it: enough history, verified, fresh, and at least 5% away.
 */
export function provenChange(fare: Deal): number | null {
  if (fare.discountPercent == null || fare.needsVerification) return null;
  if ((fare.historicalDays ?? 0) < 8 || (fare.confidence ?? 0) < 0.5) return null;
  if ((fare.freshnessMinutes ?? Number.POSITIVE_INFINITY) > FRESH_FARE_MINUTES) return null;
  const percent = fare.discountPercent > 0 || !fare.baselinePrice
    ? -fare.discountPercent
    : (fare.price / fare.baselinePrice - 1) * 100;
  return Math.abs(percent) < 5 ? null : Math.round(percent);
}

/** The saving part of provenChange, as a positive number. */
export function provenSaving(fare: Deal): number | null {
  const change = provenChange(fare);
  return change != null && change < 0 ? -change : null;
}

const plain = (text: string) =>
  text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

/** Which fare stands for its destination: the biggest proven saving when sorting by saving, otherwise the cheapest. */
function representativeBeats(candidate: Deal, current: Deal, sort: ExploreSort): boolean {
  if (sort === "saving") {
    const a = provenSaving(candidate) ?? 0;
    const b = provenSaving(current) ?? 0;
    return a !== b ? a > b : candidate.price < current.price;
  }
  if (sort === "soonest") return candidate.departDate < current.departDate || (candidate.departDate === current.departDate && candidate.price < current.price);
  return candidate.price < current.price;
}

/** The fare that stands for each destination, see representativeBeats. */
export function findDestinations(fares: Deal[], filters: ExploreFilters, today = new Date().toISOString().slice(0, 10)): Destination[] {
  const query = plain(filters.q.trim());
  const byCode = new Map<string, Destination>();
  for (const fare of fares) {
    if (fare.fromCode !== filters.from || !(fare.price > 0) || fare.departDate < today) continue;
    if (filters.month && !fare.departDate.startsWith(filters.month)) continue;
    if (filters.budget != null && fare.price > filters.budget) continue;
    if (filters.direct && fare.stops > 0) continue;
    if (filters.weekend && !isWeekendTrip(fare.departDate, fare.returnDate)) continue;
    if (filters.region && fare.region !== filters.region) continue;
    if (query && !plain(`${fare.to} ${fare.toCode} ${fare.country}`).includes(query)) continue;
    const known = byCode.get(fare.toCode);
    if (!known) byCode.set(fare.toCode, { code: fare.toCode, fare, options: 1 });
    else {
      known.options += 1;
      if (representativeBeats(fare, known.fare, filters.sort)) known.fare = fare;
    }
  }
  return [...byCode.values()].sort((a, b) => {
    if (filters.sort === "soonest") return a.fare.departDate.localeCompare(b.fare.departDate) || a.fare.price - b.fare.price;
    if (filters.sort === "saving") return (provenSaving(b.fare) ?? 0) - (provenSaving(a.fare) ?? 0) || a.fare.price - b.fare.price;
    return a.fare.price - b.fare.price;
  });
}
