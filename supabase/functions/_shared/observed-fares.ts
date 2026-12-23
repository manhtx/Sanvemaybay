export type ObservedFareRow = Record<string, unknown>;

export interface ScoredObservedFare extends ObservedFareRow {
  opportunity_id?: string;
  discount_percent: number | null;
  baseline_price: number | null;
  sample_size: number;
  historical_days: number;
  needs_verification: boolean;
  flight_numbers: string[];
  percentile: number | null;
  deal_score: number;
  raw_deal_score: number;
  deal_label: string;
  confidence_percent: number;
  confidence_level: "low" | "medium" | "high";
  discount_strength: "unknown" | "light" | "medium" | "strong";
  algorithm_version: string;
  freshness_minutes: number;
}

export interface ObservedFareRejectionCounts {
  invalid_or_non_positive: number;
  stale_over_48h: number;
  below_25pct_route_median: number;
  above_5x_route_median: number;
}

/** Lowest price per UTC day for one timeSeriesCohortKey(), oldest first (RPC fare_cohort_history). */
export interface CohortHistory {
  key: string;
  days: string[];
  prices: number[];
}

export interface ScoreObservedFaresOptions {
  now?: Date;
  cohortHistory?: CohortHistory[];
  historicalRows?: ObservedFareRow[];
  maxFreshnessMinutes?: number;
  includeStale?: boolean;
  minHistoricalDays?: number;
}

export interface ScoreObservedFaresResult {
  fares: ScoredObservedFare[];
  rejectionCounts: ObservedFareRejectionCounts;
}

export const OBSERVED_FARE_ALGORITHM_VERSION = "observed-v3-timeseries-mad-8d";
export const DEFAULT_MAX_FRESHNESS_MINUTES = 48 * 60; // 48 hours
export const MIN_HISTORICAL_SCAN_DAYS = 8;
export const EQUIVALENT_DURATION_MULTIPLIER = 1.75;
export const VERIFICATION_DISCOUNT_THRESHOLD = 60;

