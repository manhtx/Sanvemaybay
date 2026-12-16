import { Deal } from "../data/deals";
import { CURRENCY_CONFIG, SupportedCurrency } from "./currency";

export const B2B_EXPORT_SCHEMA_VERSION = "1.0.0";

export const NON_OTA_INDICATIVE_DISCLAIMER =
  "Indicative observed fare intelligence only. Farely / FlyCheap is an intelligence engine, not an OTA, ticket issuer, payment processor, or autonomous purchaser. Verify live availability and total fare with the carrier or authorized provider before booking.";

export type B2BConfidenceTier = "high" | "medium" | "low";
export type B2BFreshnessStatus = "FRESH" | "DEGRADED" | "STALE" | "UNKNOWN";
export type B2BSourceKind =
  | "observed_feed"
  | "indicative"
  | "historical"
  | "mixed"
  | "unknown";

export interface B2BIntelligenceReportOptions {
  /** Deterministic ISO timestamp for report generation and freshness evaluation. */
  nowIso?: string;
}

export interface B2BConfidenceSummary {
  score: number;
  tier: B2BConfidenceTier;
}

export interface B2BFreshnessSummary {
  status: B2BFreshnessStatus;
  ageMinutes: number | null;
  latestObservedAt: string | null;
}

export interface B2BRouteIntelligenceSummary {
  routePair: string;
  sampleCount: number;
  minFareVnd: number;
  medianFareVnd: number;
  p75FareVnd: number;
  confidence: B2BConfidenceSummary;
  freshness: B2BFreshnessSummary;
  sourceKind: B2BSourceKind;
  disclaimer: string;
}

export interface B2BIntelligenceReport {
  schemaVersion: string;
  generatedAt: string;
  currency: "VND";
  isPiiFree: true;
  isOta: false;
  disclaimer: string;
  totalDealsConsidered: number;
  totalRoutes: number;
  routes: B2BRouteIntelligenceSummary[];
}

interface NormalizedDealSample {
  routePair: string;
  fareVnd: number;
  confidence: number | null;
  ageMinutes: number | null;
  observedAtMs: number | null;
  observedAtIso: string | null;
  sourceKind: Exclude<B2BSourceKind, "mixed">;
}

function normalizeIataCode(code: unknown): string | null {
  if (typeof code !== "string") return null;
  const trimmed = code.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(trimmed)) return null;
  return trimmed;
}

function toVndFare(price: unknown, currency: unknown): number | null {
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    return null;
  }
  const code =
    typeof currency === "string" && currency.trim()
      ? currency.trim().toUpperCase()
      : "VND";
  if (code === "VND") {
    return Math.round(price);
  }
  if (code in CURRENCY_CONFIG) {
    const cfg = CURRENCY_CONFIG[code as SupportedCurrency];
    return Math.round(price * cfg.vndPerUnit);
  }
  return null;
}

function resolveObservedTimestamp(
  observedAt: unknown,
  freshnessMinutes: unknown,
  nowMs: number,
): { ageMinutes: number | null; observedAtMs: number | null; observedAtIso: string | null } {
  if (typeof observedAt === "string" && observedAt.trim()) {
    const parsedMs = Date.parse(observedAt);
    if (Number.isFinite(parsedMs)) {
      const age = Math.max(0, Math.floor((nowMs - parsedMs) / 60_000));
      return {
        ageMinutes: age,
        observedAtMs: parsedMs,
        observedAtIso: new Date(parsedMs).toISOString(),
      };
    }
  }

  if (
    typeof freshnessMinutes === "number" &&
    Number.isFinite(freshnessMinutes) &&
    freshnessMinutes >= 0
  ) {
    const age = Math.floor(freshnessMinutes);
    const derivedMs = nowMs - age * 60_000;
    return {
      ageMinutes: age,
      observedAtMs: derivedMs,
      observedAtIso: new Date(derivedMs).toISOString(),
    };
  }

  return {
    ageMinutes: null,
    observedAtMs: null,
    observedAtIso: null,
  };
}

