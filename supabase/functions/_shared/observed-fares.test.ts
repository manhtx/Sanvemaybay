import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildOpportunityId,
  dealLabel,
  dropSupersededFares,
  normalizeMultiAirline,
  OBSERVED_FARE_ALGORITHM_VERSION,
  observedFareDedupeKey,
  parseDurationMinutes,
  scoreObservedFares,
  scoreObservedFaresWithTelemetry,
  timeSeriesCohortKey,
} from "./observed-fares.ts";

const base = {
  origin_code: "HAN",
  destination_code: "SGN",
  date: "2027-01-15",
  return_date: "2027-01-19",
  stops: 0,
  duration: "2h 10m",
  airline: "Vietnam Airlines",
  airline_code: "VN",
  timestamp: "2026-12-07T10:00:00Z",
};

function makeHistoricalDays(
  template: Record<string, unknown>,
  dayPrices: number[],
  anchorIso = "2026-12-07T10:00:00Z",
): Record<string, unknown>[] {
  const anchorMs = Date.parse(anchorIso);
  return dayPrices.map((price, idx) => {
    const ts = new Date(anchorMs - (dayPrices.length - idx) * 86_400_000).toISOString();
    return {
      ...template,
      id: `hist-${idx}`,
      scan_run_id: `scan-day-${idx}`,
      price,
      timestamp: ts,
    };
  });
}

Deno.test("Section 2.2 real case CXR-BKK (n=3, 96.59M cross-sectional outlier, -93.6%, 182h): stale 182h excluded by default and fresh <8d returns discount_percent=null", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const ts182h = new Date(now.getTime() - 182 * 3_600_000).toISOString();
  const ts128h = new Date(now.getTime() - 128 * 3_600_000).toISOString();
  const ts166h = new Date(now.getTime() - 166 * 3_600_000).toISOString();

  // 1. Exact Section 2.2 rows at 182h / 128h / 166h age -> all > 48h, must NOT appear in default feed
  const staleProductionRows = [
    {
      id: "cxr-bkk-9g",
      origin_code: "CXR",
      destination_code: "BKK",
      date: "2027-01-08",
      return_date: "2027-01-12",
      airline: "Sun PhuQuoc Airways",
      airline_code: "9G",
      stops: 1,
      duration: "22h25",
      price: 6_159_955,
      timestamp: ts182h,
    },
    {
      id: "cxr-bkk-cz",
      origin_code: "CXR",
      destination_code: "BKK",
      date: "2027-01-10",
      return_date: "2027-01-14",
      airline: "China Southern",
      airline_code: "CZ",
      stops: 1,
      duration: "16h40",
      price: 9_682_521,
      timestamp: ts128h,
    },
    {
      id: "sgn-dxb-ek",
      origin_code: "SGN",
      destination_code: "DXB",
      date: "2026-12-10",
      return_date: "2026-12-17",
      airline: "Emirates",
      airline_code: "EK",
      stops: 0,
      duration: "7h15",
      price: 16_812_000,
      timestamp: ts166h,
    },
  ];
  const staleCheck = scoreObservedFaresWithTelemetry(staleProductionRows, { now });
  assertEquals(staleCheck.fares.length, 0);
  assertEquals(staleCheck.rejectionCounts.stale_over_48h, 3);

  // 2. Same CXR-BKK n=3 snapshot when fresh (observed 2h ago): 6,159,955 vs two ~96.6M itineraries in same scan
  const tsFresh = new Date(now.getTime() - 2 * 3_600_000).toISOString();
  const freshCxrBkkSnapshot = [
    {
      id: "cxr-1",
      scan_run_id: "scan-cxr-1",
      origin_code: "CXR",
      destination_code: "BKK",
      date: "2027-01-08",
      return_date: "2027-01-12",
      airline: "Sun PhuQuoc Airways",
      airline_code: "9G",
      stops: 1,
      duration: "22h25",
      price: 6_159_955,
      timestamp: tsFresh,
    },
    {
      id: "cxr-2",
      scan_run_id: "scan-cxr-1",
      origin_code: "CXR",
      destination_code: "BKK",
      date: "2027-01-08",
      return_date: "2027-01-12",
      airline: "Full Fare Carrier A",
      airline_code: "CA",
      stops: 1,
      duration: "14h10",
      price: 96_590_110,
      timestamp: tsFresh,
    },
    {
      id: "cxr-3",
      scan_run_id: "scan-cxr-1",
      origin_code: "CXR",
      destination_code: "BKK",
      date: "2027-01-08",
      return_date: "2027-01-12",
      airline: "China Southern",
      airline_code: "CZ",
      stops: 1,
      duration: "16h40",
      price: 96_742_462,
      timestamp: tsFresh,
    },
  ];

  const [cxrScored] = scoreObservedFares(freshCxrBkkSnapshot, now);
  // Deduplicated to 1 result for (CXR, BKK, 2027-01-08, 2027-01-12), picking cheapest 6,159,955
  assertEquals(cxrScored.price, 6_159_955);
  // Must NEVER fabricate -93.6% discount or 96,590,110 baseline from single-day cross-section!
  assertEquals(cxrScored.discount_percent, null);
  assertEquals(cxrScored.baseline_price, null);
  assertEquals(cxrScored.deal_label, "Chưa đủ lịch sử giá");
  assertEquals(cxrScored.confidence_level, "low");
});

