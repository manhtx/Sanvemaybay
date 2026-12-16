import { describe, expect, it } from "vitest";
import {
  forecastPriceEnhanced,
  MIN_ENHANCED_FORECAST_OBSERVATIONS,
} from "./priceForecastModel";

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

describe("Farely Pure Domain — Enhanced Recency & Weekday Price Forecast Model", () => {
  it("enforces >= 14 valid positive finite observations", () => {
    expect(forecastPriceEnhanced([])).toBeUndefined();
    expect(forecastPriceEnhanced(makeSeries(Array(13).fill(1200000)))).toBeUndefined();

    const withInvalid = [
      ...makeSeries(Array(MIN_ENHANCED_FORECAST_OBSERVATIONS - 1).fill(1200000)),
      { date: "not-a-date", price: 1200000 },
      { date: "2026-08-20", price: 0 },
      { date: "2026-08-21", price: -500 },
      { date: "2026-08-22", price: Number.NaN },
      { date: "2026-08-23", price: Number.POSITIVE_INFINITY },
    ];
    expect(forecastPriceEnhanced(withInvalid)).toBeUndefined();
  });

  it("returns direction, probability, confidence, horizonDays, sampleCount, and explicit limitation", () => {
    const rising = makeSeries(Array.from({ length: 16 }, (_, i) => 1000000 + i * 40000));
    const res = forecastPriceEnhanced(rising, 7);

    expect(res).toBeDefined();
    expect(res?.direction).toBe("up");
    expect(res?.probability).toBeGreaterThan(0.5);
    expect(res?.probability).toBeLessThanOrEqual(0.9);
    expect(res?.confidence).toBeGreaterThanOrEqual(0.5);
    expect(res?.confidence).toBeLessThanOrEqual(0.85);
    expect(res?.horizonDays).toBe(7);
    expect(res?.sampleCount).toBe(16);
    expect(res?.predictedPrice).toBeGreaterThan(1600000);
    expect(res?.model).toBe("recency_weekday_v1");
    expect(res?.limitation).toContain("không đảm bảo giá tương lai");
  });

  it("classifies downward and flat trends accurately", () => {
    const falling = makeSeries(Array.from({ length: 14 }, (_, i) => 2000000 - i * 50000));
    const downRes = forecastPriceEnhanced(falling, 1);
    expect(downRes?.direction).toBe("down");
    expect(downRes?.probability).toBeGreaterThan(0.5);

    const flat = makeSeries(Array(14).fill(1500000));
    const flatRes = forecastPriceEnhanced(flat, 7);
    expect(flatRes?.direction).toBe("stable");
    expect(flatRes?.probability).toBe(0.5);
    expect(flatRes?.predictedPrice).toBe(1500000);
  });

  it("captures weekday seasonality when predicting 1 day ahead into a weekend", () => {
    // 2026-08-03 is Monday; 21 days ends on Sunday 2026-08-23.
    // Use 19 days (ends on Friday 2026-08-21) so 1 day ahead is Saturday (weekend spike).
    const start = Date.parse("2026-08-03");
    const points = Array.from({ length: 19 }, (_, i) => {
      const d = new Date(start + i * 24 * 60 * 60 * 1000);
      const dow = d.getUTCDay();
      const isWeekend = dow === 0 || dow === 6;
      return {
        date: d.toISOString().split("T")[0],
        price: isWeekend ? 1800000 : 1200000,
      };
    });

    const res = forecastPriceEnhanced(points, 1);
    expect(res).toBeDefined();
    expect(res?.direction).toBe("up");
    expect(res?.predictedPrice).toBeGreaterThan(1400000);
  });

  it("prioritizes recent trend reversals over stale earlier observations", () => {
    // 14 days flat/slightly up, then 7 days of sharp decline.
    const series = makeSeries([
      ...Array.from({ length: 14 }, (_, i) => 1500000 + i * 5000),
      ...Array.from({ length: 7 }, (_, i) => 1565000 - (i + 1) * 60000),
    ]);

    const res = forecastPriceEnhanced(series, 1);
    expect(res?.direction).toBe("down");
  });

  it("scales confidence monotonically with sample count up to 0.85 and clamps horizonDays", () => {
    const s14 = forecastPriceEnhanced(makeSeries(Array(14).fill(1000000)), -3);
    const s20 = forecastPriceEnhanced(makeSeries(Array(20).fill(1000000)), 0);
    const s50 = forecastPriceEnhanced(makeSeries(Array(50).fill(1000000)), 6.6);

    expect(s14?.confidence).toBe(0.5);
    expect(s14?.horizonDays).toBe(1);
    expect(s20?.confidence).toBe(0.65);
    expect(s20?.horizonDays).toBe(1);
    expect(s50?.confidence).toBe(0.85);
    expect(s50?.horizonDays).toBe(7);
  });

  it("is deterministic and chronologically invariant without mutating input", () => {
    const forward = makeSeries(
      Array.from({ length: 18 }, (_, i) => 1400000 + (i % 4) * 50000 - i * 15000),
    );
    const reversed = [...forward].reverse();
    Object.freeze(reversed);

    const resForward = forecastPriceEnhanced(forward, 3);
    const resReversed = forecastPriceEnhanced(reversed, 3);

    expect(resReversed).toEqual(resForward);
  });
});
