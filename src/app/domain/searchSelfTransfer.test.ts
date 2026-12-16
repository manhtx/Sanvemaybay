import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import type { RouteOption } from "./routeOptimization";
import {
  buildSelfTransferItineraries,
  dealsToRouteOptions,
  MIN_SELF_TRANSFER_BUFFER_MINUTES,
  parseDurationMinutes,
  SEPARATE_TICKET_WARNING,
} from "./searchSelfTransfer";

function makeLegOption(overrides: {
  origin: string;
  destination: string;
  price: number;
  departureAt: string;
  arrivalAt: string;
  durationMinutes?: number;
  extraCost?: number;
  baggageIncluded?: boolean;
  requiresVisaTransit?: boolean;
  airportChange?: boolean;
  dataFresh?: boolean;
}): RouteOption {
  return {
    type: "DIRECT",
    dataFresh: overrides.dataFresh ?? true,
    requiresVisaTransit: overrides.requiresVisaTransit,
    airportChange: overrides.airportChange,
    legs: [
      {
        origin: overrides.origin,
        destination: overrides.destination,
        price: overrides.price,
        extraCost: overrides.extraCost,
        durationMinutes: overrides.durationMinutes ?? 120,
        departureAt: overrides.departureAt,
        arrivalAt: overrides.arrivalAt,
        baggageIncluded: overrides.baggageIncluded ?? true,
      },
    ],
  };
}

