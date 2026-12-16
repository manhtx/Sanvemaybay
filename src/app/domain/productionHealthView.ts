import { ObservedFaresCacheEntry } from "../lib/feedCache";
import { ProductEvent } from "../lib/analytics";
import {
  CapabilityHealth,
  CapabilityName,
  evaluateLiveVerifyHealth,
  evaluateObservedOpportunityHealth,
  evaluateRouteCoverageHealth,
  evaluateRouteFreshness,
  FailureReason,
  HealthStatus,
  RouteExecutionRecord,
  RouteFreshnessInfo,
  SystemHealthReport,
} from "./productionHealth";

export interface RouteObservationInput {
  routeId?: string;
  originCode: string;
  destinationCode: string;
  lastAttemptAt?: string | null;
  lastSuccessAt?: string | null;
  observedAt?: string | null;
  freshnessMinutes?: number | null;
  attemptCount?: number;
  successCount?: number;
  failureCount?: number;
  lastFailureReason?: FailureReason | null;
  nextDueAt?: string | null;
}

export interface FeedHealthObservationInput {
  configuredRouteCount?: number;
  routes?: readonly RouteObservationInput[];
  observedCache?: ObservedFaresCacheEntry | null;
  events?: readonly ProductEvent[];
  nowIso?: string;
}

export interface FreshnessSummaryCounts {
  totalRoutes: number;
  freshCount: number;
  degradedCount: number;
  staleCount: number;
  neverAttemptedCount: number;
}

export interface ProductionHealthViewModel {
  report: SystemHealthReport;
  orderedCapabilities: CapabilityHealth[];
  routeFreshness: RouteFreshnessInfo[];
  hasObservations: boolean;
  freshnessSummary: FreshnessSummaryCounts;
}

export const CAPABILITY_DISPLAY_ORDER: readonly CapabilityName[] = [
  "SERVICE_AVAILABILITY",
  "OBSERVED_OPPORTUNITY_HEALTH",
  "LIVE_VERIFY_HEALTH",
  "DATA_FRESHNESS",
  "ROUTE_COVERAGE",
  "WATCH_HEALTH",
  "NOTIFICATION_HEALTH",
];

function isValidIsoTimestamp(value: string | null | undefined): value is string {
  if (typeof value !== "string" || value.trim().length === 0) {
    return false;
  }
  return Number.isFinite(Date.parse(value));
}

function normalizeAirportCode(code: string): string {
  return code.trim().toUpperCase();
}

function resolveLastSuccessIso(obs: RouteObservationInput, nowIso: string): string | null {
  if (isValidIsoTimestamp(obs.lastSuccessAt)) {
    return new Date(obs.lastSuccessAt).toISOString();
  }
  if (isValidIsoTimestamp(obs.observedAt)) {
    return new Date(obs.observedAt).toISOString();
  }
  if (
    typeof obs.freshnessMinutes === "number" &&
    Number.isFinite(obs.freshnessMinutes) &&
    obs.freshnessMinutes >= 0
  ) {
    const nowMs = Date.parse(nowIso);
    if (Number.isFinite(nowMs)) {
      return new Date(nowMs - obs.freshnessMinutes * 60_000).toISOString();
    }
  }
  return null;
}

/**
 * Maps a feed or route observation metadata object into a RouteExecutionRecord
 * suitable for evaluateRouteFreshness and evaluateRouteCoverageHealth.
 */
export function mapObservationToRouteRecord(
  obs: RouteObservationInput,
  nowIso: string,
): RouteExecutionRecord {
  const originCode = normalizeAirportCode(obs.originCode);
  const destinationCode = normalizeAirportCode(obs.destinationCode);
  const routeId = obs.routeId?.trim() || `${originCode}-${destinationCode}`;

  const lastSuccessAt = resolveLastSuccessIso(obs, nowIso);
  const lastAttemptAt = isValidIsoTimestamp(obs.lastAttemptAt)
    ? new Date(obs.lastAttemptAt).toISOString()
    : lastSuccessAt;

  const hasSuccess = lastSuccessAt !== null;
  const hasAttempt = lastAttemptAt !== null;

  const successCount =
    typeof obs.successCount === "number" && Number.isFinite(obs.successCount) && obs.successCount >= 0
      ? Math.floor(obs.successCount)
      : hasSuccess
        ? 1
        : 0;

  const failureCount =
    typeof obs.failureCount === "number" && Number.isFinite(obs.failureCount) && obs.failureCount >= 0
      ? Math.floor(obs.failureCount)
      : hasAttempt && !hasSuccess
        ? 1
        : 0;

  const attemptCount =
    typeof obs.attemptCount === "number" && Number.isFinite(obs.attemptCount) && obs.attemptCount >= 0
      ? Math.max(Math.floor(obs.attemptCount), successCount + failureCount)
      : successCount + failureCount;

  const lastFailureReason: FailureReason | null =
    obs.lastFailureReason ?? (failureCount > 0 && successCount === 0 ? "UNKNOWN" : null);

  return {
    route_id: routeId,
    origin_code: originCode,
    destination_code: destinationCode,
    last_attempt_at: lastAttemptAt,
    last_success_at: lastSuccessAt,
    attempt_count: attemptCount,
    success_count: successCount,
    failure_count: failureCount,
    last_failure_reason: lastFailureReason,
    next_due_at: isValidIsoTimestamp(obs.nextDueAt) ? new Date(obs.nextDueAt).toISOString() : null,
  };
}