function classifySourceKind(deal: Deal): Exclude<B2BSourceKind, "mixed"> {
  const linkKind = deal.linkKind;
  if (linkKind === "live_source" || linkKind === "live_affiliate") {
    return "observed_feed";
  }
  if (linkKind === "indicative") {
    return "indicative";
  }
  if (linkKind === "historical" || linkKind === "stale") {
    return "historical";
  }

  const source = typeof deal.source === "string" ? deal.source.toLowerCase() : "";
  if (
    source.includes("observed") ||
    source.includes("amadeus") ||
    source.includes("travelpayouts") ||
    source.includes("live")
  ) {
    return "observed_feed";
  }
  if (source.includes("indicative")) {
    return "indicative";
  }
  if (source.includes("historical") || source.includes("seed")) {
    return "historical";
  }

  return "unknown";
}

function computeQuantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1];
  if (next !== undefined) {
    return Math.round(sorted[base] + rest * (next - sorted[base]));
  }
  return Math.round(sorted[base]);
}

function evaluateFreshnessStatus(ageMinutes: number | null): B2BFreshnessStatus {
  if (ageMinutes === null) return "UNKNOWN";
  if (ageMinutes > 720) return "STALE";
  if (ageMinutes > 240) return "DEGRADED";
  return "FRESH";
}

function aggregateConfidence(
  samples: readonly NormalizedDealSample[],
  freshnessStatus: B2BFreshnessStatus,
): B2BConfidenceSummary {
  const explicitScores = samples
    .map((s) => s.confidence)
    .filter((c): c is number => c !== null);

  let rawScore: number;
  if (explicitScores.length > 0) {
    const sum = explicitScores.reduce((acc, v) => acc + v, 0);
    rawScore = Math.round(sum / explicitScores.length);
  } else if (samples.length === 1) {
    rawScore = 35;
  } else if (samples.length < 5) {
    rawScore = 55;
  } else {
    rawScore = 70;
  }

  // Low-sample outliers or stale data must never be presented as high-confidence.
  let cappedScore = Math.max(0, Math.min(100, rawScore));
  if (samples.length < 3) {
    cappedScore = Math.min(cappedScore, 59);
  }
  if (freshnessStatus === "STALE") {
    cappedScore = Math.min(cappedScore, 49);
  }

  let tier: B2BConfidenceTier = "low";
  if (samples.length >= 5 && cappedScore >= 75 && freshnessStatus !== "STALE") {
    tier = "high";
  } else if (samples.length >= 2 && cappedScore >= 50) {
    tier = "medium";
  }

  return {
    score: cappedScore,
    tier,
  };
}

function aggregateSourceKind(
  samples: readonly NormalizedDealSample[],
): B2BSourceKind {
  const kinds = new Set(samples.map((s) => s.sourceKind));
  if (kinds.size === 0) return "unknown";
  if (kinds.size === 1) return samples[0].sourceKind;
  return "mixed";
}

/**
 * Deterministically aggregates observed deals into PII-free, non-OTA
 * route-level B2B intelligence summaries.
 */
