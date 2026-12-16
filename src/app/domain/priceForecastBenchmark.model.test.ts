import { describe, expect, it } from "vitest";
import {
  evaluatePriceForecastBenchmark,
  MIN_FORECAST_OBSERVATIONS,
} from "./priceForecastBenchmark";

const makeSeries = (values: number[], startDate = "2026-08-01") => {
  const start = Date.parse(startDate);
  return values.map((price, index) => {
    const d = new Date(start + index * 24 * 60 * 60 * 1000);
    return {
      date: d.toISOString().split("T")[0],
      price,
    };
  });
};

describe("Farely Pure Domain — Enhanced vs Linear & Naive Walk-Forward Benchmark", () => {
  it("returns null enhanced metrics when history or out-of-sample observations are insufficient", () => {
    const sparse = evaluatePriceForecastBenchmark(
      makeSeries(Array(MIN_FORECAST_OBSERVATIONS - 1).fill(1200000)),
    );
    expect(sparse.status).toBe("insufficient_history");
    expect(sparse.enhancedModel).toBeNull();
    expect(sparse.enhancedComparison).toBeNull();

    const fourteen = evaluatePriceForecastBenchmark(makeSeries(Array(14).fill(1200000)));
    expect(fourteen.status).toBe("insufficient_out_of_sample");
    expect(fourteen.enhancedModel).toBeNull();
    expect(fourteen.enhancedComparison).toBeNull();
  });

  it("outperforms both naive persistence and conservative linear baseline on weekday-seasonal prices", () => {
    // 28 days with strong weekend (Fri/Sat/Sun) fare premium and mild upward drift.
    const start = Date.parse("2026-08-03");
    const seasonal = Array.from({ length: 28 }, (_, i) => {
      const d = new Date(start + i * 24 * 60 * 60 * 1000);
      const dow = d.getUTCDay();
      const isWeekend = dow === 0 || dow === 5 || dow === 6;
      return {
        date: d.toISOString().split("T")[0],
        price: 1500000 + (isWeekend ? 300000 : -50000) + i * 5000,
      };
    });

    const res = evaluatePriceForecastBenchmark(seasonal, { horizonSteps: 1 });

    expect(res.status).toBe("evaluated");
    expect(res.evaluationCount).toBe(14);
    expect(res.enhancedModel).not.toBeNull();
    expect(res.enhancedComparison).not.toBeNull();
    expect(res.model).not.toBeNull();
    expect(res.baseline).not.toBeNull();

    expect(res.enhancedModel!.directionalAccuracy).toBeGreaterThan(
      res.model!.directionalAccuracy,
    );
    expect(res.enhancedModel!.directionalAccuracy).toBeGreaterThan(
      res.baseline!.directionalAccuracy,
    );
    expect(res.enhancedModel!.mae).toBeLessThan(res.model!.mae);
    expect(res.enhancedModel!.mae).toBeLessThan(res.baseline!.mae);
    expect(res.enhancedComparison?.vsNaive.outperformsBaseline).toBe(true);
    expect(res.enhancedComparison?.vsLinearBaseline.outperformsBaseline).toBe(true);
    expect(res.enhancedComparison?.beatsBothBaselines).toBe(true);
  });

  it("outperforms both baselines on a regime-shift trend reversal series", () => {
    // 14 days rising slowly, followed by 12 days falling steadily.
    const values = [
      ...Array.from({ length: 14 }, (_, i) => 1600000 + i * 25000),
      ...Array.from({ length: 12 }, (_, i) => 1925000 - (i + 1) * 55000),
    ];
    const res = evaluatePriceForecastBenchmark(makeSeries(values), { horizonSteps: 1 });

    expect(res.status).toBe("evaluated");
    expect(res.enhancedModel).not.toBeNull();
    expect(res.enhancedComparison?.vsNaive.outperformsBaseline).toBe(true);
    expect(res.enhancedComparison?.vsLinearBaseline.outperformsBaseline).toBe(true);
    expect(res.enhancedComparison?.beatsBothBaselines).toBe(true);
  });

  it("does not claim outperformance over baselines on a flat series", () => {
    const flat = makeSeries(Array(18).fill(1500000));
    const res = evaluatePriceForecastBenchmark(flat);

    expect(res.status).toBe("evaluated");
    expect(res.enhancedModel?.directionalAccuracy).toBe(1);
    expect(res.enhancedModel?.mae).toBe(0);
    expect(res.enhancedComparison?.beatsBothBaselines).toBe(false);
  });

  it("is deterministic under input reordering and supports multi-step horizons", () => {
    const start = Date.parse("2026-08-03");
    const forward = Array.from({ length: 24 }, (_, i) => {
      const d = new Date(start + i * 24 * 60 * 60 * 1000);
      const dow = d.getUTCDay();
      return {
        date: d.toISOString().split("T")[0],
        price: 1400000 + (dow === 6 || dow === 0 ? 200000 : 0) + i * 10000,
      };
    });
    const reversed = [...forward].reverse();
    Object.freeze(reversed);

    const resForward = evaluatePriceForecastBenchmark(forward, { horizonSteps: 3 });
    const resReversed = evaluatePriceForecastBenchmark(reversed, { horizonSteps: 3 });

    expect(resForward.status).toBe("evaluated");
    expect(resForward.horizonSteps).toBe(3);
    expect(resReversed).toEqual(resForward);
  });
});
