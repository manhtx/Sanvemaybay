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
import { getObservedFares, getDeals, getTrackedRoutes } from "../data/api";
import { formatOriginLabel, mergeOriginOptions, OriginOption } from "../data/origins";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  isSourceCitedPromotion,
  PROMOTION_CATALOG,
  type SourceCitedPromotion,
} from "../domain/promotionCatalog";
import { matchPromotions, type Promotion } from "../domain/promotionMatching";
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
  promotions?: Promotion[];
  now?: Date;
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

const categories = [
  { id: "all", label: "Tất cả tuyến", icon: Sparkles },
  { id: "domestic", label: "Nội địa VN", icon: PlaneTakeoff },
  { id: "asia", label: "Đông Nam Á", icon: Globe2 },
  { id: "east-asia", label: "Đông Bắc Á", icon: Compass },
  { id: "direct", label: "Bay thẳng", icon: CalendarDays },
  { id: "deep-discount", label: "Giảm ≥ 30%", icon: Zap },
];

export function HomePage({
  initialDeals,
  promotions = PROMOTION_CATALOG,
  now,
}: HomePageProps = {}) {
  const navigate = useNavigate();
  const preferredCurrency = getPreferredCurrency(getUserPreferences());
  const [deals, setDeals] = useState<Deal[]>(() =>
    initialDeals ? rankPersonalizedFeed(initialDeals, getUserPreferences()) : [],
  );
  const [isLoading, setIsLoading] = useState(() => initialDeals === undefined);
  const [feedStatus, setFeedStatus] = useState<string>("healthy");
  const [feedAgeMinutes, setFeedAgeMinutes] = useState<number | undefined>(undefined);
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
    if (initialDeals !== undefined) {
      return;
    }
    async function loadDeals() {
      const preferences = getUserPreferences();
      try {
        const observed = await getObservedFares({ page: 1, pageSize: 16, sort: "score" });
        setFeedStatus(observed.status);
        setFeedAgeMinutes(observed.feedAgeMinutes);
        if (observed.fares.length > 0) {
          setDeals(rankPersonalizedFeed(observed.fares, preferences));
        } else {
          const fallback = await getDeals();
          setDeals(rankPersonalizedFeed(fallback, preferences).slice(0, 16));
        }
      } catch {
        const fallback = await getDeals();
        setDeals(rankPersonalizedFeed(fallback, preferences).slice(0, 16));
      } finally {
        setIsLoading(false);
      }
    }
    void loadDeals();
  }, [initialDeals]);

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
    () => enrichHomeDealsWithPromotions(filteredDeals, promotions, now),
    [filteredDeals, promotions, now],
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
            <span>Hệ thống giám sát & đối chiếu giá vé độc lập</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[var(--color-ink)] tracking-tight leading-[1.15]">
            Biết mức giá nào <span className="text-[var(--color-primary)]">thực sự đáng chú ý.</span>
          </h1>
          <p className="text-sm sm:text-base text-[var(--color-muted)] leading-relaxed mt-2 max-w-2xl mx-auto">
            Farely không bán vé và không nhận tiền hoa hồng để đẩy giá. Hệ thống liên tục quét và đối chiếu mức giá quan sát với chuỗi giá lịch sử 30–90 ngày trước khi bạn quyết định mua.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/deals"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] text-white rounded-full font-bold text-xs transition-colors shadow-xs"
            >
              <span>Xem sổ cơ hội hôm nay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/route/HAN-SGN"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-white hover:bg-[var(--color-surface-soft)] text-[var(--color-ink)] border border-[var(--color-hairline)] rounded-full font-semibold text-xs transition-colors"
            >
              <CalendarDays className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>Lịch giá 90 ngày</span>
            </Link>
            <Link
              to="/tet-2027"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 rounded-full font-bold text-xs transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-rose-700" />
              <span>Vé Tết 2027</span>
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
              <span>Tạo cảnh báo giá</span>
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
                Điểm đi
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
                Điểm đến
              </label>
              <input
                id="home-destination"
                type="text"
                placeholder="Lọc mã sân bay hoặc thành phố"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full bg-transparent text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:outline-none"
              />
            </div>

            <div className="hidden sm:block flex-1 min-w-0 px-4 py-1.5 border-r border-[var(--color-hairline-soft)] text-left">
              <label htmlFor="home-dates" className="block text-[11px] font-bold text-[var(--color-ink)] tracking-wider uppercase">
                Ngày đi từ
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
                Đến ngày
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
              aria-label="Lọc vé máy bay đã quan sát"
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
              {categories.map((cat) => {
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
                    <span>{cat.label}</span>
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
                <span>Bộ lọc chi tiết</span>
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
                {hasQualifiedDeals ? "Cơ hội vé giảm sâu đã xác thực lịch sử" : "Giá thấp nhất đang theo dõi"}
              </h2>
              <p className="text-sm text-[var(--color-muted)] mt-1">
                {hasQualifiedDeals
                  ? `Đã xác thực ${qualifiedCount} hành trình thấp hơn trung vị lịch sử (≥ 8 ngày quét độc lập, tin cậy từ TB trở lên).`
                  : "Chưa có tuyến nào tích lũy đủ ≥ 8 ngày lịch sử để gọi là deal giảm giá. Dưới đây là mức giá thấp nhất vừa ghi nhận trong 48 giờ qua."}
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
              <span>Tạo cảnh báo giá</span>
            </button>
          </div>

          {/* Stale-only transparency banner */}
          {!isLoading && feedStatus === "stale_only" && (
            <div
              role="status"
              className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <span className="font-bold">Dữ liệu hiện có đã quá 6 giờ</span>
              {feedAgeMinutes != null && ` (cập nhật ${Math.max(1, Math.round(feedAgeMinutes / 60))} giờ trước)`}.{" "}
              Các vé quá 48 giờ đã được loại bỏ; vui lòng kiểm tra lại giá trực tiếp khi đặt vé.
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
                            Hiệu lực đến{" "}
                            {new Date(bestPromotion.promotion.validUntil).toLocaleDateString("vi-VN")}
                          </span>
                          <span>
                            ·{" "}
                            {minFareDisplay
                              ? `Giá vé tối thiểu ${minFareDisplay.vndFormatted}${minFareDisplay.referenceText ? ` (${minFareDisplay.referenceText})` : ""}`
                              : "Không yêu cầu giá tối thiểu"}
                          </span>
                          {matchedPromotions.length > 1 && (
                            <span>· +{matchedPromotions.length - 1} ưu đãi khác</span>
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
                            <span>Nguồn: {bestPromotion.promotion.sourceLabel}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-14 px-4 border border-dashed border-[var(--color-hairline)] rounded-2xl bg-[var(--color-surface-soft)] space-y-3">
              <p className="text-base font-bold text-[var(--color-ink)]">
                Giá thấp nhất đang theo dõi — hiện chưa có bản ghi tươi trong 48 giờ qua
              </p>
              <p className="text-sm text-[var(--color-muted)] max-w-lg mx-auto">
                Hệ thống không hiển thị vé cũ quá 48 giờ hoặc phần trăm giảm giá chưa đủ 8 ngày lịch sử. Hãy tạo cảnh báo để nhận thông báo ngay khi tuyến bạn chọn giảm dưới mức mong muốn.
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
                  <span>Tạo cảnh báo cho tuyến của bạn</span>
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
              3 nguyên tắc đánh giá giá vé tại Farely
            </h2>
            <p className="text-[var(--color-muted)] text-xs sm:text-sm mt-1">
              Hệ thống trả lời minh bạch: Giá này có đáng chú ý không, bằng chứng gồm những gì và nên làm gì tiếp theo.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="flex gap-4 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white border border-[var(--color-hairline)] flex items-center justify-center shrink-0 text-[var(--color-primary)]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">Dữ liệu minh bạch, độc lập</h3>
                <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                  Chỉ công bố phần trăm giảm giá khi tích lũy đủ tối thiểu 8 ngày quét lịch sử và độ tin cậy từ trung bình trở lên.
                </p>
              </div>
            </div>

            <div className="flex gap-4 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white border border-[var(--color-hairline)] flex items-center justify-center shrink-0 text-[var(--color-primary)]">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">Làm rõ chi phí ẩn</h3>
                <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                  Công cụ bóc tách hành lý ký gửi, phụ phí chọn chỗ và rủi ro tự nối chuyến (self-transfer) trước khi bạn thanh toán.
                </p>
              </div>
            </div>

            <div className="flex gap-4 min-w-0">
              <div className="w-10 h-10 rounded-full bg-white border border-[var(--color-hairline)] flex items-center justify-center shrink-0 text-[var(--color-primary)]">
                <Zap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[var(--color-ink)]">Thông báo khi có giá thật</h3>
                <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                  Cài đặt theo dõi tuyến bay bạn quan tâm và chỉ nhận thông báo khi giá vé chạm ngưỡng thực tế đã kiểm chứng.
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
