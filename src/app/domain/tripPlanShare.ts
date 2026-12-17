import type { SavedTripPlan } from "../lib/savedTripPlans";
import {
  REFERENCE_RATE_AS_OF,
  REFERENCE_RATE_DISCLAIMER,
  type SupportedCurrency,
} from "./currency";
import { formatCanonicalVnd, formatCurrencyDisplay } from "./currencyDisplay";
import type {
  TripBudgetCategory,
  TripBudgetEpistemic,
  TripBudgetResult,
} from "./tripBudget";

export const TRIP_PLAN_SHARE_SCHEMA_VERSION = "1.0.0";

export const TRIP_PLAN_NON_LIVE_DISCLAIMER =
  "Lưu ý dữ liệu không trực tiếp (Non-live): Đây là bản tóm tắt kế hoạch ngân sách đã lưu để tham khảo, KHÔNG phải báo giá trực tiếp, giữ chỗ hay vé máy bay. Vui lòng kiểm tra giá và tình trạng chỗ thực tế với hãng bay hoặc nhà cung cấp được ủy quyền trước khi đặt.";

export const TRIP_PLAN_ASSUMPTION_DISCLAIMER =
  "Lưu ý chi phí tham khảo & giả định: Ngân sách và các khoản chi phí điểm đến (lưu trú, ăn uống/di chuyển, thị thực, bảo hiểm, dự phòng) là mức giả định tham khảo, không phải chi phí thực tế cam kết. Các khoản chưa có dữ liệu được giữ nguyên trạng thái chưa rõ, không quy đổi thành 0.";

export interface TripPlanShareOptions {
  preferredCurrency?: SupportedCurrency;
  destination?: string | null;
  departureDate?: string | null;
  returnDate?: string | null;
  tripBudget?: TripBudgetResult | null;
  /** Deterministic ISO timestamp for export metadata; defaults to plan.savedAt. */
  exportedAt?: string;
}

export interface TripPlanBudgetComponentSummary {
  category: TripBudgetCategory;
  labelVi: string;
  amountVnd: number | null;
  formattedVnd: string | null;
  referenceText: string | null;
  epistemic: TripBudgetEpistemic;
  detailVi: string;
}

export interface TripPlanShareSummary {
  schemaVersion: string;
  kind: "farely_saved_trip_plan_summary";
  isLiveQuote: false;
  isOta: false;
  exportedAt: string;
  plan: {
    id: string;
    title: string;
    origin: string;
    destination: string | null;
    destinationLabel: string;
    days: number;
    nights: number;
    travelers: number;
    dates: {
      savedAt: string;
      savedDate: string;
      departureDate: string | null;
      returnDate: string | null;
    };
  };
  budget: {
    canonicalCurrency: "VND";
    displayCurrency: SupportedCurrency;
    plannedBudgetVnd: number;
    plannedBudgetFormattedVnd: string;
    plannedBudgetReferenceText: string | null;
    budgetPerTravelerVnd: number;
    budgetPerDayVnd: number;
    estimatedTotalVnd: number | null;
    estimatedTotalFormattedVnd: string | null;
    isPartialEstimate: boolean;
    hasUnknownAssumptions: boolean;
    components: TripPlanBudgetComponentSummary[];
  };
  disclaimers: {
    nonLive: string;
    assumptions: string;
    currencyReference: string | null;
  };
}

const DEFAULT_BUDGET_CATEGORIES: ReadonlyArray<{
  category: TripBudgetCategory;
  labelVi: string;
}> = [
  { category: "flight", labelVi: "Vé máy bay" },
  { category: "lodging", labelVi: "Lưu trú" },
  { category: "daily_living", labelVi: "Ăn uống & di chuyển" },
  { category: "visa_entry", labelVi: "Thị thực / phí nhập cảnh" },
  { category: "insurance", labelVi: "Bảo hiểm du lịch" },
  { category: "contingency", labelVi: "Dự phòng" },
];

