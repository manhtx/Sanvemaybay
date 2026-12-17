import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router";
import { AlertTriangle, Bell, Clock, Filter, LoaderCircle, Luggage, Search, ShieldAlert } from "lucide-react";
import { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { GLOBAL_HUBS } from "../domain/globalHubs";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  checkDirectFlightSearchAvailability,
  getDeals,
  getTrackedRoutes,
  searchDealsWithStatus,
  SearchStatus,
} from "../data/api";
import {
  buildSelfTransferItineraries,
  dealsToRouteOptions,
  type SelfTransferRiskLevel,
} from "../domain/searchSelfTransfer";
import { buildSearchBaggageView } from "../domain/searchBaggageView";
import { formatOriginLabel, mergeOriginOptions, OriginOption } from "../data/origins";
import {
  getPreferredCurrency,
  getUserPreferences,
  loadRemoteUserPreferences,
  saveRemoteUserPreferences,
  saveUserPreferences,
} from "../lib/preferences";
import { DealCard } from "../components/DealCard";
import { WatchModal } from "../components/WatchModal";
import { trackProductEvent } from "../lib/analytics";
import {
  LOCALE_CHANGE_EVENT,
  getDictionary,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";

export const destinationEntities = [
  { code: "", label: "Tất cả điểm đến" },
  { code: "BKK_METRO", label: "Bangkok - Tất cả sân bay (BKK, DMK)" },
  { code: "BKK", label: "Bangkok - Suvarnabhumi (BKK)" },
  { code: "DMK", label: "Bangkok - Don Mueang (DMK)" },
  { code: "SIN", label: "Singapore - Changi (SIN)" },
  { code: "KUL", label: "Kuala Lumpur (KUL)" },
  { code: "TYO_METRO", label: "Tokyo - Tất cả sân bay (NRT, HND)" },
  { code: "NRT", label: "Tokyo - Narita (NRT)" },
  { code: "HND", label: "Tokyo - Haneda (HND)" },
  { code: "ICN", label: "Seoul - Incheon (ICN)" },
  { code: "TPE", label: "Đài Bắc - Taoyuan (TPE)" },
  { code: "HKG", label: "Hồng Kông (HKG)" },
  { code: "DAD", label: "Đà Nẵng (DAD)" },
  { code: "CXR", label: "Nha Trang - Cam Ranh (CXR)" },
  { code: "PQC", label: "Phú Quốc (PQC)" },
  ...GLOBAL_HUBS.map((hub) => ({
    code: hub.code,
    label: `${hub.name} - ${hub.country} (${hub.code})`,
  })),
];

export interface SearchPageProps {
  locale?: Locale;
  initialDeals?: Deal[];
  initialObservedPool?: Deal[];
  initialBudget?: number;
  initialInclude20kgBaggage?: boolean;
}

export function SearchPage({
  locale: controlledLocale,
  initialDeals,
  initialObservedPool,
  initialBudget,
  initialInclude20kgBaggage = false,
}: SearchPageProps = {}) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const dict = getDictionary(activeLocale);
  const sp = dict.searchPage;

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);
  const [searchParams] = useSearchParams();
  const urlFrom = searchParams.get("from");
  const rawUrlDest = searchParams.get("destination");
  const urlDest = rawUrlDest === "BKK_ALL" ? "BKK_METRO" : rawUrlDest === "TYO_ALL" ? "TYO_METRO" : rawUrlDest;
  const urlDepart = searchParams.get("departDate") || searchParams.get("departureFrom");
  const urlReturn = searchParams.get("returnDate") || searchParams.get("departureTo");

  const [departureCities, setDepartureCities] = useState<OriginOption[]>(() => mergeOriginOptions());
  const [preferredCurrency, setPreferredCurrency] = useState(() =>
    getPreferredCurrency(getUserPreferences()),
  );
  const [budget, setBudget] = useState(() => initialBudget ?? (getUserPreferences().budget || 10000000));
  const [fromCity, setFromCity] = useState(() => urlFrom || getUserPreferences().homeAirport || "HAN");
  const [destination, setDestination] = useState(() => urlDest || "");
  const [maxStops, setMaxStops] = useState(() => getUserPreferences().maxStops ?? 1);
  const [maxFlightTimeMinutes, setMaxFlightTimeMinutes] = useState(() => getUserPreferences().maxFlightTimeMinutes);
  const [departureFrom, setDepartureFrom] = useState(() => urlDepart || getUserPreferences().departureFrom || "");
  const [departureTo, setDepartureTo] = useState(() => urlReturn || getUserPreferences().departureTo || "");
  const [results, setResults] = useState<Deal[]>(() => initialDeals ?? []);
  const [observedPool, setObservedPool] = useState<Deal[]>(() => initialObservedPool ?? []);
  const [include20kgBaggage, setInclude20kgBaggage] = useState<boolean>(initialInclude20kgBaggage);
  const [confirmedSelfTransferIds, setConfirmedSelfTransferIds] = useState<Record<string, boolean>>({});
  const [searchStatus, setSearchStatus] = useState<SearchStatus>("healthy");
  const [directSearchAvailable, setDirectSearchAvailable] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [selectedWatchDeal, setSelectedWatchDeal] = useState<Deal | null>(null);

  useEffect(() => {
    let cancelled = false;
    void checkDirectFlightSearchAvailability().then((available) => {
      setDirectSearchAvailable(available);
    });
    void getDeals()
      .then((pool) => {
        setObservedPool(pool);
      })
      .catch(() => {
        setObservedPool([]);
      });
    getTrackedRoutes()
      .then((routes) => {
        if (!cancelled) {
          setDepartureCities(mergeOriginOptions(routes));
        }
      })
      .catch(() => {
        // Keep default origin hubs when tracked routes fail to load
      });
    loadRemoteUserPreferences().then((remote) => {
      if (!remote) return;
      if (remote.preferredCurrency) setPreferredCurrency(getPreferredCurrency(remote));
      if (remote.budget) setBudget(remote.budget);
      if (!urlFrom && remote.homeAirport) setFromCity(remote.homeAirport);
      if (remote.maxStops != null) setMaxStops(remote.maxStops);
      if (remote.maxFlightTimeMinutes != null) setMaxFlightTimeMinutes(remote.maxFlightTimeMinutes);
      if (!urlDepart && remote.departureFrom) setDepartureFrom(remote.departureFrom);
      if (!urlReturn && remote.departureTo) setDepartureTo(remote.departureTo);
      saveUserPreferences(remote);
    });
    return () => {
      cancelled = true;
    };
  }, [urlFrom, urlDepart, urlReturn]);

  useEffect(() => {
    if (urlFrom) setFromCity(urlFrom);
    if (urlDest) setDestination(urlDest);
    if (urlDepart) setDepartureFrom(urlDepart);
    if (urlReturn) setDepartureTo(urlReturn);
  }, [urlFrom, urlDest, urlDepart, urlReturn]);

  const runSearch = useCallback(
    async (isManual = false) => {
      if (isManual) setIsScanning(true);
      const routeTag = destination ? `${fromCity}-${destination}` : fromCity;
      void trackProductEvent({
        eventType: "search",
        entityId: routeTag,
        metadata: {
          route: routeTag,
          source: isManual ? "search_manual" : "search_filter",
        },
      });
      try {
        const outcome = await searchDealsWithStatus({
          budget,
          from: fromCity,
          destination: destination || undefined,
          maxStops,
          departureFrom: departureFrom || undefined,
          departureTo: departureTo || undefined,
          maxFlightTimeMinutes,
        });
        setResults(outcome.deals);
        setSearchStatus(outcome.status);
        setDirectSearchAvailable(outcome.directSearchAvailable);
      } catch {
        setResults([]);
        setSearchStatus("provider_unavailable");
      } finally {
        setIsScanning(false);
      }
    },
    [budget, fromCity, destination, maxStops, departureFrom, departureTo, maxFlightTimeMinutes],
  );

  useEffect(() => {
    void runSearch();
  }, [runSearch]);

  const localizedDestinationEntities = useMemo(
    () =>
      destinationEntities.map((entity) => {
        if (entity.code === "") return { ...entity, label: sp.allDestinations };
        if (entity.code === "BKK_METRO") return { ...entity, label: sp.bkkMetroLabel };
        if (entity.code === "TYO_METRO") return { ...entity, label: sp.tyoMetroLabel };
        return entity;
      }),
    [sp.allDestinations, sp.bkkMetroLabel, sp.tyoMetroLabel],
  );

  const destinationDisplay = useMemo(() => {
    if (!destination) return sp.allDestinations;
    const found = localizedDestinationEntities.find((e) => e.code === destination);
    return found ? found.label : destination;
  }, [destination, localizedDestinationEntities, sp.allDestinations]);

  const searchEntries = useMemo(
    () =>
      buildSearchBaggageView(results, {
        include20kgBaggage,
        sortByEffectiveTotal: include20kgBaggage,
      }),
    [results, include20kgBaggage],
  );

  const selfTransferItineraries = useMemo(() => {
    if (maxStops === 0) return [];
    const seenIds = new Set<string>();
    const combinedDeals: Deal[] = [];
    for (const deal of [...results, ...observedPool]) {
      if (!seenIds.has(deal.id)) {
        seenIds.add(deal.id);
        combinedDeals.push(deal);
      }
    }
    const normalizedDest = destination.trim().toUpperCase();
    const destinationCode = /^[A-Z]{3}$/.test(normalizedDest) ? normalizedDest : undefined;
    return buildSelfTransferItineraries(dealsToRouteOptions(combinedDeals), {
      origin: fromCity,
      destination: destinationCode,
      maxBudget: budget,
      minimumBufferMinutes: 120,
    });
  }, [results, observedPool, fromCity, destination, budget, maxStops]);

  const riskBadgeStyle = (risk: SelfTransferRiskLevel): { label: string; className: string } => {
    switch (risk) {
      case "low":
        return {
          label: sp.riskLevels.low,
          className: "bg-emerald-50 text-emerald-800 border-emerald-300",
        };
      case "medium":
        return {
          label: sp.riskLevels.medium,
          className: "bg-amber-50 text-amber-900 border-amber-300",
        };
      case "high":
        return {
          label: sp.riskLevels.high,
          className: "bg-red-50 text-red-900 border-red-300",
        };
    }
  };

  const formatDurationLabel = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  return (
    <main className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] pt-8 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Page Title — Phase 3.7: Truthfully reflects observed-data filter mode when flight-search returns 503 */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--color-surface-soft)] border border-[var(--color-hairline)] text-[11px] font-semibold text-[var(--color-muted)] mb-2">
              <Filter className="w-3 h-3 text-[var(--color-primary)]" />
              <span>
                {directSearchAvailable ? sp.badgeLiveAndHistory : sp.badgeObservedOnly}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-ink)]">
              {sp.title}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-muted)] mt-1 max-w-2xl">
              {sp.subtitlePrefix}
              {destinationDisplay}
              {sp.subtitleSuffix}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedWatchDeal(null);
              setWatchOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[var(--color-primary)] text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-surface-soft)] transition-colors"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{sp.createAlert}</span>
          </button>
        </div>

        {/* Observed Data Filter Bar */}
        <section className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-white p-4 sm:p-5 shadow-xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label htmlFor="search-from" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                {sp.originLabel}
              </label>
              <select
                id="search-from"
                value={fromCity}
                onChange={(e) => {
                  const val = e.target.value;
                  setFromCity(val);
                  saveUserPreferences({ homeAirport: val });
                  void saveRemoteUserPreferences({ ...getUserPreferences(), homeAirport: val });
                }}
                className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 min-h-[40px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none"
              >
                {departureCities.map((city) => (
                  <option key={city.code} value={city.code}>
                    {formatOriginLabel(city)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="search-destination" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                {sp.destinationLabel}
              </label>
              <input
                id="search-destination"
                aria-label={sp.destinationLabel}
                list="search-destination-options"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={sp.destinationPlaceholder}
                className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 min-h-[40px] text-xs text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-primary)] focus:outline-none"
              />
              <datalist id="search-destination-options" data-testid="search-destination-options">
                {localizedDestinationEntities
                  .filter((entity) => entity.code.length > 0)
                  .map((entity) => (
                    <option key={entity.code} value={entity.code}>
                      {entity.label}
                    </option>
                  ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="search-depart-from" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                {sp.departRangeLabel}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  id="search-depart-from"
                  aria-label={sp.departFromAriaLabel}
                  type="date"
                  value={departureFrom}
                  max={departureTo || undefined}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDepartureFrom(val);
                    saveUserPreferences({ departureFrom: val || undefined });
                    void saveRemoteUserPreferences({ ...getUserPreferences(), departureFrom: val || undefined });
                  }}
                  className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-2 py-2 min-h-[40px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none"
                />
                <input
                  id="search-depart-to"
                  aria-label={sp.departToAriaLabel}
                  type="date"
                  value={departureTo}
                  min={departureFrom || undefined}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDepartureTo(val);
                    saveUserPreferences({ departureTo: val || undefined });
                    void saveRemoteUserPreferences({ ...getUserPreferences(), departureTo: val || undefined });
                  }}
                  className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-2 py-2 min-h-[40px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label htmlFor="search-budget-select" className="text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">
                  {sp.budgetLabel}
                </label>
                <span className="tabular-nums text-xs font-bold text-emerald-800">
                  {formatCurrencyDisplay(budget, preferredCurrency).vndFormatted}
                  {formatCurrencyDisplay(budget, preferredCurrency).referenceText && (
                    <span className="ml-1 font-normal text-[11px] text-[var(--color-muted)]">
                      ({formatCurrencyDisplay(budget, preferredCurrency).referenceText})
                    </span>
                  )}
                </span>
              </div>
              <select
                id="search-budget-select"
                value={budget}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setBudget(val);
                  saveUserPreferences({ budget: val });
                  void saveRemoteUserPreferences({ ...getUserPreferences(), budget: val });
                }}
                className="w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 min-h-[40px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)] focus:outline-none"
              >
                {[3000000, 5000000, 7000000, 10000000, 15000000, 20000000, 30000000].map((val) => {
                  const optDisplay = formatCurrencyDisplay(val, preferredCurrency);
                  return (
                    <option key={val} value={val}>
                      {optDisplay.vndFormatted}
                      {optDisplay.referenceText ? ` (${optDisplay.referenceText})` : ""}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--color-hairline-soft)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label htmlFor="search-stops" className="text-xs text-[var(--color-muted)] font-medium">
                  {sp.stopsLabel}
                </label>
                <select
                  id="search-stops"
                  aria-label={sp.stopsLabel}
                  value={maxStops}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setMaxStops(val);
                    saveUserPreferences({ maxStops: val });
                    void saveRemoteUserPreferences({ ...getUserPreferences(), maxStops: val });
                  }}
                  className="rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 py-1.5 min-h-[36px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)]"
                >
                  <option value={0}>{sp.stopsOptions.direct}</option>
                  <option value={1}>{sp.stopsOptions.oneStop}</option>
                  <option value={2}>{sp.stopsOptions.twoPlusStops}</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="search-duration" className="text-xs text-[var(--color-muted)] font-medium">
                  {sp.durationLabel}
                </label>
                <select
                  id="search-duration"
                  aria-label={sp.durationLabel}
                  value={maxFlightTimeMinutes ?? ""}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : undefined;
                    setMaxFlightTimeMinutes(val);
                    saveUserPreferences({ maxFlightTimeMinutes: val });
                    void saveRemoteUserPreferences({ ...getUserPreferences(), maxFlightTimeMinutes: val });
                  }}
                  className="rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 py-1.5 min-h-[36px] text-xs text-[var(--color-ink)] focus:border-[var(--color-primary)]"
                >
                  <option value="">{sp.durationOptions.unlimited}</option>
                  <option value={180}>{sp.durationOptions.hours3}</option>
                  <option value={300}>{sp.durationOptions.hours5}</option>
                  <option value={480}>{sp.durationOptions.hours8}</option>
                  <option value={720}>{sp.durationOptions.hours12}</option>
                </select>
              </div>
            </div>

            {/* Phase 3.7: Live direct search button is ONLY rendered when flight-search provider is live (not 503) */}
            {directSearchAvailable && (
              <button
                type="button"
                data-testid="direct-live-search-button"
                onClick={() => void runSearch(true)}
                disabled={isScanning}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] disabled:opacity-50 text-white font-semibold text-xs transition-colors shadow-xs"
              >
                {isScanning ? (
                  <LoaderCircle className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                <span>{isScanning ? sp.scanningButton : sp.directSearchButton}</span>
              </button>
            )}
          </div>
        </section>

        {/* 20kg Checked-Baggage True-Cost Toggle & Conditional Tariff Disclosure */}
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
            <span>{include20kgBaggage ? sp.baggageToggleActive : sp.baggageToggleLabel}</span>
          </button>
          {include20kgBaggage && (
            <p
              data-testid="baggage-tariff-note"
              className="text-[11px] text-[var(--color-muted)] leading-relaxed"
            >
              {sp.baggageTariffNote}
            </p>
          )}
        </div>

        {/* Results Header / Counter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-[var(--color-ink)]">
            <span>{results.length} {sp.resultsCountSuffix}</span>
            <span className="text-xs text-[var(--color-muted)] font-normal ml-2">
              ({sp.summaryOriginPrefix} {fromCity} {destination ? `→ ${destination}` : ""} · {sp.summaryBudgetPrefix}{" "}
              {formatCurrencyDisplay(budget, preferredCurrency).vndFormatted}
              {formatCurrencyDisplay(budget, preferredCurrency).referenceText
                ? ` (${formatCurrencyDisplay(budget, preferredCurrency).referenceText})`
                : ""}
              )
            </span>
          </div>

          {searchStatus === "provider_unavailable" && (
            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-300 px-3 py-1.5 rounded-lg">
              {sp.providerUnavailableNotice}
            </div>
          )}
        </div>

        {/* Results Grid — Unified DealCard */}
        {results.length === 0 ? (
          <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-12 text-center space-y-3">
            <p className="text-[var(--color-ink)] font-bold text-sm">
              {sp.emptyTitle}
            </p>
            <p className="text-[var(--color-muted)] text-xs max-w-md mx-auto leading-relaxed">
              {sp.emptyBody}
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
                <span>{sp.emptyCtaPrefix} {fromCity} {destination ? `→ ${destination}` : ""}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {searchEntries.map(({ deal, baggage20kg }) => {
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
                    onWatch={(d) => {
                      setSelectedWatchDeal(d);
                      setWatchOpen(true);
                    }}
                  />
                  {baggage20kg && (
                    <div
                      data-testid={`search-baggage-badge-${deal.id}`}
                      className={`rounded-xl border px-3 py-2 text-[11px] space-y-1 ${
                        baggage20kg.feeVnd === null
                          ? "border-amber-200 bg-amber-50 text-amber-950"
                          : "border-emerald-200 bg-emerald-50 text-emerald-950"
                      }`}
                    >
                      {baggage20kg.feeVnd === null ? (
                        <div className="font-semibold text-amber-900">
                          {sp.baggageUnknownLabel}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2 font-semibold text-emerald-900">
                            <span>
                              {baggage20kg.feeVnd === 0 && baggage20kg.hasKnownTariff
                                ? sp.baggageIncludedLabel
                                : baggageFeeDisplay
                                  ? `${baggage20kg.hasKnownTariff ? sp.baggageFeePrefix : sp.baggageEstimatedPrefix} +${baggageFeeDisplay.vndFormatted}`
                                  : sp.baggageIncludedLabel}
                            </span>
                            {baggageTotalDisplay && (
                              <span className="shrink-0 tabular-nums font-bold">
                                {`${sp.baggageTotalPrefix} ${baggageTotalDisplay.vndFormatted}`}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-emerald-800">
                            {`${sp.baggageSourcePrefix} ${baggage20kg.tariffSourceName} · ${sp.baggageUpdatedPrefix} ${baggage20kg.tariffUpdatedAt}`}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Self-Transfer Route Combinations (>= 120-minute buffer with explicit risk disclosures) */}
        {selfTransferItineraries.length > 0 && (
          <section
            data-testid="self-transfer-section"
            className="rounded-[var(--radius-md)] border border-amber-300 bg-amber-50/40 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 uppercase tracking-wider">
                  <ShieldAlert className="w-4 h-4 text-amber-700" />
                  <span>{sp.selfTransferTitle}</span>
                </div>
                <p className="text-xs text-[var(--color-muted)] mt-1">
                  {sp.selfTransferSubtitle}
                </p>
              </div>
              <span className="text-xs font-semibold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-full">
                {selfTransferItineraries.length} {sp.selfTransferCountSuffix}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {selfTransferItineraries.map((item) => {
                const badge = riskBadgeStyle(item.riskLevel);
                const isConfirmed = Boolean(confirmedSelfTransferIds[item.id]);
                const totalCostDisplay = formatCurrencyDisplay(item.totalCost, preferredCurrency);
                return (
                  <article
                    key={item.id}
                    data-testid="self-transfer-card"
                    className="rounded-xl border border-[var(--color-hairline)] bg-white p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[var(--color-ink)]">
                          {item.origin} → {item.hub} → {item.destination}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[var(--color-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{sp.connectionPrefix} {item.connectionMinutes} {sp.minutesSuffix}</span>
                          </span>
                          <span>·</span>
                          <span>{sp.totalDurationPrefix} {formatDurationLabel(item.totalDurationMinutes)}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="tabular-nums text-base font-bold text-[var(--color-ink)]">
                          {totalCostDisplay.vndFormatted}
                        </div>
                        {totalCostDisplay.referenceText && (
                          <div className="tabular-nums text-[11px] text-[var(--color-muted)]">
                            {totalCostDisplay.referenceText}
                          </div>
                        )}
                        <span
                          data-testid="self-transfer-risk-badge"
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold mt-1 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <span
                        data-testid="separate-ticket-warning"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-300 text-[11px] font-semibold text-amber-900"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{sp.separateTicketPrefix} {item.separateTicketWarning}</span>
                      </span>

                      {item.airportChange && (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-red-50 border border-red-300 text-[11px] font-semibold text-red-900">
                          {sp.airportChangeBadge}
                        </span>
                      )}

                      {item.requiresVisaTransit && (
                        <span
                          data-testid="visa-transit-warning"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-50 border border-red-300 text-[11px] font-semibold text-red-900"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          <span>{sp.visaTransitBadge}</span>
                        </span>
                      )}
                    </div>

                    {item.riskReasons.length > 0 && (
                      <ul className="list-disc list-inside text-xs text-[var(--color-muted)] space-y-0.5">
                        {item.riskReasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    )}

                    {item.requiresUserConfirmation && (
                      <div
                        data-testid="risk-confirmation-gate"
                        className="pt-2 border-t border-[var(--color-hairline-soft)]"
                      >
                        <label className="inline-flex items-start gap-2 text-xs text-[var(--color-ink)] cursor-pointer">
                          <input
                            type="checkbox"
                            data-testid="confirm-self-transfer-checkbox"
                            checked={isConfirmed}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setConfirmedSelfTransferIds((prev) => ({
                                ...prev,
                                [item.id]: checked,
                              }));
                            }}
                            className="mt-0.5 rounded border-[var(--color-hairline)]"
                          />
                          <span>
                            {sp.confirmationCheckboxLabel}
                          </span>
                        </label>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {preferredCurrency !== "VND" && (
          <p
            data-testid="search-currency-disclaimer"
            className="text-[11px] text-[var(--color-muted)] leading-relaxed"
          >
            {REFERENCE_RATE_DISCLAIMER}
          </p>
        )}
      </div>

      <WatchModal
        isOpen={watchOpen}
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
        initialOrigin={fromCity}
        initialDestination={destination || "BKK"}
        sourceContext="search"
      />
    </main>
  );
}
