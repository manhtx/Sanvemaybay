import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  Calendar,
  Clock,
  Compass,
  Luggage,
  Plane,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { getDeals, getObservedFares } from "../data/api";
import { Deal } from "../data/deals";
import { formatOriginLabel } from "../data/origins";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
  type LocaleDictionary,
} from "../domain/i18n";
import {
  buildTravelCalendar,
  buildTravelCalendarSearchParams,
  ConfidenceTier,
  parseTravelCalendarSearchParams,
  type TravelCalendarFilterState,
} from "../domain/travelCalendar";
import { trackProductEvent } from "../lib/analytics";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";

export interface TravelCalendarPageProps {
  locale?: Locale;
  initialFares?: Deal[];
  initialLoading?: boolean;
}

type TravelCalendarDict = LocaleDictionary["travelCalendar"];

function useLocale(controlledLocale?: Locale): Locale {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      setInternalLocale(normalizeLocale(detail?.locale ?? readStoredLocale()));
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);
  return controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
}

function getBudgetOptions(dict: TravelCalendarDict) {
  return [
    { value: 0, label: dict.budgetOptions.unlimited },
    { value: 2_000_000, label: dict.budgetOptions.under2m },
    { value: 3_500_000, label: dict.budgetOptions.under3_5m },
    { value: 5_000_000, label: dict.budgetOptions.under5m },
    { value: 10_000_000, label: dict.budgetOptions.under10m },
  ];
}

