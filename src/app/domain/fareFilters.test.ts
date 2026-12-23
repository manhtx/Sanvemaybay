import { describe, expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { mapObservedFare } from "../data/api";
import { findDestinations, isWeekendTrip, provenChange, provenSaving, type ExploreFilters } from "./fareFilters";

const fare = (patch: Partial<Deal>) =>
  ({ fromCode: "HAN", from: "Hà Nội", toCode: "BKK", to: "Bangkok", country: "Thái Lan", region: "asia", price: 4_000_000, departDate: "2027-01-15", returnDate: "2027-01-17", stops: 0, ...patch }) as Deal;
const filters: ExploreFilters = { from: "HAN", month: "", budget: null, direct: false, weekend: false, region: "", q: "", sort: "price" };

describe("findDestinations", () => {
  const fares = [
    fare({ price: 5_000_000 }),
    fare({ price: 4_000_000, stops: 1 }),
    fare({ toCode: "DAD", to: "Đà Nẵng", region: "domestic", price: 2_000_000, departDate: "2027-02-10", returnDate: "2027-02-17" }),
    fare({ fromCode: "SGN", toCode: "SIN" }),
    fare({ toCode: "ICN", departDate: "2026-12-01" }),
  ];
  const codes = (patch: Partial<ExploreFilters>) =>
    findDestinations(fares, { ...filters, ...patch }, "2026-12-21").map((item) => `${item.code}:${item.fare.price}`);

  it("keeps the cheapest upcoming fare per destination from the chosen airport", () => {
    expect(codes({})).toEqual(["DAD:2000000", "BKK:4000000"]);
  });
  it("shows the biggest proven saving per destination when sorting by saving", () => {
    const proven = { historicalDays: 20, confidence: 0.9, freshnessMinutes: 30, needsVerification: false };
    const list = [
      fare({ price: 4_000_000, discountPercent: 0 }),
      fare({ price: 4_500_000, discountPercent: 25, ...proven }),
    ];
    const [best] = findDestinations(list, { ...filters, sort: "saving" }, "2026-12-21");
    expect(best.fare.price).toBe(4_500_000);
    const [cheapest] = findDestinations(list, { ...filters, sort: "price" }, "2026-12-21");
    expect(cheapest.fare.price).toBe(4_000_000);
  });
  it("filters", () => {
    expect(codes({ direct: true, region: "asia" })).toEqual(["BKK:5000000"]);
    expect(codes({ month: "2027-02" })).toEqual(["DAD:2000000"]);
    expect(codes({ budget: 3_000_000 })).toEqual(["DAD:2000000"]);
    expect(codes({ weekend: true })).toEqual(["BKK:4000000"]);
    expect(codes({ q: "da nang" })).toEqual(["DAD:2000000"]);
  });
});

it("recognises weekend trips", () => {
  expect(isWeekendTrip("2027-01-15", "2027-01-17")).toBe(true);
  expect(isWeekendTrip("2027-01-15", "2027-01-24")).toBe(false);
  expect(isWeekendTrip("2027-01-12", "2027-01-17")).toBe(false);
  expect(isWeekendTrip("2027-01-15")).toBe(false);
});

describe("provenSaving", () => {
  const row = { id: "1", origin: "a", origin_code: "HAN", destination: "b", destination_code: "ICN", region: "asia", price: 8_000_000, baseline_price: 13_000_000, discount_percent: 40, historical_days: 12, confidence_percent: 80, deal_score: 90, freshness_minutes: 60, depart_date: "2027-01-01", stops: 0 };
  it("shows a saving measured against history", () => {
    expect(provenSaving(mapObservedFare({ ...row, algorithm_version: "observed-v3-timeseries-mad-8d" }))).toBe(40);
  });
  it("rejects percentages from the old same-scan algorithm", () => {
    const old = mapObservedFare({ ...row, historical_days: undefined, sample_size: 20, algorithm_version: "observed-v2-confidence-gated" });
    expect(provenSaving(old)).toBeNull();
    expect(old.discountPercent).toBeNull();
    expect(old.historicalDays).toBe(0);
  });
  it("rejects old or thin evidence", () => {
    expect(provenSaving(mapObservedFare({ ...row, freshness_minutes: 5000 }))).toBeNull();
    expect(provenSaving(mapObservedFare({ ...row, historical_days: 4 }))).toBeNull();
  });
});

it("reports a rise as well as a fall, and stays silent without proof", () => {
  const proven = { historicalDays: 20, confidence: 0.9, freshnessMinutes: 30, needsVerification: false };
  expect(provenChange(fare({ price: 6_000_000, baselinePrice: 5_000_000, discountPercent: 0, ...proven }))).toBe(20);
  expect(provenChange(fare({ price: 4_000_000, baselinePrice: 5_000_000, discountPercent: 20, ...proven }))).toBe(-20);
  expect(provenChange(fare({ price: 5_100_000, baselinePrice: 5_000_000, discountPercent: 0, ...proven }))).toBeNull();
  expect(provenChange(fare({ price: 6_000_000, baselinePrice: 5_000_000, discountPercent: 0, ...proven, historicalDays: 3 }))).toBeNull();
  expect(provenSaving(fare({ price: 6_000_000, baselinePrice: 5_000_000, discountPercent: 0, ...proven }))).toBeNull();
});
