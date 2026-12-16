import { PricePoint } from "../data/deals";
import { ForecastDirection, PriceForecast } from "./priceForecast";

export const MIN_ENHANCED_FORECAST_OBSERVATIONS = 14;
const MS_PER_DAY = 86_400_000;
const TREND_HALF_LIFE_DAYS = 3;
const SEASONALITY_HALF_LIFE_DAYS = 14;
const SPARSE_DOW_SHRINKAGE = 0.5;
const DENSE_DOW_SHRINKAGE = 0.05;
const MIN_SEASONALITY_R2 = 0.35;
const DIRECTION_THRESHOLD = 0.01;

export interface EnhancedPriceForecast extends PriceForecast {
  predictedPrice: number;
  model: "recency_weekday_v1";
}

interface ValidObservation {
  time: number;
  price: number;
  dow: number;
}

const TS_CACHE = new Map<string, number>();

function parseDateUtc(str: string): number {
  if (typeof str !== "string") return NaN;
  const cached = TS_CACHE.get(str);
  if (cached !== undefined) return cached;

  let result = NaN;
  if (str.length === 10 && str.charCodeAt(4) === 45 && str.charCodeAt(7) === 45) {
    const year = Number(str.slice(0, 4));
    const month = Number(str.slice(5, 7));
    const day = Number(str.slice(8, 10));
    if (
      Number.isInteger(year) &&
      Number.isInteger(month) &&
      Number.isInteger(day) &&
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= 31
    ) {
      result = Date.UTC(year, month - 1, day);
    }
  } else {
    result = Date.parse(str);
  }

  if (TS_CACHE.size > 5000) TS_CACHE.clear();
  if (Number.isFinite(result)) {
    TS_CACHE.set(str, result);
  }
  return result;
}

function sanitizeAndSortObservations(points: readonly PricePoint[]): ValidObservation[] {
  const valid: ValidObservation[] = [];
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (
      typeof pt?.price === "number" &&
      Number.isFinite(pt.price) &&
      pt.price > 0 &&
      typeof pt?.date === "string"
    ) {
      const time = parseDateUtc(pt.date);
      if (Number.isFinite(time)) {
        valid.push({
          time,
          price: pt.price,
          dow: new Date(time).getUTCDay(),
        });
      }
    }
  }
  // Tie-break by price for deterministic order-invariance on duplicate timestamps.
  valid.sort((a, b) => a.time - b.time || a.price - b.price);
  return valid;
}

function fitWeightedLinear(
  xs: readonly number[],
  ys: readonly number[],
  weights: readonly number[],
): { intercept: number; slope: number } {
  let weightSum = 0;
  let weightedX = 0;
  let weightedY = 0;

  for (let i = 0; i < xs.length; i++) {
    const w = weights[i];
    weightSum += w;
    weightedX += w * xs[i];
    weightedY += w * ys[i];
  }

  if (weightSum <= 0) {
    return { intercept: ys[ys.length - 1] ?? 0, slope: 0 };
  }

  const xBar = weightedX / weightSum;
  const yBar = weightedY / weightSum;

  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i] - xBar;
    sxx += weights[i] * dx * dx;
    sxy += weights[i] * dx * (ys[i] - yBar);
  }

  const slope = sxx > 1e-9 ? sxy / sxx : 0;
  const intercept = yBar - slope * xBar;
  return { intercept, slope };
}

function estimateWeekdaySeasonality(
  xs: readonly number[],
  prices: readonly number[],
  dows: readonly number[],
  seasonWeights: readonly number[],
  trend: { intercept: number; slope: number },
): Float64Array {
  const dowWeight = new Float64Array(7);
  const dowCount = new Int32Array(7);
  const dowResidualSum = new Float64Array(7);

  for (let i = 0; i < xs.length; i++) {
    const residual = prices[i] - (trend.intercept + trend.slope * xs[i]);
    const dow = dows[i];
    dowWeight[dow] += seasonWeights[i];
    dowCount[dow] += 1;
    dowResidualSum[dow] += seasonWeights[i] * residual;
  }

  const rawSeasonality = new Float64Array(7);
  let seasonalitySum = 0;
  for (let d = 0; d < 7; d++) {
    if (dowWeight[d] > 0) {
      const shrinkage = dowCount[d] >= 2 ? DENSE_DOW_SHRINKAGE : SPARSE_DOW_SHRINKAGE;
      rawSeasonality[d] = dowResidualSum[d] / (dowWeight[d] + shrinkage);
    }
    seasonalitySum += rawSeasonality[d];
  }

  const seasonalityMean = seasonalitySum / 7;
  const seasonality = new Float64Array(7);
  for (let d = 0; d < 7; d++) {
    seasonality[d] = rawSeasonality[d] - seasonalityMean;
  }

  // Gate weekday seasonality by variance explained so non-seasonal regime shifts
  // are not misattributed to day-of-week effects.
  let ssBefore = 0;
  let ssAfter = 0;
  for (let i = 0; i < xs.length; i++) {
    const residual = prices[i] - (trend.intercept + trend.slope * xs[i]);
    const adj = residual - seasonality[dows[i]];
    const w = seasonWeights[i];
    ssBefore += w * residual * residual;
    ssAfter += w * adj * adj;
  }
  const r2 = ssBefore > 1e-9 ? Math.max(0, 1 - ssAfter / ssBefore) : 0;
  if (r2 < MIN_SEASONALITY_R2) {
    seasonality.fill(0);
  } else if (r2 < 0.8) {
    for (let d = 0; d < 7; d++) {
      seasonality[d] *= r2;
    }
  }
  return seasonality;
}

