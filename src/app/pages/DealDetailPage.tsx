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
} from "lucide-react";
import { getDealById, getPriceHistory, getObservedFares, getFareObservations, formatFreshnessAgeVi } from "../data/api";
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
import { matchPromotions } from "../domain/promotionMatching";
import { PROMOTION_CATALOG, isSourceCitedPromotion } from "../domain/promotionCatalog";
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
import { getPreferredCurrency, getUserPreferences, subscribeCurrencyChange } from "../lib/preferences";

function getVisaStatusBadge(status: VisaEntryStatus): { label: string; className: string } {
  switch (status) {
    case "DOMESTIC":
    case "VISA_EXEMPT":
      return {
        label: status === "DOMESTIC" ? "Nội địa" : "Miễn thị thực",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "EVISA_OR_CONDITIONAL":
      return {
        label: "E-visa / Có điều kiện",
        className: "bg-sky-50 text-[#0068b8] border-sky-200",
      };
    case "VISA_REQUIRED":
      return {
        label: "Cần xin visa",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "UNKNOWN":
    default:
      return {
        label: "Chưa rõ",
        className: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

function getBudgetEpistemicBadge(epistemic: TripBudgetEpistemic): { label: string; className: string } {
  switch (epistemic) {
    case "OBSERVED_FLIGHT":
      return {
        label: "Quan sát thực tế",
        className: "bg-sky-50 text-[#0068b8] border-sky-200",
      };
    case "USER_ADJUSTED":
      return {
        label: "Bạn tự chỉnh",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "UNKNOWN":
      return {
        label: "Chưa rõ",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "ASSUMED_REFERENCE":
    default:
      return {
        label: "Giả định tham chiếu",
        className: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

function getTransitHotelBadge(status: TransitHotelStatus): { label: string; className: string } {
  switch (status) {
    case "RECOMMENDED":
      return {
        label: "Nên dự trù khách sạn quá cảnh",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "CHECK_LAYOVER":
      return {
        label: "Kiểm tra giờ quá cảnh",
        className: "bg-sky-50 text-[#0068b8] border-sky-200",
      };
    case "NOT_NEEDED":
    default:
      return {
        label: "Không cần khách sạn quá cảnh",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
  }
}

const PriceHistoryChart = React.lazy(async () => ({
  default: (await import("../components/PriceHistoryChart")).PriceHistoryChart,
}));

export interface DealDetailPageProps {
  initialDeal?: Deal | null;
  initialUserPromotion?: Partial<UserPromotionInput>;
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
  initialDeal = null,
  initialUserPromotion,
}: DealDetailPageProps) {
  const { id } = useParams();
  const [deal, setDeal] = useState<Deal | null>(initialDeal);
  const [loading, setLoading] = useState(!initialDeal);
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
    async function loadDeal() {
      if (!id) return;
      const data = await getDealById(id);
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
        const [history, observations] = await Promise.all([
          getPriceHistory(data.fromCode, data.toCode),
          getFareObservations(data.fromCode, data.toCode),
        ]);
        setPriceHistory(history);
        setFareObservations(observations);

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
      }
      setLoading(false);
    }
    void loadDeal();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center pt-20">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#0084e6] border-t-transparent" />
      </div>
    );
  }

  if (!deal) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-4 pt-20">
        <h2 className="text-xl font-bold text-[#222222] mb-4">Không tìm thấy cơ hội này</h2>
        <Link to="/deals" className="text-[#0084e6] flex items-center gap-2 hover:underline font-semibold text-sm">
          <ChevronLeft className="w-4 h-4" /> Quay lại danh sách cơ hội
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

  const formattedDepartTime = new Date(deal.departDate).toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const formattedReturnTime = deal.returnDate
    ? new Date(deal.returnDate).toLocaleDateString("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : null;

  const confBadge = getConfidenceBadgeInfo(deal.confidence);
  const freshnessText = formatFreshnessAgeVi(deal.freshnessMinutes, deal.observedAt);
  const matchedPromotions = matchPromotions(deal, PROMOTION_CATALOG);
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
                Chuyến bay {deal.from} ({deal.fromCode}) đến {deal.to} ({deal.toCode}) · {deal.country}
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
                <span>Chia sẻ</span>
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
                <span>{bookmarked ? "Đã lưu" : "Lưu"}</span>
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
            <span>{deal.stops === 0 ? "Bay thẳng" : `${deal.stops} điểm dừng`}</span>
            <span>·</span>
            <span>{deal.returnDate ? "Khứ hồi · 1 người lớn" : "Một chiều · 1 người lớn"}</span>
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
              <span>Lịch giá 90 ngày</span>
            </Link>
          </div>
        </div>

        {/* ── PHOTO HERO / SHOWCASE (Self-hosted WebP or Airport+Flag Illustration) ── */}
        <div className="relative aspect-[16/8] sm:aspect-[21/9] w-full overflow-hidden rounded-[14px] bg-[#f2f2f2] mb-10 shadow-xs">
          {heroWebp ? (
            <img
              src={heroWebp}
              alt={`${visual.city} (${deal.toCode}) - Chuyến bay`}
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
                {deal.stops === 0 ? "Chuyến bay thẳng" : `${deal.stops} chặng dừng`}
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
                    Khai thác bởi {deal.airline} {deal.airlineCode && `(${deal.airlineCode})`}
                  </h2>
                  <p className="text-sm text-[#6a6a6a] mt-1">
                    Hạng vé Phổ thông (Economy) · {deal.returnDate ? "Khứ hồi" : "Một chiều"}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-full bg-[#f7f7f7] border border-[#dddddd] flex items-center justify-center text-[#0084e6] shrink-0">
                  <Plane className="w-6 h-6 -rotate-45" />
                </div>
              </div>
            </div>

            {/* Cheaper Alternative Banner */}
            {cheaperAlternative && (
              <div className="rounded-[14px] border border-[#bae6fd] bg-[#f0f9ff] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-[#0369a1] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#0084e6]" />
                    <span>Lựa chọn vé rẻ hơn cho hành trình này</span>
                  </div>
                  <p className="text-xs text-[#0284c7] mt-1">
                    {cheaperAlternative.airline} ({cheaperAlternative.stops === 0 ? "Bay thẳng" : `${cheaperAlternative.stops} điểm dừng`}) ·{" "}
                    <span className="font-bold">{formatVND(cheaperAlternative.price)}</span> (Thấp hơn {formatVND(deal.price - cheaperAlternative.price)})
                  </p>
                </div>
                <Link
                  to={`/deals/${cheaperAlternative.id}`}
                  className="px-4 py-2 rounded-xl bg-[#0084e6] hover:bg-[#006ec4] text-white text-xs font-bold shrink-0 transition-colors"
                >
                  Xem ngay
                </Link>
              </div>
            )}

            {/* Flight Amenities Row (Airbnb Amenity Style) */}
            <div className="py-6 border-b border-[#ebebeb]">
              <h3 className="text-base font-bold text-[#222222] mb-4">Tiện ích chuyến bay</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm text-[#222222]">
                <div className="flex items-center gap-3">
                  <Luggage className="w-5 h-5 text-[#6a6a6a]" />
                  <span>Hành lý xách tay 7kg</span>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="w-5 h-5 text-[#6a6a6a]" />
                  <span>Thời gian {deal.duration}</span>
                </div>
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#0084e6]" />
                  <span>Xác nhận vé tức thì</span>
                </div>
              </div>
            </div>

            {/* Timeline Segment Card */}
            <div className="py-6 border-b border-[#ebebeb]">
              <h3 className="text-base font-bold text-[#222222] mb-4">Lịch trình chi tiết</h3>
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
                      <p className="text-xs text-[#6a6a6a]">{formattedReturnTime || "Hạ cánh cùng ngày"}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Matched Promotions (only rendered when active, source-cited offers match) */}
            {matchedPromotions.length > 0 && (
              <div className="py-6 border-b border-[#ebebeb]" data-testid="matched-promotions-section">
                <h3 className="text-base font-bold text-[#222222] mb-1">Ưu đãi áp dụng</h3>
                <p className="text-xs text-[#6a6a6a] mb-4">
                  Chỉ hiển thị ưu đãi còn hiệu lực, có nguồn xác thực và đáp ứng điều kiện giá vé tối thiểu.
                </p>
                <div className="space-y-3">
                  {matchedPromotions.map(({ promotion, estimatedSaving }) => {
                    const validUntilLabel = new Date(promotion.validUntil).toLocaleDateString("vi-VN");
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
                            Tiết kiệm ước tính -{formatVND(estimatedSaving)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#0284c7]">
                          <span>Hiệu lực đến {validUntilLabel}</span>
                          {promotion.minimumFare != null && promotion.minimumFare > 0 && (
                            <span>· Giá vé tối thiểu {formatVND(promotion.minimumFare)}</span>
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
                              <span>Nguồn: {promotion.sourceLabel}</span>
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
              <HiddenCostAnalyzer deal={deal} vietnamAirlinesComparableFare={vnComparableFare} />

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
                            Áp dụng ưu đãi thẻ ngân hàng / mã giảm giá của bạn
                          </h3>
                          <span
                            data-testid="user-promo-epistemic-badge"
                            className="inline-flex items-center px-2 py-0.5 rounded-full border border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-700"
                          >
                            {userPromotionEvaluation.epistemic} · Bạn tự nhập
                          </span>
                        </div>
                        <p className="text-stone-500 text-xs">
                          Thử quy tắc giảm cố định (VND) hoặc giảm theo % có trần và giá vé tối thiểu mà không thay đổi giá vé quan sát.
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
                        <span>Xóa ưu đãi</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        Tên thẻ / mã hãng
                      </span>
                      <input
                        type="text"
                        data-testid="user-promo-label-input"
                        value={userPromoDraft.label}
                        onChange={(e) =>
                          setUserPromoDraft((prev) => ({ ...prev, label: e.target.value }))
                        }
                        placeholder="VD: Thẻ VIB / Voucher"
                        className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#0068b8]/30 focus:border-[#0068b8]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        Hình thức giảm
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
                        <option value="fixed">Giảm cố định (VND)</option>
                        <option value="percent">Giảm theo % (có trần)</option>
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        {userPromoDraft.kind === "percent" ? "Mức giảm (%)" : "Số tiền giảm (VND)"}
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
                        placeholder={userPromoDraft.kind === "percent" ? "VD: 15" : "VD: 300000"}
                        className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0068b8]/30 focus:border-[#0068b8]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        Giảm tối đa (VND)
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
                        placeholder="Không giới hạn"
                        className="w-full rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0068b8]/30 focus:border-[#0068b8]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-semibold text-stone-600">
                        Giá vé tối thiểu (VND)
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
                        Giá vé quan sát gốc (giữ nguyên)
                      </span>
                      <span
                        data-testid="user-promo-observed-fare"
                        className="font-semibold text-stone-900 tabular-nums"
                      >
                        {formatVND(userPromotionEvaluation.observedBaseFareVnd)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-stone-500 block">
                        Giảm ước tính từ ưu đãi bạn nhập
                      </span>
                      <span
                        data-testid="user-promo-saving"
                        className="font-semibold text-[#0068b8] tabular-nums"
                      >
                        -{formatVND(userPromotionEvaluation.estimatedSavingVnd)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-stone-500 block">
                        Tổng chi phí thật sau ưu đãi tự nhập
                      </span>
                      <span
                        data-testid="user-promo-adjusted-true-cost"
                        className="text-sm font-bold text-stone-900 tabular-nums"
                      >
                        {formatVND(userPromotionEvaluation.adjustedTrueCostVnd)}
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
                          Dự toán tổng ngân sách chuyến đi ({tripBudget.nights} đêm · {tripBudget.days} ngày)
                        </h3>
                        <p className="text-stone-500 text-xs">
                          Tách bạch giá vé máy bay quan sát và giả định chi phí tại {tripBudget.reference.labelVi}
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
                        <span>Khôi phục tham chiếu</span>
                      </button>
                    )}
                  </div>

                  {/* Observed Flight Fact Banner (read-only) */}
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#0369a1]">Giá vé máy bay quan sát</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-white text-[#0068b8] border-sky-200">
                          Quan sát thực tế
                        </span>
                      </div>
                      <p className="text-[11px] text-[#0284c7] mt-0.5">
                        Dữ liệu vé của chặng {deal.fromCode} → {deal.toCode} ({tripBudget.travelers} khách), không bị thay đổi bởi giả định điểm đến.
                      </p>
                    </div>
                    <div className="text-base font-bold text-[#0369a1] tabular-nums">
                      {tripBudget.observedFlightTotalVnd !== null
                        ? formatVND(tripBudget.observedFlightTotalVnd)
                        : "Chưa rõ"}
                    </div>
                  </div>

                  {/* Interactive Controls: Nights, Travelers, and Editable Destination Assumptions */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-stone-200 p-3 bg-stone-50/60">
                        <label htmlFor="budget-nights-input" className="block text-xs font-semibold text-stone-700 mb-1.5">
                          Số đêm lưu trú (N đêm)
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBudgetNights((n) => Math.max(1, n - 1))}
                            className="w-8 h-8 rounded-lg border border-stone-300 bg-white text-stone-800 font-bold hover:bg-stone-100"
                            aria-label="Giảm số đêm"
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
                            aria-label="Tăng số đêm"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-stone-200 p-3 bg-stone-50/60">
                        <label htmlFor="budget-travelers-input" className="block text-xs font-semibold text-stone-700 mb-1.5">
                          Số hành khách
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setBudgetTravelers((t) => Math.max(1, t - 1))}
                            className="w-8 h-8 rounded-lg border border-stone-300 bg-white text-stone-800 font-bold hover:bg-stone-100"
                            aria-label="Giảm số khách"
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
                            aria-label="Tăng số khách"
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
                            label: "Lưu trú / đêm (VND)",
                            value:
                              "accommodationPerNightVnd" in budgetAssumptions
                                ? budgetAssumptions.accommodationPerNightVnd
                                : tripBudget.reference.accommodationPerNightVnd,
                          },
                          {
                            key: "dailyMealsAndTransportVnd",
                            label: "Ăn uống & đi lại / ngày (VND)",
                            value:
                              "dailyMealsAndTransportVnd" in budgetAssumptions
                                ? budgetAssumptions.dailyMealsAndTransportVnd
                                : tripBudget.reference.dailyMealsAndTransportVnd,
                          },
                          {
                            key: "visaOrEntryFeeVnd",
                            label: "Visa / nhập cảnh / khách (VND)",
                            value:
                              "visaOrEntryFeeVnd" in budgetAssumptions
                                ? budgetAssumptions.visaOrEntryFeeVnd
                                : tripBudget.reference.visaOrEntryFeeVnd,
                          },
                          {
                            key: "travelInsurancePerTripVnd",
                            label: "Bảo hiểm / khách (VND)",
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
                            placeholder="Chưa rõ — tự nhập"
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
                          Dự phòng phát sinh (%)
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
                      const badge = getBudgetEpistemicBadge(item.epistemic);
                      return (
                        <div
                          key={item.category}
                          className={`px-4 py-3 flex items-center justify-between gap-3 text-sm ${
                            item.isFlightFact ? "bg-sky-50/40" : "bg-white"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-stone-900">{item.labelVi}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.className}`}>
                                {badge.label}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">{item.detailVi}</p>
                          </div>
                          <div className="font-bold text-stone-900 tabular-nums shrink-0">
                            {item.amountVnd !== null ? formatVND(item.amountVnd) : (
                              <span className="text-amber-700 font-semibold">Chưa rõ</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Totals Summary */}
                  <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-stone-700">
                      <span>Vé máy bay quan sát</span>
                      <span className="font-semibold tabular-nums">
                        {tripBudget.observedFlightTotalVnd !== null ? formatVND(tripBudget.observedFlightTotalVnd) : "Chưa rõ"}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-700">
                      <span>Chi phí giả định tại điểm đến ({tripBudget.nights} đêm)</span>
                      <span className="font-semibold tabular-nums">
                        {tripBudget.estimatedDestinationTotalVnd !== null ? formatVND(tripBudget.estimatedDestinationTotalVnd) : "Chưa rõ"}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-stone-200 flex justify-between items-baseline text-base font-bold text-stone-900">
                      <span>Tổng ngân sách ước tính ({tripBudget.nights} đêm)</span>
                      <span className="text-[#0068b8] tabular-nums">
                        {tripBudget.estimatedTotalTripBudgetVnd !== null
                          ? formatVND(tripBudget.estimatedTotalTripBudgetVnd)
                          : "Chưa đủ dữ liệu"}
                      </span>
                    </div>
                  </div>

                  {/* Epistemic Note */}
                  <div className="flex items-start gap-2 text-xs text-stone-600 leading-relaxed">
                    <Info className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
                    <div>
                      <p>{tripBudget.reference.assumptionNoteVi}</p>
                      <p className="mt-1 text-stone-500">{tripBudget.epistemicDisclaimerVi}</p>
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
                          Ước tính lưu trú theo hạng phòng ({hotelIntelligence.nights} đêm · {hotelIntelligence.rooms} phòng)
                        </h3>
                        <p className="text-stone-500 text-xs">
                          Tham chiếu tại {hotelIntelligence.reference.labelVi} · {hotelIntelligence.seasonAdjustment.labelVi} ({hotelIntelligence.seasonAdjustment.adjustmentLabelVi})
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
                      <span>Giả định tham chiếu · Không phải giá trực tiếp</span>
                    </span>
                  </div>

                  {/* Season & Room Context */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2.5">
                    <span>{hotelIntelligence.roomsAssumptionVi}</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: undefined, label: "Theo ngày bay" },
                          { id: "low", label: "Thấp điểm" },
                          { id: "shoulder", label: "Trung bình" },
                          { id: "peak", label: "Cao điểm" },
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
                                <span className="text-xs font-bold text-stone-900">{tier.labelVi}</span>
                                {isRecommended && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-100 text-[#0068b8]">
                                    Mức cân bằng
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                                {tier.descriptionVi}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-stone-100">
                            <span className="text-sm font-bold text-stone-900 tabular-nums">
                              {formatVND(tier.adjustedNightlyVnd)}
                              <span className="text-[11px] font-normal text-stone-500"> / đêm</span>
                            </span>
                            <span className="text-xs font-semibold text-[#0068b8] tabular-nums">
                              {tier.tier === "overnight_transit"
                                ? `1 đêm quá cảnh: ${formatVND(tier.singleTransitNightVnd)}`
                                : `Tổng ${hotelIntelligence.nights} đêm: ${formatVND(tier.totalForNightsVnd)}`}
                            </span>
                          </div>

                          <div className="text-[10px] text-stone-500 font-medium">
                            <span className="font-mono">{tier.epistemic}</span> · {tier.assumptionLabelVi}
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
                        <span>Hướng dẫn khách sạn quá cảnh qua đêm</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          getTransitHotelBadge(hotelIntelligence.overnightTransitGuidance.status).className
                        }`}
                      >
                        {getTransitHotelBadge(hotelIntelligence.overnightTransitGuidance.status).label}
                      </span>
                    </div>
                    <p className="font-medium">{hotelIntelligence.overnightTransitGuidance.reasonVi}</p>
                    <p className="text-stone-600 leading-relaxed">
                      {hotelIntelligence.overnightTransitGuidance.guidanceVi}
                    </p>
                    {hotelIntelligence.overnightTransitGuidance.mayNeedTransitHotel && (
                      <div className="pt-1 border-t border-current/10 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold tabular-nums">
                          Chi phí 1 đêm quá cảnh tham chiếu:{" "}
                          {formatVND(hotelIntelligence.overnightTransitGuidance.estimatedTransitNightCostVnd)}
                        </span>
                        <span className="text-[11px] text-stone-500">
                          {hotelIntelligence.overnightTransitGuidance.assumptionLabelVi}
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
                      <p>{hotelIntelligence.reference.assumptionNoteVi}</p>
                      <p className="mt-1 text-stone-500">
                        <span className="font-mono text-[11px]">{hotelIntelligence.epistemic}</span> (non-live):{" "}
                        {hotelIntelligence.nonLiveDisclosureVi}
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
                          Quy định visa &amp; nối chuyến (Hộ chiếu Việt Nam)
                        </h3>
                        <p className="text-stone-500 text-xs">
                          Điểm đến: {visaGuidance.countryNameVi} ({visaGuidance.destinationCode})
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                          getVisaStatusBadge(visaGuidance.entryStatus).className
                        }`}
                      >
                        {visaGuidance.entryStatusLabelVi}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border tabular-nums ${
                          visaGuidance.isUnknownFee
                            ? "bg-amber-50 text-amber-800 border-amber-200"
                            : "bg-stone-100 text-stone-700 border-stone-200"
                        }`}
                      >
                        {visaGuidance.referenceFeeVnd !== null
                          ? `${visaGuidance.feeEpistemicLabelVi}: ${formatVND(visaGuidance.referenceFeeVnd)}`
                          : `${visaGuidance.feeEpistemicLabelVi} lệ phí`}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-stone-700 space-y-1.5 leading-relaxed">
                    <p className="font-medium text-stone-900">{visaGuidance.summaryVi}</p>
                    {visaGuidance.entryNotesVi.length > 0 && (
                      <ul className="list-disc list-inside text-stone-600 space-y-1">
                        {visaGuidance.entryNotesVi.map((note, idx) => (
                          <li key={`visa-note-${idx}`}>{note}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Connection Type Selector for Transit-Visa Check */}
                  <div className="pt-2 border-t border-stone-100 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-700">
                        Kiểm tra rủi ro visa quá cảnh theo hình thức nối chuyến:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: "DIRECT", label: "Bay thẳng" },
                            { id: "PROTECTED_LAYOVER", label: "Nối chuyến cùng vé" },
                            { id: "SELF_TRANSFER", label: "Tự nối chuyến" },
                            { id: "SEPARATE_TICKET", label: "Tách vé" },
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
                              ? "Cảnh báo visa quá cảnh cho hành trình tự nối chuyến / tách vé"
                              : "Lưu ý visa quá cảnh cho chặng dừng"}
                            {visaGuidance.transit.transitHubLabel
                              ? ` · ${visaGuidance.transit.transitHubLabel}`
                              : ""}
                          </span>
                        </div>
                        <ul className="list-disc list-inside space-y-1">
                          {visaGuidance.transit.warningsVi.map((warning, idx) => (
                            <li key={`transit-warn-${idx}`}>{warning}</li>
                          ))}
                        </ul>
                        {visaGuidance.transit.checklistVi.length > 0 && (
                          <div className="pt-1 border-t border-current/15">
                            <p className="font-semibold mb-1">Cần kiểm tra trước khi đặt:</p>
                            <ul className="list-disc list-inside space-y-0.5 opacity-90">
                              {visaGuidance.transit.checklistVi.map((item, idx) => (
                                <li key={`transit-check-${idx}`}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-start gap-2 text-[11px] text-stone-500 leading-relaxed">
                    <Info className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                    <p>{visaGuidance.epistemicDisclaimerVi}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Price History Chart */}
            <div className="py-6 border-b border-[#ebebeb]">
              <h3 className="text-base font-bold text-[#222222] mb-2">Lịch sử biến động giá</h3>
              <p className="text-xs text-[#6a6a6a] mb-4">
                So sánh mức giá quan sát hiện tại với đường trung vị 30 ngày gần nhất của thị trường.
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
                  Chưa ghi nhận đủ chu kỳ mẫu độc lập cho chặng bay này.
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
                    <span className="text-sm text-[#6a6a6a]"> / khách</span>
                  </div>
                  {cohort.isDiscounted && (
                    <span className="text-xs font-bold text-[#0084e6] flex items-center gap-1">
                      <TrendingDown className="w-3.5 h-3.5" />
                      <span>Giảm {cohort.deltaPercent}%</span>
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
                  <span className="block text-[10px] font-bold text-[#222222] uppercase tracking-wider">Hành trình</span>
                  <span className="text-sm font-semibold text-[#222222]">{deal.fromCode} → {deal.toCode}</span>
                </div>
                <div className="p-3 bg-white">
                  <span className="block text-[10px] font-bold text-[#222222] uppercase tracking-wider">Ngày bay</span>
                  <span className="text-xs text-[#222222]">{formattedDepartTime}</span>
                </div>
              </div>

              {/* Partner Affiliate Disclosure Badge when applicable (Phase 4.6) */}
              {isPartnerAffiliateDeal(deal) && (
                <div
                  data-testid="affiliate-disclosure-badge"
                  className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-950"
                >
                  <span className="font-bold">Liên kết đối tác</span>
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
                    ? "Kiểm tra & đặt vé đối tác"
                    : "Kiểm tra giá trên Google Flights"}
                </span>
                <ExternalLink className="w-4 h-4" />
              </button>

              <p className="text-center text-xs text-[#6a6a6a]">
                {isPartnerAffiliateDeal(deal)
                  ? "Liên kết đối tác: Farely có thể nhận hoa hồng từ đối tác khi bạn hoàn tất đặt vé, không làm tăng giá vé của bạn."
                  : "Bạn sẽ không bị trừ tiền trên trang này. Farely chuyển hướng bạn tới trang đối chiếu giá đã kiểm chứng."}
              </p>

              {/* Price Calculation Breakdown */}
              <div className="space-y-3 pt-4 border-t border-[#ebebeb] text-sm text-[#222222]">
                <div className="flex justify-between">
                  <span className="underline text-[#6a6a6a]">Giá vé cơ sở</span>
                  <span>{formatVND(deal.price)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="underline text-[#6a6a6a]">Thuế & phụ phí sân bay</span>
                  <span className="text-emerald-700 font-medium">Đã bao gồm</span>
                </div>
                {deal.normalPrice > deal.price && (
                  <div className="flex justify-between text-[#0084e6]">
                    <span>Tiết kiệm ước tính</span>
                    <span className="font-semibold">-{formatVND(deal.normalPrice - deal.price)}</span>
                  </div>
                )}
                <div className="pt-3 border-t border-[#ebebeb] flex justify-between font-bold text-base">
                  <span>Tổng thanh toán</span>
                  <span className="text-right tabular-nums">
                    <span>{formatVND(deal.price)}</span>
                    {convertedDealPrice && (
                      <span className="block text-xs font-normal text-[#6a6a6a]">
                        ≈ {convertedDealPrice.formatted} (tham chiếu)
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
                <span>Theo dõi khi giá giảm thêm</span>
              </button>

            </div>
          </div>

        </div>

        {/* ── METHODOLOGY & DECISION EVIDENCE DETAILS ── */}
        <section className="mt-12 rounded-[14px] border border-[#dddddd] bg-[#f7f7f7] p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#222222]">
            <ShieldCheck className="w-5 h-5 text-[#0084e6]" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-[#222222]">Căn cứ đánh dấu cơ hội</h3>
          </div>
          <p className="text-[#3f3f3f] text-sm leading-relaxed">
            {deal.aiReasoning || deal.aiInsight?.reason || cohort.comparisonExplanation}
          </p>
          <div className="text-xs text-[#6a6a6a] border-t border-[#dddddd] pt-3 leading-relaxed">
            Nguyên tắc Farely: Giá vé máy bay biến động theo từng đợt mở bán của hãng hàng không. Bấm &quot;Kiểm tra giá hiện tại&quot; để xác minh tình trạng chỗ và giá thực tế trực tiếp với đơn vị bán trước khi tiến hành thanh toán.
          </div>
        </section>

        {preferredCurrency !== "VND" && (
          <p
            data-testid="deal-detail-currency-disclaimer"
            className="mt-6 text-[11px] text-[#6a6a6a] leading-relaxed"
          >
            {REFERENCE_RATE_DISCLAIMER}
          </p>
        )}

      </div>

      {/* ── MOBILE STICKY BOTTOM BAR (Viewport < lg) ── */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#ebebeb] px-6 py-3 flex items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="text-lg font-bold text-[#222222] tabular-nums">
            {formatVND(deal.price)}
            <span className="text-xs font-normal text-[#6a6a6a]"> / khách</span>
          </div>
          {convertedDealPrice && (
            <div className="text-[11px] text-[#6a6a6a] tabular-nums">
              ≈ {convertedDealPrice.formatted} (tham chiếu)
            </div>
          )}
          <div className="text-[11px] text-[#0084e6] font-medium">
            {cohort.isDiscounted ? `Tiết kiệm ${cohort.deltaPercent}%` : "Giá quan sát"}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWatchOpen(true)}
            className="p-3 rounded-xl border border-[#dddddd] text-[#222222] hover:bg-[#f7f7f7]"
            aria-label="Theo dõi biến động giá"
          >
            <Bell className="w-4 h-4 text-[#0084e6]" />
          </button>

          <button
            type="button"
            onClick={handleVerifyClick}
            className="px-5 py-3 rounded-xl bg-[#0084e6] hover:bg-[#006ec4] text-white text-sm font-bold flex items-center gap-1.5 shadow-xs"
          >
            <span>
              {deal.linkKind === "live_affiliate" ? "Kiểm tra giá chuyến này" : "Kiểm tra giá"}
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
