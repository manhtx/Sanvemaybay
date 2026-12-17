import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation } from "react-router";
import { AlertTriangle, Bell, Calendar, Clock, ExternalLink, Filter, LoaderCircle, Luggage, Search, ShieldAlert, Tag } from "lucide-react";
import { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { GLOBAL_HUBS } from "../domain/globalHubs";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { type CalendarPriceTier } from "../domain/routeCalendar";
import { buildTripMatrix, type TripMatrixCombination } from "../domain/tripMatrix";
import {
  checkDirectFlightSearchAvailability,
  getDeals,
  getObservedFares,
  getTrackedRoutes,
  searchDealsWithStatus,
  SearchStatus,
} from "../data/api";
import {
  buildSelfTransferItineraries,
  dealsToRouteOptions,
  type SelfTransferRiskLevel,
} from "../domain/searchSelfTransfer";
import { buildSearchBaggageView, type SearchBaggageResultEntry } from "../domain/searchBaggageView";
import {
  getActivePromotions,
  isSourceCitedPromotion,
  PROMOTION_CATALOG,
  type SourceCitedPromotion,
} from "../domain/promotionCatalog";
import { matchPromotions, type Promotion } from "../domain/promotionMatching";
import {
  evaluateUserPromotion,
  parseUserPromotionDraft,
  validateUserPromotionInput,
  type UserPromotionDraft,
  type UserPromotionEvaluation,
  type UserPromotionInput,
  type UserPromotionKind,
} from "../domain/userPromotionInput";
import { formatOriginLabel, mergeOriginOptions, OriginOption } from "../data/origins";
import {
  getUserPreferences,
  loadRemoteUserPreferences,
  saveRemoteUserPreferences,
  saveUserPreferences,
  usePreferredCurrency,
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

export interface SourceCitedMatchedPromotion {
  promotion: SourceCitedPromotion;
  estimatedSaving: number;
}

export interface SearchDealPromotionEntry extends SearchBaggageResultEntry {
  matchedPromotions: SourceCitedMatchedPromotion[];
  bestPromotion: SourceCitedMatchedPromotion | null;
}

/**
 * Matches active, source-cited promotions for a single deal without mutating
 * Deal Score or any observed fare fields.
 */
export function matchSourceCitedPromotionsForDeal(
  deal: Deal,
  promotions: Promotion[] = PROMOTION_CATALOG,
  now: Date = new Date(),
): SourceCitedMatchedPromotion[] {
  return matchPromotions(deal, promotions, now).filter(
    (match): match is SourceCitedMatchedPromotion => isSourceCitedPromotion(match.promotion),
  );
}

/**
 * Attaches eligible source-cited promotions to already-ordered SearchPage entries
 * while keeping deal order, baggage total, and Deal Score strictly independent of promotions.
 */
export function enrichSearchEntriesWithPromotions(
  entries: readonly SearchBaggageResultEntry[],
  promotions: Promotion[] = PROMOTION_CATALOG,
  now: Date = new Date(),
): SearchDealPromotionEntry[] {
  return entries.map((entry) => {
    const matchedPromotions = matchSourceCitedPromotionsForDeal(entry.deal, promotions, now);
    return {
      ...entry,
      matchedPromotions,
      bestPromotion: matchedPromotions[0] ?? null,
    };
  });
}

export const DEFAULT_USER_PROMOTION_DRAFT: UserPromotionDraft = {
  label: "",
  kind: "fixed",
  amountText: "",
  maxDiscountText: "",
  minimumFareText: "",
};

export interface SearchDealWithUserPromotionEntry extends SearchDealPromotionEntry {
  userPromotion: UserPromotionEvaluation | null;
}

/**
 * Evaluates a user-entered bank-card or airline promo rule against already-ordered
 * SearchPage entries without mutating Deal Score, observed base fares, baggage totals,
 * or result ordering.
 */
export function enrichSearchEntriesWithUserPromotion(
  entries: readonly SearchDealPromotionEntry[],
  userPromotionInput: UserPromotionInput | null | undefined,
  now: Date = new Date(),
): SearchDealWithUserPromotionEntry[] {
  return entries.map((entry) => {
    if (!userPromotionInput) {
      return {
        ...entry,
        userPromotion: null,
      };
    }

    const baseTrueCostVnd =
      entry.baggage20kg && entry.baggage20kg.feeVnd !== null
        ? entry.baggage20kg.effectiveTotalVnd
        : entry.deal.realTotal;

    return {
      ...entry,
      userPromotion: evaluateUserPromotion(entry.deal, userPromotionInput, {
        now,
        baseTrueCostVnd,
      }),
    };
  });
}

function mergePagePromotions(
  feedPromotions?: readonly SourceCitedPromotion[] | null,
  now: Date = new Date(),
): SourceCitedPromotion[] {
  const activeCatalog = getActivePromotions(PROMOTION_CATALOG, now);
  if (!Array.isArray(feedPromotions) || feedPromotions.length === 0) {
    return activeCatalog;
  }
  const activeFeed = getActivePromotions(
    feedPromotions.filter(isSourceCitedPromotion),
    now,
  );
  if (activeFeed.length === 0) {
    return activeCatalog;
  }
  const seenIds = new Set<string>();
  const merged: SourceCitedPromotion[] = [];
  for (const promo of [...activeFeed, ...activeCatalog]) {
    if (!seenIds.has(promo.id)) {
      seenIds.add(promo.id);
      merged.push(promo);
    }
  }
  return merged;
}

export interface SearchPageProps {
  locale?: Locale;
  initialDeals?: Deal[];
  initialObservedPool?: Deal[];
  initialBudget?: number;
  initialInclude20kgBaggage?: boolean;
  initialUserPromotionDraft?: Partial<UserPromotionDraft>;
  promotions?: Promotion[];
  now?: Date;
}

export function SearchPage({
  locale: controlledLocale,
  initialDeals,
  initialObservedPool,
  initialBudget,
  initialInclude20kgBaggage = false,
  initialUserPromotionDraft,
  promotions,
  now,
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
  const location = useLocation();
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const urlFrom = searchParams.get("from");
  const rawUrlDest = searchParams.get("destination");
  const urlDest = rawUrlDest === "BKK_ALL" ? "BKK_METRO" : rawUrlDest === "TYO_ALL" ? "TYO_METRO" : rawUrlDest;
  const urlDepart = searchParams.get("departDate") || searchParams.get("departureFrom");
  const urlReturn = searchParams.get("returnDate") || searchParams.get("departureTo");

  const [departureCities, setDepartureCities] = useState<OriginOption[]>(() => mergeOriginOptions());
  const preferredCurrency = usePreferredCurrency();
  const [budget, setBudget] = useState(() => initialBudget ?? (getUserPreferences().budget || 10000000));
  const [fromCity, setFromCity] = useState(() => urlFrom || getUserPreferences().homeAirport || "HAN");
  const [destination, setDestination] = useState(() => urlDest || "");
  const [maxStops, setMaxStops] = useState(() => getUserPreferences().maxStops ?? 1);
  const [maxFlightTimeMinutes, setMaxFlightTimeMinutes] = useState(() => getUserPreferences().maxFlightTimeMinutes);
  const [departureFrom, setDepartureFrom] = useState(() => urlDepart || getUserPreferences().departureFrom || "");
  const [departureTo, setDepartureTo] = useState(() => urlReturn || getUserPreferences().departureTo || "");
  const [results, setResults] = useState<Deal[]>(() => initialDeals ?? []);
  const [observedPool, setObservedPool] = useState<Deal[]>(() => initialObservedPool ?? []);
  const [feedPromotions, setFeedPromotions] = useState<SourceCitedPromotion[]>(() =>
    mergePagePromotions(undefined, now),
  );
  const activePromotions = useMemo(
    () => promotions ?? mergePagePromotions(feedPromotions, now),
    [promotions, feedPromotions, now],
  );
  const [include20kgBaggage, setInclude20kgBaggage] = useState<boolean>(initialInclude20kgBaggage);
  const [userPromoDraft, setUserPromoDraft] = useState<UserPromotionDraft>(() => ({
    ...DEFAULT_USER_PROMOTION_DRAFT,
    ...initialUserPromotionDraft,
  }));
  const [confirmedSelfTransferIds, setConfirmedSelfTransferIds] = useState<Record<string, boolean>>({});
  const [selectedMatrixCombo, setSelectedMatrixCombo] = useState<TripMatrixCombination | null>(null);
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
        if (!cancelled) {
          setObservedPool(pool);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setObservedPool([]);
        }
      });
    void getObservedFares({ page: 1, pageSize: 1, sort: "score" })
      .then((page) => {
        if (!cancelled && Array.isArray(page?.promotions) && page.promotions.length > 0) {
          setFeedPromotions(mergePagePromotions(page.promotions));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFeedPromotions(mergePagePromotions(undefined));
        }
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

  const userPromotionInput = useMemo(
    () => parseUserPromotionDraft(userPromoDraft),
    [userPromoDraft],
  );

  const userPromotionValidation = useMemo(
    () => (userPromotionInput ? validateUserPromotionInput(userPromotionInput, now) : null),
    [userPromotionInput, now],
  );

  const hasUserPromoDraftValues = Boolean(
    userPromoDraft.label.trim() ||
      userPromoDraft.amountText.trim() ||
      userPromoDraft.maxDiscountText.trim() ||
      userPromoDraft.minimumFareText.trim(),
  );

  const searchEntries = useMemo(() => {
    const baggageEntries = buildSearchBaggageView(results, {
      include20kgBaggage,
      sortByEffectiveTotal: include20kgBaggage,
    });
    const catalogEntries = enrichSearchEntriesWithPromotions(baggageEntries, activePromotions, now);
    return enrichSearchEntriesWithUserPromotion(catalogEntries, userPromotionInput, now);
  }, [results, include20kgBaggage, activePromotions, now, userPromotionInput]);

  const hasAnyMatchedPromotion = useMemo(
    () => searchEntries.some((entry) => entry.bestPromotion !== null),
    [searchEntries],
  );

  const combinedObservedDeals = useMemo(() => {
    const seenIds = new Set<string>();
    const combined: Deal[] = [];
    for (const deal of [...results, ...observedPool]) {
      if (!seenIds.has(deal.id)) {
        seenIds.add(deal.id);
        combined.push(deal);
      }
    }
    return combined;
  }, [results, observedPool]);

  const normalizedDestinationCode = useMemo(() => {
    const normalized = destination.trim().toUpperCase();
    return /^[A-Z]{3}$/.test(normalized) ? normalized : "";
  }, [destination]);

  const selfTransferItineraries = useMemo(() => {
    if (maxStops === 0) return [];
    return buildSelfTransferItineraries(dealsToRouteOptions(combinedObservedDeals), {
      origin: fromCity,
      destination: normalizedDestinationCode || undefined,
      maxBudget: budget,
      minimumBufferMinutes: 120,
    });
  }, [combinedObservedDeals, fromCity, normalizedDestinationCode, budget, maxStops]);

  const tripMatrix = useMemo(
    () =>
      buildTripMatrix({
        origin: fromCity,
        destination: normalizedDestinationCode,
        outboundFares: combinedObservedDeals,
        returnFares: combinedObservedDeals,
        directOnly: maxStops === 0,
        startDate: departureFrom || undefined,
      }),
    [fromCity, normalizedDestinationCode, combinedObservedDeals, maxStops, departureFrom],
  );

  const activeMatrixCombo = useMemo(() => {
    if (!selectedMatrixCombo) return null;
    return tripMatrix.combinations.find((c) => c.id === selectedMatrixCombo.id) ?? null;
  }, [selectedMatrixCombo, tripMatrix.combinations]);

  const matrixTierClasses = (tier: CalendarPriceTier, selected: boolean): string => {
    const ring = selected ? "ring-2 ring-[var(--color-primary)] ring-offset-1" : "";
    switch (tier) {
      case "cheapest":
        return `bg-emerald-700 text-white border-emerald-800 hover:bg-emerald-800 ${ring}`;
      case "low":
        return `bg-emerald-50 text-emerald-950 border-emerald-300 hover:border-emerald-500 ${ring}`;
      case "typical":
        return `bg-sky-50 text-sky-950 border-sky-200 hover:border-sky-400 ${ring}`;
      case "high":
        return `bg-amber-50 text-amber-950 border-amber-300 hover:border-amber-500 ${ring}`;
      default:
        return "bg-stone-50 text-stone-400 border-stone-200/70";
    }
  };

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

        {/* User-Entered Bank Card / Airline Promo Calculator */}
        <section
          data-testid="user-promotion-panel"
          className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-white px-4 py-3 shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                {sp.userPromoTitle}
              </span>
              <span
                data-testid="user-promo-assumption-badge"
                className="inline-flex items-center rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-900"
              >
                {sp.userPromoAssumptionBadge}
              </span>
            </div>
            {hasUserPromoDraftValues && (
              <button
                type="button"
                data-testid="user-promo-clear-button"
                onClick={() => setUserPromoDraft(DEFAULT_USER_PROMOTION_DRAFT)}
                className="text-[11px] font-semibold text-[var(--color-muted)] hover:text-[var(--color-ink)] underline"
              >
                {sp.userPromoClearButton}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] text-[var(--color-muted)]">
              <span className="font-medium text-[var(--color-ink)]">{sp.userPromoLabelField}</span>
              <input
                type="text"
                data-testid="user-promo-label-input"
                value={userPromoDraft.label}
                onChange={(e) =>
                  setUserPromoDraft((prev) => ({ ...prev, label: e.target.value }))
                }
                placeholder={sp.userPromoLabelPlaceholder}
                className="rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 py-1.5 text-xs text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-[var(--color-muted)]">
              <span className="font-medium text-[var(--color-ink)]">{sp.userPromoKindField}</span>
              <select
                data-testid="user-promo-kind-select"
                value={userPromoDraft.kind}
                onChange={(e) =>
                  setUserPromoDraft((prev) => ({
                    ...prev,
                    kind: e.target.value as UserPromotionKind,
                  }))
                }
                className="rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 py-1.5 text-xs text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              >
                <option value="fixed">{sp.userPromoKindFixed}</option>
                <option value="percent">{sp.userPromoKindPercent}</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-[var(--color-muted)]">
              <span className="font-medium text-[var(--color-ink)]">{sp.userPromoAmountField}</span>
              <input
                type="number"
                inputMode="numeric"
                data-testid="user-promo-amount-input"
                value={userPromoDraft.amountText}
                onChange={(e) =>
                  setUserPromoDraft((prev) => ({ ...prev, amountText: e.target.value }))
                }
                placeholder={
                  userPromoDraft.kind === "percent"
                    ? sp.userPromoAmountPlaceholderPercent
                    : sp.userPromoAmountPlaceholderFixed
                }
                className="rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 py-1.5 text-xs text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-[var(--color-muted)]">
              <span className="font-medium text-[var(--color-ink)]">{sp.userPromoMaxField}</span>
              <input
                type="number"
                inputMode="numeric"
                data-testid="user-promo-max-input"
                value={userPromoDraft.maxDiscountText}
                onChange={(e) =>
                  setUserPromoDraft((prev) => ({ ...prev, maxDiscountText: e.target.value }))
                }
                placeholder={sp.userPromoAmountPlaceholderFixed}
                className="rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 py-1.5 text-xs text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] text-[var(--color-muted)]">
              <span className="font-medium text-[var(--color-ink)]">{sp.userPromoMinFareField}</span>
              <input
                type="number"
                inputMode="numeric"
                data-testid="user-promo-min-fare-input"
                value={userPromoDraft.minimumFareText}
                onChange={(e) =>
                  setUserPromoDraft((prev) => ({ ...prev, minimumFareText: e.target.value }))
                }
                placeholder={sp.userPromoAmountPlaceholderFixed}
                className="rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 py-1.5 text-xs text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
              />
            </label>
          </div>

          {userPromotionValidation && !userPromotionValidation.valid && (
            <div
              role="alert"
              data-testid="user-promo-error"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900"
            >
              <span className="font-semibold">{sp.userPromoInvalidPrefix} </span>
              <span>
                {activeLocale === "en"
                  ? sp.userPromoInvalidGeneric
                  : (userPromotionValidation.errors[0] ?? sp.userPromoInvalidGeneric)}
              </span>
            </div>
          )}

          {userPromotionInput && (
            <p
              data-testid="user-promo-disclosure"
              className="text-[11px] text-[var(--color-muted)] leading-relaxed"
            >
              {sp.userPromoDisclosure}
            </p>
          )}
        </section>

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
            {searchEntries.map(({ deal, baggage20kg, matchedPromotions, bestPromotion, userPromotion }) => {
              const baggageFeeDisplay =
                baggage20kg && baggage20kg.feeVnd !== null && baggage20kg.feeVnd > 0
                  ? formatCurrencyDisplay(baggage20kg.feeVnd, preferredCurrency)
                  : null;
              const baggageTotalDisplay =
                baggage20kg && baggage20kg.feeVnd !== null
                  ? formatCurrencyDisplay(baggage20kg.effectiveTotalVnd, preferredCurrency)
                  : null;
              const savingDisplay = bestPromotion
                ? formatCurrencyDisplay(bestPromotion.estimatedSaving, preferredCurrency)
                : null;
              const minFareDisplay =
                bestPromotion && bestPromotion.promotion.minimumFare > 0
                  ? formatCurrencyDisplay(bestPromotion.promotion.minimumFare, preferredCurrency)
                  : null;
              const userSavingDisplay =
                userPromotion && userPromotion.matched && userPromotion.estimatedSavingVnd > 0
                  ? formatCurrencyDisplay(userPromotion.estimatedSavingVnd, preferredCurrency)
                  : null;
              const userPostFareDisplay =
                userPromotion && userPromotion.matched
                  ? formatCurrencyDisplay(userPromotion.postPromotionFareVnd, preferredCurrency)
                  : null;
              const userAdjustedTotalDisplay =
                userPromotion && userPromotion.matched
                  ? formatCurrencyDisplay(userPromotion.adjustedTrueCostVnd, preferredCurrency)
                  : null;
              const userPromoProviderLabel =
                userPromoDraft.label.trim() || sp.userPromoDefaultProvider;

              return (
                <div key={deal.id} className="flex flex-col gap-2">
                  <DealCard
                    deal={deal}
                    locale={activeLocale}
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
                  {bestPromotion && savingDisplay && (
                    <div
                      data-testid={`search-deal-promo-badge-${deal.id}`}
                      className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] text-sky-950 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 font-semibold text-sky-900">
                        <span className="inline-flex items-center gap-1 truncate">
                          <Tag className="w-3 h-3 text-sky-700 shrink-0" />
                          <span className="truncate">
                            {bestPromotion.promotion.provider}
                            {bestPromotion.promotion.code ? ` · ${bestPromotion.promotion.code}` : ""}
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
                          {sp.promoValidUntilPrefix}{" "}
                          {new Date(bestPromotion.promotion.validUntil).toLocaleDateString(
                            activeLocale === "en" ? "en-US" : "vi-VN",
                          )}
                        </span>
                        <span>
                          ·{" "}
                          {minFareDisplay
                            ? `${sp.promoMinFarePrefix} ${minFareDisplay.vndFormatted}${minFareDisplay.referenceText ? ` (${minFareDisplay.referenceText})` : ""}`
                            : sp.promoNoMinFare}
                        </span>
                        {matchedPromotions.length > 1 && (
                          <span>
                            · +{matchedPromotions.length - 1} {sp.promoMoreSuffix}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-sky-900 leading-snug">
                        {bestPromotion.promotion.conditions[0]}
                      </p>
                      <div>
                        <a
                          href={bestPromotion.promotion.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-800 hover:underline"
                        >
                          <span>
                            {sp.promoSourcePrefix} {bestPromotion.promotion.sourceLabel}
                          </span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>
                  )}
                  {userPromotion && userPromotion.hasInput && userPromotion.validation.valid && (
                    userPromotion.matched && userSavingDisplay && userPostFareDisplay ? (
                      <div
                        data-testid={`search-user-promo-badge-${deal.id}`}
                        className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-[11px] text-violet-950 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold text-violet-900">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <span className="rounded bg-violet-200/80 px-1.5 py-0.5 text-[10px] font-bold text-violet-950 shrink-0">
                              {sp.userPromoAssumptionBadge}
                            </span>
                            <span className="truncate">{userPromoProviderLabel}</span>
                          </span>
                          <span className="shrink-0 tabular-nums font-bold text-violet-800">
                            -{userSavingDisplay.vndFormatted}
                            {userSavingDisplay.referenceText && (
                              <span className="ml-1 font-normal text-[10px] text-violet-800">
                                ({userSavingDisplay.referenceText})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] text-violet-900">
                          <span>
                            {sp.userPromoPostFarePrefix}{" "}
                            <strong className="tabular-nums">{userPostFareDisplay.vndFormatted}</strong>
                            {userPostFareDisplay.referenceText && ` (${userPostFareDisplay.referenceText})`}
                          </span>
                          {userAdjustedTotalDisplay &&
                            include20kgBaggage &&
                            baggage20kg &&
                            baggage20kg.feeVnd !== null && (
                              <span>
                                {sp.userPromoAdjustedWith20kgPrefix}{" "}
                                <strong className="tabular-nums">
                                  {userAdjustedTotalDisplay.vndFormatted}
                                </strong>
                              </span>
                            )}
                        </div>
                      </div>
                    ) : (
                      <div
                        data-testid={`search-user-promo-unmatched-${deal.id}`}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[10px] text-slate-700"
                      >
                        <span className="font-semibold">{sp.userPromoAssumptionBadge}: </span>
                        <span>
                          {userPromotion.validation.promotion?.minimumFare != null &&
                          userPromotion.observedBaseFareVnd <
                            userPromotion.validation.promotion.minimumFare
                            ? sp.userPromoMinFareUnmatchedLabel
                            : sp.userPromoNotMatchedLabel}
                        </span>
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}

        {hasAnyMatchedPromotion && (
          <p
            data-testid="search-promo-disclaimer"
            className="text-[11px] text-[var(--color-muted)] leading-relaxed"
          >
            {sp.promoDisclaimer}
          </p>
        )}

        {/* Flexible Outbound-Date × 3–7 Day Trip-Duration Matrix */}
        {tripMatrix.rows.length > 0 && (() => {
          const cheapestCombo = tripMatrix.cheapestCombination;
          const cheapestDisplay = cheapestCombo
            ? formatCurrencyDisplay(cheapestCombo.totalPrice, preferredCurrency)
            : null;
          const activeComboDisplay = activeMatrixCombo
            ? formatCurrencyDisplay(activeMatrixCombo.totalPrice, preferredCurrency)
            : null;

          return (
            <section
              data-testid="search-trip-matrix"
              className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-white p-4 sm:p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-ink)] uppercase tracking-wider">
                    <Calendar className="w-4 h-4 text-[var(--color-primary)]" />
                    <h2>{sp.tripMatrixTitle}</h2>
                  </div>
                  <p className="text-xs text-[var(--color-muted)] mt-1">
                    {sp.tripMatrixSubtitlePrefix} {tripMatrix.origin} → {tripMatrix.destination} {sp.tripMatrixSubtitleAnd} {tripMatrix.destination} → {tripMatrix.origin}.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {cheapestCombo && cheapestDisplay && (
                    <div
                      data-testid="search-trip-matrix-cheapest"
                      className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-950"
                    >
                      <span className="font-semibold">{sp.tripMatrixCheapestPrefix} </span>
                      <span className="font-bold tabular-nums">{cheapestDisplay.vndFormatted}</span>
                      {cheapestDisplay.referenceText && (
                        <span className="ml-1 text-[11px] text-emerald-800 tabular-nums">
                          ({cheapestDisplay.referenceText})
                        </span>
                      )}
                      <span className="ml-1.5 text-[11px] text-emerald-800 tabular-nums">
                        · {cheapestCombo.outboundDate} → {cheapestCombo.returnDate} ({cheapestCombo.durationDays} {sp.tripMatrixDaysUnit})
                      </span>
                    </div>
                  )}
                  <span className="text-xs font-semibold text-[var(--color-muted)] bg-[var(--color-surface-soft)] border border-[var(--color-hairline)] px-2.5 py-1 rounded-full">
                    {tripMatrix.observedCombinationCount} {sp.tripMatrixCombosSuffix}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1.5 text-left">
                  <thead>
                    <tr className="text-[11px] font-semibold text-[var(--color-muted)]">
                      <th className="py-1.5 px-2 min-w-[130px]">{sp.tripMatrixDepartureCol}</th>
                      {tripMatrix.durations.map((dur) => (
                        <th key={dur} className="py-1.5 px-2 text-center min-w-[125px]">
                          {dur} {sp.tripMatrixDurationSuffix}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tripMatrix.rows.map((row) => {
                      const rowOutboundDisplay = formatCurrencyDisplay(row.bestOutboundPrice, preferredCurrency);
                      return (
                        <tr key={row.outboundDate}>
                          <td className="align-middle px-2 py-1">
                            <div className="text-xs font-bold text-[var(--color-ink)] tabular-nums">
                              {row.outboundDate}
                            </div>
                            <div className="text-[10px] text-[var(--color-muted)] tabular-nums">
                              {sp.tripMatrixOutboundFromPrefix} {rowOutboundDisplay.vndFormatted}
                              {rowOutboundDisplay.referenceText ? ` (${rowOutboundDisplay.referenceText})` : ""} · {row.outboundFreshnessLabel}
                            </div>
                          </td>
                          {tripMatrix.durations.map((dur) => {
                            const cell = row.cells[dur];
                            const combo = cell?.combination ?? null;
                            const isSelected = activeMatrixCombo?.id === combo?.id;
                            const comboDisplay = combo
                              ? formatCurrencyDisplay(combo.totalPrice, preferredCurrency)
                              : null;

                            return (
                              <td key={dur} className="p-0">
                                <button
                                  type="button"
                                  disabled={!combo}
                                  data-testid={combo ? `search-matrix-cell-${row.outboundDate}-${dur}` : undefined}
                                  onClick={() => combo && setSelectedMatrixCombo(combo)}
                                  aria-label={
                                    combo && comboDisplay
                                      ? `${sp.tripMatrixAriaDepart} ${combo.outboundDate}, ${sp.tripMatrixAriaReturn} ${combo.returnDate} (${combo.durationDays} ${sp.tripMatrixDaysUnit}), ${sp.tripMatrixAriaTotal} ${comboDisplay.vndFormatted}${comboDisplay.referenceText ? ` (${comboDisplay.referenceText})` : ""}, ${sp.tripMatrixAriaUpdated} ${combo.freshnessLabel}`
                                      : `${sp.tripMatrixAriaDepart} ${row.outboundDate}, ${dur} ${sp.tripMatrixDaysUnit}, ${sp.tripMatrixAriaNoPair}`
                                  }
                                  className={`w-full min-h-[68px] rounded-lg border p-2 flex flex-col justify-between text-left transition-all ${matrixTierClasses(
                                    cell?.tier ?? "empty",
                                    Boolean(combo && isSelected),
                                  )} ${combo ? "cursor-pointer" : "cursor-default"}`}
                                >
                                  {combo && comboDisplay ? (
                                    <>
                                      <div className="flex items-center justify-between w-full gap-1">
                                        <span className="text-[10px] font-semibold opacity-85 truncate">
                                          {sp.tripMatrixReturnPrefix} {combo.returnDate.slice(5)}
                                        </span>
                                        {combo.needsVerification && (
                                          <span
                                            className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                                            title={sp.tripMatrixNeedsVerificationTitle}
                                          />
                                        )}
                                      </div>
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="text-xs font-extrabold leading-tight tabular-nums truncate">
                                          {comboDisplay.vndFormatted}
                                        </div>
                                        {comboDisplay.referenceText && (
                                          <div className="text-[10px] opacity-85 leading-tight tabular-nums truncate">
                                            {comboDisplay.referenceText}
                                          </div>
                                        )}
                                        <div className="text-[9px] opacity-75 leading-tight truncate">
                                          {combo.freshnessLabel}
                                        </div>
                                      </div>
                                    </>
                                  ) : (
                                    <div className="text-[10px] leading-tight m-auto">—</div>
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {activeMatrixCombo && activeComboDisplay && (
                <div
                  data-testid="search-matrix-selected-detail"
                  className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[var(--color-ink)]">
                      {sp.tripMatrixSelectedTitle}: {activeMatrixCombo.outboundDate} → {activeMatrixCombo.returnDate} ({activeMatrixCombo.durationDays} {sp.tripMatrixDaysUnit})
                    </div>
                    <div className="text-[var(--color-muted)] flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                      <span>
                        {sp.tripMatrixOutboundLegLabel}: {activeMatrixCombo.outboundDeal.airline} ({activeMatrixCombo.outboundDeal.flightNumber}) · {formatCurrencyDisplay(activeMatrixCombo.outboundDeal.price, preferredCurrency).vndFormatted}
                      </span>
                      <span>
                        {sp.tripMatrixReturnLegLabel}: {activeMatrixCombo.returnDeal.airline} ({activeMatrixCombo.returnDeal.flightNumber}) · {formatCurrencyDisplay(activeMatrixCombo.returnDeal.price, preferredCurrency).vndFormatted}
                      </span>
                      <span className="font-semibold text-[var(--color-ink)]">
                        {activeComboDisplay.vndFormatted}
                        {activeComboDisplay.referenceText ? ` (${activeComboDisplay.referenceText})` : ""}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDepartureFrom(activeMatrixCombo.outboundDate);
                        setDepartureTo(activeMatrixCombo.returnDate);
                        saveUserPreferences({
                          departureFrom: activeMatrixCombo.outboundDate,
                          departureTo: activeMatrixCombo.returnDate,
                        });
                      }}
                      className="rounded-lg border border-[var(--color-hairline)] bg-white hover:bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition-colors"
                    >
                      {sp.tripMatrixApplyDatesButton}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWatchDeal(activeMatrixCombo.outboundDeal);
                        setWatchOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      <span>{sp.createAlert}</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          );
        })()}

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
