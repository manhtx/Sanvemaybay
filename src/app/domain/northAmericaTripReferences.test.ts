import { describe, expect, it } from "vitest";
import { GLOBAL_HUBS } from "./globalHubs";
import {
  DESTINATION_HOTEL_REFERENCES,
  estimateHotelIntelligence,
  getDestinationHotelReference,
  NON_LIVE_HOTEL_DISCLOSURE_VI,
} from "./hotelIntelligence";
import {
  calculateTripBudget,
  DESTINATION_COST_REFERENCES,
  getDestinationCostReference,
} from "./tripBudget";

const NORTH_AMERICA_HUBS = ["LAX", "SFO"] as const;

describe("North America hubs (LAX, SFO) hotel & trip budget references", () => {
  it("provides non-fallback ASSUMED_REFERENCE hotel intelligence for LAX and SFO", () => {
    for (const code of NORTH_AMERICA_HUBS) {
      expect(DESTINATION_HOTEL_REFERENCES[code]).toBeDefined();

      const ref = getDestinationHotelReference(code.toLowerCase());
      expect(ref.destinationCode).toBe(code);
      expect(ref.isDomestic).toBe(false);
      expect(ref.isFallbackReference).toBe(false);
      expect(ref.budgetPerNightVnd).toBeGreaterThan(0);
      expect(ref.threeStarPerNightVnd).toBeGreaterThan(ref.budgetPerNightVnd);
      expect(ref.fourStarPerNightVnd).toBeGreaterThan(ref.threeStarPerNightVnd);
      expect(ref.overnightTransitPerNightVnd).toBeGreaterThan(0);

      const hotel = estimateHotelIntelligence({
        destinationCode: ` ${code.toLowerCase()} `,
      });
      expect(hotel.destinationCode).toBe(code);
      expect(hotel.reference.isFallbackReference).toBe(false);
      expect(hotel.isLiveAvailability).toBe(false);
      expect(hotel.epistemic).toBe("ASSUMED_REFERENCE");
      expect(hotel.nonLiveDisclosureVi).toBe(NON_LIVE_HOTEL_DISCLOSURE_VI);
      expect(hotel.tiers.map((t) => t.tier)).toEqual([
        "budget",
        "three_star",
        "four_star",
        "overnight_transit",
      ]);

      for (const tier of hotel.tiers) {
        expect(tier.isLiveAvailability).toBe(false);
        expect(tier.epistemic).toBe("ASSUMED_REFERENCE");
        expect(tier.adjustedNightlyVnd).toBeGreaterThan(0);
        expect(tier.totalForNightsVnd).toBeGreaterThan(0);
      }
    }
  });

  it("provides non-fallback ASSUMED_REFERENCE trip budget references for LAX and SFO", () => {
    for (const code of NORTH_AMERICA_HUBS) {
      expect(DESTINATION_COST_REFERENCES[code]).toBeDefined();

      const ref = getDestinationCostReference(code.toLowerCase());
      expect(ref.destinationCode).toBe(code);
      expect(ref.isDomestic).toBe(false);
      expect(ref.isFallbackReference).toBe(false);
      expect(ref.accommodationPerNightVnd).toBeGreaterThan(0);
      expect(ref.dailyMealsAndTransportVnd).toBeGreaterThan(0);
      expect(ref.visaOrEntryFeeVnd).toBeGreaterThan(0);
      expect(ref.travelInsurancePerTripVnd).toBeGreaterThan(0);

      // Omitted user assumptions preserve ASSUMED_REFERENCE and never collapse to 0
      const budget = calculateTripBudget({
        flightFareVnd: 22_000_000,
        destinationCode: code,
        nights: 5,
        travelers: 1,
      });

      expect(budget.destinationCode).toBe(code);
      expect(budget.reference.isFallbackReference).toBe(false);
      expect(budget.hasUnknownFlightFare).toBe(false);
      expect(budget.hasUnknownAssumptions).toBe(false);
      expect(budget.isPartialEstimate).toBe(false);
      expect(budget.lodgingTotalVnd).toBeGreaterThan(0);
      expect(budget.dailyLivingTotalVnd).toBeGreaterThan(0);
      expect(budget.visaEntryTotalVnd).toBeGreaterThan(0);
      expect(budget.insuranceTotalVnd).toBeGreaterThan(0);
      expect(budget.estimatedTotalTripBudgetVnd).toBeGreaterThan(22_000_000);

      for (const category of [
        "lodging",
        "daily_living",
        "visa_entry",
        "insurance",
        "contingency",
      ] as const) {
        const item = budget.items.find((entry) => entry.category === category);
        expect(item).toBeDefined();
        expect(item?.epistemic).toBe("ASSUMED_REFERENCE");
        expect(item?.amountVnd).toBeGreaterThan(0);
      }
    }
  });

  it("never collapses unknown flight fares or null assumptions to zero for LAX and SFO", () => {
    for (const code of NORTH_AMERICA_HUBS) {
      const unknownFlight = calculateTripBudget({
        flightFareVnd: null,
        destinationCode: code,
        nights: 4,
      });

      expect(unknownFlight.observedFlightTotalVnd).toBeNull();
      expect(unknownFlight.hasUnknownFlightFare).toBe(true);
      expect(unknownFlight.estimatedTotalTripBudgetVnd).toBeNull();
      expect(unknownFlight.unknownCategories).toContain("flight");

      const flightItem = unknownFlight.items.find(
        (entry) => entry.category === "flight",
      );
      expect(flightItem?.amountVnd).toBeNull();
      expect(flightItem?.epistemic).toBe("UNKNOWN");

      // Other omitted assumptions still preserve ASSUMED_REFERENCE
      const lodgingItem = unknownFlight.items.find(
        (entry) => entry.category === "lodging",
      );
      expect(lodgingItem?.epistemic).toBe("ASSUMED_REFERENCE");
      expect(lodgingItem?.amountVnd).toBeGreaterThan(0);

      const partialNullAssumptions = calculateTripBudget({
        flightFareVnd: 20_000_000,
        destinationCode: code,
        nights: 4,
        assumptions: {
          accommodationPerNightVnd: null,
          visaOrEntryFeeVnd: null,
        },
      });

      expect(partialNullAssumptions.lodgingTotalVnd).toBeNull();
      expect(partialNullAssumptions.visaEntryTotalVnd).toBeNull();
      expect(partialNullAssumptions.hasUnknownAssumptions).toBe(true);
      expect(partialNullAssumptions.unknownCategories).toEqual([
        "lodging",
        "visa_entry",
      ]);

      const nullLodgingItem = partialNullAssumptions.items.find(
        (entry) => entry.category === "lodging",
      );
      expect(nullLodgingItem?.amountVnd).toBeNull();
      expect(nullLodgingItem?.epistemic).toBe("UNKNOWN");

      const keptDailyItem = partialNullAssumptions.items.find(
        (entry) => entry.category === "daily_living",
      );
      expect(keptDailyItem?.epistemic).toBe("ASSUMED_REFERENCE");
      expect(keptDailyItem?.amountVnd).toBeGreaterThan(0);
    }
  });

  it("matches existing globalHubs.ts coverage across all global hubs", () => {
    for (const hub of GLOBAL_HUBS) {
      const hotelRef = getDestinationHotelReference(hub.code);
      const budgetRef = getDestinationCostReference(hub.code);

      expect(hotelRef.isFallbackReference).toBe(false);
      expect(budgetRef.isFallbackReference).toBe(false);
    }
  });
});
