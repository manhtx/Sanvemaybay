import type { Deal } from "../data/deals";
import { FRESH_FARE_MINUTES } from "./priceVerdict";
import type { WatchIntent } from "./watch";

/** The cheapest known fare that satisfies a tracker. */
export function bestFareFor(watch: WatchIntent, fares: Deal[]): Deal | null {
  return fares.reduce<Deal | null>((best, fare) => {
    if (fare.fromCode !== watch.originCode || fare.toCode !== watch.destinationCode) return best;
    const day = fare.departDate.slice(0, 10);
    if (watch.dateFrom && day < watch.dateFrom) return best;
    if (watch.dateTo && day > watch.dateTo) return best;
    if (watch.maxStops != null && fare.stops > watch.maxStops) return best;
    return !best || fare.price < best.price ? fare : best;
  }, null);
}

/** A target only counts as reached on a fare fresh enough to act on. */
export function isReached(watch: WatchIntent, fare: Deal | null): boolean {
  if (!fare || !watch.targetPrice || watch.status === "paused" || watch.status === "expired") return false;
  return (fare.freshnessMinutes ?? Number.POSITIVE_INFINITY) <= FRESH_FARE_MINUTES && fare.price <= watch.targetPrice;
}
