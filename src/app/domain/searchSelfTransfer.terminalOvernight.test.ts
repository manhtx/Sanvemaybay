import { describe, expect, it } from "vitest";
import type { RouteOption } from "./routeOptimization";
import {
  buildSelfTransferItineraries,
  MIN_SELF_TRANSFER_BUFFER_MINUTES,
  SEPARATE_TICKET_WARNING,
} from "./searchSelfTransfer";

function makeLegOption(overrides: {
  origin: string;
  destination: string;
  price: number;
  departureAt: string;
  arrivalAt: string;
  durationMinutes?: number;
  arrivalTerminal?: string;
  departureTerminal?: string;
  terminalChange?: boolean;
  overnightTransit?: boolean;
}): RouteOption {
  return {
    type: "DIRECT",
    dataFresh: true,
    terminalChange: overrides.terminalChange,
    overnightTransit: overrides.overnightTransit,
    legs: [
      {
        origin: overrides.origin,
        destination: overrides.destination,
        price: overrides.price,
        durationMinutes: overrides.durationMinutes ?? 150,
        departureAt: overrides.departureAt,
        arrivalAt: overrides.arrivalAt,
        baggageIncluded: true,
        arrivalTerminal: overrides.arrivalTerminal,
        departureTerminal: overrides.departureTerminal,
      },
    ],
  };
}

