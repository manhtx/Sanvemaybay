import { describe, expect, it } from "vitest";
import { ProductEvent } from "../lib/analytics";
import {
  computeWebVitalsSummary,
  MILESTONE_8_WEB_VITAL_TARGETS,
} from "./webVitalsSummary";

function makeVitalEvent(
  metric: string,
  value: number,
  extra?: Partial<ProductEvent>,
): ProductEvent {
  return {
    eventType: "web_vital",
    entityId: "/",
    metadata: { metric, value },
    createdAt: "2026-12-16T09:00:00.000Z",
    ...extra,
  };
}

describe("webVitalsSummary — Core Web Vitals p75 aggregator", () => {
  it("returns insufficient_data for all metrics when no web_vital events exist", () => {
    const summary = computeWebVitalsSummary([
      { eventType: "page_view", entityId: "/" },
      { eventType: "search", metadata: { route: "HAN-SGN" } },
    ]);

    expect(summary.totalSamples).toBe(0);
    expect(summary.overallStatus).toBe("insufficient_data");
    expect(summary.orderedMetrics.map((m) => m.metric)).toEqual(["LCP", "INP", "CLS"]);
    for (const item of summary.orderedMetrics) {
      expect(item.sampleCount).toBe(0);
      expect(item.p75).toBeNull();
      expect(item.status).toBe("insufficient_data");
    }
  });

  it("computes p75 LCP, INP, and CLS accurately and passes when at or below Milestone 8 targets", () => {
    // 5 samples sorted -> pos = (5 - 1) * 0.75 = 3 (exact index 3)
    // LCP: [1200, 1800, 2100, 2500, 2900] -> p75 = 2500 (pass)
    // INP: [80, 120, 160, 200, 260] -> p75 = 200 (pass)
    // CLS: [0.01, 0.04, 0.07, 0.1, 0.15] -> p75 = 0.1 (pass)
    const events: ProductEvent[] = [
      makeVitalEvent("LCP", 2900),
      makeVitalEvent("LCP", 1200),
      makeVitalEvent("LCP", 2500),
      makeVitalEvent("LCP", 1800),
      makeVitalEvent("LCP", 2100),
      makeVitalEvent("INP", 260),
      makeVitalEvent("INP", 80),
      makeVitalEvent("INP", 200),
      makeVitalEvent("INP", 120),
      makeVitalEvent("INP", 160),
      makeVitalEvent("CLS", 0.15),
      makeVitalEvent("CLS", 0.01),
      makeVitalEvent("CLS", 0.1),
      makeVitalEvent("CLS", 0.04),
      makeVitalEvent("CLS", 0.07),
    ];

    const summary = computeWebVitalsSummary(events);
    expect(summary.totalSamples).toBe(15);
    expect(summary.overallStatus).toBe("pass");

    expect(summary.metrics.LCP).toEqual({
      metric: "LCP",
      label: MILESTONE_8_WEB_VITAL_TARGETS.LCP.label,
      unit: "ms",
      targetP75: 2500,
      sampleCount: 5,
      p75: 2500,
      status: "pass",
    });
    expect(summary.metrics.INP).toEqual({
      metric: "INP",
      label: MILESTONE_8_WEB_VITAL_TARGETS.INP.label,
      unit: "ms",
      targetP75: 200,
      sampleCount: 5,
      p75: 200,
      status: "pass",
    });
    expect(summary.metrics.CLS).toEqual({
      metric: "CLS",
      label: MILESTONE_8_WEB_VITAL_TARGETS.CLS.label,
      unit: "",
      targetP75: 0.1,
      sampleCount: 5,
      p75: 0.1,
      status: "pass",
    });
  });

  it("interpolates p75 for non-exact sample counts and flags warn when exceeding targets", () => {
    // 4 samples -> pos = 3 * 0.75 = 2.25 -> sorted[2] + 0.25 * (sorted[3] - sorted[2])
    // LCP: [1000, 2000, 2400, 3200] -> 2400 + 0.25 * 800 = 2600 (> 2500 -> warn)
    // INP: [50, 100, 150, 190] -> 150 + 0.25 * 40 = 160 (<= 200 -> pass)
    // CLS: [0.02, 0.05, 0.09, 0.21] -> 0.09 + 0.25 * 0.12 = 0.12 (> 0.1 -> warn)
    const events: ProductEvent[] = [
      makeVitalEvent("LCP", 3200),
      makeVitalEvent("LCP", 1000),
      makeVitalEvent("LCP", 2400),
      makeVitalEvent("LCP", 2000),
      makeVitalEvent("INP", 190),
      makeVitalEvent("INP", 50),
      makeVitalEvent("INP", 150),
      makeVitalEvent("INP", 100),
      makeVitalEvent("CLS", 0.21),
      makeVitalEvent("CLS", 0.02),
      makeVitalEvent("CLS", 0.09),
      makeVitalEvent("CLS", 0.05),
    ];

    const summary = computeWebVitalsSummary(events);
    expect(summary.overallStatus).toBe("warn");
    expect(summary.metrics.LCP.p75).toBe(2600);
    expect(summary.metrics.LCP.status).toBe("warn");
    expect(summary.metrics.INP.p75).toBe(160);
    expect(summary.metrics.INP.status).toBe("pass");
    expect(summary.metrics.CLS.p75).toBe(0.12);
    expect(summary.metrics.CLS.status).toBe("warn");
  });

  it("marks overallStatus as insufficient_data when some metrics pass and others have no samples", () => {
    const events: ProductEvent[] = [
      makeVitalEvent("LCP", 1800),
      makeVitalEvent("INP", 120),
    ];

    const summary = computeWebVitalsSummary(events);
    expect(summary.metrics.LCP.status).toBe("pass");
    expect(summary.metrics.INP.status).toBe("pass");
    expect(summary.metrics.CLS.status).toBe("insufficient_data");
    expect(summary.overallStatus).toBe("insufficient_data");
  });

  it("respects custom minSamples threshold", () => {
    const events: ProductEvent[] = [
      makeVitalEvent("LCP", 1900),
      makeVitalEvent("LCP", 2100),
    ];

    const summary = computeWebVitalsSummary(events, { minSamples: 3 });
    expect(summary.metrics.LCP.sampleCount).toBe(2);
    expect(summary.metrics.LCP.p75).toBe(2050);
    expect(summary.metrics.LCP.status).toBe("insufficient_data");
  });

  it("ignores deprecated metrics, non-web_vital events, and invalid numeric values", () => {
    const events: ProductEvent[] = [
      makeVitalEvent("FID", 12),
      makeVitalEvent("TTFB", 400),
      makeVitalEvent("LCP", Number.NaN),
      makeVitalEvent("LCP", Number.POSITIVE_INFINITY),
      makeVitalEvent("LCP", -50),
      { eventType: "web_vital", metadata: { metric: "INP", value: "120" as unknown as number } },
      { eventType: "web_vital" },
      { eventType: "detail_view", metadata: { metric: "LCP", value: 1000 } },
      makeVitalEvent("LCP", 2200),
    ];

    const summary = computeWebVitalsSummary(events);
    expect(summary.totalSamples).toBe(1);
    expect(summary.metrics.LCP.sampleCount).toBe(1);
    expect(summary.metrics.LCP.p75).toBe(2200);
    expect(summary.metrics.LCP.status).toBe("pass");
    expect(summary.metrics.INP.sampleCount).toBe(0);
    expect(summary.metrics.CLS.sampleCount).toBe(0);
  });

  it("is deterministic regardless of input event order", () => {
    const ordered: ProductEvent[] = [
      makeVitalEvent("LCP", 1500),
      makeVitalEvent("LCP", 2300),
      makeVitalEvent("INP", 90),
      makeVitalEvent("CLS", 0.05),
    ];
    const reversed = [...ordered].reverse();

    expect(computeWebVitalsSummary(ordered)).toEqual(computeWebVitalsSummary(reversed));
  });
});
