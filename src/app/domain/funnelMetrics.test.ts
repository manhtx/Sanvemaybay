import { describe, expect, it } from "vitest";
import { ProductEvent } from "../lib/analytics";
import { computeFunnelMetrics } from "./funnelMetrics";

describe("funnelMetrics — Phase 4.7 4-step conversion funnel", () => {
  it("aggregates search -> view -> booking_click -> alert_create counts, conversion rates, and top routes", () => {
    const events: ProductEvent[] = [
      { eventType: "search", metadata: { route: "HAN-SGN" } },
      { eventType: "search", metadata: { route: "HAN-SGN" } },
      { eventType: "search", metadata: { route: "SGN-DAD" } },
      { eventType: "search", metadata: { route: "CXR-BKK" } }, // Section 2.2 route searched
      { eventType: "detail_view", entityId: "d1", metadata: { route: "HAN-SGN" } },
      { eventType: "opportunity_open", entityId: "d2", metadata: { route: "SGN-DAD" } },
      { eventType: "booking_click", entityId: "d1", metadata: { route: "HAN-SGN" } },
      { eventType: "alert_created", entityId: "w1", metadata: { route: "CXR-BKK", target_price: 5_500_000 } },
    ];

    const summary = computeFunnelMetrics(events);
    expect(summary.totalEvents).toBe(8);
    expect(summary.steps.map((s) => s.count)).toEqual([4, 2, 1, 1]);
    expect(summary.steps[1].conversionFromPrevPercent).toBe(50);
    expect(summary.steps[2].conversionFromPrevPercent).toBe(50);
    expect(summary.steps[3].conversionFromPrevPercent).toBe(50);
    expect(summary.topRoutes[0]).toEqual({ route: "HAN-SGN", count: 4 });
  });

  it("handles empty event log cleanly without NaN or division by zero", () => {
    const empty = computeFunnelMetrics([]);
    expect(empty.totalEvents).toBe(0);
    for (const step of empty.steps) {
      expect(step.count).toBe(0);
      expect(step.conversionFromTopPercent).toBeNull();
      expect(step.conversionFromPrevPercent).toBeNull();
    }
  });
});