function makeDeal(overrides: Partial<Deal>): Deal {
  return {
    id: "deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 2_000_000,
    normalPrice: 3_000_000,
    discount: 33,
    currency: "VND",
    airline: "Test Air",
    airlineCode: "TA",
    departDate: "2026-11-10T01:00:00Z",
    duration: "2h 00m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "1 giờ",
    image: "",
    flightNumber: "TA101",
    aiInsight: {
      reason: "Giá tốt",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "buy_now",
      recommendationNote: "",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 2_000_000,
    realTotal: 2_000_000,
    tripType: "international",
    linkKind: "live_source",
    ...overrides,
  };
}

describe("searchSelfTransfer domain adapter", () => {
  it("enforces >= 120-minute buffer even when a smaller buffer is requested", () => {
    const leg1 = makeLegOption({
      origin: "HAN",
      destination: "BKK",
      price: 1_500_000,
      departureAt: "2026-11-10T01:00:00Z",
      arrivalAt: "2026-11-10T03:00:00Z",
    });
    const tooTight = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_200_000,
      departureAt: "2026-11-10T04:59:00Z", // 119 minutes
      arrivalAt: "2026-11-10T07:15:00Z",
      durationMinutes: 136,
    });
    const exactSafe = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_400_000,
      departureAt: "2026-11-10T05:00:00Z", // 120 minutes
      arrivalAt: "2026-11-10T07:20:00Z",
      durationMinutes: 140,
    });

    const defaultResults = buildSelfTransferItineraries([leg1, tooTight, exactSafe]);
    expect(defaultResults).toHaveLength(1);
    expect(defaultResults[0].connectionMinutes).toBe(MIN_SELF_TRANSFER_BUFFER_MINUTES);
    expect(defaultResults[0].totalCost).toBe(2_900_000);

    const clampedResults = buildSelfTransferItineraries([leg1, tooTight, exactSafe], {
      minimumBufferMinutes: 60,
    });
    expect(clampedResults).toHaveLength(1);
    expect(clampedResults[0].connectionMinutes).toBe(120);

    const stricterResults = buildSelfTransferItineraries([leg1, tooTight, exactSafe], {
      minimumBufferMinutes: 180,
    });
    expect(stricterResults).toHaveLength(0);

    expect(
      buildSelfTransferItineraries([leg1, exactSafe], { minimumBufferMinutes: -1 }),
    ).toEqual([]);
    expect(
      buildSelfTransferItineraries([leg1, exactSafe], {
        minimumBufferMinutes: Number.NaN,
      }),
    ).toEqual([]);
  });

  it("propagates separate-ticket, airport-change, and transit-visa risks and escalates risk level", () => {
    const leg1 = makeLegOption({
      origin: "HAN",
      destination: "NRT",
      price: 4_000_000,
      departureAt: "2026-11-12T00:00:00Z",
      arrivalAt: "2026-11-12T05:00:00Z",
      durationMinutes: 300,
      airportChange: true,
    });
    const leg2 = makeLegOption({
      origin: "NRT",
      destination: "SFO",
      price: 8_000_000,
      departureAt: "2026-11-12T08:00:00Z", // 180 minutes
      arrivalAt: "2026-11-12T18:00:00Z",
      durationMinutes: 600,
      requiresVisaTransit: true,
    });

    const results = buildSelfTransferItineraries([leg1, leg2]);
    expect(results).toHaveLength(1);

    const item = results[0];
    expect(item.origin).toBe("HAN");
    expect(item.hub).toBe("NRT");
    expect(item.destination).toBe("SFO");
    expect(item.airportChange).toBe(true);
    expect(item.requiresVisaTransit).toBe(true);
    expect(item.requiresUserConfirmation).toBe(true);
    expect(item.riskLevel).toBe("high");
    expect(item.separateTicketWarning).toBe(SEPARATE_TICKET_WARNING);
    expect(item.riskReasons).toContain(SEPARATE_TICKET_WARNING);
    expect(item.riskReasons).toContain("Phải đổi sân bay trong hành trình.");
    expect(item.riskReasons).toContain("Cần xác minh visa transit.");
  });

  it("sorts deterministically by cost, then risk level, then duration regardless of input order", () => {
    const legHanBkk = makeLegOption({
      origin: "HAN",
      destination: "BKK",
      price: 1_500_000,
      departureAt: "2026-11-15T01:00:00Z",
      arrivalAt: "2026-11-15T03:00:00Z",
      durationMinutes: 120,
    });
    // Same total cost (3_000_000), high risk (separate ticket + airportChange + visa)
    const legBkkSinHighRisk = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_500_000,
      departureAt: "2026-11-15T05:30:00Z", // 150 min
      arrivalAt: "2026-11-15T07:30:00Z",
      durationMinutes: 120,
      airportChange: true,
      requiresVisaTransit: true,
    });
    // Same total cost (3_000_000), medium risk (separate ticket only), longer duration
    const legBkkKulMedRiskSlow = makeLegOption({
      origin: "BKK",
      destination: "KUL",
      price: 1_500_000,
      departureAt: "2026-11-15T06:00:00Z", // 180 min
      arrivalAt: "2026-11-15T09:00:00Z",
      durationMinutes: 180,
    });
    // Same total cost (3_000_000), medium risk (separate ticket only), shorter duration
    const legBkkCnxMedRiskFast = makeLegOption({
      origin: "BKK",
      destination: "CNX",
      price: 1_500_000,
      departureAt: "2026-11-15T05:00:00Z", // 120 min
      arrivalAt: "2026-11-15T06:15:00Z",
      durationMinutes: 75,
    });
    // Cheaper total cost (2_700_000), high risk
    const legBkkDmkCheapest = makeLegOption({
      origin: "BKK",
      destination: "HKT",
      price: 1_200_000,
      departureAt: "2026-11-15T05:30:00Z",
      arrivalAt: "2026-11-15T06:50:00Z",
      durationMinutes: 80,
      airportChange: true,
      requiresVisaTransit: true,
    });

    const orderedA = buildSelfTransferItineraries([
      legHanBkk,
      legBkkSinHighRisk,
      legBkkKulMedRiskSlow,
      legBkkCnxMedRiskFast,
      legBkkDmkCheapest,
    ]);
    const orderedB = buildSelfTransferItineraries([
      legBkkKulMedRiskSlow,
      legBkkDmkCheapest,
      legBkkSinHighRisk,
      legHanBkk,
      legBkkCnxMedRiskFast,
    ]);

    expect(orderedA.map((item) => item.destination)).toEqual([
      "HKT",
      "CNX",
      "KUL",
      "SIN",
    ]);
    expect(orderedB.map((item) => item.id)).toEqual(
      orderedA.map((item) => item.id),
    );
  });

  it("filters by origin, destination, maxBudget, and excludeHighRisk", () => {
    const leg1 = makeLegOption({
      origin: "HAN",
      destination: "BKK",
      price: 2_000_000,
      departureAt: "2026-11-20T01:00:00Z",
      arrivalAt: "2026-11-20T03:00:00Z",
    });
    const leg2CheapMed = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_500_000,
      departureAt: "2026-11-20T06:00:00Z",
      arrivalAt: "2026-11-20T08:30:00Z",
      durationMinutes: 150,
    });
    const leg2ExpensiveHigh = makeLegOption({
      origin: "BKK",
      destination: "NRT",
      price: 6_000_000,
      departureAt: "2026-11-20T06:00:00Z",
      arrivalAt: "2026-11-20T12:00:00Z",
      durationMinutes: 360,
      airportChange: true,
      requiresVisaTransit: true,
    });

    const filtered = buildSelfTransferItineraries(
      [leg1, leg2CheapMed, leg2ExpensiveHigh],
      {
        origin: "han",
        destination: "sin",
        maxBudget: 4_000_000,
        excludeHighRisk: true,
      },
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].destination).toBe("SIN");
  });

  it("parses durations and converts valid observed deals into self-transfer itineraries", () => {
    expect(parseDurationMinutes("2h 30m")).toBe(150);
    expect(parseDurationMinutes("4h")).toBe(240);
    expect(parseDurationMinutes("45m")).toBe(45);
    expect(parseDurationMinutes("invalid")).toBeNull();

    const deals: Deal[] = [
      makeDeal({
        id: "leg-han-bkk",
        fromCode: "HAN",
        toCode: "BKK",
        price: 1_800_000,
        departDate: "2026-12-01T01:00:00Z",
        duration: "2h 00m",
        hiddenCosts: [{ label: "Hành lý ký gửi", amount: 300_000, note: "" }],
      }),
      makeDeal({
        id: "leg-bkk-sin",
        fromCode: "BKK",
        toCode: "SIN",
        price: 1_400_000,
        departDate: "2026-12-01T06:00:00Z", // 180 min after 03:00Z
        duration: "2h 30m",
      }),
      makeDeal({
        id: "invalid-deal",
        fromCode: "SGN",
        toCode: "DAD",
        price: 0,
        departDate: "not-a-date",
        duration: "unknown",
      }),
    ];

    const routeOptions = dealsToRouteOptions(deals);
    expect(routeOptions).toHaveLength(2);

    const itineraries = buildSelfTransferItineraries(routeOptions, {
      origin: "HAN",
      destination: "SIN",
    });
    expect(itineraries).toHaveLength(1);
    expect(itineraries[0].totalCost).toBe(3_500_000);
    expect(itineraries[0].connectionMinutes).toBe(180);
    expect(itineraries[0].separateTicketWarning).toBe(SEPARATE_TICKET_WARNING);
    expect(itineraries[0].riskReasons).toContain(
      "Có chặng chưa bao gồm hành lý ký gửi.",
    );
  });
});