Deno.test("Section 2.2 real case DAD-HKG: nonstop (2h55, 3.35M) never shares baseline with 1-stop (15.31M)", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const tsFresh = "2026-12-07T10:00:00Z";

  // Give 1-stop 10 full days of 15,316,000 VND history, while nonstop only has 2 days of history!
  const oneStopHistory = makeHistoricalDays(
    {
      origin_code: "DAD",
      destination_code: "HKG",
      date: "2027-01-13",
      return_date: "2027-01-17",
      airline: "Cathay + Partner",
      airline_code: "CX",
      stops: 1,
      duration: "5h00",
    },
    Array(10).fill(15_316_000),
    tsFresh,
  );

  const nonstopCandidate = {
    id: "dad-hkg-uo-nonstop",
    scan_run_id: "scan-now",
    origin_code: "DAD",
    destination_code: "HKG",
    date: "2027-01-13",
    return_date: "2027-01-17",
    airline: "HK Express",
    airline_code: "UO",
    stops: 0,
    duration: "2h55",
    price: 3_353_591,
    timestamp: tsFresh,
  };

  const [scored] = scoreObservedFares([nonstopCandidate], now, oneStopHistory);
  assertEquals(scored.stops, 0);
  assertEquals(scored.price, 3_353_591);
  // Nonstop cohort has only 1 scan day (< 8), and MUST NOT borrow 1-stop's 15,316,000 baseline (-78.1%)!
  assertEquals(scored.discount_percent, null);
  assertEquals(scored.baseline_price, null);
  assertEquals(scored.deal_label, "Chưa đủ lịch sử giá");
});

Deno.test("computes honest MAD-filtered time-series baseline when >= 8 distinct historical scan days exist", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  // 9 historical days: 8 normal days around ~3.0M + 1 wild 14.5M spike that MAD must strip
  const history = makeHistoricalDays(
    base,
    [2_950_000, 3_000_000, 3_050_000, 3_000_000, 2_980_000, 3_020_000, 3_000_000, 3_040_000, 14_500_000],
    "2026-12-07T08:00:00Z",
  );
  const candidate = {
    ...base,
    id: "today-deal",
    scan_run_id: "scan-today",
    price: 2_000_000,
    timestamp: "2026-12-07T11:30:00Z",
  };

  const [scored] = scoreObservedFares([candidate], now, history);
  assertEquals(scored.price, 2_000_000);
  // Baseline is ~3,000,000 (unaffected by the 14.5M outlier)
  assertEquals(scored.baseline_price, 3_000_000);
  assertEquals(scored.discount_percent, 33.3);
  assert(scored.historical_days >= 8);
  assert(scored.confidence_percent >= 50);
  assertEquals(scored.needs_verification, false);
  assertEquals(scored.algorithm_version, OBSERVED_FARE_ALGORITHM_VERSION);
});

