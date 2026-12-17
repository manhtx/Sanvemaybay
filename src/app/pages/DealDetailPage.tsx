import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router";
import {
  Plane,
  ChevronLeft,
  Share2,
  Bell,
  TrendingDown,
  ExternalLink,
  Heart,
  ShieldCheck,
  Clock,
  Calendar,
  CheckCircle2,
  Luggage,
  Sparkles,
  Calculator,
  RotateCcw,
  Info,
  AlertTriangle,
  Globe,
  Building2,
  Moon,
  Tag,
  Compass,
} from "lucide-react";
import {
  getDealById,
  getPriceHistory,
  getObservedFares,
  getFareObservations,
} from "../data/api";
import { Deal, formatVND } from "../data/deals";
import { getDestinationVisual, getDestinationWebpPath } from "../data/destinations";
import { getConfidenceBadgeInfo } from "../components/DealCard";
import { getBestBookingUrl, getEffectiveDealBookingUrl, isPartnerAffiliateDeal } from "../lib/bookingUrls";
import {
  isBookmarkedDeal,
  mutateBookmarkOptimistic,
  createOpportunitySnapshot,
} from "../lib/bookmarks";
import { shareOrCopy } from "../lib/sharing";
import { HiddenCostAnalyzer } from "../components/HiddenCostAnalyzer";
import { trackProductEvent } from "../lib/analytics";
import { reportClientIssue } from "../lib/clientDiagnostics";
import { WatchModal } from "../components/WatchModal";
import { buildComparableCohort } from "../domain/opportunityCohort";
import { createTravelIntent, selectRouteBest, type RouteOffer } from "../../domain/farely";
import { matchPromotions, type Promotion } from "../domain/promotionMatching";
import {
  PROMOTION_CATALOG,
  getActivePromotions,
  isSourceCitedPromotion,
  type SourceCitedPromotion,
} from "../domain/promotionCatalog";
import { evaluateTrueCost } from "../domain/costEpistemic";
import {
  evaluateUserPromotion,
  parseUserPromotionDraft,
  type UserPromotionDraft,
  type UserPromotionInput,
} from "../domain/userPromotionInput";
import {
  calculateTripBudget,
  inferTripNights,
  type TripBudgetAssumptionsInput,
  type TripBudgetEpistemic,
} from "../domain/tripBudget";
import {
  evaluateVisaRequirements,
  inferDealConnectionType,
  type ConnectionType,
  type VisaEntryStatus,
} from "../domain/visaRequirements";
import {
  estimateHotelIntelligence,
  type HotelSeason,
  type TransitHotelStatus,
} from "../domain/hotelIntelligence";
import { convertFromVnd, REFERENCE_RATE_DISCLAIMER, type SupportedCurrency } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { getPreferredCurrency, getUserPreferences, subscribeCurrencyChange } from "../lib/preferences";
import {
  formatFreshnessLabel,
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
  type LocaleDictionary,
} from "../domain/i18n";

type DealDetailCopy = LocaleDictionary["dealDetail"];

/**
 * Renders a canonical VND amount with an optional deterministic reference conversion
 * line below it when preferredCurrency is not VND.
 */
function CurrencyValue({
  amountVnd,
  preferredCurrency,
  prefix,
  suffix,
  referenceClassName = "block text-[10px] font-normal text-stone-500 tabular-nums",
}: {
  amountVnd: number;
  preferredCurrency: SupportedCurrency;
  prefix?: string;
  suffix?: React.ReactNode;
  referenceClassName?: string;
}) {
  const display = formatCurrencyDisplay(amountVnd, preferredCurrency);
  return (
    <>
      {prefix}
      {display.vndFormatted}
      {suffix}
      {display.referenceText && (
        <span className={referenceClassName}>{display.referenceText}</span>
      )}
    </>
  );
}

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

function resolveFreshnessMinutes(freshnessMinutes: unknown, observedAt?: unknown): number {
  const minutes = Number(freshnessMinutes);
  if (Number.isFinite(minutes) && minutes >= 0) {
    return minutes;
  }
  const parsed = Date.parse(String(observedAt ?? ""));
  return Number.isFinite(parsed) ? Math.max(0, Math.round((Date.now() - parsed) / 60_000)) : Number.NaN;
}

