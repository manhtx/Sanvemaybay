import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import { ObservedFaresCacheEntry } from "../lib/feedCache";
import { ProductEvent } from "../lib/analytics";
import {
  buildProductionHealthView,
  evaluateSystemHealth,
  extractRouteObservationsFromFeedCache,
  mapObservationToRouteRecord,
} from "./productionHealthView";

const NOW_ISO = "2026-12-16T09:00:00.000Z";

function makeDealStub(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "TP.HCM",
    toCode: "SGN",
    country: "Việt Nam",
    region: "domestic",
    price: 1_200_000,
    normalPrice: 2_000_000,
    discount: 40,
    currency: "VND",
    airline: "Vietjet Air",
    airlineCode: "VJ",
    departDate: "2027-01-15",
    duration: "2h 10m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2d",
    image: "",
    flightNumber: "VJ123",
    aiInsight: {
      reason: "Giá tốt",
      tags: [],
      risk: "low",
      riskDetails: "",
      recommendation: "buy_now",
      recommendationNote: "",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 1_200_000,
    realTotal: 1_200_000,
    tripType: "domestic",
    ...overrides,
  };
}

describe("productionHealthView", () => {
  it("reports NEVER_ATTEMPTED / insufficient data rather than GREEN when no observations exist", () => {
    const view = buildProductionHealthView({ nowIso: NOW_ISO });

    expect(view.hasObservations).toBe(false);
    expect(view.routeFreshness).toEqual([]);
    expect(view.report.evaluated_at).toBe(NOW_ISO);
    expect(view.report.overall_status).toBe("RED");
    expect(view.report.capabilities.DATA_FRESHNESS.status).toBe("RED");
    expect(view.report.capabilities.DATA_FRESHNESS.evidence.state).toBe("NEVER_ATTEMPTED");
    expect(view.report.capabilities.ROUTE_COVERAGE.status).toBe("RED");
    expect(view.report.capabilities.SERVICE_AVAILABILITY.status).toBe("AMBER");
    expect(view.report.capabilities.OBSERVED_OPPORTUNITY_HEALTH.status).toBe("AMBER");
    expect(view.report.capabilities.LIVE_VERIFY_HEALTH.status).toBe("AMBER");
    expect(view.report.capabilities.WATCH_HEALTH.status).toBe("AMBER");
    expect(view.report.capabilities.NOTIFICATION_HEALTH.status).toBe("AMBER");

    for (const cap of view.orderedCapabilities) {
      expect(cap.status).not.toBe("GREEN");
    }
  });

  it("maps routes with missing timestamps to NEVER_ATTEMPTED without fabricating freshness", () => {
    const record = mapObservationToRouteRecord(
      {
        originCode: "han",
        destinationCode: "cdg",
        lastAttemptAt: "2026-12-16T08:00:00.000Z",
        lastSuccessAt: null,
      },
      NOW_ISO,
    );

    expect(record.route_id).toBe("HAN-CDG");
    expect(record.last_success_at).toBeNull();
    expect(record.failure_count).toBe(1);

    const view = buildProductionHealthView({
      routes: [{ originCode: "HAN", destinationCode: "CDG", lastSuccessAt: null }],
      nowIso: NOW_ISO,
    });

    expect(view.routeFreshness).toHaveLength(1);
    expect(view.routeFreshness[0].status).toBe("NEVER_ATTEMPTED");
    expect(view.routeFreshness[0].age_minutes).toBeNull();
    expect(view.report.capabilities.DATA_FRESHNESS.status).toBe("RED");
    expect(view.report.capabilities.DATA_FRESHNESS.evidence.state).toBe("NEVER_ATTEMPTED");
  });

  it("enforces per-route staleness isolation so a fresh route never masks a stale route", () => {
    const observedCache: ObservedFaresCacheEntry = {
      savedAt: Date.parse(NOW_ISO),
      total: 2,
      status: "healthy",
      fares: [
        makeDealStub({
          id: "fresh-deal",
          fromCode: "HAN",
          toCode: "SGN",
          observedAt: "2026-12-16T08:30:00.000Z", // 30m -> FRESH
        }),
        makeDealStub({
          id: "stale-deal",
          fromCode: "SGN",
          toCode: "NRT",
          observedAt: "2026-12-15T18:00:00.000Z", // 15h (900m) -> STALE
        }),
      ],
    };

    const view = buildProductionHealthView({ observedCache, nowIso: NOW_ISO });

    expect(view.hasObservations).toBe(true);
    expect(view.routeFreshness).toEqual([
      {
        route_id: "HAN-SGN",
        last_attempt_at: "2026-12-16T08:30:00.000Z",
        last_success_at: "2026-12-16T08:30:00.000Z",
        age_minutes: 30,
        status: "FRESH",
      },
      {
        route_id: "SGN-NRT",
        last_attempt_at: "2026-12-15T18:00:00.000Z",
        last_success_at: "2026-12-15T18:00:00.000Z",
        age_minutes: 900,
        status: "STALE",
      },
    ]);

    expect(view.freshnessSummary).toEqual({
      totalRoutes: 2,
      freshCount: 1,
      degradedCount: 0,
      staleCount: 1,
      neverAttemptedCount: 0,
    });
    expect(view.report.capabilities.DATA_FRESHNESS.status).toBe("RED");
    expect(view.report.capabilities.OBSERVED_OPPORTUNITY_HEALTH.status).toBe("AMBER");
    expect(view.report.overall_status).toBe("RED");
  });

  it("reports DEGRADED route freshness as AMBER without turning GREEN", () => {
    const view = buildProductionHealthView({
      routes: [
        {
          originCode: "HAN",
          destinationCode: "BKK",
          freshnessMinutes: 300, // 5h -> DEGRADED
        },
      ],
      nowIso: NOW_ISO,
    });

    expect(view.routeFreshness[0].status).toBe("DEGRADED");
    expect(view.routeFreshness[0].age_minutes).toBe(300);
    expect(view.report.capabilities.DATA_FRESHNESS.status).toBe("AMBER");
    expect(view.report.overall_status).not.toBe("GREEN");
  });

  it("reports GREEN only when all capabilities and routes have fresh, healthy evidence", () => {
    const observedCache: ObservedFaresCacheEntry = {
      savedAt: Date.parse(NOW_ISO),
      total: 1,
      status: "healthy",
      feedAgeMinutes: 15,
      fares: [
        makeDealStub({
          fromCode: "HAN",
          toCode: "SGN",
          observedAt: "2026-12-16T08:45:00.000Z", // 15m -> FRESH
        }),
      ],
    };

    const events: ProductEvent[] = [
      { eventType: "verify_result", metadata: { rating: "ok", value: 320 } },
      { eventType: "watch_created", metadata: { route: "HAN-SGN" } },
      { eventType: "alert_delivered", metadata: { channel: "email" } },
    ];

    const report = evaluateSystemHealth({ observedCache, events, nowIso: NOW_ISO });
    expect(report.overall_status).toBe("GREEN");
    expect(report.capabilities.DATA_FRESHNESS.status).toBe("GREEN");
    expect(report.capabilities.ROUTE_COVERAGE.status).toBe("GREEN");
    expect(report.capabilities.SERVICE_AVAILABILITY.status).toBe("GREEN");
    expect(report.capabilities.OBSERVED_OPPORTUNITY_HEALTH.status).toBe("GREEN");
    expect(report.capabilities.LIVE_VERIFY_HEALTH.status).toBe("GREEN");
    expect(report.capabilities.WATCH_HEALTH.status).toBe("GREEN");
    expect(report.capabilities.NOTIFICATION_HEALTH.status).toBe("GREEN");
  });

  it("downgrades SERVICE_AVAILABILITY to RED on provider_unavailable and LIVE_VERIFY_HEALTH on 503", () => {
    const observedCache: ObservedFaresCacheEntry = {
      savedAt: Date.parse(NOW_ISO),
      total: 1,
      status: "provider_unavailable",
      fares: [
        makeDealStub({
          fromCode: "HAN",
          toCode: "SGN",
          observedAt: "2026-12-16T08:50:00.000Z",
        }),
      ],
    };
    const events: ProductEvent[] = [
      { eventType: "verify_result", metadata: { rating: "503" } },
    ];

    const report = evaluateSystemHealth({ observedCache, events, nowIso: NOW_ISO });
    expect(report.capabilities.SERVICE_AVAILABILITY.status).toBe("RED");
    expect(report.capabilities.LIVE_VERIFY_HEALTH.status).toBe("RED");
    expect(report.overall_status).toBe("RED");
  });

  it("is deterministic for identical inputs and extracts per-route observations cleanly", () => {
    const observedCache: ObservedFaresCacheEntry = {
      savedAt: Date.parse(NOW_ISO),
      total: 2,
      status: "healthy",
      fares: [
        makeDealStub({ id: "d1", fromCode: "HAN", toCode: "SGN", observedAt: "2026-12-16T08:50:00.000Z" }),
        makeDealStub({ id: "d2", fromCode: "HAN", toCode: "SGN", observedAt: "2026-12-16T08:30:00.000Z" }),
      ],
    };

    const extracted = extractRouteObservationsFromFeedCache(observedCache, NOW_ISO);
    expect(extracted).toHaveLength(1);
    expect(extracted[0].lastSuccessAt).toBe("2026-12-16T08:50:00.000Z");

    const first = buildProductionHealthView({ observedCache, nowIso: NOW_ISO });
    const second = buildProductionHealthView({ observedCache, nowIso: NOW_ISO });
    expect(first).toEqual(second);
  });
});