Deno.test("flags >60% drops as needs_verification and demotes them below verified deals in default sort", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const historyHanSgn = makeHistoricalDays(base, Array(12).fill(4_000_000), "2026-12-07T08:00:00Z");
  const sgnDadBase = {
    ...base,
    origin_code: "SGN",
    destination_code: "DAD",
  };
  const historySgnDad = makeHistoricalDays(sgnDadBase, Array(12).fill(2_400_000), "2026-12-07T08:00:00Z");

  const extremeDrop = {
    ...base,
    id: "extreme-70pct",
    scan_run_id: "scan-live",
    price: 1_200_000, // 70% drop vs 4.0M (>60% threshold, >= 25% sanity floor)
    timestamp: "2026-12-07T11:30:00Z",
  };
  const verifiedDeal = {
    ...sgnDadBase,
    id: "verified-30pct",
    scan_run_id: "scan-live",
    price: 1_680_000, // 30% drop vs 2.4M
    timestamp: "2026-12-07T11:30:00Z",
  };

  const scored = scoreObservedFares([extremeDrop, verifiedDeal], now, [...historyHanSgn, ...historySgnDad]);
  assertEquals(scored.length, 2);
  // Verified 30% deal MUST rank above extreme >60% unverified drop!
  assertEquals(scored[0].id, "verified-30pct");
  assertEquals(scored[0].needs_verification, false);

  assertEquals(scored[1].id, "extreme-70pct");
  assertEquals(scored[1].needs_verification, true);
  assertEquals(scored[1].deal_label, "Cần kiểm chứng giá");
});

Deno.test("rejects absurd prices (<25% or >5x route median) and logs rejectionCounts", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const history = makeHistoricalDays(base, Array(10).fill(3_000_000), "2026-12-07T08:00:00Z");
  const rows = [
    { ...base, id: "too-low", date: "2027-01-16", price: 400_000 }, // < 25% of 3M (750k)
    { ...base, id: "too-high", date: "2027-01-17", price: 18_000_000 }, // > 5x of 3M (15M)
    { ...base, id: "valid", date: "2027-01-18", price: 2_400_000 },
  ];

  const result = scoreObservedFaresWithTelemetry(rows, { now, historicalRows: history });
  assertEquals(result.rejectionCounts.below_25pct_route_median, 1);
  assertEquals(result.rejectionCounts.above_5x_route_median, 1);
  assertEquals(result.fares.length, 1);
  assertEquals(result.fares[0].id, "valid");
});

Deno.test("deduplicates multiple itineraries on same (route, depart_date, return_date) to single best result and normalizes MULTI airlines", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const multi = normalizeMultiAirline({
    airline: "MULTI",
    airline_code: "MULTI",
    airlines: ["Vietjet", "Thai AirAsia"],
    flight_numbers: ["VJ 901", "FD 651"],
  });
  assertEquals(multi.airline, "Vietjet + Thai AirAsia");
  assertEquals(multi.airline_code, "VJ+FD");
  assertEquals(multi.flight_numbers, ["VJ 901", "FD 651"]);

  const rows = [
    { ...base, id: "expensive", airline_code: "VN", price: 3_200_000 },
    {
      ...base,
      id: "cheapest-multi",
      airline: "MULTI",
      airline_code: "MULTI",
      airlines: ["Vietjet", "Bamboo Airways"],
      flight_numbers: ["VJ 122", "QH 202"],
      price: 1_850_000,
    },
  ];
  const scored = scoreObservedFares(rows, now);
  assertEquals(scored.length, 1);
  assertEquals(scored[0].id, "cheapest-multi");
  assertEquals(scored[0].airline, "Vietjet + Bamboo Airways");
  assertEquals(scored[0].airline_code, "VJ+QH");
  assertEquals(scored[0].flight_numbers, ["VJ 122", "QH 202"]);
});