/**
 * Deterministic recency-weighted and weekday-seasonality price forecast model.
 * Strictly enforces >= 14 valid positive finite observations and returns
 * explicit epistemic limitations.
 */
export function forecastPriceEnhanced(
  points: readonly PricePoint[],
  horizonDays = 7,
): EnhancedPriceForecast | undefined {
  if (!Array.isArray(points) || points.length < MIN_ENHANCED_FORECAST_OBSERVATIONS) {
    return undefined;
  }

  const obs = sanitizeAndSortObservations(points);
  const n = obs.length;
  if (n < MIN_ENHANCED_FORECAST_OBSERVATIONS) {
    return undefined;
  }

  const safeHorizon = Number.isFinite(horizonDays) ? Math.max(1, Math.round(horizonDays)) : 7;
  const tLast = obs[n - 1].time;

  const xs = new Array<number>(n);
  const prices = new Array<number>(n);
  const dows = new Array<number>(n);
  const trendWeights = new Array<number>(n);
  const seasonWeights = new Array<number>(n);
  let totalTrendWeight = 0;

  for (let i = 0; i < n; i++) {
    const x = (obs[i].time - tLast) / MS_PER_DAY;
    const ageDays = Math.max(0, -x);
    const tw = Math.exp((-Math.LN2 * ageDays) / TREND_HALF_LIFE_DAYS);
    const sw = Math.exp((-Math.LN2 * ageDays) / SEASONALITY_HALF_LIFE_DAYS);
    xs[i] = x;
    prices[i] = obs[i].price;
    dows[i] = obs[i].dow;
    trendWeights[i] = tw;
    seasonWeights[i] = sw;
    totalTrendWeight += tw;
  }

  // Step 1: Initial trend fit using seasonality weights to avoid weekend-end bias,
  // then refine weekday seasonality and local recency-weighted trend.
  let trendFit = fitWeightedLinear(xs, prices, seasonWeights);
  let seasonality = estimateWeekdaySeasonality(xs, prices, dows, seasonWeights, trendFit);

  const deseasonalized = new Array<number>(n);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      deseasonalized[i] = prices[i] - seasonality[dows[i]];
    }
    trendFit = fitWeightedLinear(xs, deseasonalized, trendWeights);
    if (pass === 0) {
      seasonality = estimateWeekdaySeasonality(xs, prices, dows, seasonWeights, trendFit);
    }
  }

  // Step 2: Anchor at the latest deseasonalized observation and project horizonDays ahead.
  const lastPrice = prices[n - 1];
  const lastDow = dows[n - 1];
  const targetDow = new Date(tLast + safeHorizon * MS_PER_DAY).getUTCDay();
  const rawPredicted =
    lastPrice - seasonality[lastDow] + trendFit.slope * safeHorizon + seasonality[targetDow];
  const predictedPrice = Math.max(1, Math.round(rawPredicted * 100) / 100);

  const pctChange = (predictedPrice - lastPrice) / lastPrice;
  const direction: ForecastDirection =
    pctChange > DIRECTION_THRESHOLD
      ? "up"
      : pctChange < -DIRECTION_THRESHOLD
        ? "down"
        : "stable";

  // Weighted residual standard deviation for signal-to-noise probability scaling.
  let weightedSqErr = 0;
  for (let i = 0; i < n; i++) {
    const fitted = trendFit.intercept + trendFit.slope * xs[i] + seasonality[dows[i]];
    const err = prices[i] - fitted;
    weightedSqErr += trendWeights[i] * err * err;
  }
  const residualStd = totalTrendWeight > 0 ? Math.sqrt(weightedSqErr / totalTrendWeight) : 0;

  let probability = 0.5;
  if (direction !== "stable") {
    const scale = Math.max(residualStd, lastPrice * DIRECTION_THRESHOLD);
    const signal = Math.abs(predictedPrice - lastPrice) / scale;
    probability =
      Math.round(Math.min(0.9, 0.5 + Math.min(0.4, signal * 0.15)) * 100) / 100;
  }

  const confidence =
    Math.round(Math.min(0.85, 0.5 + Math.min(0.35, (n - 14) / 40)) * 100) / 100;

  return {
    direction,
    probability,
    confidence,
    horizonDays: safeHorizon,
    sampleCount: n,
    predictedPrice,
    model: "recency_weekday_v1",
    limitation:
      "Ước tính theo xu hướng có trọng số gần đây và mùa vụ theo thứ; không đảm bảo giá tương lai và không thay thế kiểm tra giá trực tiếp.",
  };
}
