import { PricePoint } from "../data/deals";
import { ForecastDirection, forecastPrice } from "./priceForecast";
import { forecastPriceEnhanced } from "./priceForecastModel";

export const MIN_FORECAST_OBSERVATIONS = 14;
const DEFAULT_STABLE_THRESHOLD = 0.01;

export type BenchmarkStatus =
  | "insufficient_history"
  | "insufficient_out_of_sample"
  | "evaluated";

export interface BenchmarkModelMetrics {
  directionalAccuracy: number;
  mae: number;
  correctDirections: number;
}

export interface BenchmarkComparison {
  directionalAccuracyDelta: number;
  maeDelta: number;
  beatsBaselineOnDirection: boolean;
  beatsBaselineOnMae: boolean;
  outperformsBaseline: boolean;
}

export interface EnhancedBenchmarkComparison {
  vsNaive: BenchmarkComparison;
  vsLinearBaseline: BenchmarkComparison;
  beatsBothBaselines: boolean;
}

export interface PriceForecastBenchmarkOptions {
  horizonSteps?: number;
  minTrainObservations?: number;
  stableThreshold?: number;
}

export interface PriceForecastBenchmarkResult {
  status: BenchmarkStatus;
  sufficientSample: boolean;
  sampleCount: number;
  minRequiredSamples: number;
  horizonSteps: number;
  evaluationCount: number;
  model: BenchmarkModelMetrics | null;
  baseline: BenchmarkModelMetrics | null;
  comparison: BenchmarkComparison | null;
  enhancedModel: BenchmarkModelMetrics | null;
  enhancedComparison: EnhancedBenchmarkComparison | null;
  limitation: string;
}

interface SanitizedPoint {
  date: string;
  price: number;
  time: number;
}

function sanitizeAndSortPoints(points: readonly PricePoint[]): SanitizedPoint[] {
  const valid: SanitizedPoint[] = [];
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (
      typeof pt?.price === "number" &&
      Number.isFinite(pt.price) &&
      pt.price > 0 &&
      typeof pt?.date === "string"
    ) {
      const time = Date.parse(pt.date);
      if (Number.isFinite(time)) {
        valid.push({ date: pt.date, price: pt.price, time });
      }
    }
  }
  valid.sort((a, b) => a.time - b.time);
  return valid;
}

function classifyActualDirection(
  lastPrice: number,
  actualPrice: number,
  stableThreshold: number,
): ForecastDirection {
  const pctChange = (actualPrice - lastPrice) / lastPrice;
  if (pctChange > stableThreshold) return "up";
  if (pctChange < -stableThreshold) return "down";
  return "stable";
}

function computeLinearSlope(prices: readonly number[]): number {
  const n = prices.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const denominator = (n * (n * n - 1)) / 12;
  if (!denominator) return 0;

  let num = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * prices[i];
  }
  return num / denominator;
}

