import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import {
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  AlertCircle,
  RefreshCw,
  Bell,
  ChevronLeft,
  ChevronRight,
  Tag,
  Luggage,
} from "lucide-react";
import { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { getObservedFares, getDealsResult, getTrackedRoutes } from "../data/api";
import { formatOriginLabel, mergeOriginOptions, OriginOption } from "../data/origins";
import { getUserPreferences, usePreferredCurrency } from "../lib/preferences";
import { buildDealsCatalogView, type DealsCatalogSortMode } from "../domain/dealsCatalogView";
import {
  LOCALE_CHANGE_EVENT,
  getDictionary,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { DealCard, isQualifiedDiscountForDisplay } from "../components/DealCard";
import { WatchModal } from "../components/WatchModal";

type SortType = DealsCatalogSortMode;

const SORT_VALUES: SortType[] = [
  "score",
  "personalized",
  "discount",
  "price_asc",
  "date_near",
];

export interface DealsPageProps {
  locale?: Locale;
  initialDeals?: Deal[];
  initialTotalCount?: number;
  initialFeedStatus?: string;
  initialFeedAgeMinutes?: number;
  initialSort?: SortType;
  initialInclude20kgBaggage?: boolean;
  initialLoading?: boolean;
  initialLoadError?: boolean;
}

export interface LoadDealsOpportunitiesParams {
  sort: SortType;
  currentPage: number;
  pageSize: number;
  originFilter: string;
  selectedMonth: string;
  maxBudget: number | "all";
  directOnly: boolean;
  setOpportunities: (deals: Deal[]) => void;
  setTotalCount: (count: number) => void;
  setFeedStatus: (status: string) => void;
  setFeedAgeMinutes: (minutes: number | undefined) => void;
  setIsLoading: (loading: boolean) => void;
  setLoadError: (hasError: boolean) => void;
  isCancelled?: () => boolean;
}

export async function loadDealsOpportunities({
  sort,
  currentPage,
  pageSize,
  originFilter,
  selectedMonth,
  maxBudget,
  directOnly,
  setOpportunities,
  setTotalCount,
  setFeedStatus,
  setFeedAgeMinutes,
  setIsLoading,
  setLoadError,
  isCancelled = () => false,
}: LoadDealsOpportunitiesParams): Promise<void> {
  if (!isCancelled()) {
    setIsLoading(true);
    setLoadError(false);
  }

  try {
    let observed: Awaited<ReturnType<typeof getObservedFares>> | null = null;
    try {
      observed = await getObservedFares({
        sort: sort === "personalized" ? "score" : sort,
        page: currentPage,
        pageSize,
        origin: originFilter !== "all" ? originFilter : undefined,
        month: selectedMonth !== "all" ? selectedMonth : undefined,
        budget: typeof maxBudget === "number" ? maxBudget : undefined,
        directOnly: directOnly ? true : undefined,
      });
    } catch {
      observed = null;
    }

    if (isCancelled()) return;

    if (observed && (observed.fares.length > 0 || observed.status !== "provider_unavailable")) {
      setOpportunities(observed.fares);
      setTotalCount(observed.total);
      setFeedStatus(observed.status);
      setFeedAgeMinutes(observed.feedAgeMinutes);
      setLoadError(false);
      return;
    }

    const legacy = await getDealsResult();
    if (isCancelled()) return;

    setFeedStatus(legacy.status);
    setFeedAgeMinutes(undefined);
    let fallback = legacy.deals;
    if (originFilter !== "all") fallback = fallback.filter((d) => d.fromCode === originFilter);
    if (directOnly) fallback = fallback.filter((d) => d.stops === 0);
    if (typeof maxBudget === "number") fallback = fallback.filter((d) => d.price <= maxBudget);
    setOpportunities(fallback.slice((currentPage - 1) * pageSize, currentPage * pageSize));
    setTotalCount(fallback.length);
    setLoadError(false);
  } catch {
    if (!isCancelled()) {
      setLoadError(true);
    }
  } finally {
    if (!isCancelled()) {
      setIsLoading(false);
    }
  }
}

export function DealsPage({
  locale: controlledLocale,
  initialDeals,
  initialTotalCount,
  initialFeedStatus = "healthy",
  initialFeedAgeMinutes,
  initialSort = "score",
  initialInclude20kgBaggage = false,
  initialLoading,
  initialLoadError = false,
}: DealsPageProps = {}) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const dict = getDictionary(activeLocale);
  const dp = dict.dealsPage;

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  const [opportunities, setOpportunities] = useState<Deal[]>(() => initialDeals ?? []);
  const [totalCount, setTotalCount] = useState(
    () => initialTotalCount ?? (initialDeals ? initialDeals.length : 0),
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(
    () => initialLoading ?? (initialDeals === undefined && !initialLoadError),
  );
  const [loadError, setLoadError] = useState(() => Boolean(initialLoadError));
  const [reloadCount, setReloadCount] = useState(0);
  const [sort, setSort] = useState<SortType>(initialSort);
  const [feedStatus, setFeedStatus] = useState<string>(initialFeedStatus);
  const [feedAgeMinutes, setFeedAgeMinutes] = useState<number | undefined>(initialFeedAgeMinutes);
  const [originFilter, setOriginFilter] = useState<string>("all");
  const [originOptions, setOriginOptions] = useState<OriginOption[]>(() => mergeOriginOptions());
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [maxBudget, setMaxBudget] = useState<number | "all">("all");
  const [directOnly, setDirectOnly] = useState<boolean>(false);
  const [include20kgBaggage, setInclude20kgBaggage] = useState<boolean>(initialInclude20kgBaggage);
  const [showFilters, setShowFilters] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [selectedWatchDeal, setSelectedWatchDeal] = useState<Deal | null>(null);

  const pageSize = 60;

  const loadOpportunities = useCallback(
    (isCancelled: () => boolean = () => false) =>
      loadDealsOpportunities({
        sort,
        currentPage,
        pageSize,
        originFilter,
        selectedMonth,
        maxBudget,
        directOnly,
        setOpportunities,
        setTotalCount,
        setFeedStatus,
        setFeedAgeMinutes,
        setIsLoading,
        setLoadError,
        isCancelled,
      }),
    [sort, currentPage, originFilter, selectedMonth, maxBudget, directOnly],
  );

  const skipInitialFetchRef = useRef(initialDeals !== undefined || Boolean(initialLoadError));

  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    let cancelled = false;
    void loadOpportunities(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [loadOpportunities, reloadCount]);

  useEffect(() => {
    let cancelled = false;
    getTrackedRoutes()
      .then((routes) => {
        if (!cancelled) {
          setOriginOptions(mergeOriginOptions(routes));
        }
      })
      .catch(() => {
        // Keep default origin hubs when tracked routes fail to load
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeFilterCount =
    (originFilter !== "all" ? 1 : 0) +
    (selectedMonth !== "all" ? 1 : 0) +
    (maxBudget !== "all" ? 1 : 0) +
    (directOnly ? 1 : 0);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIdx = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(currentPage * pageSize, totalCount);

  const monthOptions = useMemo(() => {
    const list: string[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      list.push(`${d.getMonth() + 1}/${d.getFullYear()}`);
    }
    return list;
  }, []);

  const preferences = useMemo(() => getUserPreferences(), []);
  const preferredCurrency = usePreferredCurrency();

  const catalogEntries = useMemo(
    () =>
      buildDealsCatalogView(opportunities, {
        sort,
        preferences,
        include20kgBaggage,
      }),
    [opportunities, sort, preferences, include20kgBaggage],
  );

  const qualifiedCount = useMemo(
    () => opportunities.filter((d) => isQualifiedDiscountForDisplay(d)).length,
    [opportunities],
  );

  return (
    <main className="min-h-screen pb-16 pt-8 text-[var(--color-ink)] bg-[var(--color-canvas)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header */}
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-ink)] mb-1.5">
              {dp.title}
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-[var(--color-muted)]">
              {isLoading
                ? dp.subtitleLoading
                : loadError
                  ? dp.loadErrorTitle
                  : totalCount === 0
                    ? dp.subtitleEmpty
                    : qualifiedCount > 0
                      ? `${dp.subtitleQualifiedPrefix} ${totalCount} ${dp.subtitleQualifiedMiddle}${qualifiedCount} ${dp.subtitleQualifiedSuffix}`
                      : `${dp.subtitleLowestPrefix} ${totalCount} ${dp.subtitleLowestSuffix}`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedWatchDeal(null);
                setWatchOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] px-4 py-2.5 min-h-[44px] text-xs font-semibold text-white transition-colors shadow-xs"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{dp.createAlert}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 rounded-xl border border-[var(--color-hairline)] bg-white px-3.5 py-2.5 min-h-[44px] text-xs text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-soft)] sm:hidden font-semibold shadow-xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{dp.filtersButton}</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-[var(--color-primary)] px-1.5 text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
              {showFilters ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div
          className={`rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-white p-4 shadow-xs ${
            showFilters ? "block" : "hidden sm:block"
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label htmlFor="origin-filter" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                {dp.originLabel}
              </label>
              <select
                id="origin-filter"
                value={originFilter}
                onChange={(e) => {
                  setOriginFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 min-h-[40px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none"
              >
                <option value="all">{dp.allOrigins}</option>
                {originOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {formatOriginLabel(opt)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="month-filter" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                {dp.monthLabel}
              </label>
              <select
                id="month-filter"
                value={selectedMonth}
                onChange={(e) => {
                  setSelectedMonth(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 min-h-[40px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none"
              >
                <option value="all">{dp.allMonths}</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {`${dp.monthOptionPrefix} ${m}`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="budget-filter" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                {dp.budgetLabel}
              </label>
              <select
                id="budget-filter"
                value={maxBudget}
                onChange={(e) => {
                  setMaxBudget(e.target.value === "all" ? "all" : Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 min-h-[40px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none"
              >
                <option value="all">{dp.allBudgets}</option>
                {[3000000, 5000000, 7000000, 10000000].map((val) => {
                  const display = formatCurrencyDisplay(val, preferredCurrency);
                  return (
                    <option key={val} value={val}>
                      {`${dp.budgetUnderPrefix} ${display.vndFormatted}`}
                      {display.referenceText ? ` (${display.referenceText})` : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <span className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                {dp.stopsLabel}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDirectOnly((prev) => !prev);
                  setCurrentPage(1);
                }}
                className={`w-full py-2 px-3 min-h-[40px] rounded-lg border text-xs font-medium transition-colors ${
                  directOnly
                    ? "bg-sky-50 border-sky-300 text-sky-900"
                    : "bg-white border-[var(--color-hairline)] text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
                }`}
              >
                {directOnly ? dp.directOnlyActive : dp.allStops}
              </button>
            </div>

            <div>
              <label htmlFor="sort-select" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                {dp.sortLabel}
              </label>
              <select
                id="sort-select"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value as SortType);
                  setCurrentPage(1);
                }}
                className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 min-h-[40px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none"
              >
                {SORT_VALUES.map((val) => (
                  <option key={val} value={val}>
                    {dp.sortOptions[val]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 20kg Checked-Baggage True-Cost Toggle & Tariff Disclosure */}
        <div className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-white px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={include20kgBaggage}
            data-testid="toggle-20kg-baggage"
            onClick={() => setInclude20kgBaggage((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 min-h-[40px] text-xs font-semibold transition-colors shrink-0 ${
              include20kgBaggage
                ? "bg-sky-50 border-sky-300 text-sky-900"
                : "bg-white border-[var(--color-hairline)] text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
            }`}
          >
            <Luggage className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
            <span>{include20kgBaggage ? dp.baggageToggleActive : dp.baggageToggleLabel}</span>
          </button>
          {include20kgBaggage && (
            <p
              data-testid="baggage-tariff-note"
              className="text-[11px] text-[var(--color-muted)] leading-relaxed"
            >
              {dp.baggageTariffNote}
            </p>
          )}
        </div>

        {/* Stale-only transparency banner */}
        {!isLoading && !loadError && feedStatus === "stale_only" && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
          >
            <span className="font-bold">{dp.staleBannerTitle}</span>
            {feedAgeMinutes != null &&
              ` (${dp.staleBannerAgePrefix} ${Math.max(1, Math.round(feedAgeMinutes / 60))} ${dp.staleBannerAgeSuffix})`}
            . {dp.staleBannerBody}
          </div>
        )}

        {/* Monitoring banner when 0 fares qualify as verified discounts (Phase 3.6) */}
        {!isLoading && !loadError && opportunities.length > 0 && qualifiedCount === 0 && (
          <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] px-4 py-3 text-xs text-[var(--color-body)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-bold text-[var(--color-ink)]">{dp.monitoringBannerTitle}</span>{" "}
              {dp.monitoringBannerBody}
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedWatchDeal(null);
                setWatchOpen(true);
              }}
              className="font-semibold text-[var(--color-primary)] hover:underline"
            >
              {dp.monitoringBannerCta}
            </button>
          </div>
        )}

        {/* Counter and Page indicator */}
        <div className="flex items-center justify-between text-xs text-[var(--color-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            {totalCount > 0 && (
              <span>
                {`${dp.showingPrefix} ${startIdx} – ${endIdx} ${dp.showingOf} ${totalCount} ${dp.showingSuffix}`}
              </span>
            )}
            {sort === "personalized" && totalCount > 0 && (
              <span className="text-[11px] text-sky-700 font-medium">
                {dp.personalizedNote}
              </span>
            )}
          </div>
          {totalPages > 1 && (
            <div className="tabular-nums">
              {`${dp.pageLabel} ${currentPage} / ${totalPages}`}
            </div>
          )}
        </div>

        {/* Results grid — Unified DealCard */}
        {isLoading ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-white p-12 text-center text-[var(--color-muted)] text-xs shadow-xs">
            <LoaderCircle className="w-5 h-5 animate-spin text-[var(--color-primary)] mx-auto mb-2" />
            <span>{dp.loadingText}</span>
          </div>
        ) : loadError ? (
          <section
            role="alert"
            data-testid="deals-load-error"
            className="rounded-[var(--radius-md)] border border-rose-200 bg-rose-50/70 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-[var(--color-ink)]">
                  {dp.loadErrorTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--color-body)] leading-relaxed">
                  {dp.loadErrorBody}
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="deals-retry-button"
              onClick={() => setReloadCount((c) => c + 1)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto shrink-0 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{dp.retryCta}</span>
            </button>
          </section>
        ) : opportunities.length === 0 ? (
          <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-12 text-center space-y-3">
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              {dp.emptyTitle}
            </h2>
            <p className="text-[var(--color-muted)] text-xs max-w-md mx-auto leading-relaxed">
              {dp.emptyBody}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedWatchDeal(null);
                  setWatchOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] px-5 py-2.5 min-h-[44px] text-xs font-bold text-white transition-colors"
              >
                <Bell className="w-4 h-4" />
                <span>{dp.createAlert}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {catalogEntries.map(({ deal, matchedPromotions, bestPromotion, baggage20kg }) => {
              const savingDisplay = bestPromotion
                ? formatCurrencyDisplay(bestPromotion.estimatedSaving, preferredCurrency)
                : null;
              const minFareDisplay =
                bestPromotion?.minimumFare != null && bestPromotion.minimumFare > 0
                  ? formatCurrencyDisplay(bestPromotion.minimumFare, preferredCurrency)
                  : null;
              const baggageFeeDisplay =
                baggage20kg && baggage20kg.feeVnd !== null && baggage20kg.feeVnd > 0
                  ? formatCurrencyDisplay(baggage20kg.feeVnd, preferredCurrency)
                  : null;
              const baggageTotalDisplay =
                baggage20kg && baggage20kg.feeVnd !== null
                  ? formatCurrencyDisplay(baggage20kg.effectiveTotalVnd, preferredCurrency)
                  : null;
              return (
              <div key={deal.id} className="flex flex-col gap-2">
                <DealCard
                  deal={deal}
                  preferredCurrency={preferredCurrency}
                  locale={activeLocale}
                  onWatch={(d) => {
                    setSelectedWatchDeal(d);
                    setWatchOpen(true);
                  }}
                />
                {baggage20kg && (
                  <div
                    data-testid={`deal-baggage-badge-${deal.id}`}
                    className={`rounded-xl border px-3 py-2 text-[11px] space-y-1 ${
                      baggage20kg.feeVnd === null
                        ? "border-amber-200 bg-amber-50 text-amber-950"
                        : "border-emerald-200 bg-emerald-50 text-emerald-950"
                    }`}
                  >
                    {baggage20kg.feeVnd === null ? (
                      <div className="font-semibold text-amber-900">
                        {dp.baggageUnknownLabel}
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2 font-semibold text-emerald-900">
                          <span>
                            {baggage20kg.feeVnd === 0 && baggage20kg.hasKnownTariff
                              ? dp.baggageIncludedLabel
                              : baggageFeeDisplay
                                ? `${baggage20kg.hasKnownTariff ? dp.baggageFeePrefix : dp.baggageEstimatedPrefix} +${baggageFeeDisplay.vndFormatted}`
                                : dp.baggageIncludedLabel}
                          </span>
                          {baggageTotalDisplay && (
                            <span className="shrink-0 tabular-nums font-bold">
                              {`${dp.baggageTotalPrefix} ${baggageTotalDisplay.vndFormatted}`}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-emerald-800">
                          {`${dp.baggageSourcePrefix} ${baggage20kg.tariffSourceName} · ${dp.baggageUpdatedPrefix} ${baggage20kg.tariffUpdatedAt}`}
                        </div>
                      </>
                    )}
                  </div>
                )}
                {bestPromotion && savingDisplay && (
                  <div
                    data-testid={`deal-promo-badge-${deal.id}`}
                    className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] text-sky-950 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold text-sky-900">
                      <span className="inline-flex items-center gap-1 truncate">
                        <Tag className="w-3 h-3 text-sky-700 shrink-0" />
                        <span className="truncate">
                          {bestPromotion.provider}
                          {bestPromotion.code ? ` · ${bestPromotion.code}` : ""}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums font-bold text-sky-800">
                        -{savingDisplay.vndFormatted}
                        {savingDisplay.referenceText && (
                          <span className="ml-1 font-normal text-[10px] text-sky-800">
                            ({savingDisplay.referenceText})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-sky-800">
                      <span>
                        {`${dp.promoValidUntilPrefix} ${new Date(bestPromotion.validUntil).toLocaleDateString(activeLocale === "en" ? "en-US" : "vi-VN")}`}
                      </span>
                      <span>
                        ·{" "}
                        {minFareDisplay
                          ? `${dp.promoMinFarePrefix} ${minFareDisplay.vndFormatted}${minFareDisplay.referenceText ? ` (${minFareDisplay.referenceText})` : ""}`
                          : dp.promoNoMinFare}
                      </span>
                      {matchedPromotions.length > 1 && (
                        <span>{`· +${matchedPromotions.length - 1} ${dp.promoMoreSuffix}`}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-6">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[var(--color-hairline)] bg-white text-[var(--color-ink)] disabled:opacity-40 hover:bg-[var(--color-surface-soft)] transition-colors"
              aria-label={dp.prevPageAriaLabel}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-semibold tabular-nums text-[var(--color-ink)] px-3">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[var(--color-hairline)] bg-white text-[var(--color-ink)] disabled:opacity-40 hover:bg-[var(--color-surface-soft)] transition-colors"
              aria-label={dp.nextPageAriaLabel}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {preferredCurrency !== "VND" && (
          <p
            data-testid="deals-currency-disclaimer"
            className="text-[11px] text-[var(--color-muted)] leading-relaxed"
          >
            {REFERENCE_RATE_DISCLAIMER}
          </p>
        )}
      </div>

      <WatchModal
        isOpen={watchOpen || Boolean(selectedWatchDeal)}
        onClose={() => {
          setWatchOpen(false);
          setSelectedWatchDeal(null);
        }}
        opportunity={
          selectedWatchDeal
            ? {
                id: selectedWatchDeal.id,
                originCode: selectedWatchDeal.fromCode,
                destinationCode: selectedWatchDeal.toCode,
                price: selectedWatchDeal.price,
                departDate: selectedWatchDeal.departDate,
                returnDate: selectedWatchDeal.returnDate,
                stops: selectedWatchDeal.stops,
              }
            : undefined
        }
        sourceContext="deals_ledger"
      />
    </main>
  );
}
