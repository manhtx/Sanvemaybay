import { describe, expect, it } from "vitest";
import {
  evaluatePriceForecastBenchmark,
  MIN_FORECAST_OBSERVATIONS,
} from "./priceForecastBenchmark";

const makeSeries = (values: number[], startDate = "2026-08-01") => {
  const start = new Date(startDate).getTime();
  return values.map((price, index) => {
    const d = new Date(start + index * 24 * 60 * 60 * 1000);
    return {
      date: d.toISOString().split("T")[0],
      price,
    };
  });
};

describe("Farely Pure Domain — Walk-Forward Price Forecast Benchmark", () => {
  it("enforces >= 14 valid observations and rejects sparse or malformed series", () => {
    const empty = evaluatePriceForecastBenchmark([]);
    expect(empty.status).toBe("insufficient_history");
    expect(empty.sufficientSample).toBe(false);
    expect(empty.sampleCount).toBe(0);
    expect(empty.minRequiredSamples).toBe(MIN_FORECAST_OBSERVATIONS);
    expect(empty.evaluationCount).toBe(0);
    expect(empty.model).toBeNull();
    expect(empty.baseline).toBeNull();
    expect(empty.comparison).toBeNull();

    const thirteen = evaluatePriceForecastBenchmark(makeSeries(Array(13).fill(1000000)));
    expect(thirteen.status).toBe("insufficient_history");
    expect(thirteen.sufficientSample).toBe(false);
    expect(thirteen.sampleCount).toBe(13);

    const withInvalid = [
      ...makeSeries(Array(13).fill(1000000)),
      { date: "invalid-date", price: 1000000 },
      { date: "2026-08-20", price: 0 },
      { date: "2026-08-21", price: -500 },
      { date: "2026-08-22", price: Number.NaN },
    ];
    const filtered = evaluatePriceForecastBenchmark(withInvalid);
    expect(filtered.status).toBe("insufficient_history");
    expect(filtered.sufficientSample).toBe(false);
    expect(filtered.sampleCount).toBe(13);
  });

  it("cannot bypass the >= 14 observation gate via minTrainObservations", () => {
    const series13 = makeSeries(Array.from({ length: 13 }, (_, i) => 1000000 + i * 50000));
    const res = evaluatePriceForecastBenchmark(series13, { minTrainObservations: 5 });
    expect(res.status).toBe("insufficient_history");
    expect(res.sufficientSample).toBe(false);
    expect(res.evaluationCount).toBe(0);
  });

  it("reports insufficient_out_of_sample when exactly 14 valid observations exist for 1-step backtest", () => {
    const series14 = makeSeries(Array.from({ length: 14 }, (_, i) => 1000000 + i * 20000));
    const res = evaluatePriceForecastBenchmark(series14);
    expect(res.status).toBe("insufficient_out_of_sample");
    expect(res.sufficientSample).toBe(false);
    expect(res.sampleCount).toBe(14);
    expect(res.minRequiredSamples).toBe(15);
    expect(res.evaluationCount).toBe(0);
    expect(res.model).toBeNull();
    expect(res.baseline).toBeNull();
  });

  it("evaluates walk-forward directional accuracy and MAE against naive persistence on a linear trend", () => {
    // 20 observations rising steadily by 50,000 per step (>1% per step)
    const series = makeSeries(Array.from({ length: 20 }, (_, i) => 1000000 + i * 50000));
    const res = evaluatePriceForecastBenchmark(series);

    expect(res.status).toBe("evaluated");
    expect(res.sufficientSample).toBe(true);
    expect(res.sampleCount).toBe(20);
    expect(res.evaluationCount).toBe(6); // 20 - 14 - 1 + 1
    expect(res.model).not.toBeNull();
    expect(res.baseline).not.toBeNull();
    expect(res.comparison).not.toBeNull();

    expect(res.model?.directionalAccuracy).toBe(1);
    expect(res.model?.mae).toBe(0);
    expect(res.baseline?.directionalAccuracy).toBe(0);
    expect(res.baseline?.mae).toBe(50000);
    expect(res.comparison?.beatsBaselineOnDirection).toBe(true);
    expect(res.comparison?.beatsBaselineOnMae).toBe(true);
    expect(res.comparison?.outperformsBaseline).toBe(true);
    expect(res.comparison?.directionalAccuracyDelta).toBe(1);
    expect(res.comparison?.maeDelta).toBe(50000);
  });

  it("matches naive persistence on a completely flat series without claiming outperformance", () => {
    const flat = makeSeries(Array(18).fill(1500000));
    const res = evaluatePriceForecastBenchmark(flat);

    expect(res.status).toBe("evaluated");
    expect(res.evaluationCount).toBe(4);
    expect(res.model?.directionalAccuracy).toBe(1);
    expect(res.baseline?.directionalAccuracy).toBe(1);
    expect(res.model?.mae).toBe(0);
    expect(res.baseline?.mae).toBe(0);
    expect(res.comparison?.outperformsBaseline).toBe(false);
    expect(res.comparison?.beatsBaselineOnDirection).toBe(false);
    expect(res.comparison?.beatsBaselineOnMae).toBe(false);
  });

  it("is deterministic regardless of input ordering and does not mutate input", () => {
    const forward = makeSeries(Array.from({ length: 18 }, (_, i) => 2000000 - i * 40000));
    const reversed = [...forward].reverse();
    Object.freeze(reversed);

    const resForward = evaluatePriceForecastBenchmark(forward);
    const resReversed = evaluatePriceForecastBenchmark(reversed);

    expect(resReversed).toEqual(resForward);
  });

  it("supports multi-step horizonSteps and respects out-of-sample count", () => {
    const series = makeSeries(Array.from({ length: 20 }, (_, i) => 1000000 + i * 50000));
    const res = evaluatePriceForecastBenchmark(series, { horizonSteps: 3 });

    expect(res.status).toBe("evaluated");
    expect(res.horizonSteps).toBe(3);
    expect(res.evaluationCount).toBe(4); // 20 - 14 - 3 + 1
    expect(res.model?.directionalAccuracy).toBe(1);
    expect(res.baseline?.mae).toBe(150000);
  });

  it("flags when volatile oscillating prices prevent beating naive persistence", () => {
    // Oscillates sharply up and down so linear slope lags or misses reversals
    const values = Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? 1000000 : 1200000));
    const res = evaluatePriceForecastBenchmark(makeSeries(values));

    expect(res.status).toBe("evaluated");
    expect(res.evaluationCount).toBe(6);
    expect(res.baseline?.directionalAccuracy).toBe(0);
    expect(res.comparison?.outperformsBaseline).toBe(false);
  });
});