function roundMetric(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function compareModelMetrics(
  candidate: BenchmarkModelMetrics,
  reference: BenchmarkModelMetrics,
): BenchmarkComparison {
  const directionalAccuracyDelta = roundMetric(
    candidate.directionalAccuracy - reference.directionalAccuracy,
  );
  const maeDelta = roundMetric(reference.mae - candidate.mae, 2);
  const beatsBaselineOnDirection =
    candidate.directionalAccuracy > reference.directionalAccuracy;
  const beatsBaselineOnMae = candidate.mae < reference.mae;

  return {
    directionalAccuracyDelta,
    maeDelta,
    beatsBaselineOnDirection,
    beatsBaselineOnMae,
    outperformsBaseline: beatsBaselineOnDirection && beatsBaselineOnMae,
  };
}

/**
 * Pure walk-forward backtesting evaluator comparing `forecastPrice` against a
 * naive persistence baseline (next price = last observed price, direction = "stable").
 * Strictly enforces >= 14 valid observations before any evaluation.
 */
export function evaluatePriceForecastBenchmark(
  points: readonly PricePoint[],
  options?: PriceForecastBenchmarkOptions,
): PriceForecastBenchmarkResult {
  const horizonSteps = Math.max(1, Math.round(options?.horizonSteps ?? 1));
  const minTrain = Math.max(
    MIN_FORECAST_OBSERVATIONS,
    Math.round(options?.minTrainObservations ?? MIN_FORECAST_OBSERVATIONS),
  );
  const stableThreshold =
    typeof options?.stableThreshold === "number" &&
    Number.isFinite(options.stableThreshold) &&
    options.stableThreshold >= 0
      ? options.stableThreshold
      : DEFAULT_STABLE_THRESHOLD;

  const validPoints = sanitizeAndSortPoints(points);
  const sampleCount = validPoints.length;

  if (sampleCount < MIN_FORECAST_OBSERVATIONS) {
    return {
      status: "insufficient_history",
      sufficientSample: false,
      sampleCount,
      minRequiredSamples: MIN_FORECAST_OBSERVATIONS,
      horizonSteps,
      evaluationCount: 0,
      model: null,
      baseline: null,
      comparison: null,
      enhancedModel: null,
      enhancedComparison: null,
      limitation: `Chưa đủ ${MIN_FORECAST_OBSERVATIONS} quan sát hợp lệ để kiểm chứng walk-forward; không thể đánh giá độ chính xác mô hình.`,
    };
  }

  const minRequiredForBacktest = minTrain + horizonSteps;
  if (sampleCount < minRequiredForBacktest) {
    return {
      status: "insufficient_out_of_sample",
      sufficientSample: false,
      sampleCount,
      minRequiredSamples: minRequiredForBacktest,
      horizonSteps,
      evaluationCount: 0,
      model: null,
      baseline: null,
      comparison: null,
      enhancedModel: null,
      enhancedComparison: null,
      limitation: `Cần tối thiểu ${minRequiredForBacktest} quan sát hợp lệ để có ít nhất 1 bước kiểm chứng ngoài mẫu (hiện có ${sampleCount}).`,
    };
  }

  let evaluationCount = 0;
  let modelCorrect = 0;
  let baselineCorrect = 0;
  let enhancedCorrect = 0;
  let modelAbsErrorSum = 0;
  let baselineAbsErrorSum = 0;
  let enhancedAbsErrorSum = 0;

  for (let trainEnd = minTrain; trainEnd <= sampleCount - horizonSteps; trainEnd++) {
    const trainSlice = validPoints.slice(0, trainEnd);
    const targetPoint = validPoints[trainEnd + horizonSteps - 1];
    const lastTrainPrice = trainSlice[trainSlice.length - 1].price;

    const forecast = forecastPrice(trainSlice, horizonSteps);
    const enhancedForecast = forecastPriceEnhanced(trainSlice, horizonSteps);
    if (!forecast || !enhancedForecast) continue;

    const actualDirection = classifyActualDirection(
      lastTrainPrice,
      targetPoint.price,
      stableThreshold,
    );

    if (forecast.direction === actualDirection) {
      modelCorrect++;
    }
    if (enhancedForecast.direction === actualDirection) {
      enhancedCorrect++;
    }
    if (actualDirection === "stable") {
      baselineCorrect++;
    }

    const slope =
      forecast.direction === "stable"
        ? 0
        : computeLinearSlope(trainSlice.map((p) => p.price));
    const modelPredictedPrice = Math.max(1, lastTrainPrice + slope * horizonSteps);
    const baselinePredictedPrice = lastTrainPrice;

    modelAbsErrorSum += Math.abs(targetPoint.price - modelPredictedPrice);
    baselineAbsErrorSum += Math.abs(targetPoint.price - baselinePredictedPrice);
    enhancedAbsErrorSum += Math.abs(targetPoint.price - enhancedForecast.predictedPrice);
    evaluationCount++;
  }

  if (evaluationCount === 0) {
    return {
      status: "insufficient_out_of_sample",
      sufficientSample: false,
      sampleCount,
      minRequiredSamples: minRequiredForBacktest,
      horizonSteps,
      evaluationCount: 0,
      model: null,
      baseline: null,
      comparison: null,
      enhancedModel: null,
      enhancedComparison: null,
      limitation:
        "Không tạo được bước kiểm chứng walk-forward hợp lệ từ tập dữ liệu hiện tại.",
    };
  }

  const modelMetrics: BenchmarkModelMetrics = {
    directionalAccuracy: roundMetric(modelCorrect / evaluationCount),
    mae: roundMetric(modelAbsErrorSum / evaluationCount, 2),
    correctDirections: modelCorrect,
  };
  const baselineMetrics: BenchmarkModelMetrics = {
    directionalAccuracy: roundMetric(baselineCorrect / evaluationCount),
    mae: roundMetric(baselineAbsErrorSum / evaluationCount, 2),
    correctDirections: baselineCorrect,
  };
  const enhancedMetrics: BenchmarkModelMetrics = {
    directionalAccuracy: roundMetric(enhancedCorrect / evaluationCount),
    mae: roundMetric(enhancedAbsErrorSum / evaluationCount, 2),
    correctDirections: enhancedCorrect,
  };

  const comparison = compareModelMetrics(modelMetrics, baselineMetrics);
  const vsNaive = compareModelMetrics(enhancedMetrics, baselineMetrics);
  const vsLinearBaseline = compareModelMetrics(enhancedMetrics, modelMetrics);

  return {
    status: "evaluated",
    sufficientSample: true,
    sampleCount,
    minRequiredSamples: minRequiredForBacktest,
    horizonSteps,
    evaluationCount,
    model: modelMetrics,
    baseline: baselineMetrics,
    comparison,
    enhancedModel: enhancedMetrics,
    enhancedComparison: {
      vsNaive,
      vsLinearBaseline,
      beatsBothBaselines: vsNaive.outperformsBaseline && vsLinearBaseline.outperformsBaseline,
    },
    limitation:
      "Kiểm chứng walk-forward phản ánh hiệu suất quá khứ trên dữ liệu quan sát tuyến; không đảm bảo độ chính xác cho giá tương lai.",
  };
}
