import { describe, expect, it } from "vitest";
import type { SavedTripPlan } from "../lib/savedTripPlans";
import { REFERENCE_RATE_DISCLAIMER } from "./currency";
import { calculateTripBudget } from "./tripBudget";
import {
  TRIP_PLAN_ASSUMPTION_DISCLAIMER,
  TRIP_PLAN_NON_LIVE_DISCLAIMER,
  TRIP_PLAN_SHARE_SCHEMA_VERSION,
  buildTripPlanDownloadFilename,
  buildTripPlanShareSummary,
  formatTripPlanJson,
  formatTripPlanMarkdown,
  formatTripPlanText,
  type TripPlanShareSummary,
} from "./tripPlanShare";

const SAMPLE_PLAN: SavedTripPlan = {
  id: "HAN-12000000-4-2",
  origin: "HAN",
  budget: 12_000_000,
  days: 4,
  travelers: 2,
  name: "Đà Nẵng cuối tuần",
  savedAt: "2026-12-16T08:30:00.000Z",
};

describe("tripPlanShare", () => {
  it("produces deterministic plain-text/Markdown and JSON outputs with all budget components, destination, dates, and disclaimers", () => {
    const tripBudget = calculateTripBudget({
      flightFareVnd: 2_800_000,
      destinationCode: "DAD",
      isDomestic: true,
      nights: 3,
      travelers: 2,
    });

    const options = {
      preferredCurrency: "USD" as const,
      destination: "Đà Nẵng (DAD)",
      departureDate: "2026-12-20",
      returnDate: "2026-12-23",
      tripBudget,
    };

    const textA = formatTripPlanText(SAMPLE_PLAN, options);
    const textB = formatTripPlanMarkdown(SAMPLE_PLAN, options);
    const jsonA = formatTripPlanJson(SAMPLE_PLAN, options);
    const jsonB = formatTripPlanJson(SAMPLE_PLAN, options);

    expect(textA).toBe(textB);
    expect(jsonA).toBe(jsonB);

    expect(textA).toContain("Đà Nẵng cuối tuần");
    expect(textA).toContain("HAN");
    expect(textA).toContain("Đà Nẵng (DAD)");
    expect(textA).toContain("2026-12-16");
    expect(textA).toContain("2026-12-20");
    expect(textA).toContain("2026-12-23");
    expect(textA).toContain("12.000.000₫");
    expect(textA).toContain("Vé máy bay");
    expect(textA).toContain("Lưu trú");
    expect(textA).toContain("Ăn uống & di chuyển");
    expect(textA).toContain("Thị thực / phí nhập cảnh");
    expect(textA).toContain("Bảo hiểm du lịch");
    expect(textA).toContain("Dự phòng");
    expect(textA).toContain(TRIP_PLAN_NON_LIVE_DISCLAIMER);
    expect(textA).toContain(TRIP_PLAN_ASSUMPTION_DISCLAIMER);
    expect(textA).toContain(REFERENCE_RATE_DISCLAIMER);

    const parsed = JSON.parse(jsonA) as TripPlanShareSummary;
    expect(parsed.schemaVersion).toBe(TRIP_PLAN_SHARE_SCHEMA_VERSION);
    expect(parsed.kind).toBe("farely_saved_trip_plan_summary");
    expect(parsed.isLiveQuote).toBe(false);
    expect(parsed.isOta).toBe(false);
    expect(parsed.plan.origin).toBe("HAN");
    expect(parsed.plan.destination).toBe("Đà Nẵng (DAD)");
    expect(parsed.plan.dates.savedDate).toBe("2026-12-16");
    expect(parsed.plan.dates.departureDate).toBe("2026-12-20");
    expect(parsed.plan.dates.returnDate).toBe("2026-12-23");
    expect(parsed.budget.plannedBudgetVnd).toBe(12_000_000);
    expect(parsed.budget.displayCurrency).toBe("USD");
    expect(parsed.budget.plannedBudgetReferenceText).toContain("$");
    expect(parsed.budget.components).toHaveLength(6);
    expect(parsed.budget.components.map((c) => c.category)).toEqual([
      "flight",
      "lodging",
      "daily_living",
      "visa_entry",
      "insurance",
      "contingency",
    ]);
    expect(parsed.disclaimers.nonLive).toBe(TRIP_PLAN_NON_LIVE_DISCLAIMER);
    expect(parsed.disclaimers.assumptions).toBe(TRIP_PLAN_ASSUMPTION_DISCLAIMER);
    expect(parsed.disclaimers.currencyReference).toBe(REFERENCE_RATE_DISCLAIMER);
  });

  it("keeps unknown destination and budget components explicit (null, never 0) when tripBudget is omitted", () => {
    const summary = buildTripPlanShareSummary(SAMPLE_PLAN);
    const text = formatTripPlanText(SAMPLE_PLAN);

    expect(summary.plan.destination).toBeNull();
    expect(summary.plan.destinationLabel).toContain("Chưa chỉ định");
    expect(summary.budget.components).toHaveLength(6);
    expect(summary.budget.components.every((c) => c.amountVnd === null)).toBe(true);
    expect(summary.budget.components.every((c) => c.epistemic === "UNKNOWN")).toBe(
      true,
    );
    expect(summary.budget.isPartialEstimate).toBe(true);
    expect(summary.budget.hasUnknownAssumptions).toBe(true);
    expect(summary.disclaimers.currencyReference).toBeNull();

    expect(text).toContain("Chưa chỉ định");
    expect(text).toContain("Chưa rõ (không quy đổi thành 0)");
    expect(text).toContain(TRIP_PLAN_NON_LIVE_DISCLAIMER);
    expect(text).toContain(TRIP_PLAN_ASSUMPTION_DISCLAIMER);
  });

  it("builds safe deterministic download filenames for md, txt, and json", () => {
    expect(buildTripPlanDownloadFilename(SAMPLE_PLAN, "md")).toBe(
      "farely-trip-plan-han-12000000-4-2.md",
    );
    expect(buildTripPlanDownloadFilename(SAMPLE_PLAN, "json")).toBe(
      "farely-trip-plan-han-12000000-4-2.json",
    );
    expect(buildTripPlanDownloadFilename(SAMPLE_PLAN, "txt")).toBe(
      "farely-trip-plan-han-12000000-4-2.txt",
    );
  });
});