function getConfidenceBadge(
  tier: ConfidenceTier,
  dict: TravelCalendarDict,
): { label: string; className: string } {
  switch (tier) {
    case "high":
      return {
        label: dict.confidenceHigh,
        className: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "medium":
      return {
        label: dict.confidenceMedium,
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "low":
      return {
        label: dict.confidenceLow,
        className: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

function formatFreshness(hours: number | null, dict: TravelCalendarDict): string {
  if (hours === null) return dict.freshnessUnknown;
  if (hours < 1) return dict.freshnessUnderOneHour;
  return `${dict.freshnessHoursPrefix} ${Math.round(hours)}${dict.freshnessHoursSuffix}`;
}

function formatMonthLabel(
  monthKey: string,
  monthLabelVi: string,
  locale: Locale,
  monthNames: string[],
): string {
  if (locale === "vi") {
    return monthLabelVi;
  }
  const [yearStr, monthStr] = monthKey.split("-");
  const monthIdx = Number(monthStr) - 1;
  const monthName = monthNames[monthIdx] ?? monthStr;
  return `${monthName} ${yearStr}`;
}

function getHolidayCopy(
  holidayId: string,
  fallbackName: string,
  fallbackDescription: string,
  locale: Locale,
  dict: TravelCalendarDict,
): { name: string; description: string } {
  if (locale === "vi") {
    return { name: fallbackName, description: fallbackDescription };
  }
  return dict.holidayLabels[holidayId] ?? { name: fallbackName, description: fallbackDescription };
}

export function TravelCalendarPage({
  locale: controlledLocale,
  initialFares,
  initialLoading,
}: TravelCalendarPageProps = {}) {
  const locale = useLocale(controlledLocale);
  const dict = getDictionary(locale).travelCalendar;
  const budgetOptions = useMemo(() => getBudgetOptions(dict), [dict]);
  const [fares, setFares] = useState<Deal[]>(() => initialFares ?? []);
  const [loading, setLoading] = useState<boolean>(() =>
    initialLoading ?? (initialFares ? false : true),
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [originCode, setOriginCode] = useState(
    () => parseTravelCalendarSearchParams(searchParams).originCode,
  );
  const [maxBudget, setMaxBudget] = useState<number>(
    () => parseTravelCalendarSearchParams(searchParams).maxBudget,
  );
  const [include20kg, setInclude20kg] = useState<boolean>(
    () => parseTravelCalendarSearchParams(searchParams).include20kg,
  );
  const [onlyConfident, setOnlyConfident] = useState<boolean>(
    () => parseTravelCalendarSearchParams(searchParams).onlyConfident,
  );
  const preferredCurrency = getPreferredCurrency(getUserPreferences());

  const searchParamsKey = searchParams.toString();
  useEffect(() => {
    const parsed = parseTravelCalendarSearchParams(new URLSearchParams(searchParamsKey));
    setOriginCode(parsed.originCode);
    setMaxBudget(parsed.maxBudget);
    setInclude20kg(parsed.include20kg);
    setOnlyConfident(parsed.onlyConfident);
  }, [searchParamsKey]);

  const updateFilters = (patch: Partial<TravelCalendarFilterState>) => {
    const nextFilters: TravelCalendarFilterState = {
      originCode: patch.originCode ?? originCode,
      maxBudget: patch.maxBudget ?? maxBudget,
      include20kg: patch.include20kg ?? include20kg,
      onlyConfident: patch.onlyConfident ?? onlyConfident,
    };
    setOriginCode(nextFilters.originCode);
    setMaxBudget(nextFilters.maxBudget);
    setInclude20kg(nextFilters.include20kg);
    setOnlyConfident(nextFilters.onlyConfident);
    setSearchParams(buildTravelCalendarSearchParams(nextFilters, searchParams), {
      replace: true,
    });
  };

  useEffect(() => {
    if (initialFares) {
      return;
    }
    let cancelled = false;
    async function load() {
      setLoading(true);
      void trackProductEvent({
        eventType: "page_view",
        metadata: { page: "/calendar" },
      });
      const observed = await getObservedFares({ sort: "price_asc", pageSize: 100 });
      if (observed && observed.fares.length > 0) {
        if (!cancelled) {
          setFares(observed.fares);
          setLoading(false);
        }
        return;
      }
      const fallbackDeals = await getDeals();
      if (!cancelled) {
        setFares(fallbackDeals);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [initialFares]);

  const calendar = useMemo(
    () =>
      buildTravelCalendar(fares, {
        originCode,
        maxBudgetVnd: maxBudget > 0 ? maxBudget : null,
        include20kgBaggage: include20kg,
        minConfidence: onlyConfident ? 50 : 0,
      }),
    [fares, originCode, maxBudget, include20kg, onlyConfident],
  );

  const originOptions = useMemo(() => {
    if (
      originCode !== "ALL" &&
      !calendar.origins.some((origin) => origin.code === originCode)
    ) {
      return [...calendar.origins, { code: originCode, name: originCode }];
    }
    return calendar.origins;
  }, [calendar.origins, originCode]);

  return (
    <main className="min-h-screen bg-[var(--canvas-bg)] text-[var(--color-ink)] pt-24 pb-20 px-4 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto space-y-8">
        {/* Hero */}
        <section className="rounded-2xl border border-[var(--color-hairline)] bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/60 p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-700 text-white text-xs font-bold">
            <Calendar className="w-3.5 h-3.5" />
            <span>{dict.heroBadge}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
            {dict.title}
          </h1>
          <p className="text-sm text-[var(--color-body)] max-w-3xl leading-relaxed">
            {dict.subtitle}
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--color-muted)] pt-1">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              {dict.freshnessRule}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-sky-700" />
              {dict.showingPrefix} {calendar.summary.includedFares} {dict.showingSuffix}
              {calendar.summary.staleExcludedCount > 0 &&
                ` · ${dict.staleFilteredPrefix} ${calendar.summary.staleExcludedCount} ${dict.staleFilteredSuffix}`}
            </span>
          </div>
          {preferredCurrency !== "VND" && (
            <p
              data-testid="travel-calendar-currency-disclaimer"
              className="text-xs text-[var(--color-muted)] leading-relaxed"
            >
              {REFERENCE_RATE_DISCLAIMER}
            </p>
          )}
        </section>

        {/* Filters */}
        <section
          aria-label={dict.filtersAriaLabel}
          className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-muted)] flex items-center gap-1.5">
                <Plane className="w-3.5 h-3.5" />
                {dict.originLabel}
              </span>
              <select
                aria-label={dict.originAriaLabel}
                value={originCode}
                onChange={(e) => updateFilters({ originCode: e.target.value })}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 text-sm font-medium text-[var(--color-ink)]"
              >
                <option value="ALL">{dict.allOriginsOption}</option>
                {originOptions.map((origin) => (
                  <option key={origin.code} value={origin.code}>
                    {formatOriginLabel(origin)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-muted)] flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" />
                {dict.maxBudgetLabel}
              </span>
              <select
                aria-label={dict.maxBudgetAriaLabel}
                value={maxBudget}
                onChange={(e) => updateFilters({ maxBudget: Number(e.target.value) })}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 text-sm font-medium text-[var(--color-ink)]"
              >
                {budgetOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-hairline)] bg-stone-50/70 cursor-pointer self-end">
              <input
                type="checkbox"
                checked={include20kg}
                onChange={(e) => updateFilters({ include20kg: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span className="text-xs sm:text-sm font-medium text-[var(--color-ink)] inline-flex items-center gap-1.5">
                <Luggage className="w-4 h-4 text-[var(--color-muted)]" />
                {dict.include20kgLabel}
              </span>
            </label>

            <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-hairline)] bg-stone-50/70 cursor-pointer self-end">
              <input
                type="checkbox"
                checked={onlyConfident}
                onChange={(e) => updateFilters({ onlyConfident: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span className="text-xs sm:text-sm font-medium text-[var(--color-ink)] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                {dict.onlyConfidentLabel}
              </span>
            </label>
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-48 rounded-2xl border border-[var(--color-hairline)] bg-stone-50 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            {/* Best-value ranked windows */}
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                  <TrendingDown className="w-5 h-5 text-emerald-700" />
                  <span>{dict.bestWindowsTitle}</span>
                </h2>
              </div>

              {calendar.bestValueWindows.length === 0 ? (
                <div className="rounded-2xl border border-[var(--color-hairline)] bg-white p-8 text-center text-sm text-[var(--color-muted)]">
                  {dict.bestWindowsEmpty}
                </div>
              ) : (
                <div
                  data-testid="travel-calendar-best-windows"
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  {calendar.bestValueWindows.slice(0, 6).map((win) => {
                    const badge = getConfidenceBadge(win.confidenceTier, dict);
                    const winLabel =
                      locale === "vi"
                        ? win.labelVi
                        : win.kind === "holiday"
                          ? (dict.holidayLabels[win.key]?.name ?? win.labelVi)
                          : formatMonthLabel(win.key, win.labelVi, locale, dict.monthNames);
                    return (
                      <article
                        key={`${win.kind}-${win.key}`}
                        className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-900 text-white">
                              #{win.valueRank} · {win.kind === "holiday" ? dict.kindHoliday : dict.kindMonth}
                            </span>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}>
                              {badge.label}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[var(--color-ink)]">
                            {winLabel}
                          </h3>
                          <p className="text-xs text-[var(--color-muted)]">
                            {win.bestDeal.from} ({win.bestDeal.fromCode}) → {win.bestDeal.to} ({win.bestDeal.toCode}) · {win.fareCount} {dict.observationsUnit}
                          </p>
                        </div>

                        <div className="space-y-1">
                          {(() => {
                            const priceDisplay = formatCurrencyDisplay(win.lowestEffectivePrice, preferredCurrency);
                            return (
                              <>
                                <div className="text-2xl font-bold text-[var(--color-primary)] tabular-nums">
                                  {priceDisplay.vndFormatted}
                                </div>
                                {priceDisplay.referenceText && (
                                  <div className="text-xs text-[var(--color-muted)] tabular-nums">
                                    {priceDisplay.referenceText}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-muted)]">
                            <span>{dict.dealStrengthPrefix} {win.dealStrengthScore}/100</span>
                            <span>{formatFreshness(win.freshnessHours, dict)}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Link
                            to={`/route/${win.routePair}`}
                            className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--color-hairline)] text-xs font-semibold text-[var(--color-ink)] hover:bg-stone-50"
                          >
                            {dict.routeCalendarCtaPrefix} {win.routePair}
                          </Link>
                          <Link
                            to={`/deal/${win.bestDeal.id}`}
                            className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--color-primary)] text-white text-xs font-semibold hover:opacity-95"
                          >
                            {dict.viewDealDetailCta}
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Vietnamese Holiday Windows */}
            <section className="space-y-4">
              <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-rose-700" />
                <span>{dict.holidaysTitle}</span>
              </h2>
              <div
                data-testid="travel-calendar-holidays"
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                {calendar.holidayWindows.map((item) => {
                  const badge = getConfidenceBadge(item.confidenceTier, dict);
                  const holidayCopy = getHolidayCopy(
                    item.window.id,
                    item.window.nameVi,
                    item.window.descriptionVi,
                    locale,
                    dict,
                  );
                  return (
                    <article
                      key={item.window.id}
                      className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-bold text-[var(--color-ink)]">
                            {holidayCopy.name}
                          </h3>
                          <p className="text-xs text-[var(--color-muted)]">
                            {item.window.startDate} → {item.window.endDate} · {holidayCopy.description}
                          </p>
                        </div>
                        {item.hasObservedFares && (
                          <span className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}>
                            {badge.label}
                          </span>
                        )}
                      </div>

                      {item.hasObservedFares && item.bestDeal && item.lowestEffectivePrice !== null ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
                          <div>
                            {(() => {
                              const holidayDisplay = formatCurrencyDisplay(item.lowestEffectivePrice, preferredCurrency);
                              return (
                                <>
                                  <div className="text-lg font-bold text-[var(--color-primary)] tabular-nums">
                                    {dict.fromPricePrefix} {holidayDisplay.vndFormatted}
                                  </div>
                                  {holidayDisplay.referenceText && (
                                    <div className="text-[11px] text-[var(--color-muted)] tabular-nums">
                                      {holidayDisplay.referenceText}
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                            <div className="text-xs text-[var(--color-muted)]">
                              {item.bestDeal.fromCode} → {item.bestDeal.to} ({item.bestDeal.toCode}) · {item.fareCount} {dict.observedFaresUnit}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/route/${item.bestDeal.fromCode.toUpperCase()}-${item.bestDeal.toCode.toUpperCase()}`}
                              className="inline-flex items-center justify-center min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--color-hairline)] text-xs font-semibold hover:bg-stone-50"
                            >
                              {dict.viewRouteCta}
                            </Link>
                            <Link
                              to={`/deal/${item.bestDeal.id}`}
                              className="inline-flex items-center justify-center min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
                            >
                              {dict.detailsCta}
                            </Link>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-stone-100 text-xs text-[var(--color-muted)]">
                          {dict.holidayEmpty}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>

            {/* Monthly Calendar Groups */}
            <section className="space-y-4">
              <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                <Compass className="w-5 h-5 text-sky-700" />
                <span>{dict.monthsTitle}</span>
              </h2>
              {calendar.months.length === 0 ? (
                <div className="rounded-2xl border border-[var(--color-hairline)] bg-white p-8 text-center text-sm text-[var(--color-muted)]">
                  {dict.monthsEmpty}
                </div>
              ) : (
                <div
                  data-testid="travel-calendar-months"
                  className="space-y-4"
                >
                  {calendar.months.map((month) => {
                    const badge = getConfidenceBadge(month.confidenceTier, dict);
                    const monthHeading = formatMonthLabel(
                      month.monthKey,
                      month.monthLabelVi,
                      locale,
                      dict.monthNames,
                    );
                    return (
                      <article
                        key={month.monthKey}
                        className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          {(() => {
                            const medianDisplay = formatCurrencyDisplay(month.medianEffectivePrice, preferredCurrency);
                            const lowestDisplay = formatCurrencyDisplay(month.lowestEffectivePrice, preferredCurrency);
                            return (
                              <>
                                <div>
                                  <h3 className="text-lg font-bold text-[var(--color-ink)]">
                                    {monthHeading}
                                  </h3>
                                  <p className="text-xs text-[var(--color-muted)] tabular-nums">
                                    {month.fareCount} {dict.observationsUnit} · {month.destinationCount} {dict.destinationsUnit} · {dict.medianPrefix} {medianDisplay.vndFormatted}
                                    {medianDisplay.referenceText && ` (${medianDisplay.referenceText})`}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}>
                                    {badge.label} ({month.confidenceScore}/100)
                                  </span>
                                  <span className="text-right">
                                    <span className="block text-base font-bold text-[var(--color-primary)] tabular-nums">
                                      {dict.lowestPrefix} {lowestDisplay.vndFormatted}
                                    </span>
                                    {lowestDisplay.referenceText && (
                                      <span className="block text-[11px] text-[var(--color-muted)] tabular-nums">
                                        {lowestDisplay.referenceText}
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </>
                            );
                          })()}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {month.destinations.slice(0, 6).map((dest) => (
                            <div
                              key={dest.routePair}
                              className="rounded-xl border border-[var(--color-hairline)] bg-stone-50/60 p-3.5 flex flex-col justify-between gap-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-bold text-[var(--color-ink)]">
                                    {dest.flag} {dest.originCode} → {dest.destinationName} ({dest.destinationCode})
                                  </div>
                                  <div className="text-[11px] text-[var(--color-muted)]">
                                    {dest.hasDirectFlight ? dict.directFlight : dict.connectingFlight} · {dest.fareCount} {dict.samplesUnit}
                                  </div>
                                </div>
                                {(() => {
                                  const destDisplay = formatCurrencyDisplay(dest.lowestEffectivePrice, preferredCurrency);
                                  return (
                                    <div className="text-right tabular-nums">
                                      <div className="text-sm font-bold text-[var(--color-primary)]">
                                        {destDisplay.vndFormatted}
                                      </div>
                                      {destDisplay.referenceText && (
                                        <div className="text-[11px] text-[var(--color-muted)]">
                                          {destDisplay.referenceText}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>

                              <div className="flex items-center gap-2">
                                <Link
                                  to={`/route/${dest.routePair}`}
                                  className="text-xs font-semibold text-sky-700 hover:underline"
                                >
                                  {dict.calendar90dCta} ({dest.routePair})
                                </Link>
                                <span className="text-stone-300">·</span>
                                <Link
                                  to={`/deal/${dest.bestDeal.id}`}
                                  className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
                                >
                                  {dict.viewDealShortCta}
                                </Link>
                              </div>
                            </div>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
