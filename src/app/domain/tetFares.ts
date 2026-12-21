import type { Deal } from "../data/deals";
import { checkedBagFee } from "./checkedBag";
import { TET_2027_PRIORITY_ROUTES, type TetDirection, type TetRouteDefinition } from "./tet2027";

export type TetPeriod = "before" | "peak" | "after";

/** Departure dates by direction. Lunar New Year's Day is 2027-02-06. */
export const TET_PERIODS: Record<TetDirection, Record<TetPeriod, [string, string]>> = {
  outbound_home: { before: ["2027-01-25", "2027-01-29"], peak: ["2027-01-30", "2027-02-04"], after: ["2027-02-05", "2027-02-06"] },
  return_work: { before: ["2027-02-08", "2027-02-10"], peak: ["2027-02-11", "2027-02-15"], after: ["2027-02-16", "2027-02-20"] },
};

export interface TetFare {
  fare: Deal;
  /** Fare plus one 20kg bag. When the bag fee is unknown, the fare alone and bagKnown = false. */
  total: number;
  bagKnown: boolean;
}

export interface TetRow {
  route: TetRouteDefinition;
  fares: Record<TetPeriod, TetFare | null>;
}

export function buildTetRows(fares: Deal[], direction: TetDirection): TetRow[] {
  const cheapest = (route: TetRouteDefinition, [from, to]: [string, string]): TetFare | null =>
    fares
      .filter((fare) => {
        const day = fare.departDate.slice(0, 10);
        return fare.fromCode === route.origin && fare.toCode === route.destination && day >= from && day <= to && fare.price > 0;
      })
      .map((fare) => {
        const bag = checkedBagFee(fare);
        return { fare, total: fare.price + (bag ?? 0), bagKnown: bag != null };
      })
      .sort((a, b) => a.total - b.total)[0] ?? null;

  return TET_2027_PRIORITY_ROUTES.filter((route) => route.direction === direction).map((route) => ({
    route,
    fares: {
      before: cheapest(route, TET_PERIODS[direction].before),
      peak: cheapest(route, TET_PERIODS[direction].peak),
      after: cheapest(route, TET_PERIODS[direction].after),
    },
  }));
}
