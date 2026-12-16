import { describe, expect, it } from "vitest";
import { Deal } from "../data/deals";
import {
  buildB2BIntelligenceReport,
  formatB2BIntelligenceCsv,
  formatB2BIntelligenceJson,
  NON_OTA_INDICATIVE_DISCLAIMER,
} from "./b2bIntelligenceExport";

function makeDeal(overrides: Partial<Deal> = {}): Deal {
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
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-12-20",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "6h",
    image: "",
    flightNumber: "VN210",
    aiInsight: {
      reason: "Test",
      tags: [],
      risk: "low",
      riskDetails: "Low risk",
      recommendation: "buy_now",
      recommendationNote: "Good fare",
      savingScore: 80,
    },
    hiddenCosts: [],
    advertisedTotal: 1_200_000,
    realTotal: 1_200_000,
    tripType: "domestic",
    confidence: 85,
    linkKind: "live_source",
    observedAt: "2026-12-16T08:00:00.000Z",
    ...overrides,
  };
}

describe("b2bIntelligenceExport", () => {
  const nowIso = "2026-12-16T09:00:00.000Z";

  it("deterministically aggregates deals into route-level VND summaries regardless of input order", () => {
    const deals: Deal[] = [
      makeDeal({ id: "d1", fromCode: "SGN", toCode: "DAD", price: 900_000, linkKind: "indicative" }),
      makeDeal({ id: "d2", fromCode: "han", toCode: "sgn", price: 1_000_000 }),
      makeDeal({ id: "d3", fromCode: "HAN", toCode: "SGN", price: 1_500_000 }),
      makeDeal({ id: "d4", fromCode: "HAN", toCode: "SGN", price: 2_000_000 }),
      makeDeal({ id: "d5", fromCode: "HAN", toCode: "SGN", price: 2_500_000 }),
      makeDeal({ id: "d6", fromCode: "HAN", toCode: "SGN", price: 3_000_000 }),
    ];

    const reportA = buildB2BIntelligenceReport(deals, { nowIso });
    const reportB = buildB2BIntelligenceReport([...deals].reverse(), { nowIso });

    expect(formatB2BIntelligenceJson(reportA)).toBe(formatB2BIntelligenceJson(reportB));
    expect(reportA.totalDealsConsidered).toBe(6);
    expect(reportA.totalRoutes).toBe(2);
    expect(reportA.routes.map((r) => r.routePair)).toEqual(["HAN-SGN", "SGN-DAD"]);

    const hanSgn = reportA.routes[0];
    expect(hanSgn.sampleCount).toBe(5);
    expect(hanSgn.minFareVnd).toBe(1_000_000);
    expect(hanSgn.medianFareVnd).toBe(2_000_000);
    expect(hanSgn.p75FareVnd).toBe(2_500_000);
    expect(hanSgn.confidence).toEqual({ score: 85, tier: "high" });
    expect(hanSgn.freshness).toEqual({
      status: "FRESH",
      ageMinutes: 60,
      latestObservedAt: "2026-12-16T08:00:00.000Z",
    });
    expect(hanSgn.sourceKind).toBe("observed_feed");
    expect(hanSgn.disclaimer).toBe(NON_OTA_INDICATIVE_DISCLAIMER);

    const sgnDad = reportA.routes[1];
    expect(sgnDad.sampleCount).toBe(1);
    expect(sgnDad.sourceKind).toBe("indicative");
    expect(sgnDad.confidence.tier).toBe("low");
    expect(sgnDad.confidence.score).toBeLessThanOrEqual(59);
  });

  it("excludes PII and commission/affiliate fields from both JSON and CSV outputs", () => {
    const dealWithSensitiveFields = {
      ...makeDeal({
        bookingUrl: "https://ota.example.com/book?token=secret",
        affiliateUrl: "https://affiliate.example.com/click?subId=user123",
        affiliateNetwork: "travelpayouts_commission",
        observationId: "obs-secret-999",
        aiReasoning: "Internal reasoning",
      }),
      userEmail: "traveler@example.com",
      clientIp: "203.0.113.42",
      commissionRate: 0.08,
    } as unknown as Deal;

    const report = buildB2BIntelligenceReport([dealWithSensitiveFields], { nowIso });
    const json = formatB2BIntelligenceJson(report);
    const csv = formatB2BIntelligenceCsv(report);

    expect(report.isPiiFree).toBe(true);
    expect(report.isOta).toBe(false);
    expect(report.disclaimer).toBe(NON_OTA_INDICATIVE_DISCLAIMER);

    for (const forbidden of [
      "traveler@example.com",
      "203.0.113.42",
      "affiliateUrl",
      "affiliateNetwork",
      "bookingUrl",
      "commissionRate",
      "travelpayouts_commission",
      "obs-secret-999",
      "ota.example.com",
      "affiliate.example.com",
    ]) {
      expect(json).not.toContain(forbidden);
      expect(csv).not.toContain(forbidden);
    }

    expect(json).toContain("not an OTA");
    expect(csv).toContain("not an OTA");
  });

  it("converts supported reference currencies to VND and skips invalid deals", () => {
    const deals: Deal[] = [
      makeDeal({ id: "usd", fromCode: "HAN", toCode: "NRT", price: 100, currency: "USD" }),
      makeDeal({ id: "bad-price", fromCode: "HAN", toCode: "NRT", price: -50, currency: "VND" }),
      makeDeal({ id: "bad-curr", fromCode: "HAN", toCode: "NRT", price: 100, currency: "EUR" }),
      makeDeal({ id: "bad-iata", fromCode: "HANOI", toCode: "NRT", price: 1000000, currency: "VND" }),
    ];

    const report = buildB2BIntelligenceReport(deals, { nowIso });
    expect(report.totalDealsConsidered).toBe(1);
    expect(report.routes).toHaveLength(1);
    expect(report.routes[0].minFareVnd).toBe(2_540_000);
  });

  it("marks stale routes as STALE and caps confidence below high", () => {
    const staleDeals = Array.from({ length: 6 }, (_, idx) =>
      makeDeal({
        id: `stale-${idx}`,
        confidence: 95,
        observedAt: "2026-12-15T12:00:00.000Z", // 21h old (> 720m)
        linkKind: "historical",
      }),
    );

    const report = buildB2BIntelligenceReport(staleDeals, { nowIso });
    expect(report.routes[0].freshness.status).toBe("STALE");
    expect(report.routes[0].sourceKind).toBe("historical");
    expect(report.routes[0].confidence.tier).toBe("low");
    expect(report.routes[0].confidence.score).toBeLessThanOrEqual(49);
  });

  it("classifies mixed source kinds and formats RFC-4180 CSV cleanly", () => {
    const deals: Deal[] = [
      makeDeal({ id: "a", linkKind: "live_source", freshnessMinutes: 300, observedAt: undefined }),
      makeDeal({ id: "b", linkKind: "indicative", freshnessMinutes: 360, observedAt: undefined }),
    ];

    const report = buildB2BIntelligenceReport(deals, { nowIso });
    expect(report.routes[0].freshness.status).toBe("DEGRADED");
    expect(report.routes[0].freshness.ageMinutes).toBe(300);
    expect(report.routes[0].sourceKind).toBe("mixed");

    const csv = formatB2BIntelligenceCsv(report);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(
      "routePair,sampleCount,minFareVnd,medianFareVnd,p75FareVnd,confidenceScore,confidenceTier,freshnessStatus,freshnessAgeMinutes,latestObservedAt,sourceKind,disclaimer",
    );
    expect(lines[1]).toContain("HAN-SGN,2,1200000,1200000,1200000,59,medium,DEGRADED,300,");
    expect(lines[1]).toContain("mixed,");
    expect(lines[1]).toContain(`"${NON_OTA_INDICATIVE_DISCLAIMER}"`);
  });

  it("returns valid empty report and header-only CSV when no deals are provided", () => {
    const report = buildB2BIntelligenceReport([], { nowIso });
    expect(report.totalDealsConsidered).toBe(0);
    expect(report.totalRoutes).toBe(0);
    expect(report.routes).toEqual([]);

    const csv = formatB2BIntelligenceCsv(report);
    expect(csv.split("\n")).toHaveLength(1);
    expect(csv).toContain("routePair,sampleCount,minFareVnd");
  });
});