function getVisaStatusBadge(
  status: VisaEntryStatus,
  dd: DealDetailCopy,
): { label: string; className: string } {
  switch (status) {
    case "DOMESTIC":
    case "VISA_EXEMPT":
      return {
        label: status === "DOMESTIC" ? dd.visaStatuses.DOMESTIC : dd.visaStatuses.VISA_EXEMPT,
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "EVISA_OR_CONDITIONAL":
      return {
        label: dd.visaStatuses.EVISA_OR_CONDITIONAL,
        className: "bg-sky-50 text-[#0068b8] border-sky-200",
      };
    case "VISA_REQUIRED":
      return {
        label: dd.visaStatuses.VISA_REQUIRED,
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "UNKNOWN":
    default:
      return {
        label: dd.visaStatuses.UNKNOWN,
        className: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

function getBudgetEpistemicBadge(
  epistemic: TripBudgetEpistemic,
  dd: DealDetailCopy,
): { label: string; className: string } {
  switch (epistemic) {
    case "OBSERVED_FLIGHT":
      return {
        label: dd.epistemicBadges.OBSERVED_FLIGHT,
        className: "bg-sky-50 text-[#0068b8] border-sky-200",
      };
    case "USER_ADJUSTED":
      return {
        label: dd.epistemicBadges.USER_ADJUSTED,
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "UNKNOWN":
      return {
        label: dd.epistemicBadges.UNKNOWN,
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "ASSUMED_REFERENCE":
    default:
      return {
        label: dd.epistemicBadges.ASSUMED_REFERENCE,
        className: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

function getTransitHotelBadge(
  status: TransitHotelStatus,
  dd: DealDetailCopy,
): { label: string; className: string } {
  switch (status) {
    case "RECOMMENDED":
      return {
        label: dd.transitStatuses.RECOMMENDED,
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "CHECK_LAYOVER":
      return {
        label: dd.transitStatuses.CHECK_LAYOVER,
        className: "bg-sky-50 text-[#0068b8] border-sky-200",
      };
    case "NOT_NEEDED":
    default:
      return {
        label: dd.transitStatuses.NOT_NEEDED,
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
  }
}

const PriceHistoryChart = React.lazy(async () => ({
  default: (await import("../components/PriceHistoryChart")).PriceHistoryChart,
}));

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

export interface DealDetailPageProps {
  initialDeal?: Deal | null;
  initialLoadError?: boolean;
  initialUserPromotion?: Partial<UserPromotionInput>;
  promotions?: Promotion[];
  now?: Date;
  locale?: Locale;
}

export interface LoadDealDetailCallbacks {
  id: string | undefined;
  isCancelled?: () => boolean;
  setDeal: (deal: Deal | null) => void;
  setLoading: (loading: boolean) => void;
  setLoadError: (hasError: boolean) => void;
  setBudgetNights: (nights: number) => void;
  setBudgetAssumptions: (assumptions: TripBudgetAssumptionsInput) => void;
  setHotelSeasonOverride: (season: HotelSeason | undefined) => void;
  setConnectionTypeOverride: (override: ConnectionType | null) => void;
  setBookmarked: (bookmarked: boolean) => void;
  setPriceHistory: (history: Awaited<ReturnType<typeof getPriceHistory>>) => void;
  setFareObservations: (observations: Awaited<ReturnType<typeof getFareObservations>>) => void;
  setVnComparableFare: (fare: number | null) => void;
  setCheaperAlternative: (alt: { airline: string; price: number; id: string; stops: number } | null) => void;
}

export async function loadDealDetail({
  id,
  isCancelled = () => false,
  setDeal,
  setLoading,
  setLoadError,
  setBudgetNights,
  setBudgetAssumptions,
  setHotelSeasonOverride,
  setConnectionTypeOverride,
  setBookmarked,
  setPriceHistory,
  setFareObservations,
  setVnComparableFare,
  setCheaperAlternative,
}: LoadDealDetailCallbacks): Promise<void> {
  if (!id) {
    if (!isCancelled()) {
      setLoadError(false);
      setLoading(false);
    }
    return;
  }

  try {
    setLoadError(false);
    const data = await getDealById(id);
    if (isCancelled()) return;

    if (data) {
      setDeal(data);
      setBudgetNights(inferTripNights(data.departDate, data.returnDate, 3));
      setBudgetAssumptions({});
      setHotelSeasonOverride(undefined);
      setConnectionTypeOverride(null);
      const viewMeta = {
        opportunity_id: data.id,
        route: `${data.fromCode}-${data.toCode}`,
        source: "deal_detail",
      };
      void trackProductEvent({
        eventType: "opportunity_open",
        entityId: data.id,
        metadata: viewMeta,
      });
      void trackProductEvent({
        eventType: "detail_view",
        entityId: data.id,
        metadata: viewMeta,
      });
      const targetId = data.opportunityId || data.id;
      setBookmarked(isBookmarkedDeal(targetId) || isBookmarkedDeal(data.id));

      try {
        const [history, observations] = await Promise.all([
          getPriceHistory(data.fromCode, data.toCode),
          getFareObservations(data.fromCode, data.toCode),
        ]);
        if (isCancelled()) return;
        setPriceHistory(history);
        setFareObservations(observations);
      } catch {
        if (!isCancelled()) {
          setPriceHistory([]);
          setFareObservations([]);
          reportClientIssue("deal_history_load_failed");
        }
      }

      try {
        const intent = createTravelIntent({
          origin: data.fromCode,
          destination: data.toCode,
          journeyType: data.returnDate ? "ROUND_TRIP" : "ONE_WAY",
          outboundDate: data.departDate,
          returnDate: data.returnDate || undefined,
          cabin: "ECONOMY",
          maxStops: data.stops === 0 ? 0 : undefined,
        });

        const candidatesPage = await getObservedFares({
          origin: data.fromCode,
          destination: data.toCode,
          departDateFrom: data.departDate,
          departDateTo: data.departDate,
          returnDate: data.returnDate || undefined,
          directOnly: data.stops === 0 ? true : undefined,
          maxStops: data.stops != null && data.stops >= 0 ? data.stops : undefined,
          sort: "price_asc",
          pageSize: 60,
        });
        if (isCancelled()) return;

        const candidateOffers: RouteOffer[] = (candidatesPage?.fares || []).map((f) => ({
          id: f.id,
          origin: f.fromCode,
          destination: f.toCode,
          departDate: f.departDate,
          returnDate: f.returnDate,
          airline: f.airline,
          price: f.price,
          stops: f.stops,
          currency: f.currency,
          cabin: "ECONOMY",
        }));

        const vnMatch = (candidatesPage?.fares || [])
          .filter((f) => f.airlineCode === "VN" || f.airline.toUpperCase().includes("VIETNAM AIRLINES"))
          .sort((a, b) => a.price - b.price)[0];
        setVnComparableFare(vnMatch ? vnMatch.price : null);

        const canonicalRouteBest = selectRouteBest(candidateOffers, intent);
        if (canonicalRouteBest && canonicalRouteBest.id !== data.id && canonicalRouteBest.price < data.price) {
          setCheaperAlternative({
            airline: canonicalRouteBest.airline,
            price: canonicalRouteBest.price,
            id: canonicalRouteBest.id,
            stops: canonicalRouteBest.stops ?? 0,
          });
        } else {
          setCheaperAlternative(null);
        }
      } catch {
        // Gracefully omit banner
      }
    } else {
      setDeal(null);
    }
  } catch {
    if (!isCancelled()) {
      setDeal(null);
      setLoadError(true);
      reportClientIssue("deal_detail_load_failed");
    }
  } finally {
    if (!isCancelled()) {
      setLoading(false);
    }
  }
}

function createInitialUserPromoDraft(
  initial?: Partial<UserPromotionInput>,
): UserPromotionDraft {
  return {
    label: initial?.label ?? "",
    kind: initial?.kind === "percent" ? "percent" : "fixed",
    amountText:
      typeof initial?.amount === "number" && Number.isFinite(initial.amount)
        ? String(initial.amount)
        : "",
    maxDiscountText:
      typeof initial?.maxDiscount === "number" && Number.isFinite(initial.maxDiscount)
        ? String(initial.maxDiscount)
        : "",
    minimumFareText:
      typeof initial?.minimumFare === "number" && Number.isFinite(initial.minimumFare)
        ? String(initial.minimumFare)
        : "",
  };
}

export function DealDetailPage({
  initialDeal,
  initialLoadError,
  initialUserPromotion,
  promotions,
  now,
  locale: controlledLocale,
}: DealDetailPageProps) {
  const activeLocale = useLocale(controlledLocale);
  const dict = getDictionary(activeLocale);
  const dd = dict.dealDetail;
  const dateLocale = activeLocale === "en" ? "en-US" : "vi-VN";
  const { id } = useParams();
  const [deal, setDeal] = useState<Deal | null>(() => initialDeal ?? null);
  const [loading, setLoading] = useState(() => initialDeal === undefined);
  const [loadError, setLoadError] = useState(() => Boolean(initialLoadError));
  const [retryCount, setRetryCount] = useState(0);
  const [bookmarked, setBookmarked] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [priceHistory, setPriceHistory] = useState<Awaited<ReturnType<typeof getPriceHistory>>>([]);
  const [fareObservations, setFareObservations] = useState<Awaited<ReturnType<typeof getFareObservations>>>([]);
  const [cheaperAlternative, setCheaperAlternative] = useState<{
    airline: string;
    price: number;
    id: string;
    stops: number;
  } | null>(null);
  const [vnComparableFare, setVnComparableFare] = useState<number | null>(null);
  const [budgetNights, setBudgetNights] = useState<number>(() =>
    initialDeal ? inferTripNights(initialDeal.departDate, initialDeal.returnDate, 3) : 3,
  );
  const [budgetTravelers, setBudgetTravelers] = useState<number>(1);
  const [budgetAssumptions, setBudgetAssumptions] = useState<TripBudgetAssumptionsInput>({});
  const [hotelSeasonOverride, setHotelSeasonOverride] = useState<HotelSeason | undefined>(undefined);
  const [connectionTypeOverride, setConnectionTypeOverride] = useState<ConnectionType | null>(null);
  const [userPromoDraft, setUserPromoDraft] = useState<UserPromotionDraft>(() =>
    createInitialUserPromoDraft(initialUserPromotion),
  );
  const [preferredCurrency, setPreferredCurrency] = useState<SupportedCurrency>(() =>
    getPreferredCurrency(getUserPreferences()),
  );
  const [feedPromotions, setFeedPromotions] = useState<SourceCitedPromotion[]>(() =>
    mergePagePromotions(undefined, now),
  );
  const activePromotions = promotions ?? feedPromotions;

  useEffect(() => {
    if (promotions !== undefined) {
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
  }, [promotions, now]);

  useEffect(() => {
    return subscribeCurrencyChange((next) => {
      setPreferredCurrency(next);
    });
  }, []);

  const convertedDealPrice = useMemo(() => {
    if (!deal || preferredCurrency === "VND" || !Number.isFinite(deal.price) || deal.price <= 0) {
      return null;
    }
    return convertFromVnd(deal.price, preferredCurrency);
  }, [deal, preferredCurrency]);

  const tripBudget = useMemo(() => {
    if (!deal) return null;
    const isDomestic = deal.tripType === "domestic" || (deal.region === "domestic" && deal.country === "Việt Nam");
    return calculateTripBudget({
      flightFareVnd: deal.price,
      destinationCode: deal.toCode,
      isDomestic,
      nights: budgetNights,
      travelers: budgetTravelers,
      assumptions: budgetAssumptions,
    });
  }, [deal, budgetNights, budgetTravelers, budgetAssumptions]);

  const visaGuidance = useMemo(() => {
    if (!deal) return null;
    const isDomestic = deal.tripType === "domestic" || (deal.region === "domestic" && deal.country === "Việt Nam");
    const inferredConnection = inferDealConnectionType({
      stops: deal.stops,
      tags: deal.aiInsight?.tags,
      riskDetails: deal.aiInsight?.riskDetails,
    });
    const connectionType = connectionTypeOverride ?? inferredConnection;
    return evaluateVisaRequirements({
      destinationCode: deal.toCode,
      country: deal.country,
      isDomestic,
      stops: deal.stops,
      stopCity: deal.stopCity,
      connectionType,
      observedFareVnd: deal.price,
    });
  }, [deal, connectionTypeOverride]);

  const hotelIntelligence = useMemo(() => {
    if (!deal) return null;
    const isDomestic =
      deal.tripType === "domestic" || (deal.region === "domestic" && deal.country === "Việt Nam");
    return estimateHotelIntelligence({
      destinationCode: deal.toCode,
      isDomestic,
      nights: budgetNights,
      travelers: budgetTravelers,
      season: hotelSeasonOverride,
      departDate: deal.departDate,
      stops: deal.stops,
      stopCity: deal.stopCity,
    });
  }, [deal, budgetNights, budgetTravelers, hotelSeasonOverride]);

  const userPromotionEvaluation = useMemo(() => {
    if (!deal) return null;
    const isInternational =
      deal.tripType === "international" ||
      (deal.region !== "domestic" && deal.country !== "Việt Nam");
    const baseTrueCost = evaluateTrueCost({
      basePrice: deal.advertisedTotal,
      airlineCode: deal.airlineCode,
      airline: deal.airline,
      isInternational,
      region: deal.region,
      providedHiddenCosts: deal.hiddenCosts,
    });
    const parsedInput = parseUserPromotionDraft(userPromoDraft);
    return evaluateUserPromotion(deal, parsedInput, {
      baseTrueCostVnd: baseTrueCost.estimatedTotal,
    });
  }, [deal, userPromoDraft]);

  useEffect(() => {
    if (initialDeal !== undefined && retryCount === 0) {
      return;
    }
    let cancelled = false;
    async function loadDeal() {
      if (id && retryCount > 0) {
        setLoading(true);
      }
      await loadDealDetail({
        id,
        isCancelled: () => cancelled,
        setDeal,
        setLoading,
        setLoadError,
        setBudgetNights,
        setBudgetAssumptions,
        setHotelSeasonOverride,
        setConnectionTypeOverride,
        setBookmarked,
        setPriceHistory,
        setFareObservations,
        setVnComparableFare,
        setCheaperAlternative,
      });
    }
    void loadDeal();
    return () => {
      cancelled = true;
    };
  }, [id, initialDeal, retryCount]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center pt-20">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#0084e6] border-t-transparent" />
      </div>
    );
  }

  if (!deal) {
    if (loadError) {
      return (
        <div
          data-testid="deal-load-error"
          role="alert"
          className="min-h-screen bg-white flex flex-col items-center justify-center p-4 pt-20 text-center"
        >
          <AlertTriangle className="w-8 h-8 text-amber-600 mb-3" />
          <h2 className="text-xl font-bold text-[#222222] mb-2">
            {activeLocale === "en" ? "Unable to load this deal" : "Không thể tải dữ liệu cơ hội này"}
          </h2>
          <p className="text-sm text-[#666666] max-w-md mb-5">
            {activeLocale === "en"
              ? "Please check your connection and try again, or return to the deals list."
              : "Vui lòng kiểm tra kết nối và thử lại, hoặc quay lại danh sách cơ hội."}
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setRetryCount((count) => count + 1)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0084e6] hover:bg-[#006ec2] text-white font-semibold text-sm transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{activeLocale === "en" ? "Try again" : "Thử lại"}</span>
            </button>
            <Link to="/deals" className="text-[#0084e6] flex items-center gap-2 hover:underline font-semibold text-sm">
              <ChevronLeft className="w-4 h-4" /> {dd.backToDeals}
            </Link>
          </div>
        </div>
      );
    }
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 pt-20">
        <h2 className="text-xl font-bold text-[#222222] mb-4">{dd.notFoundTitle}</h2>
        <Link to="/deals" className="text-[#0084e6] flex items-center gap-2 hover:underline font-semibold text-sm">
          <ChevronLeft className="w-4 h-4" /> {dd.backToDeals}
        </Link>
      </div>
    );
  }

  const shareDeal = async () => {
    const shareData = {
      title: `${deal.fromCode} → ${deal.toCode} | Farely`,
      text: `${deal.from} → ${deal.to}: ${formatVND(deal.price)}`,
      url: window.location.href,
    };
    try {
      await shareOrCopy(shareData, navigator);
      await trackProductEvent({
        eventType: "share",
        entityId: deal.id,
        metadata: { route: `${deal.fromCode}-${deal.toCode}` },
      });
    } catch {
      reportClientIssue("deal_share_failed");
    }
  };

  const handleVerifyClick = () => {
    const fallbackUrl = getBestBookingUrl({
      fromCode: deal.fromCode,
      toCode: deal.toCode,
      departDate: deal.departDate,
      returnDate: deal.returnDate,
      airline: deal.airline,
      airlineCode: deal.airlineCode,
      tripType: deal.tripType,
      price: deal.price,
    });
    const bookingUrl = getEffectiveDealBookingUrl(deal, fallbackUrl);
    window.open(bookingUrl, "_blank", "noopener,noreferrer");
    const clickMeta = {
      opportunity_id: deal.id,
      route: `${deal.fromCode}-${deal.toCode}`,
      provider: deal.affiliateNetwork ?? deal.linkKind ?? "booking_link",
    };
    void trackProductEvent({
      eventType: "verify_click",
      entityId: deal.id,
      metadata: clickMeta,
    });
    void trackProductEvent({
      eventType: "booking_click",
      entityId: deal.id,
      metadata: clickMeta,
    });
  };

  const rawCohortObservations = fareObservations;
  const cohort = buildComparableCohort(
    {
      id: deal.id,
      originCode: deal.fromCode,
      destinationCode: deal.toCode,
      departDate: deal.departDate,
      returnDate: deal.returnDate,
      price: deal.price,
      stops: deal.stops,
      airlineCode: deal.airlineCode,
      observedAt: deal.observedAt || new Date().toISOString(),
    },
    rawCohortObservations
  );

  const formattedDepartTime = new Date(deal.departDate).toLocaleDateString(dateLocale, {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const formattedReturnTime = deal.returnDate
    ? new Date(deal.returnDate).toLocaleDateString(dateLocale, {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : null;

  const confBadge = getConfidenceBadgeInfo(deal.confidence, activeLocale);
  const freshnessText = formatFreshnessLabel(
    resolveFreshnessMinutes(deal.freshnessMinutes, deal.observedAt),
    activeLocale,
  );
  const matchedPromotions = matchPromotions(deal, activePromotions, now).filter((match) =>
    isSourceCitedPromotion(match.promotion),
  );
  const visual = getDestinationVisual(deal.toCode, deal.to, deal.country);
  const heroWebp =
    (deal.image && deal.image.startsWith("/") ? deal.image : null) ??
    getDestinationWebpPath(deal.toCode);

  return (
    <main className="min-h-screen bg-white text-[#222222] pt-24 pb-24 lg:pb-16">

      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-12">

        {/* ── AIRBNB LISTING HEADER ── */}
        <div className="mb-6">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 mb-2">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#222222]">
                {deal.fromCode} <span className="text-[#0084e6] font-light">→</span> {deal.toCode}
              </h1>
              <p className="text-sm text-[#6a6a6a] mt-0.5">
                {dd.flightPrefix} {deal.from} ({deal.fromCode}) {dd.toConnector} {deal.to} ({deal.toCode}) · {deal.country}
              </p>
            </div>

            {/* Actions: Share & Save */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => void shareDeal()}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold text-[#222222] hover:bg-[#f7f7f7] underline"
              >
                <Share2 className="w-4 h-4" />
                <span>{dd.shareAction}</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const targetId = deal.opportunityId || deal.id;
                  const snapshot = createOpportunitySnapshot(deal);
                  const next = !bookmarked;
                  setBookmarked(next);
                  await mutateBookmarkOptimistic(targetId, next, snapshot);
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold text-[#222222] hover:bg-[#f7f7f7] underline"
              >
                <Heart className={`w-4 h-4 ${bookmarked ? "fill-[#0084e6] text-[#0084e6]" : "text-[#222222]"}`} />
                <span>{bookmarked ? dd.savedAction : dd.saveAction}</span>
              </button>
            </div>
          </div>

          {/* Subheader: Confidence, Airline & Freshness */}
          <div className="flex flex-wrap items-center gap-3 text-sm text-[#6a6a6a]">
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${confBadge.className}`}>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{confBadge.label}</span>
            </span>
            <span>·</span>
            <span className="text-[#222222] font-semibold">{deal.airline}</span>
            <span>·</span>
            <span>{deal.stops === 0 ? dd.directFlight : `${deal.stops} ${dd.stopsSuffix}`}</span>
            <span>·</span>
            <span>{deal.returnDate ? dd.roundTripAdult : dd.oneWayAdult}</span>
            <span>·</span>
            <span className="text-[#0068b8] font-medium flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{freshnessText}</span>
            </span>
            <span>·</span>
            <Link
              to={`/route/${deal.fromCode}-${deal.toCode}`}
              className="text-[#0068b8] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{dd.calendar90d}</span>
            </Link>
            <span>·</span>
            <Link
              to={`/advisor?origin=${encodeURIComponent(deal.fromCode)}`}
              className="text-[#0068b8] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>{dd.tripAdvisorCta}</span>
            </Link>
            <span>·</span>
            <Link
              to={`/calendar?origin=${encodeURIComponent(deal.fromCode)}`}
              className="text-[#0068b8] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{dd.travelCalendarCta}</span>
            </Link>
          </div>
        </div>

        {/* ── PHOTO HERO / SHOWCASE (Self-hosted WebP or Airport+Flag Illustration) ── */}
        <div className="relative aspect-[16/8] sm:aspect-[21/9] w-full overflow-hidden rounded-[14px] bg-[#f2f2f2] mb-10 shadow-xs">
          {heroWebp ? (
            <img
              src={heroWebp}
              alt={`${visual.city} (${deal.toCode}) - ${dd.heroFlightAltSuffix}`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              style={{
                background: `linear-gradient(135deg, ${visual.accentFrom} 0%, ${visual.accentTo} 100%)`,
              }}
              className="w-full h-full p-8 flex flex-col justify-between text-white"
            >
              <div className="flex items-center gap-3 text-2xl font-bold">
                <span>{visual.flag}</span>
                <span className="text-sm uppercase tracking-widest opacity-90">{visual.country}</span>
              </div>
              <div className="text-3xl sm:text-5xl font-extrabold tracking-wider">
                {deal.fromCode} → {visual.code}
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent flex items-end p-6">
            <div className="text-white">
              <span className="px-3 py-1 rounded-full bg-[#0068b8] text-xs font-bold shadow-xs">
                {deal.stops === 0 ? dd.heroDirectBadge : `${deal.stops} ${dd.heroStopsSuffix}`}
              </span>
              <p className="text-sm font-medium mt-1 text-white/90">
                {deal.from} ({deal.fromCode}) → {deal.to} ({deal.toCode}) · {deal.duration}
              </p>
            </div>
          </div>
        </div>

        {/* ── TWO-COLUMN AIRBNB LAYOUT ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">

          {/* LEFT COLUMN: 2 Cols — Details, Timeline, Amenities, History */}
          <div className="lg:col-span-2 space-y-10">

            {/* Airline & Itinerary Overview Header */}
            <div className="pb-8 border-b border-[#ebebeb]">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-[#222222]">
                    {dd.operatedBy} {deal.airline} {deal.airlineCode && `(${deal.airlineCode})`}
                  </h2>
                  <p className="text-sm text-[#6a6a6a] mt-1">
                    {dd.cabinEconomy} · {deal.returnDate ? dd.roundTrip : dd.oneWay}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-full bg-[#f7f7f7] border border-[#dddddd] flex items-center justify-center text-[#0084e6] shrink-0">
                  <Plane className="w-6 h-6 -rotate-45" />
                </div>
              </div>
            </div>

            {/* Cheaper Alternative Banner */}
            {cheaperAlternative && (() => {
              const cheaperPriceDisplay = formatCurrencyDisplay(cheaperAlternative.price, preferredCurrency);
              const cheaperDeltaDisplay = formatCurrencyDisplay(
                deal.price - cheaperAlternative.price,
                preferredCurrency,
              );
              return (
                <div className="rounded-[14px] border border-[#bae6fd] bg-[#f0f9ff] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-[#0369a1] flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#0084e6]" />
                      <span>{dd.cheaperAltTitle}</span>
                    </div>
                    <p className="text-xs text-[#0284c7] mt-1">
                      {cheaperAlternative.airline} ({cheaperAlternative.stops === 0 ? dd.directFlight : `${cheaperAlternative.stops} ${dd.stopsSuffix}`}) ·{" "}
                      <span className="font-bold">
                        {cheaperPriceDisplay.vndFormatted}
                        {cheaperPriceDisplay.referenceText && (
                          <span className="font-normal text-[#0369a1]"> ({cheaperPriceDisplay.referenceText})</span>
                        )}
                      </span>{" "}
                      ({dd.cheaperAltLowerPrefix} {cheaperDeltaDisplay.vndFormatted}
                      {cheaperDeltaDisplay.referenceText && ` · ${cheaperDeltaDisplay.referenceText}`})
                    </p>
                  </div>
                  <Link
                    to={`/deals/${cheaperAlternative.id}`}
                    className="px-4 py-2 rounded-xl bg-[#0084e6] hover:bg-[#006ec4] text-white text-xs font-bold shrink-0 transition-colors"
                  >
                    {dd.cheaperAltCta}
                  </Link>
                </div>
              );
            })()}

            {/* Flight Amenities Row (Airbnb Amenity Style) */}
            <div className="py-6 border-b border-[#ebebeb]">
              <h3 className="text-base font-bold text-[#222222] mb-4">{dd.amenitiesTitle}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm text-[#222222]">
                <div className="flex items-center gap-3">
                  <Luggage className="w-5 h-5 text-[#6a6a6a]" />
                  <span>{dd.carryOn7kg}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-[#6a6a6a]" />
                  <span>{dd.durationPrefix} {deal.duration}</span>
                </div>
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#0084e6]" />
                  <span>{dd.instantConfirm}</span>
                </div>
              </div>
            </div>

            {/* Timeline Segment Card */}
            <div className="py-6 border-b border-[#ebebeb]">
              <h3 className="text-base font-bold text-[#222222] mb-4">{dd.itineraryTitle}</h3>
              <div className="rounded-[14px] border border-[#dddddd] p-5 space-y-4 bg-white">
                <div className="flex items-start gap-4">
                  <div className="flex flex-col items-center">
                    <div className="w-3 h-3 rounded-full bg-[#0084e6]" />
                    <div className="w-0.5 h-12 bg-[#dddddd] my-1" />
                    <div className="w-3 h-3 rounded-full border-2 border-[#0084e6] bg-white" />
                  </div>
                  <div className="flex-1 space-y-6 text-sm">
                    <div>
                      <span className="font-bold text-[#222222]">{deal.from} ({deal.fromCode})</span>
                      <p className="text-xs text-[#6a6a6a]">{formattedDepartTime}</p>
                    </div>
                    <div>
                      <span className="font-bold text-[#222222]">{deal.to} ({deal.toCode})</span>
                      <p className="text-xs text-[#6a6a6a]">{formattedReturnTime || dd.sameDayArrival}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Matched Promotions (only rendered when active, source-cited offers match) */}
            {matchedPromotions.length > 0 && (
              <div className="py-6 border-b border-[#ebebeb]" data-testid="matched-promotions-section">
                <h3 className="text-base font-bold text-[#222222] mb-1">{dd.matchedPromosTitle}</h3>
                <p className="text-xs text-[#6a6a6a] mb-4">
                  {dd.matchedPromosSubtitle}
                </p>
                <div className="space-y-3">
                  {matchedPromotions.map(({ promotion, estimatedSaving }) => {
                    const validUntilLabel = new Date(promotion.validUntil).toLocaleDateString(dateLocale);
                    return (
                      <div
                        key={promotion.id}
                        className="rounded-[14px] border border-[#bae6fd] bg-[#f0f9ff] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-sm font-bold text-[#0369a1]">
                            <Sparkles className="w-4 h-4 text-[#0084e6] shrink-0" />
                            <span>{promotion.provider}</span>
                            {promotion.code && (
                              <span className="px-2 py-0.5 rounded-md bg-white border border-[#bae6fd] text-xs font-mono text-[#0369a1]">
                                {promotion.code}
                              </span>
                            )}
                          </div>
                          <span className="text-sm font-bold text-[#0068b8] tabular-nums">
                            {dd.estimatedSavingPrefix} -{formatVND(estimatedSaving)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#0284c7]">
                          <span>{dd.validUntilPrefix} {validUntilLabel}</span>
                          {promotion.minimumFare != null && promotion.minimumFare > 0 && (
                            <span>· {dd.minFarePrefix} {formatVND(promotion.minimumFare)}</span>
                          )}
                        </div>

                        {promotion.conditions.length > 0 && (
                          <ul className="list-disc list-inside text-xs text-[#3f3f3f] space-y-0.5">
                            {promotion.conditions.map((condition, idx) => (
                              <li key={`${promotion.id}-cond-${idx}`}>{condition}</li>
                            ))}
                          </ul>
                        )}

                        {isSourceCitedPromotion(promotion) && (
                          <div className="pt-1">
                            <a
                              href={promotion.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0068b8] hover:underline"
                            >
                              <span>{dd.sourcePrefix} {promotion.sourceLabel}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* True Cost Analyzer (Hidden fees & Baggage breakdown) */}
            <div className="py-6 border-b border-[#ebebeb]">
              <HiddenCostAnalyzer
                deal={deal}
                vietnamAirlinesComparableFare={vnComparableFare}
                locale={activeLocale}
                preferredCurrency={preferredCurrency}
              />

              {userPromotionEvaluation && (
                <div
                  data-testid="user-promotion-section"
                  className="mt-4 bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 bg-sky-50 text-[#0068b8] rounded-lg flex items-center justify-center shrink-0">
                        <Tag className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-stone-900 font-bold text-sm">
                            {dd.userPromoTitle}
                          </h3>
                          <span
                            data-testid="user-promo-epistemic-badge"
                            className="inline-flex items-center px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700"
                          >
                            {userPromotionEvaluation.epistemic} · {dd.userPromoBadgeSuffix}
                          </span>
                        </div>
                        <p className="text-stone-500 text-xs">
                          {dd.userPromoSubtitle}
                        </p>
                      </div>
                    </div>

                    {(userPromoDraft.label ||
                      userPromoDraft.amountText ||
                      userPromoDraft.maxDiscountText ||
                      userPromoDraft.minimumFareText) && (
                      <button
                        type="button"
                        data-testid="user-promo-reset-btn"
                        onClick={() => setUserPromoDraft(createInitialUserPromoDraft())}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{dd.userPromoReset}</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        {dd.userPromoLabelField}
                      </span>
                      <input
                        type="text"
                        data-testid="user-promo-label-input"
                        value={userPromoDraft.label}
                        onChange={(e) =>
                          setUserPromoDraft((prev) => ({ ...prev, label: e.target.value }))
                        }
                        placeholder={dd.userPromoLabelPlaceholder}
                        className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#0068b8]/30 focus:border-[#0068b8]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        {dd.userPromoKindField}
                      </span>
                      <select
                        data-testid="user-promo-kind-select"
                        value={userPromoDraft.kind}
                        onChange={(e) =>
                          setUserPromoDraft((prev) => ({
                            ...prev,
                            kind: e.target.value === "percent" ? "percent" : "fixed",
                          }))
                        }
                        className="w-full rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs text-stone-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#0068b8]/30 focus:border-[#0068b8]"
                      >
                        <option value="fixed">{dd.userPromoKindFixed}</option>
                        <option value="percent">{dd.userPromoKindPercent}</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        {userPromoDraft.kind === "percent" ? dd.userPromoAmountPercentField : dd.userPromoAmountFixedField}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step={userPromoDraft.kind === "percent" ? "1" : "10000"}
                        data-testid="user-promo-amount-input"
                        value={userPromoDraft.amountText}
                        onChange={(e) =>
                          setUserPromoDraft((prev) => ({ ...prev, amountText: e.target.value }))
                        }
                        placeholder={userPromoDraft.kind === "percent" ? dd.userPromoAmountPercentPlaceholder : dd.userPromoAmountFixedPlaceholder}
                        className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0068b8]/30 focus:border-[#0068b8]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        {dd.userPromoCapField}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="10000"
                        data-testid="user-promo-cap-input"
                        value={userPromoDraft.maxDiscountText}
                        onChange={(e) =>
                          setUserPromoDraft((prev) => ({
                            ...prev,
                            maxDiscountText: e.target.value,
                          }))
                        }
                        placeholder={dd.userPromoCapPlaceholder}
                        className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0068b8]/30 focus:border-[#0068b8]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        {dd.userPromoMinFareField}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="50000"
                        data-testid="user-promo-min-fare-input"
                        value={userPromoDraft.minimumFareText}
                        onChange={(e) =>
                          setUserPromoDraft((prev) => ({
                            ...prev,
                            minimumFareText: e.target.value,
                          }))
                        }
                        placeholder="0"
                        className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0068b8]/30 focus:border-[#0068b8]"
                      />
                    </label>
                  </div>

                  {userPromotionEvaluation.hasInput && (
                    <div
                      data-testid="user-promo-status"
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        userPromotionEvaluation.matched
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                          : "border-amber-200 bg-amber-50/70 text-amber-800"
                      }`}
                    >
                      {userPromotionEvaluation.reasonVi}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-xs">
                    <div>
                      <span className="text-[11px] text-stone-500 block">
                        {dd.userPromoObservedFareLabel}
                      </span>
                      <span
                        data-testid="user-promo-observed-fare"
                        className="font-semibold text-stone-900 tabular-nums"
                      >
                        <CurrencyValue
                          amountVnd={userPromotionEvaluation.observedBaseFareVnd}
                          preferredCurrency={preferredCurrency}
                        />
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-stone-500 block">
                        {dd.userPromoSavingLabel}
                      </span>
                      <span
                        data-testid="user-promo-saving"
                        className="font-semibold text-[#0068b8] tabular-nums"
                      >
                        <CurrencyValue
                          amountVnd={userPromotionEvaluation.estimatedSavingVnd}
                          preferredCurrency={preferredCurrency}
                          prefix="-"
                        />
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-stone-500 block">
                        {dd.userPromoAdjustedTotalLabel}
                      </span>
                      <span
                        data-testid="user-promo-adjusted-true-cost"
                        className="text-sm font-bold text-stone-900 tabular-nums"
                      >
                        <CurrencyValue
                          amountVnd={userPromotionEvaluation.adjustedTrueCostVnd}
                          preferredCurrency={preferredCurrency}
                        />
                      </span>
                    </div>
                  </div>

                  <div
                    data-testid="user-promo-disclosure"
                    className="flex items-start gap-2 text-[11px] text-stone-500 leading-relaxed"
                  >
                    <Info className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                    <p>{userPromotionEvaluation.disclosureVi}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Interactive N-Night Total Trip Budget Estimator */}
            {tripBudget && (
              <div className="py-6 border-b border-[#ebebeb]" data-testid="trip-budget-estimator">
                <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-5">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 bg-sky-50 text-[#0068b8] rounded-lg flex items-center justify-center shrink-0">
                        <Calculator className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-stone-900 font-bold text-sm">
                          {dd.budgetTitlePrefix} ({tripBudget.nights} {dd.nightsLabel} · {tripBudget.days} {dd.daysLabel})
                        </h3>
                        <p className="text-stone-500 text-xs">
                          {dd.budgetSubtitlePrefix}{" "}
                          {activeLocale === "en"
                            ? `${deal.to} (${tripBudget.reference.destinationCode})`
                            : tripBudget.reference.labelVi}
                        </p>
                      </div>
                    </div>

                    {Object.keys(budgetAssumptions).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setBudgetAssumptions({})}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{dd.budgetReset}</span>
                      </button>
                    )}
                  </div>

                  {/* Observed Flight Fact Banner (read-only) */}
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0369a1]">{dd.observedFlightTitle}</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-white text-[#0068b8] border-sky-200">
                          {dd.observedFlightBadge}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#0284c7] mt-0.5">
                        {dd.observedFlightNotePrefix} {deal.fromCode} → {deal.toCode} ({tripBudget.travelers} {dd.observedFlightNoteTravelers}), {dd.observedFlightNoteSuffix}
                      </p>
                    </div>
                    <div className="text-right text-base font-bold text-[#0369a1] tabular-nums">
                      {tripBudget.observedFlightTotalVnd !== null ? (
                        <CurrencyValue
                          amountVnd={tripBudget.observedFlightTotalVnd}
                          preferredCurrency={preferredCurrency}
                          referenceClassName="block text-[10px] font-normal text-[#0284c7] tabular-nums"
                        />
                      ) : (
                        dd.unknownLabel
                      )}
                    </div>
                  </div>

                  {/* Interactive Controls: Nights, Travelers, and Editable Destination Assumptions */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-stone-200 p-3 bg-stone-50/60">
                        <label htmlFor="budget-nights-input" className="block text-xs font-semibold text-stone-700 mb-1.5">
                          {dd.nightsInputLabel}
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBudgetNights((n) => Math.max(1, n - 1))}
                            className="w-8 h-8 rounded-lg border border-stone-300 bg-white text-stone-800 font-bold hover:bg-stone-100"
                            aria-label={dd.decreaseNightsAria}
                          >
                            -
                          </button>
                          <input
                            id="budget-nights-input"
                            type="number"
                            min={1}
                            max={60}
                            value={budgetNights}
                            onChange={(e) => {
                              const parsed = Number.parseInt(e.target.value, 10);
                              if (Number.isFinite(parsed)) {
                                setBudgetNights(Math.max(1, Math.min(60, parsed)));
                              }
                            }}
                            className="w-full text-center rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-bold text-stone-900 tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => setBudgetNights((n) => Math.min(60, n + 1))}
                            className="w-8 h-8 rounded-lg border border-stone-300 bg-white text-stone-800 font-bold hover:bg-stone-100"
                            aria-label={dd.increaseNightsAria}
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-stone-200 p-3 bg-stone-50/60">
                        <label htmlFor="budget-travelers-input" className="block text-xs font-semibold text-stone-700 mb-1.5">
                          {dd.travelersInputLabel}
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBudgetTravelers((t) => Math.max(1, t - 1))}
                            className="w-8 h-8 rounded-lg border border-stone-300 bg-white text-stone-800 font-bold hover:bg-stone-100"
                            aria-label={dd.decreaseTravelersAria}
                          >
                            -
                          </button>
                          <input
                            id="budget-travelers-input"
                            type="number"
                            min={1}
                            max={20}
                            value={budgetTravelers}
                            onChange={(e) => {
                              const parsed = Number.parseInt(e.target.value, 10);
                              if (Number.isFinite(parsed)) {
                                setBudgetTravelers(Math.max(1, Math.min(20, parsed)));
                              }
                            }}
                            className="w-full text-center rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-bold text-stone-900 tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => setBudgetTravelers((t) => Math.min(20, t + 1))}
                            className="w-8 h-8 rounded-lg border border-stone-300 bg-white text-stone-800 font-bold hover:bg-stone-100"
                            aria-label={dd.increaseTravelersAria}
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {(
                        [
                          {
                            key: "accommodationPerNightVnd",
                            label: dd.accommodationField,
                            value:
                              "accommodationPerNightVnd" in budgetAssumptions
                                ? budgetAssumptions.accommodationPerNightVnd
                                : tripBudget.reference.accommodationPerNightVnd,
                          },
                          {
                            key: "dailyMealsAndTransportVnd",
                            label: dd.mealsTransportField,
                            value:
                              "dailyMealsAndTransportVnd" in budgetAssumptions
                                ? budgetAssumptions.dailyMealsAndTransportVnd
                                : tripBudget.reference.dailyMealsAndTransportVnd,
                          },
                          {
                            key: "visaOrEntryFeeVnd",
                            label: dd.visaFeeField,
                            value:
                              "visaOrEntryFeeVnd" in budgetAssumptions
                                ? budgetAssumptions.visaOrEntryFeeVnd
                                : tripBudget.reference.visaOrEntryFeeVnd,
                          },
                          {
                            key: "travelInsurancePerTripVnd",
                            label: dd.insuranceField,
                            value:
                              "travelInsurancePerTripVnd" in budgetAssumptions
                                ? budgetAssumptions.travelInsurancePerTripVnd
                                : tripBudget.reference.travelInsurancePerTripVnd,
                          },
                        ] as const
                      ).map((field) => (
                        <div key={field.key} className="rounded-xl border border-stone-200 p-3 bg-white">
                          <label
                            htmlFor={`budget-${field.key}`}
                            className="block text-[11px] font-semibold text-stone-600 mb-1"
                          >
                            {field.label}
                          </label>
                          <input
                            id={`budget-${field.key}`}
                            type="number"
                            min={0}
                            step={50000}
                            value={field.value ?? ""}
                            placeholder={dd.assumptionPlaceholder}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              if (raw === "") {
                                setBudgetAssumptions((prev) => ({ ...prev, [field.key]: null }));
                                return;
                              }
                              const parsed = Number(raw);
                              if (Number.isFinite(parsed) && parsed >= 0) {
                                setBudgetAssumptions((prev) => ({ ...prev, [field.key]: Math.round(parsed) }));
                              }
                            }}
                            className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm font-semibold text-stone-900 tabular-nums placeholder:text-amber-700 placeholder:font-normal"
                          />
                        </div>
                      ))}

                      <div className="rounded-xl border border-stone-200 p-3 bg-white">
                        <label
                          htmlFor="budget-contingencyPercent"
                          className="block text-[11px] font-semibold text-stone-600 mb-1"
                        >
                          {dd.contingencyField}
                        </label>
                        <input
                          id="budget-contingencyPercent"
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          value={tripBudget.contingencyPercent}
                          onChange={(e) => {
                            const parsed = Number(e.target.value);
                            if (Number.isFinite(parsed) && parsed >= 0) {
                              setBudgetAssumptions((prev) => ({
                                ...prev,
                                contingencyPercent: Math.min(100, parsed),
                              }));
                            }
                          }}
                          className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm font-semibold text-stone-900 tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Itemized Breakdown */}
                  <div className="rounded-xl border border-stone-200 divide-y divide-stone-100 overflow-hidden">
                    {tripBudget.items.map((item) => {
                      const badge = getBudgetEpistemicBadge(item.epistemic, dd);
                      return (
                        <div
                          key={item.category}
                          className={`px-4 py-3 flex items-center justify-between gap-3 text-sm ${
                            item.isFlightFact ? "bg-sky-50/40" : "bg-white"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-stone-900">
                                {activeLocale === "en"
                                  ? item.category === "contingency"
                                    ? `${dd.budgetCategoryLabels[item.category]} (${tripBudget.contingencyPercent}%)`
                                    : dd.budgetCategoryLabels[item.category]
                                  : item.labelVi}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.className}`}>
                                {badge.label}
                              </span>
                            </div>
                            {activeLocale === "vi" && (
                              <p className="text-xs text-stone-500 mt-0.5">{item.detailVi}</p>
                            )}
                          </div>
                          <div className="text-right font-bold text-stone-900 tabular-nums shrink-0">
                            {item.amountVnd !== null ? (
                              <CurrencyValue
                                amountVnd={item.amountVnd}
                                preferredCurrency={preferredCurrency}
                              />
                            ) : (
                              <span className="text-amber-700 font-semibold">{dd.unknownLabel}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Totals Summary */}
                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-stone-700">
                      <span>{dd.summaryFlightLabel}</span>
                      <span className="text-right font-semibold tabular-nums">
                        {tripBudget.observedFlightTotalVnd !== null ? (
                          <CurrencyValue
                            amountVnd={tripBudget.observedFlightTotalVnd}
                            preferredCurrency={preferredCurrency}
                          />
                        ) : (
                          dd.unknownLabel
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-700">
                      <span>{dd.summaryDestinationPrefix} ({tripBudget.nights} {dd.nightsLabel})</span>
                      <span className="text-right font-semibold tabular-nums">
                        {tripBudget.estimatedDestinationTotalVnd !== null ? (
                          <CurrencyValue
                            amountVnd={tripBudget.estimatedDestinationTotalVnd}
                            preferredCurrency={preferredCurrency}
                          />
                        ) : (
                          dd.unknownLabel
                        )}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-stone-200 flex justify-between items-baseline text-base font-bold text-stone-900">
                      <span>{dd.summaryTotalPrefix} ({tripBudget.nights} {dd.nightsLabel})</span>
                      <span className="text-right text-[#0068b8] tabular-nums">
                        {tripBudget.estimatedTotalTripBudgetVnd !== null ? (
                          <CurrencyValue
                            amountVnd={tripBudget.estimatedTotalTripBudgetVnd}
                            preferredCurrency={preferredCurrency}
                          />
                        ) : (
                          dd.insufficientData
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Epistemic Note */}
                  <div className="flex items-start gap-2 text-xs text-stone-600 leading-relaxed">
                    <Info className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                    <div>
                      <p>
                        {activeLocale === "en"
                          ? dd.budgetAssumptionNote
                          : tripBudget.reference.assumptionNoteVi}
                      </p>
                      <p className="mt-1 text-stone-500">
                        {activeLocale === "en"
                          ? dd.budgetEpistemicDisclaimer
                          : tripBudget.epistemicDisclaimerVi}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Hotel Intelligence: Stay Tiers & Overnight-Transit Guidance */}
            {hotelIntelligence && (
              <div className="py-6 border-b border-[#ebebeb]" data-testid="hotel-intelligence-section">
                <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-5">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 bg-sky-50 text-[#0068b8] rounded-lg flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-stone-900 font-bold text-sm">
                          {dd.hotelTitlePrefix} ({hotelIntelligence.nights} {dd.nightsLabel} · {hotelIntelligence.rooms} {dd.roomsLabel})
                        </h3>
                        <p className="text-stone-500 text-xs">
                          {dd.hotelSubtitlePrefix}{" "}
                          {activeLocale === "en"
                            ? `${deal.to} (${hotelIntelligence.reference.destinationCode}) · ${dd.hotelSeasonLabels[hotelIntelligence.seasonAdjustment.season]}`
                            : `${hotelIntelligence.reference.labelVi} · ${hotelIntelligence.seasonAdjustment.labelVi} (${hotelIntelligence.seasonAdjustment.adjustmentLabelVi})`}
                        </p>
                      </div>
                    </div>

                    <span
                      data-testid="hotel-epistemic-badge"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border bg-stone-100 text-stone-700 border-stone-200"
                    >
                      <span className="font-mono text-[10px] uppercase tracking-wide text-stone-600">
                        {hotelIntelligence.epistemic}
                      </span>
                      <span>·</span>
                      <span>{dd.hotelEpistemicBadgeText}</span>
                    </span>
                  </div>

                  {/* Season & Room Context */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5">
                    <span>
                      {activeLocale === "en"
                        ? `${dd.hotelRoomsAssumptionPrefix} ${hotelIntelligence.rooms} ${dd.roomsLabel} · ${hotelIntelligence.travelers} ${dd.observedFlightNoteTravelers} ${dd.hotelRoomsAssumptionSuffix}`
                        : hotelIntelligence.roomsAssumptionVi}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: undefined, label: dd.hotelSeasons.flight_date },
                          { id: "low", label: dd.hotelSeasons.low },
                          { id: "shoulder", label: dd.hotelSeasons.shoulder },
                          { id: "peak", label: dd.hotelSeasons.peak },
                        ] as const
                      ).map((opt) => {
                        const active = hotelSeasonOverride === opt.id;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setHotelSeasonOverride(opt.id)}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors ${
                              active
                                ? "bg-[#0068b8] text-white border-[#0068b8]"
                                : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Stay Tiers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {hotelIntelligence.tiers.map((tier) => {
                      const isRecommended = tier.tier === hotelIntelligence.recommendedRegularTier;
                      return (
                        <div
                          key={tier.tier}
                          data-testid={`hotel-tier-${tier.tier}`}
                          className={`rounded-xl border p-3.5 space-y-2 ${
                            isRecommended
                              ? "border-sky-200 bg-sky-50/40"
                              : "border-stone-200 bg-white"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-stone-900">
                                  {activeLocale === "en"
                                    ? dd.hotelTierLabels[tier.tier]
                                    : tier.labelVi}
                                </span>
                                {isRecommended && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-100 text-[#0068b8]">
                                    {dd.hotelBalancedBadge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                                {activeLocale === "en"
                                  ? dd.hotelTierDescriptions[tier.tier]
                                  : tier.descriptionVi}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-stone-100">
                            <span className="text-sm font-bold text-stone-900 tabular-nums">
                              <CurrencyValue
                                amountVnd={tier.adjustedNightlyVnd}
                                preferredCurrency={preferredCurrency}
                                suffix={<span className="text-[11px] font-normal text-stone-500"> {dd.hotelPerNightSuffix}</span>}
                              />
                            </span>
                            <span className="text-right text-xs font-semibold text-[#0068b8] tabular-nums">
                              <CurrencyValue
                                amountVnd={
                                  tier.tier === "overnight_transit"
                                    ? tier.singleTransitNightVnd
                                    : tier.totalForNightsVnd
                                }
                                preferredCurrency={preferredCurrency}
                                prefix={
                                  tier.tier === "overnight_transit"
                                    ? `${dd.hotelTransitSingleNightPrefix} `
                                    : `${dd.hotelTotalPrefix} ${hotelIntelligence.nights} ${dd.nightsLabel}: `
                                }
                              />
                            </span>
                          </div>

                          <div className="text-[10px] text-stone-500 font-medium">
                            <span className="font-mono">{tier.epistemic}</span> ·{" "}
                            {activeLocale === "en"
                              ? dd.hotelTierAssumptionLabel
                              : tier.assumptionLabelVi}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Overnight-Transit Hotel Guidance */}
                  <div
                    data-testid="hotel-overnight-transit-guidance"
                    className={`rounded-xl border p-3.5 space-y-2 text-xs ${
                      hotelIntelligence.overnightTransitGuidance.status === "RECOMMENDED"
                        ? "bg-amber-50 border-amber-200 text-amber-950"
                        : hotelIntelligence.overnightTransitGuidance.status === "CHECK_LAYOVER"
                          ? "bg-sky-50/70 border-sky-200 text-sky-950"
                          : "bg-stone-50 border-stone-200 text-stone-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold">
                        <Moon className="w-4 h-4 shrink-0" />
                        <span>{dd.hotelTransitTitle}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          getTransitHotelBadge(hotelIntelligence.overnightTransitGuidance.status, dd).className
                        }`}
                      >
                        {getTransitHotelBadge(hotelIntelligence.overnightTransitGuidance.status, dd).label}
                      </span>
                    </div>
                    <p className="font-medium">
                      {activeLocale === "en"
                        ? dd.overnightTransitReasons[hotelIntelligence.overnightTransitGuidance.status]
                        : hotelIntelligence.overnightTransitGuidance.reasonVi}
                    </p>
                    <p className="text-stone-600 leading-relaxed">
                      {activeLocale === "en"
                        ? dd.overnightTransitGuidances[hotelIntelligence.overnightTransitGuidance.status]
                        : hotelIntelligence.overnightTransitGuidance.guidanceVi}
                    </p>
                    {hotelIntelligence.overnightTransitGuidance.mayNeedTransitHotel && (
                      <div className="pt-1 border-t border-current/10 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold tabular-nums">
                          <CurrencyValue
                            amountVnd={hotelIntelligence.overnightTransitGuidance.estimatedTransitNightCostVnd}
                            preferredCurrency={preferredCurrency}
                            prefix={`${dd.hotelTransitCostPrefix} `}
                          />
                        </span>
                        <span className="text-[11px] text-stone-500">
                          {activeLocale === "en"
                            ? dd.hotelTierAssumptionLabel
                            : hotelIntelligence.overnightTransitGuidance.assumptionLabelVi}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Non-Live ASSUMED_REFERENCE Disclosure */}
                  <div
                    data-testid="hotel-non-live-disclosure"
                    className="flex items-start gap-2 text-xs text-stone-600 leading-relaxed"
                  >
                    <Info className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                    <div>
                      <p>
                        {activeLocale === "en"
                          ? dd.hotelAssumptionNote
                          : hotelIntelligence.reference.assumptionNoteVi}
                      </p>
                      <p className="mt-1 text-stone-500">
                        <span className="font-mono text-[11px]">{hotelIntelligence.epistemic}</span> (non-live):{" "}
                        {activeLocale === "en"
                          ? dd.nonLiveHotelDisclosure
                          : hotelIntelligence.nonLiveDisclosureVi}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Vietnamese-Passport Visa & Transit-Visa Intelligence */}
            {visaGuidance && (
              <div className="py-6 border-b border-[#ebebeb]" data-testid="visa-requirements-section">
                <div className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 bg-sky-50 text-[#0068b8] rounded-lg flex items-center justify-center shrink-0">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-stone-900 font-bold text-sm">
                          {dd.visaTitle}
                        </h3>
                        <p className="text-stone-500 text-xs">
                          {dd.visaDestinationPrefix}{" "}
                          {activeLocale === "en"
                            ? `${deal.to} (${visaGuidance.destinationCode})`
                            : `${visaGuidance.countryNameVi} (${visaGuidance.destinationCode})`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                          getVisaStatusBadge(visaGuidance.entryStatus, dd).className
                        }`}
                      >
                        {activeLocale === "en"
                          ? getVisaStatusBadge(visaGuidance.entryStatus, dd).label
                          : visaGuidance.entryStatusLabelVi}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border tabular-nums ${
                          visaGuidance.isUnknownFee
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-stone-100 text-stone-700 border-stone-200"
                        }`}
                      >
                        {visaGuidance.referenceFeeVnd !== null
                          ? `${activeLocale === "en" ? dd.epistemicBadges.ASSUMED_REFERENCE : visaGuidance.feeEpistemicLabelVi}: ${formatVND(visaGuidance.referenceFeeVnd)}`
                          : `${activeLocale === "en" ? dd.unknownLabel : visaGuidance.feeEpistemicLabelVi} ${dd.visaFeeSuffix}`}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-stone-700 space-y-1.5 leading-relaxed">
                    <p className="font-medium text-stone-900">
                      {activeLocale === "en"
                        ? dd.visaStatusSummaries[visaGuidance.entryStatus]
                        : visaGuidance.summaryVi}
                    </p>
                    {activeLocale === "en" ? (
                      <ul className="list-disc list-inside text-stone-600 space-y-1">
                        <li>
                          {dd.visaMaxStayLabel}{" "}
                          {visaGuidance.maxStayDays !== null
                            ? `${dd.visaMaxStayDaysPrefix} ${visaGuidance.maxStayDays} ${dd.daysLabel}`
                            : visaGuidance.entryStatus === "DOMESTIC"
                              ? dd.visaDomesticUnlimited
                              : dd.unknownLabel}
                        </li>
                        {visaGuidance.passportValidityMonths > 0 && (
                          <li>
                            {dd.visaPassportLabel} {dd.visaPassportValidityPrefix}{" "}
                            {visaGuidance.passportValidityMonths} {dd.monthsUnit}
                          </li>
                        )}
                        <li>{dd.visaEntryNotesByStatus[visaGuidance.entryStatus]}</li>
                      </ul>
                    ) : (
                      visaGuidance.entryNotesVi.length > 0 && (
                        <ul className="list-disc list-inside text-stone-600 space-y-1">
                          {visaGuidance.entryNotesVi.map((note, idx) => (
                            <li key={`visa-note-${idx}`}>{note}</li>
                          ))}
                        </ul>
                      )
                    )}
                  </div>

                  {/* Connection Type Selector for Transit-Visa Check */}
                  <div className="pt-2 border-t border-stone-100 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-700">
                        {dd.visaConnectionPrompt}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: "DIRECT", label: dd.connectionTypes.DIRECT },
                            { id: "PROTECTED_LAYOVER", label: dd.connectionTypes.PROTECTED_LAYOVER },
                            { id: "SELF_TRANSFER", label: dd.connectionTypes.SELF_TRANSFER },
                            { id: "SEPARATE_TICKET", label: dd.connectionTypes.SEPARATE_TICKET },
                          ] as const
                        ).map((opt) => {
                          const active = visaGuidance.transit.connectionType === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setConnectionTypeOverride(opt.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                                active
                                  ? "bg-[#0068b8] text-white border-[#0068b8]"
                                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {visaGuidance.transit.hasTransitWarning && (
                      <div
                        data-testid="transit-visa-warning"
                        className={`rounded-xl border p-3.5 space-y-2 text-xs ${
                          visaGuidance.transit.riskLevel === "high"
                            ? "bg-rose-50 border-rose-200 text-rose-900"
                            : "bg-amber-50 border-amber-200 text-amber-900"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-bold">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>
                            {visaGuidance.transit.isSelfTransferOrSeparateTicket
                              ? dd.transitWarningSelfTransfer
                              : dd.transitWarningLayover}
                            {visaGuidance.transit.transitHubLabel
                              ? ` · ${visaGuidance.transit.transitHubLabel}`
                              : ""}
                          </span>
                        </div>
                        {activeLocale === "en" ? (
                          <>
                            <ul className="list-disc list-inside space-y-1">
                              <li>
                                {visaGuidance.transit.isSelfTransferOrSeparateTicket
                                  ? dd.transitWarningSelfTransferDetail
                                  : dd.transitWarningLayoverDetail}
                              </li>
                            </ul>
                            <div className="pt-1 border-t border-current/15">
                              <p className="font-semibold mb-1">{dd.transitChecklistHeading}</p>
                              <ul className="list-disc list-inside space-y-0.5 opacity-90">
                                {dd.transitChecklistItems.map((item, idx) => (
                                  <li key={`transit-check-${idx}`}>{item}</li>
                                ))}
                              </ul>
                            </div>
                          </>
                        ) : (
                          <>
                            <ul className="list-disc list-inside space-y-1">
                              {visaGuidance.transit.warningsVi.map((warning, idx) => (
                                <li key={`transit-warn-${idx}`}>{warning}</li>
                              ))}
                            </ul>
                            {visaGuidance.transit.checklistVi.length > 0 && (
                              <div className="pt-1 border-t border-current/15">
                                <p className="font-semibold mb-1">{dd.transitChecklistHeading}</p>
                                <ul className="list-disc list-inside space-y-0.5 opacity-90">
                                  {visaGuidance.transit.checklistVi.map((item, idx) => (
                                    <li key={`transit-check-${idx}`}>{item}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-start gap-2 text-[11px] text-stone-500 leading-relaxed">
                    <Info className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                    <p>
                      {activeLocale === "en"
                        ? dd.visaEpistemicDisclaimer
                        : visaGuidance.epistemicDisclaimerVi}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Price History Chart */}
            <div className="py-6 border-b border-[#ebebeb]">
              <h3 className="text-base font-bold text-[#222222] mb-2">{dd.priceHistoryTitle}</h3>
              <p className="text-xs text-[#6a6a6a] mb-4">
                {dd.priceHistorySubtitle}
              </p>
              {priceHistory.length > 0 ? (
                <React.Suspense fallback={<div className="h-48 rounded-[14px] bg-[#f7f7f7] animate-pulse" />}>
                  <PriceHistoryChart
                    data={priceHistory}
                    currentPrice={deal.price}
                    normalPrice={cohort.cohortMedian || deal.normalPrice}
                  />
                </React.Suspense>
              ) : (
                <div className="rounded-[14px] border border-[#ebebeb] bg-[#f7f7f7] p-6 text-center text-xs text-[#6a6a6a]">
                  {dd.priceHistoryEmpty}
                </div>
              )}
            </div>

          </div>

          {/* RIGHT COLUMN: 1 Col — Airbnb Sticky Reservation Card */}
          <div className="lg:col-span-1 lg:sticky lg:top-28">
            <div className="rounded-[14px] border border-[#dddddd] shadow-[0_6px_20px_rgba(0,0,0,0.08)] p-6 bg-white space-y-6">

              {/* Card Header: Price per person */}
              <div className="border-b border-[#ebebeb] pb-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-2xl font-bold text-[#222222] tabular-nums">
                      {formatVND(deal.price)}
                    </span>
                    <span className="text-sm text-[#6a6a6a]"> {dd.perPassenger}</span>
                  </div>
                  {cohort.isDiscounted && (
                    <span className="text-xs font-bold text-[#0084e6] flex items-center gap-1">
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>{dd.discountPrefix} {cohort.deltaPercent}%</span>
                    </span>
                  )}
                </div>
                {convertedDealPrice && (
                  <p
                    data-testid="deal-detail-reference-currency"
                    className="mt-1.5 text-xs text-[#6a6a6a] tabular-nums leading-relaxed"
                  >
                    ≈ {convertedDealPrice.formatted} · {convertedDealPrice.disclaimer}
                  </p>
                )}
              </div>

              {/* Segmented Reservation Input Box */}
              <div className="rounded-xl border border-[#c1c1c1] overflow-hidden text-xs">
                <div className="p-3 border-b border-[#c1c1c1] bg-white">
                  <span className="block text-[10px] font-bold text-[#222222] uppercase tracking-wider">{dd.routeLabel}</span>
                  <span className="text-sm font-semibold text-[#222222]">{deal.fromCode} → {deal.toCode}</span>
                </div>
                <div className="p-3 bg-white">
                  <span className="block text-[10px] font-bold text-[#222222] uppercase tracking-wider">{dd.departDateLabel}</span>
                  <span className="text-xs text-[#222222]">{formattedDepartTime}</span>
                </div>
              </div>

              {/* Partner Affiliate Disclosure Badge when applicable (Phase 4.6) */}
              {isPartnerAffiliateDeal(deal) && (
                <div
                  data-testid="affiliate-disclosure-badge"
                  className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-950"
                >
                  <span className="font-bold">{dd.affiliateBadge}</span>
                  <span className="text-[11px] text-amber-900">
                    {deal.affiliateNetwork === "travelpayouts" ? "Travelpayouts / Aviasales" : deal.affiliateNetwork}
                  </span>
                </div>
              )}

              {/* Primary CTA Button */}
              <button
                type="button"
                onClick={handleVerifyClick}
                className="w-full py-3.5 px-6 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white font-bold text-base transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer active:scale-[0.98]"
              >
                <span>
                  {isPartnerAffiliateDeal(deal)
                    ? dd.ctaAffiliate
                    : dd.ctaGoogleFlights}
                </span>
                <ExternalLink className="w-4 h-4" />
              </button>

              <p className="text-center text-xs text-[#6a6a6a]">
                {isPartnerAffiliateDeal(deal)
                  ? dd.disclosureAffiliate
                  : dd.disclosureNonAffiliate}
              </p>

              {/* Price Calculation Breakdown */}
              <div className="space-y-3 pt-4 border-t border-[#ebebeb] text-sm text-[#222222]">
                <div className="flex justify-between">
                  <span className="underline text-[#6a6a6a]">{dd.baseFareLabel}</span>
                  <span>{formatVND(deal.price)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="underline text-[#6a6a6a]">{dd.taxesFeesLabel}</span>
                  <span className="text-emerald-700 font-medium">{dd.includedLabel}</span>
                </div>
                {deal.normalPrice > deal.price && (
                  <div className="flex justify-between text-[#0084e6]">
                    <span>{dd.estimatedSavingLabel}</span>
                    <span className="font-semibold">-{formatVND(deal.normalPrice - deal.price)}</span>
                  </div>
                )}
                <div className="pt-3 border-t border-[#ebebeb] flex justify-between font-bold text-base">
                  <span>{dd.totalPaymentLabel}</span>
                  <span className="text-right tabular-nums">
                    <span>{formatVND(deal.price)}</span>
                    {convertedDealPrice && (
                      <span className="block text-xs font-normal text-[#6a6a6a]">
                        ≈ {convertedDealPrice.formatted} {dd.referenceSuffix}
                      </span>
                    )}
                  </span>
                </div>
              </div>

              {/* Watch alert button */}
              <button
                type="button"
                onClick={() => setWatchOpen(true)}
                className="w-full py-2.5 px-4 rounded-xl border border-[#dddddd] text-xs font-semibold text-[#222222] hover:bg-[#f7f7f7] transition-colors flex items-center justify-center gap-2"
              >
                <Bell className="w-3.5 h-3.5 text-[#0084e6]" />
                <span>{dd.watchButton}</span>
              </button>

            </div>
          </div>

        </div>

        {/* ── METHODOLOGY & DECISION EVIDENCE DETAILS ── */}
        <section className="mt-12 rounded-[14px] border border-[#dddddd] bg-[#f7f7f7] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#222222]">
            <ShieldCheck className="w-5 h-5 text-[#0084e6]" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#222222]">{dd.evidenceHeading}</h3>
          </div>
          <p className="text-[#3f3f3f] text-sm leading-relaxed">
            {deal.aiReasoning || deal.aiInsight?.reason || cohort.comparisonExplanation}
          </p>
          <div className="text-xs text-[#6a6a6a] border-t border-[#dddddd] pt-3 leading-relaxed">
            {dd.evidencePrinciple}
          </div>
        </section>

        {preferredCurrency !== "VND" && (
          <p
            data-testid="deal-detail-currency-disclaimer"
            className="mt-6 text-[11px] text-[#6a6a6a] leading-relaxed"
          >
            {activeLocale === "en" ? dict.disclosures.currencyDisclaimer : REFERENCE_RATE_DISCLAIMER}
          </p>
        )}

      </div>

      {/* ── MOBILE STICKY BOTTOM BAR (Viewport < lg) ── */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#ebebeb] px-6 py-3 flex items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="text-lg font-bold text-[#222222] tabular-nums">
            {formatVND(deal.price)}
            <span className="text-xs font-normal text-[#6a6a6a]"> {dd.perPassenger}</span>
          </div>
          {convertedDealPrice && (
            <div className="text-[11px] text-[#6a6a6a] tabular-nums">
              ≈ {convertedDealPrice.formatted} {dd.referenceSuffix}
            </div>
          )}
          <div className="text-[11px] text-[#0084e6] font-medium">
            {cohort.isDiscounted ? `${dd.mobileDiscountPrefix} ${cohort.deltaPercent}%` : dd.mobileObservedFare}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWatchOpen(true)}
            className="p-3 rounded-xl border border-[#dddddd] text-[#222222] hover:bg-[#f7f7f7]"
            aria-label={dd.mobileWatchAria}
          >
            <Bell className="w-4 h-4 text-[#0084e6]" />
          </button>

          <button
            type="button"
            onClick={handleVerifyClick}
            className="px-5 py-3 rounded-xl bg-[#0084e6] hover:bg-[#006ec4] text-white text-sm font-bold flex items-center gap-1.5 shadow-xs"
          >
            <span>
              {deal.linkKind === "live_affiliate" ? dd.mobileCtaAffiliate : dd.mobileCtaDefault}
            </span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <WatchModal
        isOpen={watchOpen}
        onClose={() => setWatchOpen(false)}
        initialOrigin={deal.fromCode}
        initialDestination={deal.toCode}
        currentPrice={deal.price}
        sourceContext="deal_detail"
      />
    </main>
  );
}
