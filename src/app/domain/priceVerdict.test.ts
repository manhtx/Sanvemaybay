import { describe, expect, it } from "vitest";
import { judgePrice, mergeDailyLowest } from "./priceVerdict";

const now = new Date("2026-12-21T00:00:00Z");
const history = (count: number, price = 10_000_000) =>
  Array.from({ length: count }, (_, index) => ({
    date: new Date(now.getTime() - (index + 1) * 86_400_000).toISOString().slice(0, 10),
    price,
  }));

describe("judgePrice", () => {
  it("does not judge from fewer than 8 days", () => {
    const verdict = judgePrice({ price: 5_000_000, ageMinutes: 60, history: history(7), now });
    expect(verdict).toMatchObject({ level: "unknown", days: 7, typical: null, differencePercent: null });
  });

  it.each([
    [8_900_000, "good", -11],
    [9_500_000, "typical", -5],
    [11_500_000, "high", 15],
  ])("rates %i as %s", (price, level, differencePercent) => {
    expect(judgePrice({ price, ageMinutes: 60, history: history(10), now })).toMatchObject({ level, differencePercent });
  });

  it("never recommends a fare older than 48 hours", () => {
    expect(judgePrice({ price: 1_000_000, ageMinutes: 2881, history: history(20), now }).level).toBe("outdated");
    expect(judgePrice({ price: 1_000_000, ageMinutes: null, history: history(20), now }).level).toBe("outdated");
  });

  it("counts a day once and ignores history outside the window", () => {
    const repeated = [...history(5), ...history(5), { date: "2026-01-01", price: 1 }, { date: "2026-01-02", price: 1 }, { date: "2026-01-03", price: 1 }];
    expect(judgePrice({ price: 9_000_000, ageMinutes: 1, history: repeated, now }).days).toBe(5);
  });
});

describe("mergeDailyLowest", () => {
  it("adds today's scans and keeps the lowest price per day", () => {
    const merged = mergeDailyLowest(
      [{ date: "2026-12-11", price: 4_110_000 }, { date: "2026-12-16", price: 4_500_000 }],
      [
        { price: 4_000_000, observedAt: "2026-12-21T06:00:00Z" },
        { price: 3_900_000, observedAt: "2026-12-21T09:00:00Z" },
        { price: 4_600_000, observedAt: "2026-12-16T12:00:00Z" },
      ],
    );
    expect(merged).toEqual([
      { date: "2026-12-11", price: 4_110_000 },
      { date: "2026-12-16", price: 4_500_000 },
      { date: "2026-12-21", price: 3_900_000 },
    ]);
  });
});