describe("searchSelfTransfer terminalChange and overnightTransit propagation", () => {
  it("propagates terminalChange=true from leg terminals and preserves separate-ticket warning", () => {
    const leg1 = makeLegOption({
      origin: "HAN",
      destination: "SIN",
      price: 2_200_000,
      departureAt: "2026-12-10T01:00:00Z",
      arrivalAt: "2026-12-10T04:00:00Z",
      durationMinutes: 180,
      arrivalTerminal: "T1",
    });
    const leg2 = makeLegOption({
      origin: "SIN",
      destination: "DPS",
      price: 1_800_000,
      departureAt: "2026-12-10T06:30:00Z", // 150 min same-day connection
      arrivalAt: "2026-12-10T09:15:00Z",
      durationMinutes: 165,
      departureTerminal: "T3",
    });

    const itineraries = buildSelfTransferItineraries([leg1, leg2]);
    expect(itineraries).toHaveLength(1);

    const item = itineraries[0];
    expect(item.terminalChange).toBe(true);
    expect(item.overnightTransit).toBe(false);
    expect(item.assessed.option.terminalChange).toBe(true);
    expect(item.riskReasons).toContain(SEPARATE_TICKET_WARNING);
    expect(item.riskReasons).toContain(
      "Phải đổi nhà ga (terminal) khi nối chuyến.",
    );
    expect(item.separateTicketWarning).toBe(SEPARATE_TICKET_WARNING);
    expect(item.requiresUserConfirmation).toBe(true);
  });

  it("propagates explicit RouteOption.terminalChange and keeps same-terminal connections false", () => {
    const leg1Explicit = makeLegOption({
      origin: "HAN",
      destination: "BKK",
      price: 1_700_000,
      departureAt: "2026-12-10T02:00:00Z",
      arrivalAt: "2026-12-10T04:00:00Z",
      durationMinutes: 120,
      terminalChange: true,
    });
    const leg2SameTerminal = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_500_000,
      departureAt: "2026-12-10T06:30:00Z",
      arrivalAt: "2026-12-10T09:00:00Z",
    });

    const explicitResults = buildSelfTransferItineraries([
      leg1Explicit,
      leg2SameTerminal,
    ]);
    expect(explicitResults).toHaveLength(1);
    expect(explicitResults[0].terminalChange).toBe(true);

    const leg1Same = makeLegOption({
      origin: "HAN",
      destination: "BKK",
      price: 1_700_000,
      departureAt: "2026-12-10T02:00:00Z",
      arrivalAt: "2026-12-10T04:00:00Z",
      durationMinutes: 120,
      arrivalTerminal: " t1 ",
    });
    const leg2Same = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_500_000,
      departureAt: "2026-12-10T06:30:00Z",
      arrivalAt: "2026-12-10T09:00:00Z",
      departureTerminal: "T1",
    });

    const sameTerminalResults = buildSelfTransferItineraries([
      leg1Same,
      leg2Same,
    ]);
    expect(sameTerminalResults).toHaveLength(1);
    expect(sameTerminalResults[0].terminalChange).toBe(false);
    expect(sameTerminalResults[0].riskReasons).not.toContain(
      "Phải đổi nhà ga (terminal) khi nối chuyến.",
    );
  });

  it("derives overnightTransit=true for UTC and local-offset overnight layovers", () => {
    const leg1Utc = makeLegOption({
      origin: "HAN",
      destination: "BKK",
      price: 1_600_000,
      departureAt: "2026-12-10T20:00:00Z",
      arrivalAt: "2026-12-10T22:00:00Z",
      durationMinutes: 120,
    });
    const leg2Utc = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_400_000,
      departureAt: "2026-12-11T05:30:00Z", // crosses UTC midnight
      arrivalAt: "2026-12-11T08:00:00Z",
    });

    const utcResults = buildSelfTransferItineraries([leg1Utc, leg2Utc]);
    expect(utcResults).toHaveLength(1);
    expect(utcResults[0].overnightTransit).toBe(true);
    expect(utcResults[0].assessed.option.overnightTransit).toBe(true);
    expect(utcResults[0].riskReasons).toContain(
      "Có transit qua đêm; cần kiểm tra nghỉ ngơi và giờ hoạt động sân bay.",
    );

    const leg1Local = makeLegOption({
      origin: "HAN",
      destination: "SIN",
      price: 2_000_000,
      departureAt: "2026-12-10T21:00:00+07:00",
      arrivalAt: "2026-12-10T23:30:00+07:00",
    });
    const leg2Local = makeLegOption({
      origin: "SIN",
      destination: "KUL",
      price: 1_200_000,
      departureAt: "2026-12-11T01:45:00+07:00", // 135 min, crosses local midnight
      arrivalAt: "2026-12-11T02:55:00+07:00",
      durationMinutes: 70,
    });

    const localResults = buildSelfTransferItineraries([leg1Local, leg2Local]);
    expect(localResults).toHaveLength(1);
    expect(localResults[0].connectionMinutes).toBe(135);
    expect(localResults[0].overnightTransit).toBe(true);
    expect(localResults[0].riskReasons).toContain(
      "Có transit qua đêm; cần kiểm tra nghỉ ngơi và giờ hoạt động sân bay.",
    );
  });

  it("propagates explicit RouteOption.overnightTransit and escalates riskLevel with terminalChange", () => {
    const leg1 = makeLegOption({
      origin: "HAN",
      destination: "BKK",
      price: 1_800_000,
      departureAt: "2026-12-10T01:00:00Z",
      arrivalAt: "2026-12-10T03:00:00Z",
      durationMinutes: 120,
      arrivalTerminal: "T1",
      overnightTransit: true,
    });
    const leg2 = makeLegOption({
      origin: "BKK",
      destination: "SIN",
      price: 1_500_000,
      departureAt: "2026-12-10T06:00:00Z",
      arrivalAt: "2026-12-10T08:30:00Z",
      departureTerminal: "T2",
    });

    const itineraries = buildSelfTransferItineraries([leg1, leg2]);
    expect(itineraries).toHaveLength(1);

    const item = itineraries[0];
    expect(item.terminalChange).toBe(true);
    expect(item.overnightTransit).toBe(true);
    // separate-ticket + terminalChange + overnightTransit => high risk
    expect(item.riskLevel).toBe("high");
    expect(item.requiresUserConfirmation).toBe(true);
    expect(item.separateTicketWarning).toBe(SEPARATE_TICKET_WARNING);
  });

  it("does not weaken the >= 120-minute connection buffer when terminalChange or overnightTransit applies", () => {
    const leg1 = makeLegOption({
      origin: "HAN",
      destination: "SIN",
      price: 2_000_000,
      departureAt: "2026-12-10T21:00:00Z",
      arrivalAt: "2026-12-10T23:30:00Z",
      arrivalTerminal: "T1",
    });
    const tooTightOvernight = makeLegOption({
      origin: "SIN",
      destination: "DPS",
      price: 1_500_000,
      departureAt: "2026-12-11T01:29:00Z", // 119 min across midnight
      arrivalAt: "2026-12-11T04:00:00Z",
      departureTerminal: "T3",
    });
    const safeOvernight = makeLegOption({
      origin: "SIN",
      destination: "DPS",
      price: 1_700_000,
      departureAt: "2026-12-11T01:30:00Z", // 120 min across midnight
      arrivalAt: "2026-12-11T04:10:00Z",
      departureTerminal: "T3",
    });

    const results = buildSelfTransferItineraries(
      [leg1, tooTightOvernight, safeOvernight],
      { minimumBufferMinutes: 60 },
    );
    expect(results).toHaveLength(1);
    expect(results[0].connectionMinutes).toBe(MIN_SELF_TRANSFER_BUFFER_MINUTES);
    expect(results[0].terminalChange).toBe(true);
    expect(results[0].overnightTransit).toBe(true);
    expect(results[0].separateTicketWarning).toBe(SEPARATE_TICKET_WARNING);
  });
});
