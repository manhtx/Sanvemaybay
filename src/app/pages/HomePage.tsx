import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router";
import {
  Search,
  SlidersHorizontal,
  Compass,
  Sparkles,
  PlaneTakeoff,
  Globe2,
  CalendarDays,
  ShieldCheck,
  Zap,
  ArrowRight,
  Bell,
  Tag,
  ExternalLink,
} from "lucide-react";

import { Deal } from "../data/deals";
import {
  getObservedFares,
  getDeals,
  getTrackedRoutes,
} from "../data/api";
import { formatOriginLabel, mergeOriginOptions, OriginOption } from "../data/origins";
import { getUserPreferences, usePreferredCurrency } from "../lib/preferences";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  getActivePromotions,
  isSourceCitedPromotion,
  PROMOTION_CATALOG,
  type SourceCitedPromotion,
} from "../domain/promotionCatalog";
import { matchPromotions, type Promotion } from "../domain/promotionMatching";
import {
  LOCALE_CHANGE_EVENT,
  getDictionary,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { rankPersonalizedFeed } from "../domain/travelFeed";
import { DealCard, isQualifiedDiscountForDisplay } from "../components/DealCard";
import { WatchModal } from "../components/WatchModal";

export interface SourceCitedMatchedPromotion {
  promotion: SourceCitedPromotion;
  estimatedSaving: number;
}

export interface HomeDealPromotionEntry {
  deal: Deal;
  matchedPromotions: SourceCitedMatchedPromotion[];
  bestPromotion: SourceCitedMatchedPromotion | null;
}

export interface HomePageProps {
  initialDeals?: Deal[];
  initialLoadError?: boolean;
  promotions?: Promotion[];
  now?: Date;
  locale?: Locale;
}

export interface LoadHomeDealsCallbacks {
  isCancelled?: () => boolean;
  setDeals: (deals: Deal[]) => void;
  setIsLoading: (loading: boolean) => void;
  setLoadError: (hasError: boolean) => void;
  setFeedStatus: (status: string) => void;
  setFeedAgeMinutes: (ageMinutes: number | undefined) => void;
  setPromotions?: (promotions: SourceCitedPromotion[]) => void;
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

export async function loadHomeDeals({
  isCancelled = () => false,
  setDeals,
  setIsLoading,
  setLoadError,
  setFeedStatus,
  setFeedAgeMinutes,
  setPromotions,
}: LoadHomeDealsCallbacks): Promise<void> {
  const preferences = getUserPreferences();
  setLoadError(false);
  try {
    try {
      const observed = await getObservedFares({ page: 1, pageSize: 16, sort: "score" });
      if (isCancelled()) return;
      setFeedStatus(observed.status);
      setFeedAgeMinutes(observed.feedAgeMinutes);
      if (setPromotions && Array.isArray(observed?.promotions) && observed.promotions.length > 0) {
        setPromotions(mergePagePromotions(observed.promotions));
      }
      if (observed.fares.length > 0) {
        setDeals(rankPersonalizedFeed(observed.fares, preferences));
        return;
      }
    } catch {
      // Fall through to fallback getDeals() below
    }

    const fallback = await getDeals();
    if (isCancelled()) return;
    setDeals(rankPersonalizedFeed(fallback, preferences).slice(0, 16));
  } catch {
    if (!isCancelled()) {
      setDeals([]);
      setLoadError(true);
    }
  } finally {
    if (!isCancelled()) {
      setIsLoading(false);
    }
  }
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
 * Attaches eligible source-cited promotions to already-ranked HomePage deals
 * while keeping deal order and Deal Score strictly independent of promotions.
 */
export function enrichHomeDealsWithPromotions(
  deals: readonly Deal[],
  promotions: Promotion[] = PROMOTION_CATALOG,
  now: Date = new Date(),
): HomeDealPromotionEntry[] {
  return deals.map((deal) => {
    const matchedPromotions = matchSourceCitedPromotionsForDeal(deal, promotions, now);
    return {
      deal,
      matchedPromotions,
      bestPromotion: matchedPromotions[0] ?? null,
    };
  });
}

const categoryDefinitions = [
  { id: "all", key: "all", icon: Sparkles },
  { id: "domestic", key: "domestic", icon: PlaneTakeoff },
  { id: "asia", key: "asia", icon: Globe2 },
  { id: "east-asia", key: "eastAsia", icon: Compass },
  { id: "direct", key: "direct", icon: CalendarDays },
  { id: "deep-discount", key: "deepDiscount", icon: Zap },
] as const;

export function HomePage({
  initialDeals,
  initialLoadError,
  promotions,
  now,
  locale: controlledLocale,
}: HomePageProps = {}) {
  const navigate = useNavigate();
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const dict = getDictionary(activeLocale);

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  const preferredCurrency = usePreferredCurrency();
  const [deals, setDeals] = useState<Deal[]>(() =>
    initialDeals ? rankPersonalizedFeed(initialDeals, getUserPreferences()) : [],
  );
  const [isLoading, setIsLoading] = useState(() => initialDeals === undefined);
  const [loadError, setLoadError] = useState(() => Boolean(initialLoadError));
  const [retryCount, setRetryCount] = useState(0);
  const [feedStatus, setFeedStatus] = useState<string>("healthy");
  const [feedAgeMinutes, setFeedAgeMinutes] = useState<number | undefined>(undefined);
  const [feedPromotions, setFeedPromotions] = useState<SourceCitedPromotion[]>(() =>
    mergePagePromotions(undefined, now),
  );
  const activePromotions = promotions ?? feedPromotions;
  const [activeCategory, setActiveCategory] = useState("all");
  const [watchOpen, setWatchOpen] = useState(false);
  const [selectedWatchDeal, setSelectedWatchDeal] = useState<Deal | null>(null);

  // Filter Bar State (filters observed fares on /search)
  const [origin, setOrigin] = useState(() => getUserPreferences().homeAirport || "HAN");
  const [originOptions, setOriginOptions] = useState<OriginOption[]>(() => mergeOriginOptions());
  const [destination, setDestination] = useState("");
  const [departDate, setDepartDate] = useState("");
  const [returnDate, setReturnDate] = useState("");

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

  useEffect(() => {
    if (promotions !== undefined || initialDeals === undefined) {
      return;
    }
    let cancelled = false;
    getObservedFares({ page: 1, pageSize: 1, sort: "score" })
      .then((page) => {
        if (!cancelled && Array.isArray(page?.promotions) && page.promotions.length > 0) {
          setFeedPromotions(mergePagePromotions(page.promotions, now));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFeedPromotions(mergePagePromotions(undefined, now));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [promotions, initialDeals, now]);

  useEffect(() => {
    if (initialDeals !== undefined && retryCount === 0) {
      return;
    }
    let cancelled = false;
    void loadHomeDeals({
      isCancelled: () => cancelled,
      setDeals,
      setIsLoading,
      setLoadError,
      setFeedStatus,
      setFeedAgeMinutes,
      setPromotions: promotions === undefined ? setFeedPromotions : undefined,
    });
    return () => {
      cancelled = true;
    };
  }, [initialDeals, retryCount, promotions]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (origin) params.set("from", origin);
    if (destination) params.set("destination", destination);
    if (departDate) {
      params.set("departDate", departDate);
      params.set("departureFrom", departDate);
    }
    if (returnDate) {
      params.set("returnDate", returnDate);
      params.set("departureTo", returnDate);
    }
    navigate(`/search?${params.toString()}`);
  };

  const filteredDeals = useMemo(() => {
    return deals.filter((deal) => {
      if (activeCategory === "domestic") {
        return deal.region === "domestic" || ["HAN", "SGN", "DAD", "PQC", "CXR", "HUI", "DLI", "HPH"].includes(deal.toCode);
      }
      if (activeCategory === "direct") return deal.stops === 0;
      if (activeCategory === "deep-discount") {
        return isQualifiedDiscountForDisplay(deal) && deal.discount >= 30;
      }
      if (activeCategory === "asia") return ["BKK", "SIN", "KUL", "DMK", "DPS", "HKT", "MNL"].includes(deal.toCode);
      if (activeCategory === "east-asia") return ["HND", "NRT", "ICN", "PUS", "TPE", "KIX", "HKG"].includes(deal.toCode);
      return true;
    });
  }, [deals, activeCategory]);

  const enrichedDeals = useMemo(
    () => enrichHomeDealsWithPromotions(filteredDeals, activePromotions, now),
    [filteredDeals, activePromotions, now],
  );

  const qualifiedCount = useMemo(
    () => filteredDeals.filter((d) => isQualifiedDiscountForDisplay(d)).length,
    [filteredDeals],
  );
  const hasQualifiedDeals = qualifiedCount > 0;

  return (
    <main className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)]">
      {/* ── HERO BANNER: DISCOVERY & VALUE MANIFESTO ── */}
      <section className="bg-[var(--color-canvas)] pt-8 pb-5 border-b border-[var(--color-hairline-soft)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-12 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--color-surface-soft)] border border-[var(--color-hairline)] text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider mb-3">
            <span>{dict.home.heroBadge}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--color-ink)] tracking-tight leading-[1.15]">
            {dict.home.heroTitleLead}{" "}
            <span className="text-[var(--color-primary)]">{dict.home.heroTitleHighlight}</span>
          </h1>
          <p className="text-sm sm:text-base text-[var(--color-muted)] leading-relaxed mt-2 max-w-2xl mx-auto">
            {dict.home.heroSubtitle}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/deals"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] text-white rounded-full font-bold text-xs transition-colors shadow-xs"
            >
              <span>{dict.home.ctaDeals}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/route/HAN-SGN"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-white hover:bg-[var(--color-surface-soft)] text-[var(--color-ink)] border border-[var(--color-hairline)] rounded-full font-semibold text-xs transition-colors"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{dict.home.ctaCalendar90d}</span>
            </Link>
            <Link
              to="/calendar"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-white hover:bg-[var(--color-surface-soft)] text-[var(--color-ink)] border border-[var(--color-hairline)] rounded-full font-semibold text-xs transition-colors"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{dict.home.ctaTravelCalendar}</span>
            </Link>
            <Link
              to="/advisor"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-white hover:bg-[var(--color-surface-soft)] text-[var(--color-ink)] border border-[var(--color-hairline)] rounded-full font-semibold text-xs transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{dict.home.ctaTripAdvisor}</span>
            </Link>
            <Link
              to="/tet-2027"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 rounded-full font-bold text-xs transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-rose-700" />
              <span>{dict.home.ctaTet2027}</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setSelectedWatchDeal(null);
                setWatchOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-[var(--color-surface-soft)] hover:bg-[var(--color-surface-strong)] text-[var(--color-ink)] border border-[var(--color-hairline)] rounded-full font-semibold text-xs transition-colors"
            >
              <Bell className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>{dict.home.ctaCreateAlert}</span>
            </button>
          </div>
        </div>
      </section>

      {/* ── SEARCH / FILTER PILL HEADER SECTION ── */}
      <section className="border-b border-[var(--color-hairline-soft)] bg-[var(--color-canvas)] py-5 sm:py-6">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-12">
          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto max-w-[860px] bg-white rounded-2xl sm:rounded-full border border-[var(--color-hairline)] shadow-sm hover:shadow-md transition-shadow p-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
          >
            <div className="flex-1 min-w-[130px] px-3 sm:px-5 py-1.5 sm:border-r border-[var(--color-hairline-soft)] text-left">
              <label htmlFor="home-origin" className="block text-[11px] font-bold text-[var(--color-ink)] tracking-wider uppercase">
                {dict.home.originLabel}
              </label>
              <select
                id="home-origin"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                className="w-full bg-transparent text-sm font-semibold text-[var(--color-ink)] focus:outline-none cursor-pointer p-0"
              >
                {originOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {formatOriginLabel(opt)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-w-[150px] px-3 sm:px-5 py-1.5 sm:border-r border-[var(--color-hairline-soft)] text-left">
              <label htmlFor="home-destination" className="block text-[11px] font-bold text-[var(--color-ink)] tracking-wider uppercase">
                {dict.home.destinationLabel}
              </label>
              <input
                id="home-destination"
                type="text"
                placeholder={dict.home.destinationPlaceholder}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full bg-transparent text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none"
              />
            </div>

            <div className="hidden sm:block flex-1 min-w-0 px-4 py-1.5 border-r border-[var(--color-hairline-soft)] text-left">
              <label htmlFor="home-dates" className="block text-[11px] font-bold text-[var(--color-ink)] tracking-wider uppercase">
                {dict.home.departDateLabel}
              </label>
              <input
                id="home-dates"
                type="date"
                value={departDate}
                onChange={(e) => setDepartDate(e.target.value)}
                className="w-full bg-transparent text-sm text-[var(--color-ink)] focus:outline-none cursor-pointer"
              />
            </div>

            <div className="hidden md:block flex-1 min-w-0 px-4 py-1.5 text-left">
              <label htmlFor="home-return-date" className="block text-[11px] font-bold text-[var(--color-ink)] tracking-wider uppercase">
                {dict.home.returnDateLabel}
              </label>
              <input
                id="home-return-date"
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full bg-transparent text-sm text-[var(--color-ink)] focus:outline-none cursor-pointer"
              />
            </div>

            <button
              type="submit"
              aria-label={dict.home.searchSubmitAriaLabel}
              className="w-12 h-12 min-w-[48px] min-h-[48px] rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] text-white flex items-center justify-center shrink-0 transition-transform active:scale-95 shadow-xs"
            >
              <Search className="w-5 h-5 text-white stroke-[2.5]" />
            </button>
          </form>
        </div>
      </section>

      {/* ── CATEGORY STRIP ── */}
      <section className="border-b border-[var(--color-hairline-soft)] bg-[var(--color-canvas)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between gap-4 py-3">
            <div className="flex items-center gap-5 overflow-x-auto no-scrollbar scroll-smooth">
              {categoryDefinitions.map((cat) => {
                const Icon = cat.icon;
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`flex flex-col items-center gap-1.5 px-2 py-1.5 min-h-[44px] border-b-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? "border-[var(--color-ink)] text-[var(--color-ink)]"
                        : "border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:border-[var(--color-hairline)]"
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${active ? "text-[var(--color-primary)]" : "text-[var(--color-muted)]"}`} />
                    <span>{dict.home.categories[cat.key]}</span>
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center shrink-0">
              <button
                type="button"
                onClick={() => navigate("/search")}
                className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-[var(--color-hairline)] text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-ink)] transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{dict.home.detailedFilters}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── MAIN OBSERVED FARES / OPPORTUNITIES GRID ── */}
      <section className="py-8 sm:py-10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-12">
          {/* Header row — Truthful framing (Phase 3.6) */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-ink)]">
                {hasQualifiedDeals ? dict.home.feedTitleQualified : dict.home.feedTitleLowest}
              </h2>
              <p className="text-sm text-[var(--color-muted)] mt-1">
                {hasQualifiedDeals
                  ? `${dict.home.feedSubtitleQualifiedPrefix} ${qualifiedCount} ${dict.home.feedSubtitleQualifiedSuffix}`
                  : dict.home.feedSubtitleLowest}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedWatchDeal(null);
                setWatchOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl border border-[var(--color-primary)] text-xs font-semibold text-[var(--color-primary)] hover:bg-[var(--color-surface-soft)] transition-colors shrink-0"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{dict.home.ctaCreateAlert}</span>
            </button>
          </div>

          {/* Stale-only transparency banner */}
          {!isLoading && feedStatus === "stale_only" && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <span className="font-bold">{dict.home.staleBannerTitle}</span>
              {feedAgeMinutes != null &&
                ` (${dict.home.staleBannerHoursPrefix} ${Math.max(1, Math.round(feedAgeMinutes / 60))} ${dict.home.staleBannerHoursSuffix})`}
              . {dict.home.staleBannerBody}
            </div>
          )}

          {/* Unified DealCard Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="animate-pulse flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-hairline)] p-3">
                  <div className="aspect-[16/10] w-full rounded-lg bg-[var(--color-surface-strong)]" />
                  <div className="h-4 w-3/4 rounded bg-[var(--color-surface-strong)]" />
                  <div className="h-3 w-1/2 rounded bg-[var(--color-surface-strong)]" />
                  <div className="h-4 w-1/3 rounded bg-[var(--color-surface-strong)]" />
                </div>
              ))}
            </div>
          ) : enrichedDeals.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {enrichedDeals.map(({ deal, matchedPromotions, bestPromotion }) => {
                const savingDisplay = bestPromotion
                  ? formatCurrencyDisplay(bestPromotion.estimatedSaving, preferredCurrency)
                  : null;
                const minFareDisplay =
                  bestPromotion && bestPromotion.promotion.minimumFare > 0
                    ? formatCurrencyDisplay(bestPromotion.promotion.minimumFare, preferredCurrency)
                    : null;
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
                    {bestPromotion && savingDisplay && (
                      <div
                        data-testid={`home-deal-promo-badge-${deal.id}`}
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
                            {dict.home.promoValidUntilPrefix}{" "}
                            {new Date(bestPromotion.promotion.validUntil).toLocaleDateString(
                              activeLocale === "en" ? "en-US" : "vi-VN",
                            )}
                          </span>
                          <span>
                            ·{" "}
                            {minFareDisplay
                              ? `${dict.home.promoMinFarePrefix} ${minFareDisplay.vndFormatted}${minFareDisplay.referenceText ? ` (${minFareDisplay.referenceText})` : ""}`
                              : dict.home.promoNoMinFare}
                          </span>
                          {matchedPromotions.length > 1 && (
                            <span>
                              · +{matchedPromotions.length - 1} {dict.home.promoMoreSuffix}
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
                              {dict.home.promoSourcePrefix} {bestPromotion.promotion.sourceLabel}
                            </span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : loadError ? (
            <div
              data-testid="home-load-error"
              role="alert"
              className="text-center py-14 px-4 border border-dashed border-[var(--color-hairline)] rounded-2xl bg-[var(--color-surface-soft)] space-y-3"
            >
              <p className="text-base font-bold text-[var(--color-ink)]">
                {activeLocale === "en"
                  ? "Unable to load fare deals right now"
                  : "Không thể tải danh sách giá vé lúc này"}
              </p>
              <p className="text-sm text-[var(--color-muted)] max-w-lg mx-auto">
                {activeLocale === "en"
                  ? "Please check your connection and try again."
                  : "Vui lòng kiểm tra kết nối và thử lại."}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsLoading(true);
                    setLoadError(false);
                    setRetryCount((count) => count + 1);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] text-white text-xs font-bold transition-colors"
                >
                  <span>{activeLocale === "en" ? "Try again" : "Thử lại"}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-14 px-4 border border-dashed border-[var(--color-hairline)] rounded-2xl bg-[var(--color-surface-soft)] space-y-3">
              <p className="text-base font-bold text-[var(--color-ink)]">
                {dict.home.emptyTitle}
              </p>
              <p className="text-sm text-[var(--color-muted)] max-w-lg mx-auto">
                {dict.home.emptyBody}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedWatchDeal(null);
                    setWatchOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] text-white text-xs font-bold transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  <span>{dict.home.emptyCta}</span>
                </button>
              </div>
            </div>
          )}

          {preferredCurrency !== "VND" && (
            <p
              data-testid="home-currency-disclaimer"
              className="mt-6 text-[11px] text-[var(--color-muted)] leading-relaxed"
            >
              {REFERENCE_RATE_DISCLAIMER}
            </p>
          )}
        </div>
      </section>

      {/* ── 3 NGUYÊN TẮC ĐÁNH GIÁ GIÁ VÉ TẠI FARELY ── */}
      <section className="border-t border-[var(--color-hairline-soft)] bg-[var(--color-surface-soft)] py-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-12">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--color-ink)] tracking-tight">
              {dict.home.principlesTitle}
            </h2>
            <p className="text-[var(--color-muted)] text-xs sm:text-sm mt-1">
              {dict.home.principlesSubtitle}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="flex gap-4 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white border border-[var(--color-hairline)] flex items-center justify-center shrink-0 text-[var(--color-primary)]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">
                  {dict.home.principle1Title}
                </h3>
                <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                  {dict.home.principle1Body}
                </p>
              </div>
            </div>

            <div className="flex gap-4 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white border border-[var(--color-hairline)] flex items-center justify-center shrink-0 text-[var(--color-primary)]">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">
                  {dict.home.principle2Title}
                </h3>
                <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                  {dict.home.principle2Body}
                </p>
              </div>
            </div>

            <div className="flex gap-4 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white border border-[var(--color-hairline)] flex items-center justify-center shrink-0 text-[var(--color-primary)]">
                <Zap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">
                  {dict.home.principle3Title}
                </h3>
                <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                  {dict.home.principle3Body}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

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
      />
    </main>
  );
}