/**
 * Extracts per-route observation metadata from an ObservedFaresCacheEntry.
 * Preserves per-route timestamps so fresh routes never mask stale routes.
 */
export function extractRouteObservationsFromFeedCache(
  cache: ObservedFaresCacheEntry | null | undefined,
  nowIso: string,
): RouteObservationInput[] {
  if (!cache || !Array.isArray(cache.fares) || cache.fares.length === 0) {
    return [];
  }

  const byRoute = new Map<string, { originCode: string; destinationCode: string; latestSuccessMs: number | null; count: number }>();

  for (const deal of cache.fares) {
    const originCode = normalizeAirportCode(deal.fromCode || "");
    const destinationCode = normalizeAirportCode(deal.toCode || "");
    if (!originCode || !destinationCode) {
      continue;
    }

    const routeId = `${originCode}-${destinationCode}`;
    const resolvedIso = resolveLastSuccessIso(
      {
        originCode,
        destinationCode,
        observedAt: deal.observedAt ?? null,
        freshnessMinutes: deal.freshnessMinutes ?? null,
      },
      nowIso,
    );
    const dealSuccessMs = resolvedIso ? Date.parse(resolvedIso) : null;

    const existing = byRoute.get(routeId);
    if (!existing) {
      byRoute.set(routeId, {
        originCode,
        destinationCode,
        latestSuccessMs: dealSuccessMs,
        count: 1,
      });
    } else {
      existing.count += 1;
      if (dealSuccessMs !== null && (existing.latestSuccessMs === null || dealSuccessMs > existing.latestSuccessMs)) {
        existing.latestSuccessMs = dealSuccessMs;
      }
    }
  }

  const results: RouteObservationInput[] = [];
  for (const [routeId, entry] of byRoute.entries()) {
    const fallbackSuccess =
      entry.latestSuccessMs !== null
        ? new Date(entry.latestSuccessMs).toISOString()
        : isValidIsoTimestamp(cache.latestObservedAt)
          ? new Date(cache.latestObservedAt).toISOString()
          : null;

    results.push({
      routeId,
      originCode: entry.originCode,
      destinationCode: entry.destinationCode,
      lastAttemptAt: fallbackSuccess,
      lastSuccessAt: fallbackSuccess,
      attemptCount: entry.count,
      successCount: fallbackSuccess !== null ? entry.count : 0,
      failureCount: fallbackSuccess !== null ? 0 : entry.count,
    });
  }

  return results;
}

function summarizeFreshnessCounts(routeFreshness: readonly RouteFreshnessInfo[]): FreshnessSummaryCounts {
  let freshCount = 0;
  let degradedCount = 0;
  let staleCount = 0;
  let neverAttemptedCount = 0;

  for (const item of routeFreshness) {
    switch (item.status) {
      case "FRESH":
        freshCount += 1;
        break;
      case "DEGRADED":
        degradedCount += 1;
        break;
      case "STALE":
        staleCount += 1;
        break;
      case "NEVER_ATTEMPTED":
        neverAttemptedCount += 1;
        break;
    }
  }

  return {
    totalRoutes: routeFreshness.length,
    freshCount,
    degradedCount,
    staleCount,
    neverAttemptedCount,
  };
}

