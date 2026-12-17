import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { AlertCircle, Calendar, Clock, Compass, Luggage, Plane, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { getDeals, getObservedFares } from "../data/api";
import { Deal, formatVND } from "../data/deals";
import { getDestinationVisual, getDestinationWebpPath } from "../data/destinations";
import { rankCheapDestinations } from "../domain/cheapDestinations";
import {
  DEFAULT_EXPLORE_VISA_FILTER,
  ExploreVisaFilter,
  filterRankedDestinationsByVisa,
  joinRankedDestinationsWithContext,
  VisaBadgeTone,
} from "../domain/exploreDestinationContext";
import { REFERENCE_RATE_DISCLAIMER, type SupportedCurrency } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  buildOriginMonthCheapestMatrix,
  buildRollingMonthOptions,
} from "../domain/exploreWindows";
import {
  buildExploreOriginOptions,
  getRegionalHubByCode,
  REGIONAL_ORIGIN_HUBS,
  resolveHubCurrency,
} from "../domain/regionalHubs";
import {
  convertVndToGlobalHubCurrency,
  getGlobalHubByCode,
  GLOBAL_HUBS,
} from "../domain/globalHubs";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { trackProductEvent } from "../lib/analytics";
import {
  getPreferredCurrency,
  getUserPreferences,
  subscribeCurrencyChange,
} from "../lib/preferences";

const VISA_BADGE_CLASS_BY_TONE: Record<VisaBadgeTone, string> = {
  neutral: "bg-stone-100 text-stone-700 border-stone-200",
  positive: "bg-emerald-50 text-emerald-800 border-emerald-200",
  caution: "bg-amber-50 text-amber-800 border-amber-200",
  warning: "bg-rose-50 text-rose-800 border-rose-200",
  unknown: "bg-slate-100 text-slate-700 border-slate-200",
};

export interface ExplorePageProps {
  locale?: Locale;
  initialOriginCode?: string;
  initialFares?: Deal[];
  initialVisaFilter?: ExploreVisaFilter;
  initialLoading?: boolean;
  initialLoadError?: boolean;
}

export interface LoadExploreFaresParams {
  setFares: (fares: Deal[]) => void;
  setLoading: (loading: boolean) => void;
  setLoadError: (hasError: boolean) => void;
  isCancelled?: () => boolean;
}

/**
 * Loads explore fares from observed fares first, falling back to getDeals(),
 * and ensures loading is cleared in finally even when both requests reject.
 */
export async function loadExploreFares({
  setFares,
  setLoading,
  setLoadError,
  isCancelled = () => false,
}: LoadExploreFaresParams): Promise<void> {
  if (!isCancelled()) {
    setLoading(true);
    setLoadError(false);
  }

  try {
    let observed: Awaited<ReturnType<typeof getObservedFares>> | null = null;
    try {
      observed = await getObservedFares({ sort: "price_asc", pageSize: 100 });
    } catch {
      observed = null;
    }

    if (isCancelled()) {
      return;
    }

    if (observed && observed.fares.length > 0) {
      setFares(observed.fares);
      setLoadError(false);
      return;
    }

    const fallbackDeals = await getDeals();
    if (isCancelled()) {
      return;
    }

    setFares(fallbackDeals);
    setLoadError(false);
  } catch {
    if (!isCancelled()) {
      setLoadError(true);
    }
  } finally {
    if (!isCancelled()) {
      setLoading(false);
    }
  }
}

