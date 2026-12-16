import { useState } from "react";
import { Scale, AlertTriangle, CheckCircle2, Calendar, Info } from "lucide-react";
import { Deal, formatVND } from "../data/deals";
import {
  compareDeals,
  DealComparisonRow,
  explainTradeoff,
  identifyDominatedOptions,
} from "../domain/dealComparison";
import {
  calculateTripBudget,
  type TripBudgetEpistemic,
  type TripBudgetResult,
} from "../domain/tripBudget";

export interface SavedComparisonEntry {
  row: DealComparisonRow;
  deal: Deal;
  isDominated: boolean;
  isBestTotal: boolean;
  tradeoffSummary: string | null;
}

export interface SavedComparisonViewModel {
  entries: SavedComparisonEntry[];
  cheapestRow: DealComparisonRow | null;
  dominatedCount: number;
}

export function formatDurationMinutesVi(minutes: number | undefined): string {
  if (minutes === undefined || !Number.isFinite(minutes)) {
    return "Chưa rõ";
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m (${minutes} phút)`;
  if (hours > 0) return `${hours}h (${minutes} phút)`;
  return `${mins} phút`;
}

export function formatRiskLabelVi(risk: Deal["aiInsight"]["risk"]): string {
  switch (risk) {
    case "low":
      return "Thấp";
    case "medium":
      return "Trung bình";
    case "high":
      return "Cao";
  }
}

export function getRiskBadgeClass(risk: Deal["aiInsight"]["risk"]): string {
  switch (risk) {
    case "low":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "medium":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "high":
      return "bg-rose-50 text-rose-800 border-rose-200";
  }
}

export function buildSavedComparisonView(deals: Deal[]): SavedComparisonViewModel {
  if (deals.length === 0) {
    return { entries: [], cheapestRow: null, dominatedCount: 0 };
  }

  const rows = compareDeals(deals);
  const dominatedIds = identifyDominatedOptions(rows);

  let cheapestRow = rows[0];
  for (const row of rows) {
    if (row.totalCost < cheapestRow.totalCost) {
      cheapestRow = row;
    }
  }

  const entries: SavedComparisonEntry[] = rows.map((row, index) => {
    const isBestTotal = row.totalCost === cheapestRow.totalCost;
    const isDominated = dominatedIds.has(row.id);
    const tradeoffSummary =
      row.id === cheapestRow.id ? null : explainTradeoff(cheapestRow, row);

    return {
      row,
      deal: deals[index],
      isDominated,
      isBestTotal,
      tradeoffSummary,
    };
  });

  return {
    entries,
    cheapestRow,
    dominatedCount: dominatedIds.size,
  };
}

export const TRIP_DURATION_PRESETS = [2, 3, 5, 7, 10, 14] as const;

export interface SavedTripBudgetEntry {
  deal: Deal;
  observedFlightFareVnd: number | null;
  budget: TripBudgetResult;
  isLowestEstimatedTotal: boolean;
}

export interface SavedTripBudgetComparisonView {
  nights: number;
  travelers: number;
  entries: SavedTripBudgetEntry[];
  lowestEstimatedTotalVnd: number | null;
  hasAnyPartialEstimate: boolean;
}

export function clampTripNights(nights: number): number {
  if (!Number.isFinite(nights) || nights < 1) {
    return 3;
  }
  return Math.min(60, Math.max(1, Math.round(nights)));
}

export function getTripBudgetEpistemicMeta(epistemic: TripBudgetEpistemic): {
  code: TripBudgetEpistemic;
  labelVi: string;
  className: string;
} {
  switch (epistemic) {
    case "OBSERVED_FLIGHT":
      return {
        code: "OBSERVED_FLIGHT",
        labelVi: "Vé quan sát",
        className: "bg-sky-50 text-[#0068b8] border-sky-200",
      };
    case "USER_ADJUSTED":
      return {
        code: "USER_ADJUSTED",
        labelVi: "Tự điều chỉnh",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "UNKNOWN":
      return {
        code: "UNKNOWN",
        labelVi: "Chưa rõ",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "ASSUMED_REFERENCE":
    default:
      return {
        code: "ASSUMED_REFERENCE",
        labelVi: "Giả định tham chiếu",
        className: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

export function buildSavedTripBudgetComparison(
  deals: Deal[],
  nights: number,
  travelers = 1,
): SavedTripBudgetComparisonView {
  const safeNights = clampTripNights(nights);
  const safeTravelers =
    Number.isFinite(travelers) && travelers >= 1
      ? Math.min(20, Math.round(travelers))
      : 1;

  if (deals.length === 0) {
    return {
      nights: safeNights,
      travelers: safeTravelers,
      entries: [],
      lowestEstimatedTotalVnd: null,
      hasAnyPartialEstimate: false,
    };
  }

  const rawEntries = deals.map((deal) => {
    const isDomestic =
      deal.tripType === "domestic" ||
      (deal.region === "domestic" && deal.country === "Việt Nam");
    const observedFlightFareVnd =
      typeof deal.price === "number" && Number.isFinite(deal.price) && deal.price > 0
        ? deal.price
        : null;

    const budget = calculateTripBudget({
      flightFareVnd: observedFlightFareVnd,
      destinationCode: deal.toCode,
      isDomestic,
      nights: safeNights,
      travelers: safeTravelers,
    });

    return {
      deal,
      observedFlightFareVnd,
      budget,
    };
  });

  let lowestEstimatedTotalVnd: number | null = null;
  for (const entry of rawEntries) {
    const total = entry.budget.estimatedTotalTripBudgetVnd;
    if (total !== null && (lowestEstimatedTotalVnd === null || total < lowestEstimatedTotalVnd)) {
      lowestEstimatedTotalVnd = total;
    }
  }

  const entries: SavedTripBudgetEntry[] = rawEntries.map((entry) => ({
    ...entry,
    isLowestEstimatedTotal:
      entry.budget.estimatedTotalTripBudgetVnd !== null &&
      entry.budget.estimatedTotalTripBudgetVnd === lowestEstimatedTotalVnd,
  }));

  const hasAnyPartialEstimate = entries.some((entry) => entry.budget.isPartialEstimate);

  return {
    nights: safeNights,
    travelers: safeTravelers,
    entries,
    lowestEstimatedTotalVnd,
    hasAnyPartialEstimate,
  };
}

export interface SavedComparisonPanelProps {
  deals: Deal[];
  defaultNights?: number;
  defaultTravelers?: number;
}

export function SavedComparisonPanel({
  deals,
  defaultNights = 3,
  defaultTravelers = 1,
}: SavedComparisonPanelProps) {
  const [nights, setNights] = useState<number>(() => clampTripNights(defaultNights));

  if (deals.length < 2) {
    return null;
  }

  const { entries, dominatedCount } = buildSavedComparisonView(deals);
  const tripBudgetView = buildSavedTripBudgetComparison(deals, nights, defaultTravelers);

  return (
    <section
      aria-label="So sánh chi phí thực tế các cơ hội đã lưu"
      className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-hairline-soft)]">
        <div className="flex items-center gap-2.5">
          <Scale className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
          <div>
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              So sánh chi phí thực &amp; đánh đổi
            </h2>
            <p className="text-xs text-[var(--color-muted)]">
              Đối chiếu giá vé, tổng chi phí thực tế, thời gian bay, điểm dừng và rủi ro giữa{" "}
              {entries.length} hành trình đã lưu.
            </p>
          </div>
        </div>
        {dominatedCount > 0 && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-900 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            {dominatedCount} phương án kém tối ưu
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[var(--color-hairline-soft)] text-[var(--color-muted)] text-xs">
              <th className="py-2.5 pr-4 font-semibold">Hành trình</th>
              <th className="py-2.5 px-3 font-semibold text-right">Giá vé</th>
              <th className="py-2.5 px-3 font-semibold text-right">Tổng chi phí thực</th>
              <th className="py-2.5 px-3 font-semibold">Thời gian bay</th>
              <th className="py-2.5 px-3 font-semibold">Điểm dừng</th>
              <th className="py-2.5 px-3 font-semibold">Rủi ro</th>
              <th className="py-2.5 px-3 font-semibold">Hoàn / đổi vé</th>
              <th className="py-2.5 pl-3 font-semibold">Đánh đổi (so với rẻ nhất)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-hairline-soft)]">
            {entries.map((entry) => {
              const { row, deal, isDominated, isBestTotal, tradeoffSummary } = entry;
              return (
                <tr
                  key={row.id}
                  data-dominated={isDominated ? "true" : "false"}
                  className={isDominated ? "opacity-75 bg-stone-50/60" : ""}
                >
                  <td className="py-3 pr-4 align-top">
                    <div className="font-semibold text-[var(--color-ink)]">{row.route}</div>
                    <div className="text-xs text-[var(--color-muted)] mt-0.5">{deal.airline}</div>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {isBestTotal && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Tổng chi phí thấp nhất
                        </span>
                      )}
                      {isDominated && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-900 border border-amber-200">
                          <AlertTriangle className="w-3 h-3" />
                          Kém tối ưu
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top text-right tabular-nums text-[var(--color-ink)]">
                    {formatVND(row.ticketPrice)}
                  </td>
                  <td className="py-3 px-3 align-top text-right tabular-nums font-bold text-[var(--color-ink)]">
                    {formatVND(row.totalCost)}
                  </td>
                  <td className="py-3 px-3 align-top tabular-nums text-[var(--color-ink)]">
                    {formatDurationMinutesVi(row.durationMinutes)}
                  </td>
                  <td className="py-3 px-3 align-top text-[var(--color-ink)]">
                    {row.stops === 0 ? "Bay thẳng" : `${row.stops} điểm dừng`}
                  </td>
                  <td className="py-3 px-3 align-top">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${getRiskBadgeClass(
                        row.risk,
                      )}`}
                    >
                      {formatRiskLabelVi(row.risk)}
                    </span>
                  </td>
                  <td className="py-3 px-3 align-top text-xs text-[var(--color-muted)]">
                    {row.refundPolicy ?? "Chưa rõ chính sách"}
                  </td>
                  <td className="py-3 pl-3 align-top text-xs text-[var(--color-ink)] max-w-[260px]">
                    {tradeoffSummary ?? "Phương án tham chiếu chi phí thấp nhất."}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Interactive N-night total trip budget comparison */}
      <div
        data-testid="saved-comparison-trip-budget-section"
        className="pt-4 border-t border-[var(--color-hairline-soft)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[var(--color-ink)]">
                Ước tính tổng ngân sách chuyến đi ({tripBudgetView.nights} đêm ·{" "}
                {tripBudgetView.nights + 1} ngày)
              </h3>
              <p className="text-xs text-[var(--color-muted)]">
                Ghép giá vé quan sát thực tế với chi phí tham chiếu tại điểm đến (lưu trú, ăn uống/di
                chuyển, visa, bảo hiểm &amp; dự phòng).
              </p>
            </div>
          </div>

          <div
            data-testid="saved-comparison-nights-selector"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-xs font-medium text-[var(--color-muted)] mr-1">Số đêm:</span>
            {TRIP_DURATION_PRESETS.map((preset) => {
              const isSelected = tripBudgetView.nights === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  data-testid={`saved-comparison-nights-preset-${preset}`}
                  aria-pressed={isSelected}
                  onClick={() => setNights(preset)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                    isSelected
                      ? "bg-[#0068b8] text-white border-[#0068b8]"
                      : "bg-white text-[var(--color-ink)] border-[var(--color-hairline)] hover:bg-stone-50"
                  }`}
                >
                  {preset} đêm
                </button>
              );
            })}
            <label className="inline-flex items-center gap-1 ml-1 text-xs text-[var(--color-muted)]">
              <span className="sr-only">Nhập số đêm tùy chỉnh</span>
              <input
                type="number"
                min={1}
                max={60}
                value={tripBudgetView.nights}
                data-testid="saved-comparison-nights-input"
                aria-label="Số đêm lưu trú"
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  if (Number.isFinite(parsed) && parsed >= 1) {
                    setNights(clampTripNights(parsed));
                  }
                }}
                className="w-16 px-2 py-1 rounded-md border border-[var(--color-hairline)] bg-white text-xs font-semibold text-[var(--color-ink)] tabular-nums"
              />
              <span>đêm</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {tripBudgetView.entries.map((entry) => {
            const { deal, budget, isLowestEstimatedTotal } = entry;
            return (
              <div
                key={deal.id}
                data-testid={`saved-comparison-budget-card-${deal.id}`}
                className="rounded-[var(--radius-sm)] border border-[var(--color-hairline)] bg-white p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-[var(--color-hairline-soft)]">
                  <div>
                    <div className="font-semibold text-sm text-[var(--color-ink)]">
                      {deal.fromCode} → {deal.toCode} · {budget.reference.labelVi}
                    </div>
                    <div className="text-xs text-[var(--color-muted)] mt-0.5">
                      {deal.airline} · {budget.nights} đêm ({budget.days} ngày)
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {isLowestEstimatedTotal && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" />
                        Ngân sách dự kiến thấp nhất
                      </span>
                    )}
                    {budget.isPartialEstimate && (
                      <span
                        data-testid={`saved-comparison-partial-badge-${deal.id}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        Ước tính một phần ({budget.unknownCategories.length} mục Chưa rõ)
                      </span>
                    )}
                  </div>
                </div>

                <ul className="space-y-2 text-xs">
                  {budget.items.map((item) => {
                    const epistemicMeta = getTripBudgetEpistemicMeta(item.epistemic);
                    return (
                      <li
                        key={item.category}
                        data-testid={`saved-comparison-budget-item-${deal.id}-${item.category}`}
                        className="flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-[var(--color-ink)]">
                              {item.labelVi}
                            </span>
                            <span
                              data-testid={`saved-comparison-epistemic-${deal.id}-${item.category}`}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium ${epistemicMeta.className}`}
                            >
                              <span className="font-mono">{epistemicMeta.code}</span>
                              <span>·</span>
                              <span>{epistemicMeta.labelVi}</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--color-muted)] mt-0.5">
                            {item.detailVi}
                          </div>
                        </div>
                        <span className="font-semibold tabular-nums text-[var(--color-ink)] shrink-0">
                          {item.amountVnd !== null ? formatVND(item.amountVnd) : "Chưa rõ"}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="pt-2.5 border-t border-[var(--color-hairline-soft)] flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Tổng ngân sách ước tính ({budget.nights} đêm)
                  </span>
                  <span
                    data-testid={`saved-comparison-budget-total-${deal.id}`}
                    className="text-sm font-bold tabular-nums text-[#0068b8]"
                  >
                    {budget.estimatedTotalTripBudgetVnd !== null
                      ? formatVND(budget.estimatedTotalTripBudgetVnd)
                      : "Chưa đủ dữ liệu"}
                  </span>
                </div>

                <p className="text-[11px] text-[var(--color-muted)] leading-relaxed">
                  {budget.reference.assumptionNoteVi}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex items-start gap-2 rounded-[var(--radius-sm)] bg-white/80 border border-[var(--color-hairline-soft)] px-3 py-2.5 text-xs text-[var(--color-muted)]">
          <Info className="w-4 h-4 text-[var(--color-muted)] shrink-0 mt-0.5" />
          <p>
            Giá vé máy bay là dữ liệu quan sát thực tế (<span className="font-mono">OBSERVED_FLIGHT</span>); các khoản lưu trú, ăn uống/di chuyển, visa, bảo hiểm và dự phòng là mức giả định tham chiếu (<span className="font-mono">ASSUMED_REFERENCE</span>). Mọi hạng mục chưa có dữ liệu được giữ nguyên nhãn <span className="font-mono">UNKNOWN</span> (&ldquo;Chưa rõ&rdquo;), không tự động quy về 0₫.
          </p>
        </div>
      </div>
    </section>
  );
}
