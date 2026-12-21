import type { Deal } from "../data/deals";
import { compareTrueCostWithVietnamAirlines, getCarrier20kgBaggageTariff } from "./costEpistemic";

/**
 * Cost of one 20kg bag for the whole trip. 0 = included, null = we do not know.
 * Unknown must never be shown as free.
 */
export function checkedBagFee(fare: Deal): number | null {
  const cost = compareTrueCostWithVietnamAirlines({
    basePrice: fare.price,
    airlineCode: fare.airlineCode,
    airline: fare.airline,
    isInternational: fare.region !== "domestic",
    tripLegs: fare.returnDate ? 2 : 1,
  }).candidateBaggage20kgVnd;
  if (cost > 0) return cost;
  return getCarrier20kgBaggageTariff(fare.airlineCode || fare.airline) ? 0 : null;
}
