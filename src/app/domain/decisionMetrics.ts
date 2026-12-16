import { ProductEvent } from "../lib/analytics";

export const DEFAULT_MAX_DECISION_SECONDS = 3600;

export interface DecisionMetricsOptions {
  /** Upper bound (in seconds) above which a paired delta is treated as an outlier. */
  maxDecisionSeconds?: number;
}

export interface DecisionMetricsSummary {
  sampleCount: number;
  medianSeconds: number | null;
  averageSeconds: number | null;
}

const VIEW_EVENT_TYPES = new Set<ProductEvent["eventType"]>([
  "detail_view",
  "opportunity_open",
]);

const ACTION_EVENT_TYPES = new Set<ProductEvent["eventType"]>([
  "booking_click",
  "verify_click",
]);

function getOpportunityKey(event: ProductEvent): string | null {
  if (typeof event.entityId === "string" && event.entityId.trim().length > 0) {
    return event.entityId.trim();
  }
  const opportunityId = event.metadata?.opportunity_id;
  if (typeof opportunityId === "string" && opportunityId.trim().length > 0) {
    return opportunityId.trim();
  }
  return null;
}

function roundToOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeMedian(sortedValues: number[]): number {
  const n = sortedValues.length;
  const mid = Math.floor(n / 2);
  if (n % 2 === 1) {
    return sortedValues[mid];
  }
  return (sortedValues[mid - 1] + sortedValues[mid]) / 2;
}

/**
 * Computes aggregate decision-time metrics (median, average, sample count)
 * between detail_view/opportunity_open and booking_click/verify_click events
 * paired by entityId or metadata.opportunity_id.
 */
export function computeDecisionMetrics(
  events: ProductEvent[],
  options: DecisionMetricsOptions = {},
): DecisionMetricsSummary {
  const maxDecisionSeconds =
    typeof options.maxDecisionSeconds === "number" &&
    Number.isFinite(options.maxDecisionSeconds) &&
    options.maxDecisionSeconds > 0
      ? options.maxDecisionSeconds
      : DEFAULT_MAX_DECISION_SECONDS;

  const relevantEvents: Array<{
    key: string;
    timestampMs: number;
    kind: "view" | "action";
  }> = [];

  for (const event of events) {
    const isView = VIEW_EVENT_TYPES.has(event.eventType);
    const isAction = ACTION_EVENT_TYPES.has(event.eventType);
    if (!isView && !isAction) continue;

    const key = getOpportunityKey(event);
    if (!key) continue;

    if (typeof event.createdAt !== "string") continue;
    const timestampMs = Date.parse(event.createdAt);
    if (!Number.isFinite(timestampMs)) continue;

    relevantEvents.push({
      key,
      timestampMs,
      kind: isView ? "view" : "action",
    });
  }

  // Sort chronologically so pairing is independent of input order and
  // action-before-view sequences never produce negative deltas.
  relevantEvents.sort((a, b) => a.timestampMs - b.timestampMs);

  const openViewByKey = new Map<string, number>();
  const deltasSeconds: number[] = [];

  for (const item of relevantEvents) {
    if (item.kind === "view") {
      if (!openViewByKey.has(item.key)) {
        openViewByKey.set(item.key, item.timestampMs);
      }
      continue;
    }

    const viewTimestampMs = openViewByKey.get(item.key);
    if (viewTimestampMs === undefined) continue;

    openViewByKey.delete(item.key);
    const deltaSeconds = (item.timestampMs - viewTimestampMs) / 1000;

    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0 || deltaSeconds > maxDecisionSeconds) {
      continue;
    }

    deltasSeconds.push(deltaSeconds);
  }

  if (deltasSeconds.length === 0) {
    return {
      sampleCount: 0,
      medianSeconds: null,
      averageSeconds: null,
    };
  }

  deltasSeconds.sort((a, b) => a - b);
  const sum = deltasSeconds.reduce((acc, value) => acc + value, 0);

  return {
    sampleCount: deltasSeconds.length,
    medianSeconds: roundToOneDecimal(computeMedian(deltasSeconds)),
    averageSeconds: roundToOneDecimal(sum / deltasSeconds.length),
  };
}
