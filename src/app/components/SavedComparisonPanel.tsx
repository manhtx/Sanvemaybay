import { useEffect, useState } from "react";
import { Scale, AlertTriangle, CheckCircle2, Calendar, Info } from "lucide-react";
import { Deal } from "../data/deals";
import {
  normalizeCurrency,
  REFERENCE_RATE_DISCLAIMER,
  type SupportedCurrency,
} from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  getPreferredCurrency,
  getUserPreferences,
  subscribeCurrencyChange,
} from "../lib/preferences";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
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

export function formatDurationMinutesVi(
  minutes: number | undefined,
  locale: Locale = "vi",
): string {
  const sp = getDictionary(locale).savedPage;
  if (minutes === undefined || !Number.isFinite(minutes)) {
    return sp.unknownLabel;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m (${minutes} ${sp.durationMinutesUnit})`;
  if (hours > 0) return `${hours}h (${minutes} ${sp.durationMinutesUnit})`;
  return `${mins} ${sp.durationMinutesUnit}`;
}

export function formatRiskLabelVi(
  risk: Deal["aiInsight"]["risk"],
  locale: Locale = "vi",
): string {
  const sp = getDictionary(locale).savedPage;
  switch (risk) {
    case "low":
      return sp.riskLow;
    case "medium":
      return sp.riskMedium;
    case "high":
      return sp.riskHigh;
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

export function getTripBudgetEpistemicMeta(
  epistemic: TripBudgetEpistemic,
  locale: Locale = "vi",
): {
  code: TripBudgetEpistemic;
  labelVi: string;
  className: string;
} {
  const sp = getDictionary(locale).savedPage;
  switch (epistemic) {
    case "OBSERVED_FLIGHT":
      return {
        code: "OBSERVED_FLIGHT",
        labelVi: sp.epistemicObserved,
        className: "bg-sky-50 text-[#0068b8] border-sky-200",
      };
    case "USER_ADJUSTED":
      return {
        code: "USER_ADJUSTED",
        labelVi: sp.epistemicUserAdjusted,
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "UNKNOWN":
      return {
        code: "UNKNOWN",
        labelVi: sp.epistemicUnknown,
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "ASSUMED_REFERENCE":
    default:
      return {
        code: "ASSUMED_REFERENCE",
        labelVi: sp.epistemicAssumed,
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
  locale?: Locale;
  preferredCurrency?: SupportedCurrency;
}

export function SavedComparisonPanel({
  deals,
  defaultNights = 3,
  defaultTravelers = 1,
  locale: controlledLocale,
  preferredCurrency: controlledCurrency,
}: SavedComparisonPanelProps) {
  const [nights, setNights] = useState<number>(() => clampTripNights(defaultNights));
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const [internalCurrency, setInternalCurrency] = useState<SupportedCurrency>(() =>
    getPreferredCurrency(getUserPreferences()),
  );
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const activeCurrency = controlledCurrency
    ? normalizeCurrency(controlledCurrency)
    : internalCurrency;
  const sp = getDictionary(activeLocale).savedPage;

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      setInternalLocale(normalizeLocale(detail?.locale ?? readStoredLocale()));
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    const unsubscribeCurrency = subscribeCurrencyChange((nextCurrency) => {
      setInternalCurrency(nextCurrency);
    });
    return () => {
      window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
      unsubscribeCurrency();
    };
  }, []);

  if (deals.length < 2) {
    return null;
  }

  const { entries, dominatedCount } = buildSavedComparisonView(deals);
  const tripBudgetView = buildSavedTripBudgetComparison(deals, nights, defaultTravelers);

  return (
    <section
      aria-label={sp.comparisonAriaLabel}
      className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-hairline-soft)]">
        <div className="flex items-center gap-2.5">
          <Scale className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
          <div>
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              {sp.comparisonTitle}
            </h2>
            <p className="text-xs text-[var(--color-muted)]">
              {sp.comparisonSubtitlePrefix} {entries.length} {sp.comparisonSubtitleSuffix}
            </p>
          </div>
        </div>
        {dominatedCount > 0 && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-900 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            {dominatedCount} {sp.dominatedCountSuffix}
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[var(--color-hairline-soft)] text-[var(--color-muted)] text-xs">
              <th className="py-2.5 pr-4 font-semibold">{sp.colItinerary}</th>
              <th className="py-2.5 px-3 font-semibold text-right">{sp.colTicketPrice}</th>
              <th className="py-2.5 px-3 font-semibold text-right">{sp.colRealTotal}</th>
              <th className="py-2.5 px-3 font-semibold">{sp.colDuration}</th>
              <th className="py-2.5 px-3 font-semibold">{sp.colStops}</th>
              <th className="py-2.5 px-3 font-semibold">{sp.colRisk}</th>
              <th className="py-2.5 px-3 font-semibold">{sp.colRefundPolicy}</th>
              <th className="py-2.5 pl-3 font-semibold">{sp.colTradeoff}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-hairline-soft)]">
            {entries.map((entry) => {
              const { row, deal, isDominated, isBestTotal, tradeoffSummary } = entry;
              const ticketPriceDisplay = formatCurrencyDisplay(row.ticketPrice, activeCurrency);
              const totalCostDisplay = formatCurrencyDisplay(row.totalCost, activeCurrency);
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
                          {sp.lowestTotalCostBadge}
                        </span>
                      )}
                      {isDominated && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-900 border border-amber-200">
                          <AlertTriangle className="w-3 h-3" />
                          {sp.dominatedBadge}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top text-right tabular-nums text-[var(--color-ink)]">
                    {ticketPriceDisplay.vndFormatted}
                    {ticketPriceDisplay.referenceText && (
                      <span className="block text-[11px] font-normal text-[var(--color-muted)]">
                        {ticketPriceDisplay.referenceText}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 align-top text-right tabular-nums font-bold text-[var(--color-ink)]">
                    {totalCostDisplay.vndFormatted}
                    {totalCostDisplay.referenceText && (
                      <span className="block text-[11px] font-normal text-[var(--color-muted)]">
                        {totalCostDisplay.referenceText}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 align-top tabular-nums text-[var(--color-ink)]">
                    {formatDurationMinutesVi(row.durationMinutes, activeLocale)}
                  </td>
                  <td className="py-3 px-3 align-top text-[var(--color-ink)]">
                    {row.stops === 0 ? sp.nonstopLabel : `${row.stops} ${sp.stopsSuffix}`}
                  </td>
                  <td className="py-3 px-3 align-top">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${getRiskBadgeClass(
                        row.risk,
                      )}`}
                    >
                      {formatRiskLabelVi(row.risk, activeLocale)}
                    </span>
                  </td>
                  <td className="py-3 px-3 align-top text-xs text-[var(--color-muted)]">
                    {row.refundPolicy ?? sp.unknownRefundPolicy}
                  </td>
                  <td className="py-3 pl-3 align-top text-xs text-[var(--color-ink)] max-w-[260px]">
                    {tradeoffSummary ?? sp.cheapestReferenceNote}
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
                {sp.tripBudgetTitle} ({tripBudgetView.nights} {sp.nightsUnit} ·{" "}
                {tripBudgetView.nights + 1} {sp.daysUnit})
              </h3>
              <p className="text-xs text-[var(--color-muted)]">
                {sp.tripBudgetSubtitle}
              </p>
            </div>
          </div>

          <div
            data-testid="saved-comparison-nights-selector"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-xs font-medium text-[var(--color-muted)] mr-1">{sp.nightsSelectorLabel}</span>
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
                  {preset} {sp.nightsUnit}
                </button>
              );
            })}
            <label className="inline-flex items-center gap-1 ml-1 text-xs text-[var(--color-muted)]">
              <span className="sr-only">{sp.customNightsSrOnly}</span>
              <input
                type="number"
                min={1}
                max={60}
                value={tripBudgetView.nights}
                data-testid="saved-comparison-nights-input"
                aria-label={sp.customNightsAriaLabel}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  if (Number.isFinite(parsed) && parsed >= 1) {
                    setNights(clampTripNights(parsed));
                  }
                }}
                className="w-16 px-2 py-1 rounded-md border border-[var(--color-hairline)] bg-white text-xs font-semibold text-[var(--color-ink)] tabular-nums"
              />
              <span>{sp.nightsUnit}</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {tripBudgetView.entries.map((entry) => {
            const { deal, budget, isLowestEstimatedTotal } = entry;
            const budgetTotalDisplay =
              budget.estimatedTotalTripBudgetVnd !== null
                ? formatCurrencyDisplay(budget.estimatedTotalTripBudgetVnd, activeCurrency)
                : null;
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
                      {deal.airline} · {budget.nights} {sp.nightsUnit} ({budget.days} {sp.daysUnit})
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {isLowestEstimatedTotal && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3" />
                        {sp.lowestBudgetBadge}
                      </span>
                    )}
                    {budget.isPartialEstimate && (
                      <span
                        data-testid={`saved-comparison-partial-badge-${deal.id}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        {sp.partialEstimatePrefix}{budget.unknownCategories.length} {sp.partialEstimateSuffix}
                      </span>
                    )}
                  </div>
                </div>

                <ul className="space-y-2 text-xs">
                  {budget.items.map((item) => {
                    const epistemicMeta = getTripBudgetEpistemicMeta(item.epistemic, activeLocale);
                    const categoryLabel =
                      activeLocale === "en"
                        ? sp.budgetCategoryLabels[item.category] ?? item.labelVi
                        : item.labelVi;
                    const itemDisplay =
                      item.amountVnd !== null
                        ? formatCurrencyDisplay(item.amountVnd, activeCurrency)
                        : null;
                    return (
                      <li
                        key={item.category}
                        data-testid={`saved-comparison-budget-item-${deal.id}-${item.category}`}
                        className="flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-[var(--color-ink)]">
                              {categoryLabel}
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
                        <span className="font-semibold tabular-nums text-[var(--color-ink)] shrink-0 text-right">
                          {itemDisplay ? (
                            <>
                              {itemDisplay.vndFormatted}
                              {itemDisplay.referenceText && (
                                <span className="block text-[11px] font-normal text-[var(--color-muted)]">
                                  {itemDisplay.referenceText}
                                </span>
                              )}
                            </>
                          ) : (
                            sp.unknownLabel
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="pt-2.5 border-t border-[var(--color-hairline-soft)] flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    {sp.totalEstimatedBudgetPrefix} ({budget.nights} {sp.nightsUnit})
                  </span>
                  <span
                    data-testid={`saved-comparison-budget-total-${deal.id}`}
                    className="text-sm font-bold tabular-nums text-[#0068b8] text-right"
                  >
                    {budgetTotalDisplay ? (
                      <>
                        {budgetTotalDisplay.vndFormatted}
                        {budgetTotalDisplay.referenceText && (
                          <span className="block text-[11px] font-normal text-[var(--color-muted)]">
                            {budgetTotalDisplay.referenceText}
                          </span>
                        )}
                      </>
                    ) : (
                      sp.insufficientData
                    )}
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
            {sp.epistemicFooterPrefix}<span className="font-mono">OBSERVED_FLIGHT</span>{sp.epistemicFooterMiddle1}<span className="font-mono">ASSUMED_REFERENCE</span>{sp.epistemicFooterMiddle2}<span className="font-mono">UNKNOWN</span>{sp.epistemicFooterSuffix}
          </p>
        </div>

        {activeCurrency !== "VND" && (
          <p
            data-testid="saved-comparison-currency-disclaimer"
            className="text-[11px] text-[var(--color-muted)] leading-relaxed"
          >
            {REFERENCE_RATE_DISCLAIMER}
          </p>
        )}
      </div>
    </section>
  );
}
