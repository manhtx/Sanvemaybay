import { ProductEvent } from "../lib/analytics";
import { CurrentCoreWebVital, isCurrentCoreWebVital } from "../lib/reportWebVitals";

export type WebVitalStatus = "pass" | "warn" | "insufficient_data";

export interface WebVitalTargetSpec {
  metric: CurrentCoreWebVital;
  label: string;
  unit: "ms" | "";
  targetP75: number;
}

export const MILESTONE_8_WEB_VITAL_TARGETS: Record<CurrentCoreWebVital, WebVitalTargetSpec> = {
  LCP: {
    metric: "LCP",
    label: "Largest Contentful Paint",
    unit: "ms",
    targetP75: 2500,
  },
  INP: {
    metric: "INP",
    label: "Interaction to Next Paint",
    unit: "ms",
    targetP75: 200,
  },
  CLS: {
    metric: "CLS",
    label: "Cumulative Layout Shift",
    unit: "",
    targetP75: 0.1,
  },
};

export const DEFAULT_MIN_WEB_VITAL_SAMPLES = 1;

export interface WebVitalsSummaryOptions {
  /** Minimum valid samples required before evaluating pass/warn status (default: 1). */
  minSamples?: number;
}

export interface WebVitalMetricSummary {
  metric: CurrentCoreWebVital;
  label: string;
  unit: "ms" | "";
  targetP75: number;
  sampleCount: number;
  p75: number | null;
  status: WebVitalStatus;
}

export interface WebVitalsSummary {
  totalSamples: number;
  overallStatus: WebVitalStatus;
  metrics: Record<CurrentCoreWebVital, WebVitalMetricSummary>;
  orderedMetrics: WebVitalMetricSummary[];
}

function computeQuantile75(sorted: number[]): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * 0.75;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function roundMetricValue(metric: CurrentCoreWebVital, value: number): number {
  if (metric === "CLS") {
    return Math.round(value * 1000) / 1000;
  }
  return Math.round(value);
}

function evaluateStatus(
  sampleCount: number,
  p75: number | null,
  targetP75: number,
  minSamples: number,
): WebVitalStatus {
  if (sampleCount < minSamples || p75 === null) {
    return "insufficient_data";
  }
  return p75 <= targetP75 ? "pass" : "warn";
}

function deriveOverallStatus(items: readonly WebVitalMetricSummary[]): WebVitalStatus {
  if (items.some((item) => item.status === "warn")) {
    return "warn";
  }
  if (items.every((item) => item.status === "pass")) {
    return "pass";
  }
  return "insufficient_data";
}

/**
 * Aggregates `web_vital` product events into p75 LCP, INP, and CLS metrics
 * and evaluates each against Milestone 8 targets (LCP <= 2500ms, INP <= 200ms, CLS <= 0.1).
 */
export function computeWebVitalsSummary(
  events: readonly ProductEvent[],
  options: WebVitalsSummaryOptions = {},
): WebVitalsSummary {
  const minSamples =
    typeof options.minSamples === "number" &&
    Number.isFinite(options.minSamples) &&
    options.minSamples >= 1
      ? Math.floor(options.minSamples)
      : DEFAULT_MIN_WEB_VITAL_SAMPLES;

  const buckets: Record<CurrentCoreWebVital, number[]> = {
    LCP: [],
    INP: [],
    CLS: [],
  };

  for (const event of events) {
    if (event.eventType !== "web_vital") continue;
    const rawMetric = event.metadata?.metric;
    const rawValue = event.metadata?.value;
    if (typeof rawMetric !== "string" || !isCurrentCoreWebVital(rawMetric)) continue;
    if (typeof rawValue !== "number" || !Number.isFinite(rawValue) || rawValue < 0) continue;
    buckets[rawMetric].push(rawValue);
  }

  const orderedNames: CurrentCoreWebVital[] = ["LCP", "INP", "CLS"];
  const metrics = {} as Record<CurrentCoreWebVital, WebVitalMetricSummary>;
  const orderedMetrics: WebVitalMetricSummary[] = [];

  for (const name of orderedNames) {
    const spec = MILESTONE_8_WEB_VITAL_TARGETS[name];
    const values = buckets[name].slice().sort((a, b) => a - b);
    const sampleCount = values.length;
    const p75 =
      sampleCount > 0 ? roundMetricValue(name, computeQuantile75(values)) : null;
    const status = evaluateStatus(sampleCount, p75, spec.targetP75, minSamples);

    const summary: WebVitalMetricSummary = {
      metric: spec.metric,
      label: spec.label,
      unit: spec.unit,
      targetP75: spec.targetP75,
      sampleCount,
      p75,
      status,
    };
    metrics[name] = summary;
    orderedMetrics.push(summary);
  }

  const totalSamples =
    buckets.LCP.length + buckets.INP.length + buckets.CLS.length;

  return {
    totalSamples,
    overallStatus: deriveOverallStatus(orderedMetrics),
    metrics,
    orderedMetrics,
  };
}