function extractIsoDate(isoOrDate: string): string {
  const trimmed = isoOrDate.trim();
  const isoPrefixMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (isoPrefixMatch) {
    return isoPrefixMatch[1];
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return trimmed;
}

function resolveExportedAt(plan: SavedTripPlan, exportedAt?: string): string {
  if (typeof exportedAt === "string" && !Number.isNaN(Date.parse(exportedAt))) {
    return exportedAt;
  }
  if (typeof plan.savedAt === "string" && !Number.isNaN(Date.parse(plan.savedAt))) {
    return plan.savedAt;
  }
  return REFERENCE_RATE_AS_OF;
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function buildBudgetComponents(
  tripBudget: TripBudgetResult | null | undefined,
  preferredCurrency: SupportedCurrency,
): TripPlanBudgetComponentSummary[] {
  const byCategory = new Map(
    (tripBudget?.items ?? []).map((item) => [item.category, item]),
  );

  return DEFAULT_BUDGET_CATEGORIES.map(({ category, labelVi }) => {
    const item = byCategory.get(category);
    if (!item) {
      return {
        category,
        labelVi,
        amountVnd: null,
        formattedVnd: null,
        referenceText: null,
        epistemic: "UNKNOWN",
        detailVi: "Chưa có ước tính chi tiết theo điểm đến (chưa quy đổi thành 0).",
      };
    }

    const amountVnd =
      typeof item.amountVnd === "number" && Number.isFinite(item.amountVnd)
        ? item.amountVnd
        : null;
    const display =
      amountVnd !== null
        ? formatCurrencyDisplay(amountVnd, preferredCurrency)
        : null;

    return {
      category,
      labelVi,
      amountVnd,
      formattedVnd: display ? display.vndFormatted : null,
      referenceText: display ? display.referenceText : null,
      epistemic: item.epistemic,
      detailVi: item.detailVi,
    };
  });
}

/**
 * Builds a deterministic, epistemic-safe structured summary for a SavedTripPlan.
 * Never fabricates unknown destination or cost components; missing items remain null.
 */
export function buildTripPlanShareSummary(
  plan: SavedTripPlan,
  options: TripPlanShareOptions = {},
): TripPlanShareSummary {
  const preferredCurrency = options.preferredCurrency ?? "VND";
  const tripBudget = options.tripBudget ?? null;
  const exportedAt = resolveExportedAt(plan, options.exportedAt);

  const explicitDestination = normalizeOptionalText(options.destination);
  const derivedDestination =
    explicitDestination ??
    (tripBudget?.reference
      ? `${tripBudget.reference.labelVi} (${tripBudget.reference.destinationCode})`
      : null);

  const destinationLabel =
    derivedDestination ??
    `Chưa chỉ định điểm đến (tìm từ ${plan.origin})`;

  const departureDate = normalizeOptionalText(options.departureDate);
  const returnDate = normalizeOptionalText(options.returnDate);

  const plannedDisplay = formatCurrencyDisplay(plan.budget, preferredCurrency);
  const travelers = Math.max(1, plan.travelers);
  const days = Math.max(1, plan.days);
  const nights = tripBudget ? tripBudget.nights : Math.max(0, days - 1);

  const estimatedTotalVnd =
    tripBudget &&
    typeof tripBudget.estimatedTotalTripBudgetVnd === "number" &&
    Number.isFinite(tripBudget.estimatedTotalTripBudgetVnd)
      ? tripBudget.estimatedTotalTripBudgetVnd
      : null;

  const components = buildBudgetComponents(tripBudget, preferredCurrency);
  const hasUnknownAssumptions =
    tripBudget?.hasUnknownAssumptions ??
    components.some((component) => component.amountVnd === null);
  const isPartialEstimate =
    tripBudget?.isPartialEstimate ?? hasUnknownAssumptions;

  return {
    schemaVersion: TRIP_PLAN_SHARE_SCHEMA_VERSION,
    kind: "farely_saved_trip_plan_summary",
    isLiveQuote: false,
    isOta: false,
    exportedAt,
    plan: {
      id: plan.id,
      title: plan.name ?? `Khởi hành từ ${plan.origin}`,
      origin: plan.origin,
      destination: derivedDestination,
      destinationLabel,
      days,
      nights,
      travelers,
      dates: {
        savedAt: plan.savedAt,
        savedDate: extractIsoDate(plan.savedAt),
        departureDate,
        returnDate,
      },
    },
    budget: {
      canonicalCurrency: "VND",
      displayCurrency: preferredCurrency,
      plannedBudgetVnd: plan.budget,
      plannedBudgetFormattedVnd: plannedDisplay.vndFormatted,
      plannedBudgetReferenceText: plannedDisplay.referenceText,
      budgetPerTravelerVnd: Math.round(plan.budget / travelers),
      budgetPerDayVnd: Math.round(plan.budget / days),
      estimatedTotalVnd,
      estimatedTotalFormattedVnd:
        estimatedTotalVnd !== null ? formatCanonicalVnd(estimatedTotalVnd) : null,
      isPartialEstimate,
      hasUnknownAssumptions,
      components,
    },
    disclaimers: {
      nonLive: TRIP_PLAN_NON_LIVE_DISCLAIMER,
      assumptions: TRIP_PLAN_ASSUMPTION_DISCLAIMER,
      currencyReference:
        preferredCurrency !== "VND" ? REFERENCE_RATE_DISCLAIMER : null,
    },
  };
}

/**
 * Formats a SavedTripPlan into a deterministic Markdown / plain-text summary
 * containing route, destination, dates, all budget components, and explicit disclaimers.
 */
export function formatTripPlanText(
  plan: SavedTripPlan,
  options: TripPlanShareOptions = {},
): string {
  const summary = buildTripPlanShareSummary(plan, options);
  const { dates } = summary.plan;
  const { budget, disclaimers } = summary;

  const lines: string[] = [
    `# Kế hoạch hành trình: ${summary.plan.title}`,
    "",
    "## Thông tin chuyến đi",
    `- Điểm khởi hành: ${summary.plan.origin}`,
    `- Điểm đến: ${summary.plan.destinationLabel}`,
    `- Thời lượng: ${summary.plan.days} ngày (${summary.plan.nights} đêm) · ${summary.plan.travelers} khách`,
    `- Ngày lưu kế hoạch: ${dates.savedDate} (${dates.savedAt})`,
    `- Ngày khởi hành dự kiến: ${dates.departureDate ?? "Chưa chỉ định"}`,
    `- Ngày về dự kiến: ${dates.returnDate ?? "Chưa chỉ định"}`,
    "",
    "## Ngân sách & các khoản chi phí",
    `- Ngân sách mục tiêu đã lưu: ${budget.plannedBudgetFormattedVnd}${
      budget.plannedBudgetReferenceText ? ` (${budget.plannedBudgetReferenceText})` : ""
    }`,
    `- Bình quân theo khách: ${formatCanonicalVnd(budget.budgetPerTravelerVnd)}/khách`,
    `- Bình quân theo ngày: ${formatCanonicalVnd(budget.budgetPerDayVnd)}/ngày`,
  ];

  if (budget.estimatedTotalFormattedVnd !== null) {
    lines.push(
      `- Tổng chi phí ước tính theo điểm đến: ${budget.estimatedTotalFormattedVnd}${
        budget.isPartialEstimate ? " (ước tính một phần — còn khoản chưa rõ)" : ""
      }`,
    );
  }

  lines.push("", "### Chi tiết hạng mục ngân sách");
  for (const component of budget.components) {
    const amountLabel =
      component.formattedVnd !== null
        ? `${component.formattedVnd}${component.referenceText ? ` (${component.referenceText})` : ""}`
        : "Chưa rõ (không quy đổi thành 0)";
    lines.push(
      `- ${component.labelVi}: ${amountLabel} [${component.epistemic}] — ${component.detailVi}`,
    );
  }

  lines.push(
    "",
    "## Lưu ý & Tuyên bố miễn trừ trách nhiệm",
    `- ${disclaimers.nonLive}`,
    `- ${disclaimers.assumptions}`,
  );

  if (disclaimers.currencyReference) {
    lines.push(`- ${disclaimers.currencyReference}`);
  }

  lines.push(`- Mã kế hoạch: ${summary.plan.id} · Xuất lúc: ${summary.exportedAt}`);

  return lines.join("\n");
}

export const formatTripPlanMarkdown = formatTripPlanText;

/**
 * Formats a SavedTripPlan into a deterministic JSON export string.
 */
export function formatTripPlanJson(
  plan: SavedTripPlan,
  options: TripPlanShareOptions = {},
): string {
  return JSON.stringify(buildTripPlanShareSummary(plan, options), null, 2);
}

/**
 * Builds a deterministic, filesystem-safe filename for trip plan export downloads.
 */
export function buildTripPlanDownloadFilename(
  plan: SavedTripPlan,
  format: "md" | "txt" | "json",
): string {
  const safeId = plan.id
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `farely-trip-plan-${safeId || "saved"}.${format}`;
}
