import { describe, expect, it } from "vitest";
import { ProductEvent } from "../lib/analytics";
import {
  computeDecisionMetrics,
  DEFAULT_MAX_DECISION_SECONDS,
} from "./decisionMetrics";

describe("decisionMetrics — decision-time telemetry", () => {
  it("pairs detail_view/opportunity_open with booking_click/verify_click by entityId and computes median, average, and sampleCount", () => {
    const events: ProductEvent[] = [
      {
        eventType: "detail_view",
        entityId: "opp-1",
        createdAt: "2026-12-10T10:00:00.000Z",
      },
      {
        eventType: "booking_click",
        entityId: "opp-1",
        createdAt: "2026-12-10T10:00:10.000Z", // 10s
      },
      {
        eventType: "opportunity_open",
        entityId: "opp-2",
        createdAt: "2026-12-10T10:01:00.000Z",
      },
      {
        eventType: "verify_click",
        entityId: "opp-2",
        createdAt: "2026-12-10T10:01:30.000Z", // 30s
      },
      {
        eventType: "detail_view",
        entityId: "opp-3",
        createdAt: "2026-12-10T10:02:00.000Z",
      },
      {
        eventType: "booking_click",
        entityId: "opp-3",
        createdAt: "2026-12-10T10:03:20.000Z", // 80s
      },
    ];

    const summary = computeDecisionMetrics(events);
    expect(summary).toEqual({
      sampleCount: 3,
      medianSeconds: 30,
      averageSeconds: 40,
    });
  });

  it("pairs events using metadata.opportunity_id and handles even sample counts and out-of-order events", () => {
    const events: ProductEvent[] = [
      {
        eventType: "verify_click",
        metadata: { opportunity_id: "meta-2" },
        createdAt: "2026-12-10T11:00:25.000Z", // 25s after view
      },
      {
        eventType: "opportunity_open",
        metadata: { opportunity_id: "meta-1" },
        createdAt: "2026-12-10T11:00:00.000Z",
      },
      {
        eventType: "opportunity_open",
        metadata: { opportunity_id: "meta-2" },
        createdAt: "2026-12-10T11:00:00.000Z",
      },
      {
        eventType: "booking_click",
        metadata: { opportunity_id: "meta-1" },
        createdAt: "2026-12-10T11:00:15.000Z", // 15s after view
      },
    ];

    const summary = computeDecisionMetrics(events);
    expect(summary).toEqual({
      sampleCount: 2,
      medianSeconds: 20,
      averageSeconds: 20,
    });
  });

  it("filters out negative deltas (action before view) and outliers above maxDecisionSeconds", () => {
    const events: ProductEvent[] = [
      // Negative delta: action occurs before view for opp-neg
      {
        eventType: "booking_click",
        entityId: "opp-neg",
        createdAt: "2026-12-10T12:00:00.000Z",
      },
      {
        eventType: "detail_view",
        entityId: "opp-neg",
        createdAt: "2026-12-10T12:00:20.000Z",
      },
      // Outlier: exceeds DEFAULT_MAX_DECISION_SECONDS (3600s)
      {
        eventType: "detail_view",
        entityId: "opp-outlier",
        createdAt: "2026-12-10T12:00:00.000Z",
      },
      {
        eventType: "booking_click",
        entityId: "opp-outlier",
        createdAt: new Date(
          Date.parse("2026-12-10T12:00:00.000Z") +
            (DEFAULT_MAX_DECISION_SECONDS + 1) * 1000,
        ).toISOString(),
      },
      // Valid pair: 12.5s
      {
        eventType: "opportunity_open",
        entityId: "opp-valid",
        createdAt: "2026-12-10T13:00:00.000Z",
      },
      {
        eventType: "verify_click",
        entityId: "opp-valid",
        createdAt: "2026-12-10T13:00:12.500Z",
      },
    ];

    const summary = computeDecisionMetrics(events);
    expect(summary).toEqual({
      sampleCount: 1,
      medianSeconds: 12.5,
      averageSeconds: 12.5,
    });

    // Respects custom maxDecisionSeconds option
    const stricter = computeDecisionMetrics(events, { maxDecisionSeconds: 10 });
    expect(stricter).toEqual({
      sampleCount: 0,
      medianSeconds: null,
      averageSeconds: null,
    });
  });

  it("handles empty events and unpaired or malformed events without NaN", () => {
    expect(computeDecisionMetrics([])).toEqual({
      sampleCount: 0,
      medianSeconds: null,
      averageSeconds: null,
    });

    const malformed: ProductEvent[] = [
      { eventType: "detail_view", createdAt: "2026-12-10T10:00:00.000Z" }, // missing key
      { eventType: "booking_click", entityId: "opp-x" }, // missing timestamp
      {
        eventType: "detail_view",
        entityId: "opp-y",
        createdAt: "not-a-timestamp",
      },
      {
        eventType: "booking_click",
        entityId: "opp-y",
        createdAt: "2026-12-10T10:00:10.000Z",
      },
    ];

    expect(computeDecisionMetrics(malformed)).toEqual({
      sampleCount: 0,
      medianSeconds: null,
      averageSeconds: null,
    });
  });
});
