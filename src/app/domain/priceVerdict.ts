import type { PricePoint } from "../data/deals";

export type VerdictLevel = "good" | "typical" | "high" | "unknown" | "outdated";

export interface PriceVerdict {
  level: VerdictLevel;
  /** Days with at least one scan inside the window. */
  days: number;
  low: number | null;
  typical: number | null;
  high: number | null;
  /** Negative = cheaper than typical. Null when there is not enough history. */
  differencePercent: number | null;
}

export const MIN_HISTORY_DAYS = 8;
export const HISTORY_WINDOW_DAYS = 90;
export const FRESH_FARE_MINUTES = 48 * 60;
const MEANINGFUL_DIFFERENCE = 10;

function quantile(sorted: number[], q: number): number {
  const position = (sorted.length - 1) * q;
  const base = Math.floor(position);
  const next = sorted[Math.min(sorted.length - 1, base + 1)];
  return sorted[base] + (next - sorted[base]) * (position - base);
}

/**
 * Should I buy now? Compares today's lowest fare on a route with the lowest fare
 * seen on each earlier day. Says "unknown" rather than guess from thin history,
 * and "outdated" when the fare itself is too old to act on.
 */
export function judgePrice(input: {
  price: number | null;
  ageMinutes: number | null;
  history: PricePoint[];
  now?: Date;
}): PriceVerdict {
  const since = new Date((input.now ?? new Date()).getTime() - HISTORY_WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
  const lowestPerDay = new Map<string, number>();
  for (const { date, price } of input.history) {
    if (date < since || !(price > 0)) continue;
    lowestPerDay.set(date, Math.min(price, lowestPerDay.get(date) ?? Number.POSITIVE_INFINITY));
  }
  const prices = [...lowestPerDay.values()].sort((a, b) => a - b);
  const days = prices.length;
  const enough = days >= MIN_HISTORY_DAYS;
  const typical = enough ? quantile(prices, 0.5) : null;
  const summary = {
    days,
    low: enough ? quantile(prices, 0.1) : null,
    typical,
    high: enough ? quantile(prices, 0.9) : null,
  };

  if (input.price == null || typical == null) return { ...summary, level: "unknown", differencePercent: null };
  const differencePercent = Math.round(((input.price - typical) / typical) * 100);
  if (input.ageMinutes == null || input.ageMinutes > FRESH_FARE_MINUTES) {
    return { ...summary, level: "outdated", differencePercent };
  }
  const level = differencePercent <= -MEANINGFUL_DIFFERENCE ? "good" : differencePercent >= MEANINGFUL_DIFFERENCE ? "high" : "typical";
  return { ...summary, level, differencePercent };
}

/**
 * One point per day: the lowest price seen that day, from the stored history plus
 * the fares scanned most recently. Recent scans are often newer than the history table.
 */
export function mergeDailyLowest(history: PricePoint[], fares: { price: number; observedAt?: string; departDate?: string }[]): PricePoint[] {
  const lowest = new Map<string, number>();
  const keep = (date: string, price: number) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(price > 0)) return;
    lowest.set(date, Math.min(price, lowest.get(date) ?? Number.POSITIVE_INFINITY));
  };
  for (const point of history) keep(point.date, point.price);
  for (const fare of fares) keep((fare.observedAt ?? "").slice(0, 10), fare.price);
  return [...lowest].map(([date, price]) => ({ date, price })).sort((a, b) => a.date.localeCompare(b.date));
}