Deno.test("uses approved score labels and stable helpers", () => {
  assertEquals(parseDurationMinutes("22h25"), 1345);
  assertEquals(parseDurationMinutes("2h 55m"), 175);
  assertEquals(dealLabel(60), "Giá đáng chú ý");
  assertEquals(dealLabel(70), "Deal ngon");
  assertEquals(dealLabel(80), "Deal rất ngon");
  assertEquals(dealLabel(90), "Deal cực nóng");
  assertEquals(dealLabel(95, 25), "Giá đáng chú ý");
  assertEquals(dealLabel(95, 80, { hasDiscount: false }), "Chưa đủ lịch sử giá");
  assertEquals(dealLabel(95, 80, { needsVerification: true }), "Cần kiểm chứng giá");
  assertEquals(
    observedFareDedupeKey({ ...base, id: "first", price: 2_000_000 }),
    observedFareDedupeKey({ ...base, id: "second", price: 2_500_000 }),
  );
  const opp1 = buildOpportunityId({ ...base, id: "first", price: 1_500_000 });
  const opp2 = buildOpportunityId({ ...base, id: "second", price: 3_200_000 });
  assertEquals(opp1, "HAN:SGN:2027-01-15:2027-01-19:VN:0");
  assertEquals(opp1, opp2);
});

Deno.test("dropSupersededFares removes fares a newer scan of the same route no longer returns", () => {
  const older = "2026-12-21T09:54:04.087173+00:00";
  const newer = "2026-12-22T21:57:22.104708+00:00";
  const fare = (id: string, timestamp: string, extra: Record<string, unknown> = {}) => ({
    ...base, id, timestamp, source: "travelpayouts_aviasales", ...extra,
  });
  const kept = dropSupersededFares([
    fare("gone", older),
    fare("current-a", newer),
    fare("current-b", newer, { date: "2027-01-20" }),
    fare("gone-other-month", older, { date: "2027-02-10" }),
    fare("other-route", older, { destination_code: "TPE" }),
    fare("other-source", "2026-12-22T09:00:00+00:00", { source: "serpapi_google_flights" }),
  ]);
  assertEquals(kept.map((row) => row.id), ["current-a", "current-b", "other-route", "other-source"]);
});

Deno.test("stored daily lows give the baseline, and many scans in one day count once", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  const key = timeSeriesCohortKey(base)!;
  const days = Array.from({ length: 10 }, (_, i) => `2026-11-${String(20 + i).padStart(2, "0")}`);
  const cohortHistory = [{ key, days, prices: Array(10).fill(3_000_000) }];
  // Twelve scans today at a higher price must not outvote ten days of history
  const rows = Array.from({ length: 12 }, (_, i) => ({
    ...base, id: `s${i}`, scan_run_id: `s${i}`, price: 3_600_000,
    timestamp: `2026-12-07T${String(i).padStart(2, "0")}:00:00Z`,
  }));
  const [scored] = scoreObservedFaresWithTelemetry(rows, { now, cohortHistory }).fares;
  assertEquals(scored.baseline_price, 3_000_000);
  assertEquals(scored.discount_percent, 0); // dearer than usual: the baseline still travels with it
  assertEquals(scored.historical_days, 11);
});

Deno.test("an old single-date sample yields to a newer full scan, but stays where no scan exists", () => {
  const scan = { ...base, id: "scan", source: "travelpayouts_aviasales", timestamp: "2026-12-07T10:00:00Z" };
  const sample = { ...base, id: "serp", source: "serpapi_google_flights", timestamp: "2026-12-05T20:00:00Z" };
  const recent = { ...sample, id: "recent", timestamp: "2026-12-07T01:00:00Z" };
  const alone = { ...sample, id: "alone", destination_code: "LHR" };
  assertEquals(dropSupersededFares([scan, sample, recent, alone]).map((row) => row.id), [scan.id, "recent", "alone"]);
});
