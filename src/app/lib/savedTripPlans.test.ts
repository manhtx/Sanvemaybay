import { describe, expect, it } from "vitest";
import {
  clearSavedTripPlans,
  listSavedTripPlans,
  MAX_SAVED_TRIP_PLANS,
  normalizeSavedTripPlan,
  removeSavedTripPlan,
  SAVED_TRIP_PLANS_STORAGE_KEY,
  saveTripPlan,
  validateTripPlanInput,
} from "./savedTripPlans";

function createMockStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    clear: () => {
      values.clear();
    },
    key: () => null,
    get length() {
      return values.size;
    },
  };
}

describe("savedTripPlans", () => {
  describe("validateTripPlanInput", () => {
    it("normalizes valid trip plan constraints", () => {
      expect(
        validateTripPlanInput({
          origin: "  han ",
          budget: 15_000_000,
          days: 4,
          travelers: 2,
          name: "  Da Nang weekend  ",
        }),
      ).toEqual({
        origin: "HAN",
        budget: 15_000_000,
        days: 4,
        travelers: 2,
        name: "Da Nang weekend",
      });
    });

    it("omits empty name and truncates overly long names", () => {
      expect(
        validateTripPlanInput({
          origin: "SGN",
          budget: 8_000_000,
          days: 3,
          travelers: 1,
          name: "   ",
        }),
      ).toEqual({
        origin: "SGN",
        budget: 8_000_000,
        days: 3,
        travelers: 1,
      });

      const longName = "A".repeat(120);
      const validated = validateTripPlanInput({
        origin: "SGN",
        budget: 8_000_000,
        days: 3,
        travelers: 1,
        name: longName,
      });
      expect(validated?.name).toHaveLength(80);
    });

    it("rejects non-object, missing, or out-of-bounds inputs", () => {
      expect(validateTripPlanInput(null)).toBeNull();
      expect(validateTripPlanInput(undefined)).toBeNull();
      expect(validateTripPlanInput([])).toBeNull();
      expect(validateTripPlanInput("HAN")).toBeNull();

      expect(validateTripPlanInput({ origin: "", budget: 10_000_000, days: 3, travelers: 1 })).toBeNull();
      expect(validateTripPlanInput({ origin: "A", budget: 10_000_000, days: 3, travelers: 1 })).toBeNull();
      expect(validateTripPlanInput({ origin: "HAN!", budget: 10_000_000, days: 3, travelers: 1 })).toBeNull();

      expect(validateTripPlanInput({ origin: "HAN", budget: 0, days: 3, travelers: 1 })).toBeNull();
      expect(validateTripPlanInput({ origin: "HAN", budget: -100, days: 3, travelers: 1 })).toBeNull();
      expect(validateTripPlanInput({ origin: "HAN", budget: Number.NaN, days: 3, travelers: 1 })).toBeNull();
      expect(validateTripPlanInput({ origin: "HAN", budget: Number.POSITIVE_INFINITY, days: 3, travelers: 1 })).toBeNull();

      expect(validateTripPlanInput({ origin: "HAN", budget: 10_000_000, days: 0, travelers: 1 })).toBeNull();
      expect(validateTripPlanInput({ origin: "HAN", budget: 10_000_000, days: 31, travelers: 1 })).toBeNull();
      expect(validateTripPlanInput({ origin: "HAN", budget: 10_000_000, days: 3.5, travelers: 1 })).toBeNull();

      expect(validateTripPlanInput({ origin: "HAN", budget: 10_000_000, days: 3, travelers: 0 })).toBeNull();
      expect(validateTripPlanInput({ origin: "HAN", budget: 10_000_000, days: 3, travelers: 21 })).toBeNull();
      expect(validateTripPlanInput({ origin: "HAN", budget: 10_000_000, days: 3, travelers: 1.2 })).toBeNull();
    });
  });

  describe("normalizeSavedTripPlan", () => {
    it("accepts valid persisted records and rejects malformed ones", () => {
      const valid = normalizeSavedTripPlan({
        id: "HAN-12000000-4-2",
        origin: "han",
        budget: 12_000_000,
        days: 4,
        travelers: 2,
        savedAt: "2026-12-16T08:00:00.000Z",
      });
      expect(valid).toEqual({
        id: "HAN-12000000-4-2",
        origin: "HAN",
        budget: 12_000_000,
        days: 4,
        travelers: 2,
        savedAt: "2026-12-16T08:00:00.000Z",
      });

      expect(
        normalizeSavedTripPlan({
          id: "",
          origin: "HAN",
          budget: 12_000_000,
          days: 4,
          travelers: 2,
          savedAt: "2026-12-16T08:00:00.000Z",
        }),
      ).toBeNull();

      expect(
        normalizeSavedTripPlan({
          id: "HAN-12000000-4-2",
          origin: "HAN",
          budget: 12_000_000,
          days: 4,
          travelers: 2,
          savedAt: "not-a-date",
        }),
      ).toBeNull();
    });
  });

  describe("saveTripPlan, listSavedTripPlans, removeSavedTripPlan, clearSavedTripPlans", () => {
    it("saves, lists, deduplicates, and removes trip plans", () => {
      const storage = createMockStorage();

      const first = saveTripPlan(
        { origin: "han", budget: 10_000_000, days: 4, travelers: 1 },
        storage,
      );
      expect(first).not.toBeNull();
      expect(first?.origin).toBe("HAN");

      const second = saveTripPlan(
        { origin: "sgn", budget: 20_000_000, days: 5, travelers: 2 },
        storage,
      );
      expect(second).not.toBeNull();

      // Re-saving the first plan moves it to the top without duplicating.
      const updatedFirst = saveTripPlan(
        { origin: "HAN", budget: 10_000_000, days: 4, travelers: 1, name: "Updated" },
        storage,
      );
      expect(updatedFirst?.name).toBe("Updated");

      const list = listSavedTripPlans(storage);
      expect(list).toHaveLength(2);
      expect(list[0].id).toBe(first?.id);
      expect(list[0].name).toBe("Updated");
      expect(list[1].id).toBe(second?.id);

      const afterRemove = removeSavedTripPlan(first!.id, storage);
      expect(afterRemove).toHaveLength(1);
      expect(afterRemove[0].id).toBe(second?.id);
      expect(listSavedTripPlans(storage)).toHaveLength(1);

      clearSavedTripPlans(storage);
      expect(listSavedTripPlans(storage)).toEqual([]);
    });

    it("does not write invalid plans to storage", () => {
      const storage = createMockStorage();
      const result = saveTripPlan(
        { origin: "", budget: -500, days: 0, travelers: 1 },
        storage,
      );
      expect(result).toBeNull();
      expect(storage.getItem(SAVED_TRIP_PLANS_STORAGE_KEY)).toBeNull();
    });

    it("caps saved plans at MAX_SAVED_TRIP_PLANS", () => {
      const storage = createMockStorage();
      for (let i = 1; i <= MAX_SAVED_TRIP_PLANS + 5; i += 1) {
        saveTripPlan(
          { origin: "HAN", budget: 1_000_000 * i, days: 3, travelers: 1 },
          storage,
        );
      }
      const list = listSavedTripPlans(storage);
      expect(list).toHaveLength(MAX_SAVED_TRIP_PLANS);
      expect(list[0].budget).toBe(1_000_000 * (MAX_SAVED_TRIP_PLANS + 5));
    });

    it("ignores corrupted JSON and malformed records in storage", () => {
      const brokenJsonStorage = createMockStorage({
        [SAVED_TRIP_PLANS_STORAGE_KEY]: "{not-valid-json",
      });
      expect(listSavedTripPlans(brokenJsonStorage)).toEqual([]);

      const nonArrayStorage = createMockStorage({
        [SAVED_TRIP_PLANS_STORAGE_KEY]: JSON.stringify({ origin: "HAN" }),
      });
      expect(listSavedTripPlans(nonArrayStorage)).toEqual([]);

      const mixedStorage = createMockStorage({
        [SAVED_TRIP_PLANS_STORAGE_KEY]: JSON.stringify([
          null,
          { id: "bad", origin: "HAN", budget: -1, days: 3, travelers: 1, savedAt: "2026-12-16T08:00:00.000Z" },
          { id: "good", origin: "dad", budget: 9_000_000, days: 3, travelers: 2, savedAt: "2026-12-16T08:00:00.000Z" },
          { id: "good", origin: "dad", budget: 9_000_000, days: 3, travelers: 2, savedAt: "2026-12-16T08:00:00.000Z" },
        ]),
      });
      const list = listSavedTripPlans(mixedStorage);
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe("good");
      expect(list[0].origin).toBe("DAD");
    });

    it("handles undefined and throwing storage safely", () => {
      expect(listSavedTripPlans(undefined)).toEqual([]);
      expect(removeSavedTripPlan("x", undefined)).toEqual([]);
      expect(() => clearSavedTripPlans(undefined)).not.toThrow();

      const throwingStorage: Storage = {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
        removeItem: () => {
          throw new Error("SecurityError");
        },
        clear: () => {},
        key: () => null,
        length: 0,
      };

      expect(listSavedTripPlans(throwingStorage)).toEqual([]);
      expect(
        saveTripPlan(
          { origin: "HAN", budget: 10_000_000, days: 4, travelers: 1 },
          throwingStorage,
        ),
      ).not.toBeNull();
      expect(() => removeSavedTripPlan("HAN-10000000-4-1", throwingStorage)).not.toThrow();
      expect(() => clearSavedTripPlans(throwingStorage)).not.toThrow();
    });
  });
});
