import { describe, expect, it } from "vitest";
import {
  assessRoute,
  combineSelfTransferOptions,
  type RouteLeg,
  type RouteOption,
} from "./routeOptimization";

const baseLeg: RouteLeg = {
  origin: "HAN",
  destination: "SIN",
  price: 2_500_000,
  durationMinutes: 210,
  departureAt: "2026-10-12T01:00:00Z",
  arrivalAt: "2026-10-12T04:30:00Z",
  baggageIncluded: true,
};

describe("routeOptimization terminal change detection", () => {
  it("flags terminal changes across consecutive legs in riskReasons and sets terminalChange on option", () => {
    const result = assessRoute({
      type: "MULTI_LEG",
      dataFresh: true,
      legs: [
        { ...baseLeg, arrivalTerminal: "T1" },
        {
          ...baseLeg,
          origin: "SIN",
          destination: "NRT",
          departureTerminal: "T3",
          departureAt: "2026-10-12T07:00:00Z",
          arrivalAt: "2026-10-12T14:00:00Z",
        },
      ],
    });

    expect(result.riskReasons).toContain("Phải đổi nhà ga (terminal) khi nối chuyến.");
    expect(result.option.terminalChange).toBe(true);
    expect(result.riskLevel).toBe("medium");
    expect(result.requiresUserConfirmation).toBe(false);
  });

  it("does not flag a terminal change when consecutive legs share the same terminal or terminals are omitted", () => {
    const sameTerminal = assessRoute({
      type: "MULTI_LEG",
      dataFresh: true,
      legs: [
        { ...baseLeg, arrivalTerminal: " t1 " },
        {
          ...baseLeg,
          origin: "SIN",
          destination: "NRT",
          departureTerminal: "T1",
          departureAt: "2026-10-12T07:00:00Z",
          arrivalAt: "2026-10-12T14:00:00Z",
        },
      ],
    });

    expect(sameTerminal.riskReasons).toEqual([]);
    expect(sameTerminal.riskLevel).toBe("low");
    expect(sameTerminal.option.terminalChange).toBeUndefined();

    const missingOneSide = assessRoute({
      type: "MULTI_LEG",
      dataFresh: true,
      legs: [
        { ...baseLeg, arrivalTerminal: "T1" },
        {
          ...baseLeg,
          origin: "SIN",
          destination: "NRT",
          departureAt: "2026-10-12T07:00:00Z",
          arrivalAt: "2026-10-12T14:00:00Z",
        },
      ],
    });

    expect(missingOneSide.riskReasons).toEqual([]);
    expect(missingOneSide.riskLevel).toBe("low");
  });

  it("respects explicit RouteOption.terminalChange flag and requires confirmation when high risk or self-transfer", () => {
    const highRiskMultiLeg = assessRoute({
      type: "MULTI_LEG",
      terminalChange: true,
      requiresVisaTransit: true,
      dataFresh: false,
      legs: [
        baseLeg,
        {
          ...baseLeg,
          origin: "SIN",
          destination: "NRT",
          departureAt: "2026-10-12T07:00:00Z",
          arrivalAt: "2026-10-12T14:00:00Z",
        },
      ],
    });

    expect(highRiskMultiLeg.riskReasons).toContain("Phải đổi nhà ga (terminal) khi nối chuyến.");
    expect(highRiskMultiLeg.riskLevel).toBe("high");
    expect(highRiskMultiLeg.requiresUserConfirmation).toBe(true);

    const selfTransferWithTerminalChange = assessRoute({
      type: "SELF_TRANSFER",
      dataFresh: true,
      legs: [
        { ...baseLeg, arrivalTerminal: "T2" },
        {
          ...baseLeg,
          origin: "SIN",
          destination: "NRT",
          departureTerminal: "T4",
          departureAt: "2026-10-12T07:30:00Z",
          arrivalAt: "2026-10-12T14:30:00Z",
        },
      ],
    });

    expect(selfTransferWithTerminalChange.riskReasons).toContain(
      "Phải đổi nhà ga (terminal) khi nối chuyến.",
    );
    expect(selfTransferWithTerminalChange.riskLevel).toBe("medium");
    expect(selfTransferWithTerminalChange.requiresUserConfirmation).toBe(true);
  });

  it("propagates terminalChange in combineSelfTransferOptions when connecting legs use different terminals", () => {
    const first: RouteOption = {
      type: "DIRECT",
      dataFresh: true,
      legs: [{ ...baseLeg, arrivalTerminal: "T1" }],
    };
    const secondDiffTerminal: RouteOption = {
      type: "DIRECT",
      dataFresh: true,
      legs: [
        {
          ...baseLeg,
          origin: "SIN",
          destination: "NRT",
          departureTerminal: "T2",
          departureAt: "2026-10-12T07:00:00Z",
          arrivalAt: "2026-10-12T14:00:00Z",
        },
      ],
    };

    const combined = combineSelfTransferOptions([first, secondDiffTerminal], 120);
    expect(combined).toHaveLength(1);
    expect(combined[0]?.terminalChange).toBe(true);

    const assessed = assessRoute(combined[0]!);
    expect(assessed.riskReasons).toContain("Phải đổi nhà ga (terminal) khi nối chuyến.");
    expect(assessed.requiresUserConfirmation).toBe(true);
  });
});
