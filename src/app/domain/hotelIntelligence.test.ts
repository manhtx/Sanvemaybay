import { describe, expect, it } from "vitest";
import {
  DESTINATION_HOTEL_REFERENCES,
  estimateHotelIntelligence,
  getDestinationHotelReference,
  inferSeasonFromDate,
  NON_LIVE_HOTEL_DISCLOSURE_VI,
  resolveSeasonAdjustment,
  SEASON_MULTIPLIERS,
} from "./hotelIntelligence";

describe("hotelIntelligence", () => {
  it("models all four stay tiers with explicit non-live assumptions for core destinations", () => {
    const result = estimateHotelIntelligence({
      destinationCode: "bkk",
      nights: 4,
      travelers: 2,
      season: "shoulder",
      stops: 0,
    });

    expect(result.destinationCode).toBe("BKK");
    expect(result.nights).toBe(4);
    expect(result.travelers).toBe(2);
    expect(result.rooms).toBe(1);
    expect(result.isLiveAvailability).toBe(false);
    expect(result.epistemic).toBe("ASSUMED_REFERENCE");
    expect(result.nonLiveDisclosureVi).toBe(NON_LIVE_HOTEL_DISCLOSURE_VI);
    expect(result.reference.isFallbackReference).toBe(false);

    expect(result.tiers.map((t) => t.tier)).toEqual([
      "budget",
      "three_star",
      "four_star",
      "overnight_transit",
    ]);

    for (const tier of result.tiers) {
      expect(tier.isLiveAvailability).toBe(false);
      expect(tier.epistemic).toBe("ASSUMED_REFERENCE");
      expect(tier.assumptionLabelVi).toContain("Giả định tham chiếu");
      expect(tier.adjustedNightlyVnd).toBe(tier.baseNightlyVnd);
      expect(tier.totalForNightsVnd).toBe(tier.adjustedNightlyVnd * 4);
    }

    expect(result.tiers[0].adjustedNightlyVnd).toBeLessThan(
      result.tiers[1].adjustedNightlyVnd,
    );
    expect(result.tiers[1].adjustedNightlyVnd).toBeLessThan(
      result.tiers[2].adjustedNightlyVnd,
    );
  });

  it("includes core domestic and international airport references", () => {
    for (const code of ["HAN", "SGN", "DAD", "PQC", "BKK", "SIN", "ICN", "NRT", "SYD", "CDG"]) {
      expect(DESTINATION_HOTEL_REFERENCES[code]).toBeDefined();
      const ref = getDestinationHotelReference(code);
      expect(ref.isFallbackReference).toBe(false);
      expect(ref.budgetPerNightVnd).toBeGreaterThan(0);
      expect(ref.threeStarPerNightVnd).toBeGreaterThan(ref.budgetPerNightVnd);
      expect(ref.fourStarPerNightVnd).toBeGreaterThan(ref.threeStarPerNightVnd);
      expect(ref.overnightTransitPerNightVnd).toBeGreaterThan(0);
    }
  });

  it("uses explicit fallback references for unknown domestic and international destinations", () => {
    const domesticFallback = getDestinationHotelReference("VCA", true);
    expect(domesticFallback.isDomestic).toBe(true);
    expect(domesticFallback.isFallbackReference).toBe(true);
    expect(domesticFallback.destinationCode).toBe("VCA");

    const intlFallback = getDestinationHotelReference("ZRH", false);
    expect(intlFallback.isDomestic).toBe(false);
    expect(intlFallback.isFallbackReference).toBe(true);
    expect(intlFallback.destinationCode).toBe("ZRH");
  });

  it("applies deterministic seasonality adjustments from explicit season or departDate", () => {
    expect(inferSeasonFromDate("2026-07-15")).toBe("peak");
    expect(inferSeasonFromDate("2026-12-24")).toBe("peak");
    expect(inferSeasonFromDate("2026-04-10")).toBe("shoulder");
    expect(inferSeasonFromDate("2026-11-05")).toBe("low");
    expect(inferSeasonFromDate("invalid-date")).toBeNull();

    const peakFromDate = resolveSeasonAdjustment(undefined, "2026-07-15");
    expect(peakFromDate.season).toBe("peak");
    expect(peakFromDate.source).toBe("inferred_from_date");
    expect(peakFromDate.multiplier).toBe(SEASON_MULTIPLIERS.peak);

    const lowEstimate = estimateHotelIntelligence({
      destinationCode: "HAN",
      nights: 2,
      travelers: 1,
      season: "low",
    });
    const peakEstimate = estimateHotelIntelligence({
      destinationCode: "HAN",
      nights: 2,
      travelers: 1,
      season: "peak",
    });

    const lowThreeStar = lowEstimate.tiers.find((t) => t.tier === "three_star")!;
    const peakThreeStar = peakEstimate.tiers.find((t) => t.tier === "three_star")!;
    expect(lowThreeStar.adjustedNightlyVnd).toBeLessThan(lowThreeStar.baseNightlyVnd);
    expect(peakThreeStar.adjustedNightlyVnd).toBeGreaterThan(peakThreeStar.baseNightlyVnd);
  });

  it("scales room count for travelers and clamps nights and travelers", () => {
    const threeTravelers = estimateHotelIntelligence({
      destinationCode: "DAD",
      nights: 40,
      travelers: 3,
      season: "shoulder",
    });

    expect(threeTravelers.nights).toBe(30);
    expect(threeTravelers.rooms).toBe(2);
    const threeStar = threeTravelers.tiers.find((t) => t.tier === "three_star")!;
    expect(threeStar.totalForNightsVnd).toBe(threeStar.adjustedNightlyVnd * 30 * 2);
  });

  it("provides overnight transit hotel guidance for direct, layover, and long-transit flights", () => {
    const direct = estimateHotelIntelligence({
      destinationCode: "SIN",
      stops: 0,
      season: "shoulder",
    });
    expect(direct.overnightTransitGuidance.status).toBe("NOT_NEEDED");
    expect(direct.overnightTransitGuidance.recommended).toBe(false);
    expect(direct.overnightTransitGuidance.estimatedTransitNights).toBe(0);

    const oneStop = estimateHotelIntelligence({
      destinationCode: "CDG",
      stops: 1,
      stopCity: "Doha",
      transitAirportCode: "DOH",
      season: "shoulder",
    });
    expect(oneStop.overnightTransitGuidance.status).toBe("CHECK_LAYOVER");
    expect(oneStop.overnightTransitGuidance.mayNeedTransitHotel).toBe(true);
    expect(oneStop.overnightTransitGuidance.transitLocationLabel).toBe("Doha");
    expect(oneStop.overnightTransitGuidance.estimatedTransitNightCostVnd).toBe(
      DESTINATION_HOTEL_REFERENCES.DOH.overnightTransitPerNightVnd,
    );

    const longLayover = estimateHotelIntelligence({
      destinationCode: "LHR",
      stops: 1,
      stopCity: "Dubai",
      transitAirportCode: "DXB",
      layoverHours: 11,
      season: "shoulder",
    });
    expect(longLayover.overnightTransitGuidance.status).toBe("RECOMMENDED");
    expect(longLayover.overnightTransitGuidance.recommended).toBe(true);
    expect(longLayover.overnightTransitGuidance.estimatedTransitNights).toBe(1);
    expect(longLayover.overnightTransitGuidance.reasonVi).toContain("11 giờ");
  });

  it("is pure and deterministic across repeated invocations", () => {
    const input = {
      destinationCode: "NRT",
      nights: 5,
      travelers: 2,
      departDate: "2026-08-10",
      stops: 1,
      stopCity: "Taipei",
      transitAirportCode: "TPE",
    };

    const first = estimateHotelIntelligence(input);
    const second = estimateHotelIntelligence(input);
    expect(first).toEqual(second);
  });
});