function evaluateDataFreshnessCapability(
  counts: FreshnessSummaryCounts,
): CapabilityHealth {
  if (counts.totalRoutes === 0) {
    return {
      capability: "DATA_FRESHNESS",
      status: "RED",
      summary: "Chưa có quan sát tuyến bay nào (NEVER_ATTEMPTED / thiếu dữ liệu).",
      evidence: { ...counts, state: "NEVER_ATTEMPTED" },
    };
  }

  if (counts.neverAttemptedCount === counts.totalRoutes) {
    return {
      capability: "DATA_FRESHNESS",
      status: "RED",
      summary: `Toàn bộ ${counts.totalRoutes} tuyến bay chưa có lượt quét thành công (NEVER_ATTEMPTED).`,
      evidence: { ...counts, state: "NEVER_ATTEMPTED" },
    };
  }

  if (counts.staleCount > 0) {
    return {
      capability: "DATA_FRESHNESS",
      status: "RED",
      summary: `${counts.staleCount}/${counts.totalRoutes} tuyến bay đã quá hạn (> 12 giờ), không thể coi là tươi mới.`,
      evidence: { ...counts },
    };
  }

  if (counts.degradedCount > 0 || counts.neverAttemptedCount > 0) {
    return {
      capability: "DATA_FRESHNESS",
      status: "AMBER",
      summary: `${counts.degradedCount} tuyến suy giảm độ tươi và ${counts.neverAttemptedCount} tuyến chưa có lượt thành công.`,
      evidence: { ...counts },
    };
  }

  return {
    capability: "DATA_FRESHNESS",
    status: "GREEN",
    summary: `Toàn bộ ${counts.totalRoutes} tuyến bay đều đang ở trạng thái tươi mới (≤ 4 giờ).`,
    evidence: { ...counts },
  };
}

function evaluateServiceAvailabilityCapability(
  observedCache: ObservedFaresCacheEntry | null | undefined,
  hasObservations: boolean,
): CapabilityHealth {
  if (observedCache?.status === "provider_unavailable") {
    return {
      capability: "SERVICE_AVAILABILITY",
      status: "RED",
      summary: "Nguồn dữ liệu chuyến bay đang gián đoạn (provider_unavailable).",
      evidence: { feedStatus: observedCache.status },
    };
  }

  if (!hasObservations) {
    return {
      capability: "SERVICE_AVAILABILITY",
      status: "AMBER",
      summary: "Chưa có dữ liệu quan sát dịch vụ trên phiên này (thiếu dữ liệu).",
      evidence: { hasObservations: false },
    };
  }

  return {
    capability: "SERVICE_AVAILABILITY",
    status: "GREEN",
    summary: "Dịch vụ đọc dữ liệu quan sát đang khả dụng.",
    evidence: { feedStatus: observedCache?.status ?? "observed" },
  };
}

function evaluateLiveVerifyFromEvents(events: readonly ProductEvent[]): CapabilityHealth {
  const verifyEvents = events.filter((e) => e.eventType === "verify_result");
  if (verifyEvents.length === 0) {
    return evaluateLiveVerifyHealth({
      recentChecksCount: 0,
      provider503Count: 0,
      successCount: 0,
      averageLatencyMs: 0,
    });
  }

  let provider503Count = 0;
  let successCount = 0;
  let latencySum = 0;
  let latencyCount = 0;

  for (const ev of verifyEvents) {
    const rating = typeof ev.metadata?.rating === "string" ? ev.metadata.rating.toLowerCase() : "";
    const source = typeof ev.metadata?.source === "string" ? ev.metadata.source.toLowerCase() : "";
    if (rating === "503" || source.includes("503")) {
      provider503Count += 1;
    } else if (rating !== "error" && rating !== "fail") {
      successCount += 1;
    }
    if (typeof ev.metadata?.value === "number" && Number.isFinite(ev.metadata.value) && ev.metadata.value >= 0) {
      latencySum += ev.metadata.value;
      latencyCount += 1;
    }
  }

  return evaluateLiveVerifyHealth({
    recentChecksCount: verifyEvents.length,
    provider503Count,
    successCount,
    averageLatencyMs: latencyCount > 0 ? Math.round(latencySum / latencyCount) : 0,
  });
}

function evaluateWatchCapability(events: readonly ProductEvent[]): CapabilityHealth {
  const created = events.filter((e) => e.eventType === "watch_created").length;
  const matched = events.filter((e) => e.eventType === "watch_matched").length;

  if (created === 0 && matched === 0) {
    return {
      capability: "WATCH_HEALTH",
      status: "AMBER",
      summary: "Chưa ghi nhận lượt tạo hoặc khớp theo dõi giá (thiếu dữ liệu).",
      evidence: { watchCreated: 0, watchMatched: 0 },
    };
  }

  return {
    capability: "WATCH_HEALTH",
    status: "GREEN",
    summary: `Đã ghi nhận ${created} lượt tạo theo dõi và ${matched} lượt khớp giá.`,
    evidence: { watchCreated: created, watchMatched: matched },
  };
}

