import { expect, it } from "vitest";
import type { Deal } from "../data/deals";
import type { WatchIntent } from "./watch";
import { bestFareFor, isReached } from "./watchNews";

const watch = { originCode: "HAN", destinationCode: "BKK", targetPrice: 4_000_000, dateFrom: "2027-01-10", dateTo: "2027-01-20", maxStops: null, status: "monitoring" } as unknown as WatchIntent;
const fare = (patch: Partial<Deal>) => ({ fromCode: "HAN", toCode: "BKK", price: 3_900_000, departDate: "2027-01-15", stops: 0, freshnessMinutes: 60, ...patch }) as Deal;

it("finds the cheapest fare inside the tracker's dates, route and stops", () => {
  const fares = [fare({}), fare({ price: 1, departDate: "2027-01-25" }), fare({ price: 2, toCode: "SIN" }), fare({ price: 3_000_000, stops: 1 })];
  expect(bestFareFor(watch, fares)?.price).toBe(3_000_000);
  expect(bestFareFor({ ...watch, maxStops: 0 }, fares)?.price).toBe(3_900_000);
});

it("reports a target only on a fresh fare and an active tracker", () => {
  expect(isReached(watch, fare({}))).toBe(true);
  expect(isReached(watch, fare({ price: 4_000_001 }))).toBe(false);
  expect(isReached(watch, fare({ freshnessMinutes: 2881 }))).toBe(false);
  expect(isReached({ ...watch, status: "paused" }, fare({}))).toBe(false);
  expect(isReached(watch, null)).toBe(false);
});
