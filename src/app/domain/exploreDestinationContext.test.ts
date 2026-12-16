import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { CheapDestinationItem } from "./cheapDestinations";
import {
  getExploreDestinationContext,
  joinRankedDestinationsWithContext,
} from "./exploreDestinationContext";

function makeDeal(overrides: Partial<Deal>): Deal {
  const price = overrides.price ?? 1_500_000;
  return {
    id: overrides.id ?? "deal-1",
    from: overrides.from ?? "Hà Nội",
    fromCode: overrides.fromCode ?? "HAN",
    to: overrides.to ?? "Đà Nẵng",
    toCode: overrides.toCode ?? "DAD",
    country: overrides.country ?? "Việt Nam",
    price,
    advertisedTotal: price,
    realTotal: price,
    normalPrice: overrides.normalPrice ?? 2_200_000,
    currency: "VND",
    discount: 0,
    discountPercent: null,
    airline: overrides.airline ?? "Vietnam Airlines",
    airlineCode: overrides.airlineCode ?? "VN",
    flightNumber: "VN 171",
    departDate: overrides.departDate ?? "2027-01-15",
    returnDate: overrides.returnDate ?? "2027-01-18",
    duration: "1h20",
    stops: overrides.stops ?? 0,
    stopCity: overrides.stopCity ?? null,
    expiresIn: "Cập nhật 2 giờ trước",
    freshnessMinutes: 120,
    observedAt: "2026-12-16T05:00:00Z",
    confidence: 0.85,
    needsVerification: false,
    image: "",
    seatsLeft: 0,
    tripType: overrides.tripType ?? "domestic",
    region: overrides.region ?? "domestic",
    hiddenCosts: [],
    aiInsight: {
      savingScore: 75,
      reason: "",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "wait",
      recommendationNote: "",
    },
  };
}