function evaluateNotificationCapability(events: readonly ProductEvent[]): CapabilityHealth {
  const alertCreated = events.filter((e) => e.eventType === "alert_created").length;
  const delivered = events.filter((e) => e.eventType === "alert_delivered").length;

  if (alertCreated === 0 && delivered === 0) {
    return {
      capability: "NOTIFICATION_HEALTH",
      status: "AMBER",
      summary: "Chưa ghi nhận sự kiện gửi cảnh báo nào (thiếu dữ liệu).",
      evidence: { alertCreated: 0, alertDelivered: 0 },
    };
  }

  return {
    capability: "NOTIFICATION_HEALTH",
    status: delivered > 0 ? "GREEN" : "AMBER",
    summary:
      delivered > 0
        ? `Đã ghi nhận ${delivered} thông báo cảnh báo được gửi.`
        : `Đã tạo ${alertCreated} cảnh báo, đang chờ lượt gửi đầu tiên.`,
    evidence: { alertCreated, alertDelivered: delivered },
  };
}

function deriveOverallStatus(capabilities: Record<CapabilityName, CapabilityHealth>): HealthStatus {
  const values = Object.values(capabilities);
  if (values.some((c) => c.status === "RED")) {
    return "RED";
  }
  if (values.some((c) => c.status === "AMBER")) {
    return "AMBER";
  }
  return "GREEN";
}

/**
 * Evaluates full SystemHealthReport from feed/route observation metadata.
 * Never fabricates GREEN states when route or capability observations are absent.
 */
export function evaluateSystemHealth(input: FeedHealthObservationInput = {}): SystemHealthReport {
  return buildProductionHealthView(input).report;
}

/**
 * Pure view-model adapter mapping feed/route observation metadata into
 * SystemHealthReport and per-route RouteFreshnessInfo for MetricsDashboardPage.
 */
export function buildProductionHealthView(
  input: FeedHealthObservationInput = {},
): ProductionHealthViewModel {
  const nowIso = isValidIsoTimestamp(input.nowIso)
    ? new Date(input.nowIso).toISOString()
    : new Date().toISOString();

  const events = input.events ?? [];
  const rawRoutes =
    input.routes && input.routes.length > 0
      ? input.routes
      : extractRouteObservationsFromFeedCache(input.observedCache, nowIso);

  const routeRecords = rawRoutes
    .map((obs) => mapObservationToRouteRecord(obs, nowIso))
    .sort((a, b) => a.route_id.localeCompare(b.route_id));

  const routeFreshness = routeRecords.map((record) => evaluateRouteFreshness(record, nowIso));
  const freshnessSummary = summarizeFreshnessCounts(routeFreshness);

  const configuredCount =
    typeof input.configuredRouteCount === "number" && Number.isFinite(input.configuredRouteCount)
      ? Math.max(0, Math.floor(input.configuredRouteCount))
      : routeRecords.length;

  const hasObservations = routeRecords.length > 0 || Boolean(input.observedCache && input.observedCache.fares.length > 0);

  const maxAgeMinutes = routeFreshness.reduce((max, item) => {
    if (item.age_minutes === null) return max;
    return Math.max(max, item.age_minutes);
  }, input.observedCache?.feedAgeMinutes ?? 0);

  const opportunityCount = input.observedCache
    ? Math.max(input.observedCache.fares.length, input.observedCache.total || 0)
    : routeRecords.filter((r) => r.success_count > 0).length;

  const feedStatus =
    input.observedCache?.status ??
    (freshnessSummary.staleCount > 0 ? "degraded_freshness" : hasObservations ? "healthy" : "unmonitored");

  const capabilities: Record<CapabilityName, CapabilityHealth> = {
    SERVICE_AVAILABILITY: evaluateServiceAvailabilityCapability(input.observedCache, hasObservations),
    OBSERVED_OPPORTUNITY_HEALTH: evaluateObservedOpportunityHealth({
      opportunityCount,
      oldestAgeMinutes: maxAgeMinutes,
      feedStatus,
    }),
    LIVE_VERIFY_HEALTH: evaluateLiveVerifyFromEvents(events),
    DATA_FRESHNESS: evaluateDataFreshnessCapability(freshnessSummary),
    ROUTE_COVERAGE: evaluateRouteCoverageHealth(configuredCount, routeRecords),
    WATCH_HEALTH: evaluateWatchCapability(events),
    NOTIFICATION_HEALTH: evaluateNotificationCapability(events),
  };

  const report: SystemHealthReport = {
    overall_status: deriveOverallStatus(capabilities),
    evaluated_at: nowIso,
    capabilities,
  };

  const orderedCapabilities = CAPABILITY_DISPLAY_ORDER.map((name) => capabilities[name]);

  return {
    report,
    orderedCapabilities,
    routeFreshness,
    hasObservations,
    freshnessSummary,
  };
}
