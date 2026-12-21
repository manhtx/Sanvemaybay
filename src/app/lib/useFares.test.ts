import { expect, it, vi } from "vitest";
import { getObservedFares, type ObservedFarePage } from "../data/api";
import type { Deal } from "../data/deals";
import { loadFares } from "./useFares";

vi.mock("../data/api", () => ({ getObservedFares: vi.fn() }));

it("loads destinations beyond the previous twelve-page origin limit", async () => {
  const fare = { id: "expensive-long-haul" } as Deal;
  vi.mocked(getObservedFares).mockImplementation(async (query) => ({
    total: 1643,
    fares: typeof query === "object" && query.page === 14 ? [fare] : [],
    status: "healthy",
  }) as ObservedFarePage);

  const result = await loadFares({ origin: "SGN" });

  expect(result.failed).toBe(false);
  expect(result.fares).toEqual([fare]);
  expect(getObservedFares).toHaveBeenCalledTimes(14);
});