describe("exploreDestinationContext", () => {
  it("returns domestic visa badge, daily/3-night assumed cost, and epistemic separation for DAD", () => {
    const ctx = getExploreDestinationContext({
      destinationCode: "dad",
      observedFlightFareVnd: 1_250_000,
    });

    expect(ctx.destinationCode).toBe("DAD");
    expect(ctx.isUnknownDestination).toBe(false);
    expect(ctx.visa.entryStatus).toBe("DOMESTIC");
    expect(ctx.visa.badgeLabelVi).toBe("Nội địa · Không cần visa");
    expect(ctx.visa.isUnknown).toBe(false);

    // DAD reference: 850k lodging/night + 550k meals & transport/day = 1,400,000/night
    expect(ctx.cost.epistemic).toBe("ASSUMED_REFERENCE");
    expect(ctx.cost.isUnknown).toBe(false);
    expect(ctx.cost.nights).toBe(3);
    expect(ctx.cost.assumedDailyCostPerNightVnd).toBe(1_400_000);
    expect(ctx.cost.assumedNightsTotalVnd).toBeGreaterThan(4_000_000);

    // Observed flight fare stays strictly separate from assumed destination costs
    expect(ctx.epistemic.observedFlightFareVnd).toBe(1_250_000);
    expect(ctx.epistemic.observedFlightEpistemic).toBe("OBSERVED_FLIGHT");
    expect(ctx.epistemic.assumedCostEpistemic).toBe("ASSUMED_REFERENCE");
    expect(ctx.epistemic.indicativeCombinedTotalVnd).toBe(
      1_250_000 + (ctx.cost.assumedNightsTotalVnd as number),
    );
    expect(ctx.epistemic.isPartialOrUnknown).toBe(false);
  });

  it("returns visa-exempt, e-visa, and visa-required badges accurately for international destinations", () => {
    const bkk = getExploreDestinationContext({
      destinationCode: "BKK",
      observedFlightFareVnd: 2_800_000,
    });
    expect(bkk.visa.entryStatus).toBe("VISA_EXEMPT");
    expect(bkk.visa.badgeLabelVi).toContain("Miễn visa");
    expect(bkk.visa.tone).toBe("positive");
    expect(bkk.cost.assumedDailyCostPerNightVnd).toBe(1_800_000);

    const tpe = getExploreDestinationContext({
      destinationCode: "TPE",
      observedFlightFareVnd: 3_500_000,
    });
    expect(tpe.visa.entryStatus).toBe("EVISA_OR_CONDITIONAL");
    expect(tpe.visa.badgeLabelVi).toBe("E-visa / Có điều kiện");
    expect(tpe.visa.tone).toBe("caution");

    const nrt = getExploreDestinationContext({
      destinationCode: "NRT",
      observedFlightFareVnd: 7_900_000,
    });
    expect(nrt.visa.entryStatus).toBe("VISA_REQUIRED");
    expect(nrt.visa.badgeLabelVi).toBe("Cần xin visa");
    expect(nrt.visa.tone).toBe("warning");
    expect(nrt.visa.referenceFeeVnd).toBe(650_000);
  });

  it("explicitly flags unknown destinations instead of defaulting unknown costs or visa fees to zero", () => {
    const unknown = getExploreDestinationContext({
      destinationCode: "XYZ",
      observedFlightFareVnd: 4_500_000,
    });

    expect(unknown.destinationCode).toBe("XYZ");
    expect(unknown.isUnknownDestination).toBe(true);

    expect(unknown.visa.entryStatus).toBe("UNKNOWN");
    expect(unknown.visa.badgeLabelVi).toBe("Chưa rõ visa");
    expect(unknown.visa.isUnknown).toBe(true);
    expect(unknown.visa.isUnknownFee).toBe(true);
    expect(unknown.visa.referenceFeeVnd).toBeNull();

    expect(unknown.cost.isUnknown).toBe(true);
    expect(unknown.cost.epistemic).toBe("UNKNOWN");
    expect(unknown.cost.accommodationPerNightVnd).toBeNull();
    expect(unknown.cost.dailyMealsAndTransportVnd).toBeNull();
    expect(unknown.cost.assumedDailyCostPerNightVnd).toBeNull();
    expect(unknown.cost.assumedNightsTotalVnd).toBeNull();

    // Observed flight fare is preserved, while combined total stays null because destination cost is unknown
    expect(unknown.epistemic.observedFlightFareVnd).toBe(4_500_000);
    expect(unknown.epistemic.observedFlightEpistemic).toBe("OBSERVED_FLIGHT");
    expect(unknown.epistemic.assumedCostEpistemic).toBe("UNKNOWN");
    expect(unknown.epistemic.indicativeCombinedTotalVnd).toBeNull();
    expect(unknown.epistemic.isPartialOrUnknown).toBe(true);
  });

  it("keeps unknown observed flight fare as null without fabricating zero", () => {
    const ctx = getExploreDestinationContext({
      destinationCode: "SIN",
      observedFlightFareVnd: null,
    });

    expect(ctx.epistemic.observedFlightFareVnd).toBeNull();
    expect(ctx.epistemic.observedFlightEpistemic).toBe("UNKNOWN");
    expect(ctx.epistemic.assumedDailyCostPerNightVnd).toBe(3_700_000);
    expect(ctx.epistemic.indicativeCombinedTotalVnd).toBeNull();
    expect(ctx.epistemic.isPartialOrUnknown).toBe(true);
  });

  it("joins ranked destinations without mutating frozen inputs", () => {
    const deal = Object.freeze(
      makeDeal({
        id: "han-bkk",
        from: "Hà Nội",
        fromCode: "HAN",
        to: "Bangkok",
        toCode: "BKK",
        country: "Thái Lan",
        price: 2_600_000,
        tripType: "international",
        region: "asia",
      }),
    );

    const rankedItem: CheapDestinationItem = Object.freeze({
      destinationCode: "BKK",
      destinationName: "Bangkok",
      country: "Thái Lan",
      flag: "🇹🇭",
      originCode: "HAN",
      originName: "Hà Nội",
      lowestBasePrice: 2_600_000,
      lowestEffectivePrice: 2_600_000,
      baggage20kgAddedVnd: 0,
      bestDeal: deal,
      optionCount: 3,
      hasDirectFlight: true,
      freshnessHours: 2,
    });

    const inputList = Object.freeze([rankedItem]);
    const joined = joinRankedDestinationsWithContext(inputList, { nights: 3 });

    expect(joined).toHaveLength(1);
    expect(joined[0].item).toBe(rankedItem);
    expect(joined[0].context.destinationCode).toBe("BKK");
    expect(joined[0].context.visa.entryStatus).toBe("VISA_EXEMPT");
    expect(joined[0].context.epistemic.observedFlightFareVnd).toBe(2_600_000);
    expect(joined[0].context.cost.assumedDailyCostPerNightVnd).toBe(1_800_000);
  });
});