const AIRLINE_NAME_TO_IATA: Record<string, string> = {
  "vietnam airlines": "VN",
  "vietjet": "VJ",
  "vietjet air": "VJ",
  "thai vietjet": "VZ",
  "bamboo airways": "QH",
  "vietravel airlines": "VU",
  "sun phuquoc airways": "9G",
  "airasia": "AK",
  "thai airasia": "FD",
  "philippines airasia": "Z2",
  "indonesia airasia": "QZ",
  "scoot": "TR",
  "singapore airlines": "SQ",
  "cathay pacific": "CX",
  "hk express": "UO",
  "hong kong airlines": "HX",
  "china southern": "CZ",
  "china eastern": "MU",
  "air china": "CA",
  "eva air": "BR",
  "china airlines": "CI",
  "starlux": "JX",
  "starlux airlines": "JX",
  "korean air": "KE",
  "asiana": "OZ",
  "asiana airlines": "OZ",
  "jeju air": "7C",
  "t'way air": "TW",
  "jin air": "LJ",
  "air busan": "BX",
  "ana": "NH",
  "all nippon airways": "NH",
  "japan airlines": "JL",
  "zipair": "ZG",
  "peach": "MM",
  "malaysia airlines": "MH",
  "batik air": "OD",
  "thai airways": "TG",
  "bangkok airways": "PG",
  "cebu pacific": "5J",
  "thai lion air": "SL",
  "emirates": "EK",
  "qatar airways": "QR",
  "turkish airlines": "TK",
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function quantile(sortedValues: number[], q: number): number {
  if (sortedValues.length === 0) return 0;
  if (sortedValues.length === 1) return sortedValues[0];
  const pos = (sortedValues.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sortedValues[Math.min(sortedValues.length - 1, base + 1)];
  return sortedValues[base] + rest * (next - sortedValues[base]);
}

export function filterOutliersMad(values: number[]): number[] {
  if (values.length < 3) return [...values];
  const sorted = [...values].sort((a, b) => a - b);
  const med = median(sorted);
  const deviations = sorted.map((v) => Math.abs(v - med));
  const mad = median(deviations);
  if (mad > 0) {
    const filtered = sorted.filter((v) => Math.abs(v - med) <= 3 * mad);
    if (filtered.length >= 3) return filtered;
  }
  // Fallback when MAD === 0 (e.g., identical baseline prices with isolated spike): winsorize P10–P90
  const p10 = quantile(sorted, 0.1);
  const p90 = quantile(sorted, 0.9);
  return sorted.map((v) => Math.min(p90, Math.max(p10, v)));
}

function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  if (!(mean > 0)) return 0;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

export function parseDurationMinutes(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.round(value);
  }
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const hm = trimmed.match(/^(\d+)\s*h(?:\s*(\d+)\s*m?)?$/i);
  if (hm) {
    const hours = Number(hm[1]);
    const mins = hm[2] ? Number(hm[2]) : 0;
    const total = hours * 60 + mins;
    return total > 0 ? total : null;
  }
  const mOnly = trimmed.match(/^(\d+)\s*m(?:in)?$/i);
  if (mOnly) {
    const mins = Number(mOnly[1]);
    return mins > 0 ? mins : null;
  }
  const numeric = Number(trimmed);
  return Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : null;
}

export function parseFlightNumbers(row: ObservedFareRow): string[] {
  const collected: string[] = [];
  if (Array.isArray(row.flight_numbers)) {
    for (const item of row.flight_numbers) {
      const cleaned = String(item ?? "").trim().toUpperCase().replace(/\s+/g, " ");
      if (cleaned && !collected.includes(cleaned)) collected.push(cleaned);
    }
  }
  if (typeof row.flight_number === "string" && row.flight_number.trim()) {
    for (const part of row.flight_number.split(/[,;/]+/)) {
      const cleaned = part.trim().toUpperCase().replace(/\s+/g, " ");
      if (cleaned && !collected.includes(cleaned)) collected.push(cleaned);
    }
  }
  return collected;
}

export function normalizeMultiAirline(row: ObservedFareRow): {
  airline: string;
  airline_code: string;
  flight_numbers: string[];
  flight_number: string | null;
} {
  const flightNumbers = parseFlightNumbers(row);
  const rawCode = String(row.airline_code ?? "").trim().toUpperCase();
  const rawAirline = String(row.airline ?? "").trim();

  const airlineList: string[] = [];
  if (Array.isArray(row.airlines)) {
    for (const entry of row.airlines) {
      const name = String(entry ?? "").trim();
      if (name && name.toUpperCase() !== "MULTI" && !airlineList.includes(name)) {
        airlineList.push(name);
      }
    }
  }
  if (rawAirline && rawAirline.toUpperCase() !== "MULTI") {
    for (const piece of rawAirline.split(/\s*(?:\+|\/|,|&)\s*/)) {
      const trimmed = piece.trim();
      if (trimmed && trimmed.toUpperCase() !== "MULTI" && !airlineList.includes(trimmed)) {
        airlineList.push(trimmed);
      }
    }
  }

  const derivedCodes: string[] = [];
  for (const fn of flightNumbers) {
    const prefix = fn.match(/^([A-Z0-9]{2})\s*\d+/)?.[1];
    if (prefix && !derivedCodes.includes(prefix)) derivedCodes.push(prefix);
  }
  for (const name of airlineList) {
    const mapped = AIRLINE_NAME_TO_IATA[name.toLowerCase()];
    if (mapped && !derivedCodes.includes(mapped)) derivedCodes.push(mapped);
  }

  const isMultiCode = !rawCode || rawCode === "MULTI";
  const resolvedAirline = airlineList.length > 0
    ? airlineList.join(" + ")
    : derivedCodes.length > 0
      ? derivedCodes.join(" + ")
      : "Nhiều hãng kết hợp";
  const resolvedCode = !isMultiCode
    ? rawCode
    : derivedCodes.length > 0
      ? derivedCodes.slice(0, 3).join("+")
      : airlineList.length > 0
        ? airlineList
            .slice(0, 2)
            .map((n) => AIRLINE_NAME_TO_IATA[n.toLowerCase()] ?? n.replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase())
            .filter(Boolean)
            .join("+") || "MIX"
        : "MIX";

  return {
    airline: resolvedAirline,
    airline_code: resolvedCode,
    flight_numbers: flightNumbers,
    flight_number: flightNumbers.length > 0 ? flightNumbers.join(", ") : null,
  };
}

function getOriginCode(row: ObservedFareRow): string {
  return String(row.origin_code ?? row.origin_airport ?? row.from_code ?? "").trim().toUpperCase();
}

function getDestinationCode(row: ObservedFareRow): string {
  return String(row.destination_code ?? row.destination_airport ?? row.to_code ?? "").trim().toUpperCase();
}

function getDepartDate(row: ObservedFareRow): string {
  return String(row.date ?? row.depart_date ?? row.depart_local_date ?? "").trim().slice(0, 10);
}

function getReturnDate(row: ObservedFareRow): string {
  const val = row.return_date ?? row.return_local_date ?? "";
  return val ? String(val).trim().slice(0, 10) : "";
}

function getObservedTimestamp(row: ObservedFareRow): string {
  return String(row.timestamp ?? row.observed_at ?? "").trim();
}

export function tripLengthBucket(departDate: string, returnDate: string): string {
  if (!returnDate) return "ow";
  const depMs = Date.parse(departDate);
  const retMs = Date.parse(returnDate);
  if (!Number.isFinite(depMs) || !Number.isFinite(retMs) || retMs < depMs) return "ow";
  const days = Math.max(1, Math.round((retMs - depMs) / 86_400_000));
  if (days <= 2) return "1-2d";
  if (days <= 5) return "3-5d";
  if (days <= 9) return "6-9d";
  return "10d+";
}

export function stopsClass(stops: unknown): "nonstop" | "1stop" | null {
  const n = Number(stops ?? 0);
  if (n === 0) return "nonstop";
  if (n === 1) return "1stop";
  return null;
}

export function timeSeriesCohortKey(row: ObservedFareRow): string | null {
  const origin = getOriginCode(row);
  const destination = getDestinationCode(row);
  const departDate = getDepartDate(row);
  const returnDate = getReturnDate(row);
  const sc = stopsClass(row.stops);
  if (!origin || !destination || !/^\d{4}-\d{2}-\d{2}$/.test(departDate) || !sc) return null;
  const tripType = returnDate ? "round_trip" : "one_way";
  const bucket = tripLengthBucket(departDate, returnDate);
  const departMonth = departDate.slice(0, 7);
  return [origin, destination, tripType, bucket, departMonth, sc].join(":");
}

export function routeDateDedupeKey(row: ObservedFareRow): string {
  return [getOriginCode(row), getDestinationCode(row), getDepartDate(row), getReturnDate(row)].join(":");
}

export function buildOpportunityId(row: ObservedFareRow): string {
  const origin = getOriginCode(row);
  const dest = getDestinationCode(row);
  const depart = getDepartDate(row);
  const ret = getReturnDate(row);
  const airline = String(row.airline_code ?? "").toUpperCase();
  const stops = Number(row.stops ?? 0);
  return [origin, dest, depart, ret, airline, stops].join(":");
}

export function observedFareDedupeKey(row: ObservedFareRow): string {
  return routeDateDedupeKey(row);
}

function freshnessScore(minutes: number): number {
  if (minutes <= 60) return 100;
  if (minutes <= 180) return 90;
  if (minutes <= 720) return 75;
  if (minutes <= 1_440) return 60;
  if (minutes <= 2_880) return 45;
  return 10;
}

export function computeHistoricalConfidence(distinctDays: number, cv: number): number {
  if (distinctDays <= 0) return 0;
  if (distinctDays < MIN_HISTORICAL_SCAN_DAYS) {
    // Strictly < 50 ("low") whenever historical scan days < 8
    return Math.max(5, Math.min(40, Math.round((distinctDays / MIN_HISTORICAL_SCAN_DAYS) * 40)));
  }
  const dayBase = 55 + Math.min(30, ((distinctDays - MIN_HISTORICAL_SCAN_DAYS) / 22) * 30);
  let dispersionAdjustment = 0;
  if (cv <= 0.1) dispersionAdjustment = 15;
  else if (cv <= 0.25) dispersionAdjustment = 5;
  else if (cv <= 0.45) dispersionAdjustment = -10;
  else dispersionAdjustment = -25;

  return Math.max(10, Math.min(100, Math.round(dayBase + dispersionAdjustment)));
}

export function dealLabel(
  score: number,
  confidencePercent = 100,
  options?: { hasDiscount?: boolean; needsVerification?: boolean },
): string {
  if (options?.needsVerification) return "Cần kiểm chứng giá";
  if (options?.hasDiscount === false) return "Chưa đủ lịch sử giá";
  if (confidencePercent < 50) return score >= 60 ? "Giá đáng chú ý" : "Giá quan sát";
  if (score >= 90 && confidencePercent >= 75) return "Deal cực nóng";
  if (score >= 80 && confidencePercent >= 65) return "Deal rất ngon";
  if (score >= 70) return "Deal ngon";
  if (score >= 60) return "Giá đáng chú ý";
  return "Giá quan sát";
}

function confidenceLevel(percent: number): "low" | "medium" | "high" {
  if (percent >= 75) return "high";
  if (percent >= 50) return "medium";
  return "low";
}

function discountStrength(discount: number | null): "unknown" | "light" | "medium" | "strong" {
  if (discount == null || discount <= 0) return "unknown";
  if (discount >= 30) return "strong";
  if (discount >= 15) return "medium";
  return "light";
}

function scanEpochKey(row: ObservedFareRow): string {
  const scanRunId = String(row.scan_run_id ?? "").trim();
  if (scanRunId) return scanRunId;
  const ts = getObservedTimestamp(row);
  // Group per-hour scan bucket if scan_run_id is absent
  return ts ? ts.slice(0, 13) : "unknown";
}

function scanCalendarDay(tsMs: number): string {
  return new Date(tsMs).toISOString().slice(0, 10);
}

const FULL_ROUTE_SCAN_SOURCE = "travelpayouts_aviasales";

/**
 * Drops fares that a newer scan of the same route no longer returned. One Travelpayouts
 * scan requests every month of a route under a single timestamp, so an older fare missing
 * from the newest scan is gone, not merely unscanned. A route whose newest scan returned
 * nothing keeps its older fares until the 48h limit. The worker discards a scan with a failed
 * month, so a scan stored here is always complete.
 */
export function dropSupersededFares<T extends ObservedFareRow>(rows: T[]): T[] {
  const scanKey = (row: T) => `${getOriginCode(row)}:${getDestinationCode(row)}`;
  const latest = new Map<string, number>();
  for (const row of rows) {
    const observedMs = Date.parse(getObservedTimestamp(row));
    if (row.source !== FULL_ROUTE_SCAN_SOURCE || !Number.isFinite(observedMs)) continue;
    latest.set(scanKey(row), Math.max(latest.get(scanKey(row)) ?? 0, observedMs));
  }
  return rows.filter((row) => {
    const observedMs = Date.parse(getObservedTimestamp(row));
    const newest = latest.get(scanKey(row));
    if (row.source === FULL_ROUTE_SCAN_SOURCE) return observedMs === newest;
    // A one-date sample from another source yields to a full scan a day newer, even when it was cheaper.
    return newest === undefined || !(observedMs < newest - 86_400_000);
  });
}

export function scoreObservedFaresWithTelemetry(
  rows: ObservedFareRow[],
  options: ScoreObservedFaresOptions = {},
): ScoreObservedFaresResult {
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const maxFreshnessMinutes = options.maxFreshnessMinutes ?? DEFAULT_MAX_FRESHNESS_MINUTES;
  const includeStale = options.includeStale === true;
  const minHistoricalDays = options.minHistoricalDays ?? MIN_HISTORICAL_SCAN_DAYS;
  const historyCutoff90dMs = nowMs - 90 * 86_400_000;
  const historyCutoff30dMs = nowMs - 30 * 86_400_000;

  const rejectionCounts: ObservedFareRejectionCounts = {
    invalid_or_non_positive: 0,
    stale_over_48h: 0,
    below_25pct_route_median: 0,
    above_5x_route_median: 0,
  };

  const allPool = [...(options.historicalRows ?? []), ...rows];

  // Step 1: Build per-route scan-epoch min-prices to establish honest route sanity medians
  // (requiring >= 4 distinct scan epochs before rejecting <25% or >5x outliers)
  const routeEpochMins = new Map<string, Map<string, number>>();
  for (const row of allPool) {
    const price = Number(row.price);
    const origin = getOriginCode(row);
    const dest = getDestinationCode(row);
    const tsMs = Date.parse(getObservedTimestamp(row));
    if (!(price > 0) || !Number.isFinite(price) || !origin || !dest) continue;
    if (Number.isFinite(tsMs) && tsMs < historyCutoff90dMs) continue;
    const rKey = `${origin}:${dest}:${getReturnDate(row) ? "rt" : "ow"}:${stopsClass(row.stops) ?? "other"}`;
    const eKey = scanEpochKey(row);
    let epochMap = routeEpochMins.get(rKey);
    if (!epochMap) {
      epochMap = new Map<string, number>();
      routeEpochMins.set(rKey, epochMap);
    }
    const prev = epochMap.get(eKey);
    if (prev === undefined || price < prev) {
      epochMap.set(eKey, price);
    }
  }

  // Same route sanity series, from the stored daily lows
  const cohortHistory = options.cohortHistory ?? [];
  for (const { key, days, prices } of cohortHistory) {
    const [origin, dest, tripType, , , stops] = key.split(":");
    const rKey = `${origin}:${dest}:${tripType === "round_trip" ? "rt" : "ow"}:${stops}`;
    const epochMap = routeEpochMins.get(rKey) ?? new Map<string, number>();
    routeEpochMins.set(rKey, epochMap);
    days.forEach((day, index) => {
      const price = Number(prices[index]);
      if (price > 0) epochMap.set(day, Math.min(price, epochMap.get(day) ?? Infinity));
    });
  }

  const routeReferenceMedian = new Map<string, number>();
  for (const [rKey, epochMap] of routeEpochMins) {
    if (epochMap.size >= 4) {
      routeReferenceMedian.set(rKey, median([...epochMap.values()]));
    }
  }

  // Step 2: Filter candidate rows for validity, freshness (<= 48h), and price sanity (<25% or >5x route median)
  const freshCandidates: ObservedFareRow[] = [];
  for (const row of rows) {
    const price = Number(row.price);
    const origin = getOriginCode(row);
    const dest = getDestinationCode(row);
    const depart = getDepartDate(row);
    if (!(price > 0) || !Number.isFinite(price) || !origin || !dest || !depart) {
      rejectionCounts.invalid_or_non_positive++;
      continue;
    }

    const tsMs = Date.parse(getObservedTimestamp(row));
    const freshnessMinutes = Number.isFinite(tsMs)
      ? Math.max(0, Math.round((nowMs - tsMs) / 60_000))
      : 100_000;
    if (!includeStale && freshnessMinutes > maxFreshnessMinutes) {
      rejectionCounts.stale_over_48h++;
      continue;
    }

    const rKey = `${origin}:${dest}:${getReturnDate(row) ? "rt" : "ow"}:${stopsClass(row.stops) ?? "other"}`;
    const refMed = routeReferenceMedian.get(rKey);
    if (refMed !== undefined && refMed > 0) {
      if (price < 0.25 * refMed) {
        rejectionCounts.below_25pct_route_median++;
        continue;
      }
      if (price > 5 * refMed) {
        rejectionCounts.above_5x_route_median++;
        continue;
      }
    }

    freshCandidates.push(row);
  }

  // Step 3: Compute fastest duration per (origin, destination, depart_date) and per (origin, destination)
  const fastestByRouteDate = new Map<string, number>();
  const fastestByRoute = new Map<string, number>();
  for (const row of allPool) {
    const price = Number(row.price);
    if (!(price > 0) || !Number.isFinite(price)) continue;
    const origin = getOriginCode(row);
    const dest = getDestinationCode(row);
    const depart = getDepartDate(row);
    if (!origin || !dest || !depart) continue;
    const dur = parseDurationMinutes(row.duration ?? row.duration_minutes);
    if (!dur) continue;
    const rdKey = `${origin}:${dest}:${depart}`;
    const prevRd = fastestByRouteDate.get(rdKey);
    if (prevRd === undefined || dur < prevRd) fastestByRouteDate.set(rdKey, dur);
    const rOnly = `${origin}:${dest}`;
    const prevR = fastestByRoute.get(rOnly);
    if (prevR === undefined || dur < prevR) fastestByRoute.set(rOnly, dur);
  }

  function isEquivalentJourneyDuration(row: ObservedFareRow): boolean {
    const dur = parseDurationMinutes(row.duration ?? row.duration_minutes);
    if (!dur) return true;
    const origin = getOriginCode(row);
    const dest = getDestinationCode(row);
    const depart = getDepartDate(row);
    const fastest = fastestByRouteDate.get(`${origin}:${dest}:${depart}`) ?? fastestByRoute.get(`${origin}:${dest}`);
    if (!fastest) return true;
    return dur <= EQUIVALENT_DURATION_MULTIPLIER * fastest;
  }

  // Step 4: Build the lowest price per UTC day for each strict cohort key over 30–90 days.
  // Days, not scans: otherwise the last two days, scanned many times, outvote a month of history.
  type EpochObservation = { price: number; tsMs: number; day: string };
  const cohortEpochs = new Map<string, Map<string, EpochObservation>>();

  for (const row of allPool) {
    const price = Number(row.price);
    if (!(price > 0) || !Number.isFinite(price)) continue;
    const tsStr = getObservedTimestamp(row);
    const tsMs = Date.parse(tsStr);
    if (!Number.isFinite(tsMs) || tsMs < historyCutoff90dMs || tsMs > nowMs + 86_400_000) continue;

    const origin = getOriginCode(row);
    const dest = getDestinationCode(row);
    const rKey = `${origin}:${dest}:${getReturnDate(row) ? "rt" : "ow"}:${stopsClass(row.stops) ?? "other"}`;
    const refMed = routeReferenceMedian.get(rKey);
    if (refMed !== undefined && (price < 0.25 * refMed || price > 5 * refMed)) continue;

    if (!isEquivalentJourneyDuration(row)) continue;

    const cKey = timeSeriesCohortKey(row);
    if (!cKey) continue;

    const day = scanCalendarDay(tsMs);
    let epochs = cohortEpochs.get(cKey);
    if (!epochs) {
      epochs = new Map<string, EpochObservation>();
      cohortEpochs.set(cKey, epochs);
    }
    const existing = epochs.get(day);
    if (!existing || price < existing.price) {
      epochs.set(day, { price, tsMs, day });
    }
  }

  for (const { key, days, prices } of cohortHistory) {
    const [origin, dest, tripType, , , stops] = key.split(":");
    const refMed = routeReferenceMedian.get(`${origin}:${dest}:${tripType === "round_trip" ? "rt" : "ow"}:${stops}`);
    const epochs = cohortEpochs.get(key) ?? new Map<string, EpochObservation>();
    cohortEpochs.set(key, epochs);
    days.forEach((day, index) => {
      const price = Number(prices[index]);
      const tsMs = Date.parse(`${day}T23:59:59Z`);
      if (!(price > 0) || tsMs < historyCutoff90dMs) return;
      if (refMed !== undefined && (price < 0.25 * refMed || price > 5 * refMed)) return;
      const existing = epochs.get(day);
      if (!existing || price < existing.price) epochs.set(day, { price, tsMs, day });
    });
  }

  // Precompute cohort statistics (prefer 30d window if >= minHistoricalDays distinct scan days; else expand to 90d)
  type CohortStats = {
    distinctDays: number;
    baseline: number | null;
    cleanedSeries: number[];
    cv: number;
  };
  const cohortStatsMap = new Map<string, CohortStats>();

  for (const [cKey, epochs] of cohortEpochs) {
    const allObs = [...epochs.values()];
    const obs30d = allObs.filter((o) => o.tsMs >= historyCutoff30dMs);
    const days30d = new Set(obs30d.map((o) => o.day)).size;
    const chosen = days30d >= minHistoricalDays ? obs30d : allObs;
    const distinctDays = new Set(chosen.map((o) => o.day)).size;
    const rawMinSeries = chosen.map((o) => o.price);
    const cleaned = filterOutliersMad(rawMinSeries);
    const cv = coefficientOfVariation(cleaned);
    const baseline = distinctDays >= minHistoricalDays && cleaned.length > 0 ? median(cleaned) : null;
    cohortStatsMap.set(cKey, { distinctDays, baseline, cleanedSeries: cleaned, cv });
  }

  // Step 5: Score every fresh candidate itinerary
  const scoredAll: Array<{ fare: ScoredObservedFare; isEquivalent: boolean }> = freshCandidates.map((row) => {
    const price = Number(row.price);
    const normalizedCarrier = normalizeMultiAirline(row);
    const isEquivalent = isEquivalentJourneyDuration(row);
    const cKey = isEquivalent ? timeSeriesCohortKey(row) : null;
    const stats = cKey ? cohortStatsMap.get(cKey) : undefined;
    const distinctDays = stats?.distinctDays ?? (cKey ? 1 : 0);
    const cv = stats?.cv ?? 0;
    const confidencePercent = computeHistoricalConfidence(distinctDays, cv);
    const confLevel = confidenceLevel(confidencePercent);

    let baseline = isEquivalent && distinctDays >= minHistoricalDays ? (stats?.baseline ?? null) : null;
    let discount: number | null = null;
    if (baseline != null && baseline > 0) {
      discount = baseline > price ? Math.round(((baseline - price) / baseline) * 1_000) / 10 : 0;
    }

    // Acceptance guard: never emit >60% discount if confidence is low (< medium)
    if (discount != null && discount > VERIFICATION_DISCOUNT_THRESHOLD && confLevel === "low") {
      discount = null;
      baseline = null;
    }

    const needsVerification = discount != null && discount > VERIFICATION_DISCOUNT_THRESHOLD;

    const cleanedSeries = stats?.cleanedSeries ?? [];
    const percentile = baseline != null && cleanedSeries.length >= minHistoricalDays
      ? Math.round((cleanedSeries.filter((value) => value >= price).length / cleanedSeries.length) * 100)
      : null;

    const tsMs = Date.parse(getObservedTimestamp(row));
    const freshnessMinutes = Number.isFinite(tsMs)
      ? Math.max(0, Math.round((nowMs - tsMs) / 60_000))
      : 100_000;

    const discountScore = discount == null ? 0 : Math.min(100, discount * 2.5);
    const percentileScore = percentile ?? 0;
    const qualityScore = Number(row.stops) === 0 ? 100 : Number(row.stops) === 1 ? 55 : 20;
    const rawScore = Math.round(
      discountScore * 0.5 +
      percentileScore * 0.2 +
      freshnessScore(freshnessMinutes) * 0.15 +
      confidencePercent * 0.1 +
      qualityScore * 0.05,
    );

    // Phase 2.4: deal_score weighted by confidence factor; needs_verification flagged fares are demoted from feed top
    const confidenceMultiplier = 0.25 + 0.75 * (confidencePercent / 100);
    let weightedScore = Math.max(0, Math.min(100, Math.round(rawScore * confidenceMultiplier)));
    if (needsVerification) {
      weightedScore = Math.min(18, weightedScore);
    }

    const normalizedRow: ObservedFareRow = {
      ...row,
      airline: normalizedCarrier.airline,
      airline_code: normalizedCarrier.airline_code,
      flight_number: normalizedCarrier.flight_number,
    };

    const fare: ScoredObservedFare = {
      ...normalizedRow,
      opportunity_id: buildOpportunityId(normalizedRow),
      discount_percent: discount,
      baseline_price: baseline == null ? null : Math.round(baseline),
      sample_size: distinctDays,
      historical_days: distinctDays,
      needs_verification: needsVerification,
      flight_numbers: normalizedCarrier.flight_numbers,
      percentile,
      deal_score: weightedScore,
      raw_deal_score: rawScore,
      deal_label: dealLabel(rawScore, confidencePercent, {
        hasDiscount: discount != null,
        needsVerification,
      }),
      confidence_percent: confidencePercent,
      confidence_level: confLevel,
      discount_strength: discountStrength(discount),
      algorithm_version: OBSERVED_FARE_ALGORITHM_VERSION,
      freshness_minutes: freshnessMinutes,
    };

    return { fare, isEquivalent };
  });

  // Step 6: Deduplicate to 1 best result per (origin_code, destination_code, depart_date, return_date)
  const bestByRouteDate = new Map<string, { fare: ScoredObservedFare; isEquivalent: boolean }>();
  for (const candidate of scoredAll) {
    const key = routeDateDedupeKey(candidate.fare);
    const existing = bestByRouteDate.get(key);
    if (!existing) {
      bestByRouteDate.set(key, candidate);
      continue;
    }
    if (isBetterRouteDateCandidate(candidate, existing)) {
      bestByRouteDate.set(key, candidate);
    }
  }

  const dedupedFares = [...bestByRouteDate.values()].map((item) => item.fare);

  // Step 7: Default sort = verified first, then confidence-weighted deal_score DESC, then lower price, then fresher
  dedupedFares.sort((a, b) =>
    (Number(a.needs_verification) - Number(b.needs_verification)) ||
    (b.deal_score - a.deal_score) ||
    (Number(b.discount_percent ?? -1) - Number(a.discount_percent ?? -1)) ||
    (Number(a.price) - Number(b.price)) ||
    (String(getObservedTimestamp(b)).localeCompare(String(getObservedTimestamp(a)))) ||
    routeDateDedupeKey(a).localeCompare(routeDateDedupeKey(b))
  );

  return {
    fares: dedupedFares,
    rejectionCounts,
  };
}

function isBetterRouteDateCandidate(
  challenger: { fare: ScoredObservedFare; isEquivalent: boolean },
  incumbent: { fare: ScoredObservedFare; isEquivalent: boolean },
): boolean {
  // 1. Duration-equivalent flights always beat excessive-layover (>1.75x) flights
  if (challenger.isEquivalent !== incumbent.isEquivalent) {
    return challenger.isEquivalent;
  }
  // 2. Non-quarantined flights beat needs_verification flights
  if (challenger.fare.needs_verification !== incumbent.fare.needs_verification) {
    return !challenger.fare.needs_verification;
  }
  const aHasDiscount = challenger.fare.discount_percent != null && challenger.fare.discount_percent > 0;
  const bHasDiscount = incumbent.fare.discount_percent != null && incumbent.fare.discount_percent > 0;
  if (aHasDiscount || bHasDiscount) {
    if (challenger.fare.deal_score !== incumbent.fare.deal_score) {
      return challenger.fare.deal_score > incumbent.fare.deal_score;
    }
  }
  // 3. When neither has historical discount yet (monitoring mode) or scores tie: lowest price wins!
  const priceDiff = Number(challenger.fare.price) - Number(incumbent.fare.price);
  if (priceDiff !== 0) return priceDiff < 0;
  // 4. Direct flight wins on equal price
  const stopsDiff = Number(challenger.fare.stops ?? 0) - Number(incumbent.fare.stops ?? 0);
  if (stopsDiff !== 0) return stopsDiff < 0;
  // 5. Fresher timestamp wins
  return getObservedTimestamp(challenger.fare) > getObservedTimestamp(incumbent.fare);
}

export function scoreObservedFares(
  rows: ObservedFareRow[],
  now = new Date(),
  historicalRows?: ObservedFareRow[],
): ScoredObservedFare[] {
  return scoreObservedFaresWithTelemetry(rows, { now, historicalRows }).fares;
}