export function buildB2BIntelligenceReport(
  deals: readonly Deal[],
  options: B2BIntelligenceReportOptions = {},
): B2BIntelligenceReport {
  const parsedNow = options.nowIso ? Date.parse(options.nowIso) : NaN;
  const nowMs = Number.isFinite(parsedNow) ? parsedNow : Date.now();
  const generatedAt = new Date(nowMs).toISOString();

  const grouped = new Map<string, NormalizedDealSample[]>();
  let totalDealsConsidered = 0;

  for (const deal of deals) {
    if (!deal || typeof deal !== "object") continue;
    const fromCode = normalizeIataCode(deal.fromCode);
    const toCode = normalizeIataCode(deal.toCode);
    const fareVnd = toVndFare(deal.price, deal.currency);
    if (!fromCode || !toCode || fareVnd === null) continue;

    totalDealsConsidered += 1;
    const routePair = `${fromCode}-${toCode}`;
    const confidence =
      typeof deal.confidence === "number" && Number.isFinite(deal.confidence)
        ? Math.max(0, Math.min(100, Math.round(deal.confidence)))
        : null;
    const timestamp = resolveObservedTimestamp(
      deal.observedAt,
      deal.freshnessMinutes,
      nowMs,
    );

    const sample: NormalizedDealSample = {
      routePair,
      fareVnd,
      confidence,
      ageMinutes: timestamp.ageMinutes,
      observedAtMs: timestamp.observedAtMs,
      observedAtIso: timestamp.observedAtIso,
      sourceKind: classifySourceKind(deal),
    };

    const bucket = grouped.get(routePair);
    if (bucket) {
      bucket.push(sample);
    } else {
      grouped.set(routePair, [sample]);
    }
  }

  const sortedRoutePairs = Array.from(grouped.keys()).sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0,
  );

  const routes: B2BRouteIntelligenceSummary[] = sortedRoutePairs.map(
    (routePair) => {
      const samples = grouped.get(routePair)!;
      const sortedFares = samples.map((s) => s.fareVnd).sort((a, b) => a - b);

      const validAges = samples
        .map((s) => s.ageMinutes)
        .filter((age): age is number => age !== null);
      const minAgeMinutes =
        validAges.length > 0 ? Math.min(...validAges) : null;

      let latestObservedAt: string | null = null;
      let latestMs = -Infinity;
      for (const sample of samples) {
        if (sample.observedAtMs !== null && sample.observedAtMs > latestMs) {
          latestMs = sample.observedAtMs;
          latestObservedAt = sample.observedAtIso;
        }
      }

      const freshnessStatus = evaluateFreshnessStatus(minAgeMinutes);

      return {
        routePair,
        sampleCount: samples.length,
        minFareVnd: sortedFares[0],
        medianFareVnd: computeQuantile(sortedFares, 0.5),
        p75FareVnd: computeQuantile(sortedFares, 0.75),
        confidence: aggregateConfidence(samples, freshnessStatus),
        freshness: {
          status: freshnessStatus,
          ageMinutes: minAgeMinutes,
          latestObservedAt,
        },
        sourceKind: aggregateSourceKind(samples),
        disclaimer: NON_OTA_INDICATIVE_DISCLAIMER,
      };
    },
  );

  return {
    schemaVersion: B2B_EXPORT_SCHEMA_VERSION,
    generatedAt,
    currency: "VND",
    isPiiFree: true,
    isOta: false,
    disclaimer: NON_OTA_INDICATIVE_DISCLAIMER,
    totalDealsConsidered,
    totalRoutes: routes.length,
    routes,
  };
}

/**
 * Formats a B2B intelligence report as deterministic pretty-printed JSON.
 */
export function formatB2BIntelligenceJson(
  report: B2BIntelligenceReport,
): string {
  return JSON.stringify(report, null, 2);
}

function escapeCsvCell(value: string | number | null): string {
  if (value === null || value === undefined) return "";
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

const CSV_HEADERS = [
  "routePair",
  "sampleCount",
  "minFareVnd",
  "medianFareVnd",
  "p75FareVnd",
  "confidenceScore",
  "confidenceTier",
  "freshnessStatus",
  "freshnessAgeMinutes",
  "latestObservedAt",
  "sourceKind",
  "disclaimer",
] as const;

/**
 * Formats a B2B intelligence report as RFC-4180 CSV with formula-injection protection.
 */
export function formatB2BIntelligenceCsv(
  report: B2BIntelligenceReport,
): string {
  const lines: string[] = [CSV_HEADERS.join(",")];

  for (const route of report.routes) {
    const row = [
      route.routePair,
      route.sampleCount,
      route.minFareVnd,
      route.medianFareVnd,
      route.p75FareVnd,
      route.confidence.score,
      route.confidence.tier,
      route.freshness.status,
      route.freshness.ageMinutes,
      route.freshness.latestObservedAt,
      route.sourceKind,
      route.disclaimer,
    ].map(escapeCsvCell);

    lines.push(row.join(","));
  }

  return lines.join("\n");
}