export function ExplorePage({
  locale: controlledLocale,
  initialOriginCode = "HAN",
  initialFares,
  initialVisaFilter,
  initialLoading,
  initialLoadError = false,
}: ExplorePageProps = {}) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const dict = getDictionary(activeLocale);
  const ep = dict.explorePage;
  const [preferredCurrency, setPreferredCurrency] = useState<SupportedCurrency>(() =>
    getPreferredCurrency(getUserPreferences()),
  );

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    const unsubscribeCurrency = subscribeCurrencyChange((nextCurrency) => {
      setPreferredCurrency(nextCurrency);
    });
    return () => {
      window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
      unsubscribeCurrency();
    };
  }, []);
  const [fares, setFares] = useState<Deal[]>(initialFares ?? []);
  const [loading, setLoading] = useState(
    () => initialLoading ?? (initialFares === undefined && !initialLoadError),
  );
  const [loadError, setLoadError] = useState(() => Boolean(initialLoadError));
  const [reloadCount, setReloadCount] = useState(0);
  const [originCode, setOriginCode] = useState(initialOriginCode);
  const [departMonth, setDepartMonth] = useState("ALL");
  const [maxBudget, setMaxBudget] = useState<number>(0);
  const [include20kg, setInclude20kg] = useState(false);
  const [query, setQuery] = useState("");
  const [visaFilter, setVisaFilter] = useState<ExploreVisaFilter>(
    initialVisaFilter ?? DEFAULT_EXPLORE_VISA_FILTER,
  );

  useEffect(() => {
    if (initialFares !== undefined) {
      return;
    }
    let cancelled = false;
    void loadExploreFares({
      setFares,
      setLoading,
      setLoadError,
      isCancelled: () => cancelled,
    });
    return () => {
      cancelled = true;
    };
  }, [initialFares, reloadCount]);

  useEffect(() => {
    void trackProductEvent({
      eventType: "search",
      entityId: originCode,
      metadata: {
        route: originCode,
        source: "explore_cheap_destinations",
      },
    });
  }, [originCode, departMonth, maxBudget, include20kg]);

  const originOptions = useMemo(
    () => [
      { code: "HAN", label: ep.originLabels.HAN },
      { code: "SGN", label: ep.originLabels.SGN },
      { code: "DAD", label: ep.originLabels.DAD },
      { code: "HPH", label: ep.originLabels.HPH },
      { code: "CXR", label: ep.originLabels.CXR },
      { code: "PQC", label: ep.originLabels.PQC },
      { code: "ALL", label: ep.originLabels.ALL },
    ],
    [ep.originLabels],
  );
  const budgetOptions = useMemo(
    () => [
      { value: 0, label: ep.budgetOptions.unlimited },
      { value: 2_000_000, label: ep.budgetOptions.under2m },
      { value: 3_500_000, label: ep.budgetOptions.under3_5m },
      { value: 5_000_000, label: ep.budgetOptions.under5m },
      { value: 10_000_000, label: ep.budgetOptions.under10m },
    ],
    [ep.budgetOptions],
  );
  const visaFilterOptions = useMemo<
    Array<{ value: ExploreVisaFilter; label: string }>
  >(
    () => [
      { value: "ALL", label: ep.visaFilterOptions.ALL },
      {
        value: "DOMESTIC_OR_VISA_FREE",
        label: ep.visaFilterOptions.DOMESTIC_OR_VISA_FREE,
      },
      { value: "EVISA_INCLUDED", label: ep.visaFilterOptions.EVISA_INCLUDED },
    ],
    [ep.visaFilterOptions],
  );
  const monthOptions = useMemo(() => buildRollingMonthOptions(), []);
  const formatMonthLabel = (month: { value: string; label: string }) => {
    if (month.value === "ALL") {
      return ep.allMonthsOption;
    }
    const [year, mm] = month.value.split("-");
    if (year && mm) {
      return `${ep.monthOptionPrefix} ${mm}/${year}`;
    }
    return month.label;
  };
  const allOriginOptions = useMemo(
    () => buildExploreOriginOptions(originOptions),
    [originOptions],
  );
  const domesticOriginOptions = useMemo(
    () => allOriginOptions.filter((opt) => !opt.isRegional),
    [allOriginOptions],
  );
  const regionalOriginOptions = useMemo(
    () => allOriginOptions.filter((opt) => opt.isRegional),
    [allOriginOptions],
  );
  const selectedRegionalHub = useMemo(
    () => getRegionalHubByCode(originCode),
    [originCode],
  );
  const selectedGlobalHub = useMemo(
    () => getGlobalHubByCode(originCode),
    [originCode],
  );
  const activeHubCurrency = useMemo(
    () => resolveHubCurrency(originCode),
    [originCode],
  );

  const ranked = useMemo(
    () =>
      rankCheapDestinations(fares, {
        originCode,
        departMonth,
        maxBudgetVnd: maxBudget > 0 ? maxBudget : null,
        include20kgBaggage: include20kg,
        query,
      }),
    [fares, originCode, departMonth, maxBudget, include20kg, query],
  );

  const rankedWithContext = useMemo(
    () => joinRankedDestinationsWithContext(ranked, { nights: 3 }),
    [ranked],
  );

  const filteredRankedWithContext = useMemo(
    () => filterRankedDestinationsByVisa(rankedWithContext, visaFilter),
    [rankedWithContext, visaFilter],
  );

  const selectedGlobalHubReference = useMemo(() => {
    if (!selectedGlobalHub) return null;
    const sampleAmountVnd =
      filteredRankedWithContext.length > 0
        ? filteredRankedWithContext[0].item.lowestEffectivePrice
        : 10_000_000;
    return convertVndToGlobalHubCurrency(sampleAmountVnd, selectedGlobalHub.code);
  }, [selectedGlobalHub, filteredRankedWithContext]);

  const matrix = useMemo(
    () =>
      buildOriginMonthCheapestMatrix(fares, {
        origins: originOptions,
        months: monthOptions,
        include20kgBaggage: include20kg,
        maxBudgetVnd: maxBudget > 0 ? maxBudget : null,
      }),
    [fares, originOptions, monthOptions, include20kg, maxBudget],
  );

  return (
    <main className="min-h-screen bg-[var(--canvas-bg)] text-[var(--color-ink)] pt-24 pb-20 px-4 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto space-y-8">
        {/* Hero Filter Bar: "Đi đâu rẻ từ [sân bay] trong [tháng]" */}
        <section className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-6 sm:p-8 space-y-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[var(--color-hairline)] text-[#0068b8] text-xs font-semibold mb-2">
              <Compass className="w-3.5 h-3.5" />
              <span>{ep.heroBadge}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">
              {ep.heroTitlePrefix}{" "}
              <span className="text-[var(--color-primary)]">
                {originCode === "ALL" ? ep.heroOriginAll : originCode}
              </span>{" "}
              {departMonth === "ALL"
                ? ep.heroWindowAll
                : `${ep.heroWindowMonthPrefix} ${departMonth}?`}
            </h1>
            <p className="text-sm text-[var(--color-muted)] mt-1 max-w-2xl">
              {ep.heroSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="explore-origin" className="block text-xs font-semibold text-[var(--color-muted)] mb-1">
                {ep.originLabel}
              </label>
              <select
                id="explore-origin"
                value={originCode}
                onChange={(e) => setOriginCode(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm font-semibold"
              >
                <optgroup label={ep.originGroupVietnam}>
                  {domesticOriginOptions.map((o) => (
                    <option key={o.code} value={o.code}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={ep.originGroupRegional}>
                  {regionalOriginOptions.map((o) => (
                    <option key={o.code} value={o.code}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={ep.originGroupGlobal}>
                  {GLOBAL_HUBS.map((hub) => (
                    <option key={hub.code} value={hub.code}>
                      {hub.name} ({hub.code}) · {hub.currency}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label htmlFor="explore-month" className="block text-xs font-semibold text-[var(--color-muted)] mb-1">
                {ep.monthLabel}
              </label>
              <select
                id="explore-month"
                value={departMonth}
                onChange={(e) => setDepartMonth(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm font-semibold"
              >
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {formatMonthLabel(m)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="explore-budget" className="block text-xs font-semibold text-[var(--color-muted)] mb-1">
                {ep.budgetLabel}
              </label>
              <select
                id="explore-budget"
                value={maxBudget}
                onChange={(e) => setMaxBudget(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm font-semibold"
              >
                {budgetOptions.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="explore-query" className="block text-xs font-semibold text-[var(--color-muted)] mb-1">
                {ep.queryLabel}
              </label>
              <input
                id="explore-query"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={ep.queryPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div
            data-testid="explore-regional-hubs"
            className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--color-hairline-soft)]"
          >
            <span className="text-xs font-semibold text-[var(--color-muted)]">
              {ep.regionalHubsLabel}
            </span>
            {REGIONAL_ORIGIN_HUBS.map((hub) => {
              const isActive = originCode === hub.code;
              return (
                <button
                  key={hub.code}
                  type="button"
                  onClick={() => setOriginCode(isActive ? "HAN" : hub.code)}
                  aria-pressed={isActive}
                  className={`px-2.5 py-1 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#0068b8] bg-[#0068b8] text-white"
                      : "border-[var(--color-hairline)] bg-white text-[var(--color-ink)] hover:border-[#0068b8]/60"
                  }`}
                >
                  {hub.name} ({hub.code}) · {hub.currency}
                </button>
              );
            })}
            {selectedRegionalHub && (
              <span
                data-testid="explore-active-hub-currency"
                className="ml-auto text-xs font-semibold text-[#0068b8]"
              >
                {ep.referenceCurrencyLabel} {activeHubCurrency}
              </span>
            )}
          </div>

          <div
            data-testid="explore-global-hubs"
            className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--color-hairline-soft)]"
          >
            <span className="text-xs font-semibold text-[var(--color-muted)]">
              {ep.globalHubsLabel}
            </span>
            {GLOBAL_HUBS.map((hub) => {
              const isActive = originCode === hub.code;
              return (
                <button
                  key={hub.code}
                  type="button"
                  onClick={() => setOriginCode(isActive ? "HAN" : hub.code)}
                  aria-pressed={isActive}
                  className={`px-2.5 py-1 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#0068b8] bg-[#0068b8] text-white"
                      : "border-[var(--color-hairline)] bg-white text-[var(--color-ink)] hover:border-[#0068b8]/60"
                  }`}
                >
                  {hub.name} ({hub.code}) · {hub.currency}
                </button>
              );
            })}
            {selectedGlobalHub && (
              <span
                data-testid="explore-active-global-hub-currency"
                className="ml-auto text-xs font-semibold text-[#0068b8]"
              >
                {ep.referenceCurrencyLabel} {selectedGlobalHub.currency}
              </span>
            )}
          </div>

          {selectedGlobalHubReference && (
            <div
              data-testid="explore-global-hub-disclaimer"
              className="rounded-xl border border-[#0068b8]/25 bg-white px-3.5 py-2.5 text-xs space-y-1"
            >
              <div className="font-semibold text-[var(--color-ink)] tabular-nums">
                {ep.referenceConversionPrefix} {selectedGlobalHubReference.hubName} ({selectedGlobalHubReference.hubCode}) ·{" "}
                {selectedGlobalHubReference.currency}:{" "}
                <span className="text-[#0068b8]">
                  {formatVND(selectedGlobalHubReference.sourceAmountVnd)} ≈{" "}
                  {selectedGlobalHubReference.formatted}
                </span>
              </div>
              <div className="text-[11px] text-[var(--color-muted)] tabular-nums">
                {ep.fixedRateLabel} 1 {selectedGlobalHubReference.currency} ={" "}
                {selectedGlobalHubReference.rateVndPerUnit.toLocaleString(
                  activeLocale === "en" ? "en-US" : "vi-VN",
                )}₫ · {ep.updatedLabel}{" "}
                <span>{selectedGlobalHubReference.rateAsOf}</span>
              </div>
              <p className="text-[11px] text-[var(--color-muted)]">
                {selectedGlobalHubReference.disclaimer}
              </p>
            </div>
          )}

          <div
            data-testid="explore-visa-filter"
            role="group"
            aria-label={ep.visaFilterLabel}
            className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--color-hairline-soft)]"
          >
            <span className="text-xs font-semibold text-[var(--color-muted)] inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0068b8]" />
              <span>{ep.visaFilterLabel}</span>
            </span>
            {visaFilterOptions.map((option) => {
              const isActive = visaFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  data-testid={`explore-visa-filter-${option.value}`}
                  onClick={() => setVisaFilter(option.value)}
                  aria-pressed={isActive}
                  className={`px-2.5 py-1 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#0068b8] bg-[#0068b8] text-white"
                      : "border-[var(--color-hairline)] bg-white text-[var(--color-ink)] hover:border-[#0068b8]/60"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-ink)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={include20kg}
                onChange={(e) => setInclude20kg(e.target.checked)}
                className="accent-[#0068b8]"
              />
              <Luggage className="w-4 h-4 text-[#0068b8]" />
              <span>{ep.include20kgLabel}</span>
            </label>

            <span className="text-xs font-semibold text-[var(--color-muted)]">
              {ep.foundCountPrefix} {filteredRankedWithContext.length} {ep.foundCountSuffix}
            </span>
          </div>
        </section>

        {/* Per-month cheapest destination summary matrix across origins */}
        {!loading && !loadError && matrix.months.length > 0 && (
          <section
            data-testid="explore-month-matrix"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 sm:p-6 space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[var(--color-ink)]">
                  {ep.matrixTitle}
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  {ep.matrixSubtitle}
                </p>
              </div>
              {include20kg && (
                <span className="text-[11px] font-semibold text-[#0068b8]">
                  {ep.matrixIncludes20kg}
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-hairline)] text-[var(--color-muted)]">
                    <th className="py-2 pr-3 font-semibold">{ep.matrixOriginHeader}</th>
                    {matrix.months.map((m) => (
                      <th key={m.value} className="py-2 px-3 font-semibold whitespace-nowrap">
                        {formatMonthLabel(m)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-hairline-soft)]">
                  {matrix.rows.map((row) => (
                    <tr key={row.originCode}>
                      <td className="py-2.5 pr-3 font-semibold text-[var(--color-ink)] whitespace-nowrap">
                        {row.originLabel}
                      </td>
                      {row.cells.map((cell) => {
                        const isSelected =
                          originCode === cell.originCode && departMonth === cell.month;
                        if (!cell.cheapest) {
                          return (
                            <td
                              key={`${cell.originCode}-${cell.month}`}
                              className="py-2.5 px-3 text-[var(--color-muted)] whitespace-nowrap"
                            >
                              —
                            </td>
                          );
                        }
                        const cellPriceDisplay = formatCurrencyDisplay(
                          cell.cheapest.lowestEffectivePrice,
                          preferredCurrency,
                        );
                        return (
                          <td key={`${cell.originCode}-${cell.month}`} className="py-1.5 px-2">
                            <button
                              type="button"
                              onClick={() => {
                                setOriginCode(cell.originCode);
                                setDepartMonth(cell.month);
                              }}
                              className={`w-full text-left rounded-lg px-2.5 py-1.5 border transition-colors cursor-pointer ${
                                isSelected
                                  ? "border-[#0068b8] bg-[#0068b8]/5"
                                  : "border-[var(--color-hairline-soft)] hover:border-[#0068b8]/60 hover:bg-stone-50"
                              }`}
                            >
                              <div className="font-bold text-[var(--color-ink)] whitespace-nowrap">
                                → {cell.cheapest.destinationCode}
                              </div>
                              <div className="text-[11px] font-semibold text-[#0068b8] tabular-nums whitespace-nowrap">
                                {cellPriceDisplay.vndFormatted}
                              </div>
                              {cellPriceDisplay.referenceText && (
                                <div className="text-[10px] font-medium text-[var(--color-muted)] tabular-nums whitespace-nowrap">
                                  {cellPriceDisplay.referenceText}
                                </div>
                              )}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Ranked Destination Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-72 rounded-2xl border border-[var(--color-hairline)] bg-stone-50 animate-pulse"
              />
            ))}
          </div>
        ) : loadError ? (
          <section
            role="alert"
            data-testid="explore-load-error"
            className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-[var(--color-ink)]">
                  {ep.loadErrorTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--color-body)] leading-relaxed">
                  {ep.loadErrorBody}
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="explore-retry-button"
              onClick={() => setReloadCount((c) => c + 1)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto shrink-0 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{ep.retryCta}</span>
            </button>
          </section>
        ) : filteredRankedWithContext.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-10 text-center space-y-3">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">
              {ep.emptyTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--color-muted)] max-w-md mx-auto">
              {ep.emptyBody}
            </p>
            <div className="pt-1 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setOriginCode("ALL");
                  setDepartMonth("ALL");
                  setMaxBudget(0);
                  setQuery("");
                  setVisaFilter(DEFAULT_EXPLORE_VISA_FILTER);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold cursor-pointer"
              >
                {ep.emptyClearButton}
              </button>
              <Link
                to="/route/HAN-SGN"
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-hairline)] bg-white text-xs font-semibold inline-flex items-center"
              >
                {ep.emptyRouteCalendarLink}
              </Link>
            </div>
          </div>
        ) : (
          <section
            data-testid="cheap-destinations-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredRankedWithContext.map(({ item, context }, index) => {
              const visual = getDestinationVisual(
                item.destinationCode,
                item.destinationName,
                item.country,
              );
              const webp = getDestinationWebpPath(item.destinationCode);
              const visaBadgeClass = VISA_BADGE_CLASS_BY_TONE[context.visa.tone];
              const globalHubConversion = selectedGlobalHub
                ? convertVndToGlobalHubCurrency(
                    item.lowestEffectivePrice,
                    selectedGlobalHub.code,
                  )
                : null;
              const fareDisplay = formatCurrencyDisplay(
                item.lowestEffectivePrice,
                preferredCurrency,
              );
              const baseFareDisplay = formatCurrencyDisplay(
                item.lowestBasePrice,
                preferredCurrency,
              );
              const baggage20kgDisplay = formatCurrencyDisplay(
                item.baggage20kgAddedVnd,
                preferredCurrency,
              );
              const dailyCostDisplay =
                !context.cost.isUnknown && context.cost.assumedDailyCostPerNightVnd !== null
                  ? formatCurrencyDisplay(
                      context.cost.assumedDailyCostPerNightVnd,
                      preferredCurrency,
                    )
                  : null;
              const nightsTotalCostDisplay =
                !context.cost.isUnknown && context.cost.assumedNightsTotalVnd !== null
                  ? formatCurrencyDisplay(
                      context.cost.assumedNightsTotalVnd,
                      preferredCurrency,
                    )
                  : null;
              return (
                <article
                  key={`${item.originCode}-${item.destinationCode}`}
                  data-testid="cheap-destination-card"
                  className="rounded-2xl border border-[var(--color-hairline)] bg-white overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-stone-100">
                      {webp ? (
                        <img
                          src={webp}
                          alt={`${visual.city} (${item.destinationCode})`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          style={{
                            background: `linear-gradient(135deg, ${visual.accentFrom} 0%, ${visual.accentTo} 100%)`,
                          }}
                          className="w-full h-full p-4 flex flex-col justify-between text-white"
                        >
                          <span className="text-xl">{visual.flag}</span>
                          <span className="text-2xl font-extrabold">
                            {item.originCode} → {item.destinationCode}
                          </span>
                        </div>
                      )}
                      <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/95 text-[11px] font-bold text-[var(--color-ink)] shadow-xs">
                        #{index + 1} {ep.cheapestRankSuffix}
                      </div>
                      {item.hasDirectFlight && (
                        <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[11px] font-semibold">
                          {ep.directAvailableBadge}
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-lg font-bold text-[var(--color-ink)]">
                            {visual.city} ({item.destinationCode})
                          </h2>
                          <p className="text-xs text-[var(--color-muted)]">
                            {ep.departFromPrefix} {item.originCode} · {visual.country}
                          </p>
                        </div>
                        <span className="text-lg" aria-hidden="true">
                          {visual.flag}
                        </span>
                      </div>

                      <div className="text-xs text-[var(--color-body)] flex flex-wrap items-center gap-1.5">
                        <Plane className="w-3.5 h-3.5 text-[#0068b8]" />
                        <span className="font-medium">{item.bestDeal.airline}</span>
                        <span>·</span>
                        <span>{ep.departDatePrefix} {item.bestDeal.departDate}</span>
                        <span>·</span>
                        <span>{item.optionCount} {ep.optionsSuffix}</span>
                      </div>

                      <div className="pt-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            data-testid="explore-visa-badge"
                            title={activeLocale === "vi" ? context.visa.summaryVi : undefined}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${visaBadgeClass}`}
                          >
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            <span>
                              {activeLocale === "vi"
                                ? context.visa.badgeLabelVi
                                : context.visa.entryStatus === "VISA_EXEMPT" &&
                                    context.visa.maxStayDays !== null
                                  ? `${ep.visaStatus.VISA_EXEMPT_DAYS_PREFIX}${context.visa.maxStayDays} ${ep.visaStatus.VISA_EXEMPT_DAYS_SUFFIX}`
                                  : ep.visaStatus[context.visa.entryStatus]}
                            </span>
                          </span>
                        </div>

                        <div
                          data-testid="explore-destination-cost"
                          className="rounded-lg bg-stone-50 border border-[var(--color-hairline-soft)] px-2.5 py-1.5 text-[11px] text-[var(--color-muted)] flex items-start gap-1.5"
                        >
                          <Wallet className="w-3.5 h-3.5 text-[#0068b8] shrink-0 mt-0.5" />
                          {!context.cost.isUnknown && dailyCostDisplay && nightsTotalCostDisplay ? (
                            <div className="leading-snug">
                              <span className="font-semibold text-[var(--color-ink)]">
                                {ep.destinationCostAssumedLabel}{" "}
                              </span>
                              <span className="tabular-nums">
                                {activeLocale === "vi"
                                  ? `~${dailyCostDisplay.vndFormatted}/đêm · ~${nightsTotalCostDisplay.vndFormatted}/${context.cost.nights} đêm`
                                  : `${dailyCostDisplay.vndFormatted}${ep.destinationCostPerNightSuffix} · ${context.cost.nights} ${ep.destinationCostNightsLabel} ≈ ${nightsTotalCostDisplay.vndFormatted}`}
                              </span>
                              {dailyCostDisplay.referenceText &&
                                nightsTotalCostDisplay.referenceText && (
                                  <div className="text-[10px] font-medium text-[#0068b8] tabular-nums mt-0.5">
                                    {dailyCostDisplay.referenceText} ·{" "}
                                    {nightsTotalCostDisplay.referenceText}
                                  </div>
                                )}
                            </div>
                          ) : (
                            <div className="leading-snug">
                              <span className="font-semibold text-[var(--color-ink)]">
                                {ep.destinationCostUnknownLabel}{" "}
                              </span>
                              <span>{ep.destinationCostUnknownValue}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-3 border-t border-[var(--color-hairline-soft)] space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-[var(--color-muted)]">
                          {include20kg ? ep.totalWith20kgPrefix : ep.lowestFarePrefix}
                        </div>
                        <div className="text-xl font-bold text-[var(--color-ink)] tabular-nums">
                          {fareDisplay.vndFormatted}
                        </div>
                        {globalHubConversion ? (
                          <div
                            data-testid="explore-global-hub-conversion"
                            className="text-[11px] font-medium text-[#0068b8] tabular-nums"
                          >
                            ≈ {globalHubConversion.formatted} ({ep.referenceTag} ·{" "}
                            {globalHubConversion.rateAsOf.slice(0, 10)})
                          </div>
                        ) : (
                          activeHubCurrency !== "VND" && (
                            <div className="text-[11px] font-medium text-[#0068b8] tabular-nums">
                              {formatCurrencyDisplay(item.lowestEffectivePrice, activeHubCurrency).referenceText}
                            </div>
                          )
                        )}
                        {fareDisplay.referenceText &&
                          (!globalHubConversion ||
                            globalHubConversion.currency !== preferredCurrency) &&
                          (globalHubConversion ||
                            activeHubCurrency === "VND" ||
                            activeHubCurrency !== preferredCurrency) && (
                            <div className="text-[11px] font-medium text-[#0068b8] tabular-nums">
                              {fareDisplay.referenceText}
                            </div>
                          )}
                        {include20kg && item.baggage20kgAddedVnd > 0 && (
                          <div className="text-[11px] text-[var(--color-muted)]">
                            ({ep.baseFareLabel} {baseFareDisplay.vndFormatted}
                            {baseFareDisplay.referenceText
                              ? ` · ${baseFareDisplay.referenceText}`
                              : ""}{" "}
                            + 20kg {baggage20kgDisplay.vndFormatted}
                            {baggage20kgDisplay.referenceText
                              ? ` · ${baggage20kgDisplay.referenceText}`
                              : ""}
                            )
                          </div>
                        )}
                      </div>
                      {item.freshnessHours !== null && (
                        <span className="text-[11px] text-[var(--color-muted)] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {Math.round(item.freshnessHours)}{ep.hoursAgoSuffix}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to={`/route/${item.originCode}-${item.destinationCode}`}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold text-center inline-flex items-center justify-center gap-1"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#0068b8]" />
                        <span>{ep.calendar90dCta}</span>
                      </Link>
                      <Link
                        to={`/deals/${item.bestDeal.id}`}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold text-center inline-flex items-center justify-center"
                      >
                        {ep.viewCheapestCta}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {preferredCurrency !== "VND" && (
          <p
            data-testid="explore-currency-disclaimer"
            className="text-[11px] text-[var(--color-muted)] leading-relaxed"
          >
            {REFERENCE_RATE_DISCLAIMER}
          </p>
        )}
      </div>
    </main>
  );
}
