export const SAVED_TRIP_PLANS_STORAGE_KEY = "flycheap.saved-trip-plans";
export const MAX_SAVED_TRIP_PLANS = 20;
export const MIN_TRIP_DAYS = 1;
export const MAX_TRIP_DAYS = 30;
export const MIN_TRIP_TRAVELERS = 1;
export const MAX_TRIP_TRAVELERS = 20;

const ORIGIN_REGEX = /^[A-Z0-9]{2,10}$/;
const MAX_NAME_LENGTH = 80;

export interface TripPlanInput {
  origin: string;
  budget: number;
  days: number;
  travelers: number;
  name?: string;
}

export interface SavedTripPlan extends TripPlanInput {
  id: string;
  savedAt: string;
}

function getDefaultStorage(): Storage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

function normalizeOrigin(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toUpperCase();
  if (!ORIGIN_REGEX.test(trimmed)) return null;
  return trimmed;
}

function normalizeName(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().slice(0, MAX_NAME_LENGTH);
  return trimmed.length > 0 ? trimmed : undefined;
}

function isValidBudget(raw: unknown): raw is number {
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0;
}

function isValidDays(raw: unknown): raw is number {
  return (
    typeof raw === "number" &&
    Number.isInteger(raw) &&
    raw >= MIN_TRIP_DAYS &&
    raw <= MAX_TRIP_DAYS
  );
}

function isValidTravelers(raw: unknown): raw is number {
  return (
    typeof raw === "number" &&
    Number.isInteger(raw) &&
    raw >= MIN_TRIP_TRAVELERS &&
    raw <= MAX_TRIP_TRAVELERS
  );
}

/**
 * Validates and normalizes user-supplied trip plan constraints.
 * Returns null when any required constraint is missing or out of bounds.
 */
export function validateTripPlanInput(input: unknown): TripPlanInput | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }

  const candidate = input as Record<string, unknown>;
  const origin = normalizeOrigin(candidate.origin);
  if (!origin) return null;
  if (!isValidBudget(candidate.budget)) return null;
  if (!isValidDays(candidate.days)) return null;
  if (!isValidTravelers(candidate.travelers)) return null;

  const name = normalizeName(candidate.name);

  return {
    origin,
    budget: candidate.budget,
    days: candidate.days,
    travelers: candidate.travelers,
    ...(name !== undefined ? { name } : {}),
  };
}

/**
 * Validates and normalizes a persisted SavedTripPlan record.
 * Rejects malformed or corrupted entries from storage.
 */
export function normalizeSavedTripPlan(value: unknown): SavedTripPlan | null {
  const validated = validateTripPlanInput(value);
  if (!validated) return null;

  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== "string") return null;
  const id = candidate.id.trim();
  if (!id) return null;

  if (typeof candidate.savedAt !== "string") return null;
  if (Number.isNaN(Date.parse(candidate.savedAt))) return null;

  return {
    id,
    ...validated,
    savedAt: candidate.savedAt,
  };
}

function buildPlanId(plan: TripPlanInput): string {
  return `${plan.origin}-${plan.budget}-${plan.days}-${plan.travelers}`;
}

function writePlans(plans: SavedTripPlan[], storage: Storage | undefined): void {
  if (!storage) return;
  try {
    storage.setItem(SAVED_TRIP_PLANS_STORAGE_KEY, JSON.stringify(plans));
  } catch {
    // Ignore storage quota or security errors so UI remains responsive.
  }
}

/**
 * Reads and validates all saved trip plans from localStorage.
 * Corrupted JSON or invalid entries are safely ignored.
 */
export function listSavedTripPlans(
  storage: Storage | undefined = getDefaultStorage(),
): SavedTripPlan[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SAVED_TRIP_PLANS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const plans: SavedTripPlan[] = [];
    const seenIds = new Set<string>();
    for (const entry of parsed) {
      const normalized = normalizeSavedTripPlan(entry);
      if (normalized && !seenIds.has(normalized.id)) {
        seenIds.add(normalized.id);
        plans.push(normalized);
      }
      if (plans.length >= MAX_SAVED_TRIP_PLANS) break;
    }
    return plans;
  } catch {
    return [];
  }
}

/**
 * Validates and saves a budget-constrained trip plan to localStorage.
 * Identical constraints replace the previous entry and move to the top.
 * Returns null if the input fails validation.
 */
export function saveTripPlan(
  input: TripPlanInput,
  storage: Storage | undefined = getDefaultStorage(),
): SavedTripPlan | null {
  const validated = validateTripPlanInput(input);
  if (!validated) return null;

  const plan: SavedTripPlan = {
    id: buildPlanId(validated),
    ...validated,
    savedAt: new Date().toISOString(),
  };

  const existing = listSavedTripPlans(storage);
  const next = [plan, ...existing.filter((item) => item.id !== plan.id)].slice(
    0,
    MAX_SAVED_TRIP_PLANS,
  );
  writePlans(next, storage);
  return plan;
}

/**
 * Removes a saved trip plan by id and returns the updated list.
 */
export function removeSavedTripPlan(
  id: string,
  storage: Storage | undefined = getDefaultStorage(),
): SavedTripPlan[] {
  const existing = listSavedTripPlans(storage);
  if (typeof id !== "string" || !id.trim()) {
    return existing;
  }
  const next = existing.filter((plan) => plan.id !== id);
  if (next.length !== existing.length) {
    writePlans(next, storage);
  }
  return next;
}

/**
 * Clears all saved trip plans from localStorage.
 */
export function clearSavedTripPlans(
  storage: Storage | undefined = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVED_TRIP_PLANS_STORAGE_KEY);
  } catch {
    // Ignore storage security errors.
  }
}
