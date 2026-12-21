import type { Deal } from "../data/deals";

export interface FareDay {
  date: string;
  fare: Deal | null;
  /** cheap = lowest quarter of the days with a fare; expensive = highest quarter */
  tier: "cheapest" | "cheap" | "normal" | "expensive" | "none";
}

export interface FareMonth {
  month: string;
  /** Empty cells before the 1st, Monday first. */
  offset: number;
  days: FareDay[];
}

function isoDay(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
}

/** Lowest fare by departure date, as whole months starting with the current one. */
export function buildFareCalendar(fares: Deal[], months = 4, today = new Date().toISOString().slice(0, 10)): FareMonth[] {
  const lowest = new Map<string, Deal>();
  for (const fare of fares) {
    const date = fare.departDate.slice(0, 10);
    if (date < today || !(fare.price > 0)) continue;
    const known = lowest.get(date);
    if (!known || fare.price < known.price) lowest.set(date, fare);
  }
  const prices = [...lowest.values()].map((fare) => fare.price).sort((a, b) => a - b);
  const at = (q: number) => prices[Math.floor((prices.length - 1) * q)];
  const tierOf = (price: number): FareDay["tier"] => {
    if (price === prices[0]) return "cheapest";
    // Too few days to talk about cheap and expensive ones.
    if (prices.length < 4) return "normal";
    if (price <= at(0.25)) return "cheap";
    return price >= at(0.75) ? "expensive" : "normal";
  };

  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: months }, (_, index) => {
    const first = new Date(Date.UTC(year, month - 1 + index, 1));
    const count = new Date(Date.UTC(year, month + index, 0)).getUTCDate();
    return {
      month: first.toISOString().slice(0, 7),
      offset: (first.getUTCDay() + 6) % 7,
      days: Array.from({ length: count }, (_, day) => {
        const date = isoDay(first.getUTCFullYear(), first.getUTCMonth(), day + 1);
        const fare = lowest.get(date) ?? null;
        return { date, fare, tier: fare ? tierOf(fare.price) : "none" };
      }),
    };
  });
}
