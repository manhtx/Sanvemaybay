import { useState, useCallback, useEffect, useMemo } from "react";
import {
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Tag,
} from "lucide-react";
import { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { getObservedFares, getDealsResult, getTrackedRoutes } from "../data/api";
import { formatOriginLabel, mergeOriginOptions, OriginOption } from "../data/origins";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";
import { buildDealsCatalogView, type DealsCatalogSortMode } from "../domain/dealsCatalogView";
import { DealCard, isQualifiedDiscountForDisplay } from "../components/DealCard";
import { WatchModal } from "../components/WatchModal";

type SortType = DealsCatalogSortMode;

const sortOptions: { value: SortType; label: string }[] = [
  { value: "score", label: "Đề xuất tốt nhất (điểm × tin cậy)" },
  { value: "personalized", label: "Phù hợp với bạn (cá nhân hóa)" },
  { value: "discount", label: "Mức giảm nhiều nhất" },
  { value: "price_asc", label: "Giá thấp đến cao" },
  { value: "date_near", label: "Bay sớm nhất" },
];

export function DealsPage() {
  const [opportunities, setOpportunities] = useState<Deal[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [sort, setSort] = useState<SortType>("score");
  const [feedStatus, setFeedStatus] = useState<string>("healthy");
  const [feedAgeMinutes, setFeedAgeMinutes] = useState<number | undefined>(undefined);
  const [originFilter, setOriginFilter] = useState<string>("all");
  const [originOptions, setOriginOptions] = useState<OriginOption[]>(() => mergeOriginOptions());
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [maxBudget, setMaxBudget] = useState<number | "all">("all");
  const [directOnly, setDirectOnly] = useState<boolean>(false);
  const [showFilters, setShowFilters] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [selectedWatchDeal, setSelectedWatchDeal] = useState<Deal | null>(null);

  const pageSize = 60;

  const loadOpportunities = useCallback(async () => {
    setIsLoading(true);
    try {
      const observed = await getObservedFares({
        sort: sort === "personalized" ? "score" : sort,
        page: currentPage,
        pageSize,
        origin: originFilter !== "all" ? originFilter : undefined,
        month: selectedMonth !== "all" ? selectedMonth : undefined,
        budget: typeof maxBudget === "number" ? maxBudget : undefined,
        directOnly: directOnly ? true : undefined,
      });

      if (observed.fares.length > 0 || observed.status !== "provider_unavailable") {
        setOpportunities(observed.fares);
        setTotalCount(observed.total);
        setFeedStatus(observed.status);
        setFeedAgeMinutes(observed.feedAgeMinutes);
      } else {
        const legacy = await getDealsResult();
        setFeedStatus(legacy.status);
        let fallback = legacy.deals;
        if (originFilter !== "all") fallback = fallback.filter((d) => d.fromCode === originFilter);
        if (directOnly) fallback = fallback.filter((d) => d.stops === 0);
        if (typeof maxBudget === "number") fallback = fallback.filter((d) => d.price <= maxBudget);
        setOpportunities(fallback.slice((currentPage - 1) * pageSize, currentPage * pageSize));
        setTotalCount(fallback.length);
      }
    } catch {
      // Preserve existing state
    } finally {
      setIsLoading(false);
    }
  }, [sort, currentPage, originFilter, selectedMonth, maxBudget, directOnly]);

  useEffect(() => {
    void loadOpportunities();
  }, [loadOpportunities]);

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
  const preferredCurrency = getPreferredCurrency(preferences);

  const catalogEntries = useMemo(
    () =>
      buildDealsCatalogView(opportunities, {
        sort,
        preferences,
      }),
    [opportunities, sort, preferences],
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
              Cơ hội giá vé đã ghi nhận
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-[var(--color-muted)]">
              {isLoading
                ? "Đang đối chiếu mức giá quan sát từ các chu kỳ quét 48 giờ gần nhất…"
                : totalCount === 0
                  ? "Tất cả các tuyến bay đang theo dõi hiện giữ mức giá thông thường."
                  : qualifiedCount > 0
                    ? `Đang theo dõi ${totalCount} hành trình tươi trong 48 giờ qua (${qualifiedCount} hành trình đủ lịch sử xác nhận giảm giá).`
                    : `Giá thấp nhất đang theo dõi trên ${totalCount} hành trình trong 48 giờ qua (đang tích lũy đủ ≥ 8 ngày lịch sử).`}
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
              <span>Tạo cảnh báo giá</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 rounded-xl border border-[var(--color-hairline)] bg-white px-3.5 py-2.5 min-h-[44px] text-xs text-[var(--color-ink)] transition-colors hover:bg-[var(--color-surface-soft)] sm:hidden font-semibold shadow-xs"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-primary)]" />
              <span>Bộ lọc</span>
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
                Điểm khởi hành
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
                <option value="all">Tất cả điểm đi</option>
                {originOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {formatOriginLabel(opt)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="month-filter" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                Thời gian bay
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
                <option value="all">Tất cả các tháng</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    Tháng {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="budget-filter" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                Ngân sách tối đa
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
                <option value="all">Tất cả ngân sách</option>
                {[3000000, 5000000, 7000000, 10000000].map((val) => {
                  const display = formatCurrencyDisplay(val, preferredCurrency);
                  return (
                    <option key={val} value={val}>
                      Dưới {display.vndFormatted}
                      {display.referenceText ? ` (${display.referenceText})` : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <span className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                Số điểm dừng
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
                {directOnly ? "✓ Chỉ bay thẳng (0 dừng)" : "Tất cả điểm dừng"}
              </button>
            </div>

            <div>
              <label htmlFor="sort-select" className="block text-[11px] font-bold text-[var(--color-muted)] mb-1 uppercase tracking-wider">
                Sắp xếp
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
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Stale-only transparency banner */}
        {!isLoading && feedStatus === "stale_only" && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
          >
            <span className="font-bold">Dữ liệu quan sát đã quá 6 giờ</span>
            {feedAgeMinutes != null && ` (lần quét gần nhất cách đây ${Math.max(1, Math.round(feedAgeMinutes / 60))} giờ)`}.{" "}
            Các vé quá 48 giờ đã được ẩn khỏi danh sách mặc định; vui lòng kiểm tra lại giá trực tiếp trước khi đặt.
          </div>
        )}

        {/* Monitoring banner when 0 fares qualify as verified discounts (Phase 3.6) */}
        {!isLoading && opportunities.length > 0 && qualifiedCount === 0 && (
          <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] px-4 py-3 text-xs text-[var(--color-body)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-bold text-[var(--color-ink)]">Giá thấp nhất đang theo dõi:</span>{" "}
              Các tuyến dưới đây chưa đủ ≥ 8 ngày quét độc lập hoặc chưa thấp hơn trung vị lịch sử nên không gắn nhãn deal giảm giá.
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedWatchDeal(null);
                setWatchOpen(true);
              }}
              className="font-semibold text-[var(--color-primary)] hover:underline"
            >
              Nhận cảnh báo khi giá giảm →
            </button>
          </div>
        )}

        {/* Counter and Page indicator */}
        <div className="flex items-center justify-between text-xs text-[var(--color-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            {totalCount > 0 && (
              <span>
                Hiển thị {startIdx} – {endIdx} trên tổng số {totalCount} hành trình
              </span>
            )}
            {sort === "personalized" && totalCount > 0 && (
              <span className="text-[11px] text-sky-700 font-medium">
                · Xếp hạng theo ưu tiên cá nhân (điểm bay, ngân sách, khu vực)
              </span>
            )}
          </div>
          {totalPages > 1 && (
            <div className="tabular-nums">
              Trang {currentPage} / {totalPages}
            </div>
          )}
        </div>

        {/* Results grid — Unified DealCard */}
        {isLoading ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-white p-12 text-center text-[var(--color-muted)] text-xs shadow-xs">
            <LoaderCircle className="w-5 h-5 animate-spin text-[var(--color-primary)] mx-auto mb-2" />
            <span>Đang nạp dữ liệu quan sát…</span>
          </div>
        ) : opportunities.length === 0 ? (
          <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-12 text-center space-y-3">
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              Giá thấp nhất đang theo dõi
            </h2>
            <p className="text-[var(--color-muted)] text-xs max-w-md mx-auto leading-relaxed">
              Hiện chưa có bản ghi giá đạt chuẩn trong 48 giờ qua cho bộ lọc này. Hãy tạo cảnh báo giá để nhận email hoặc Telegram ngay khi xuất hiện mức giá thấp như bạn mong muốn.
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
                <span>Tạo cảnh báo giá</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {catalogEntries.map(({ deal, matchedPromotions, bestPromotion }) => {
              const savingDisplay = bestPromotion
                ? formatCurrencyDisplay(bestPromotion.estimatedSaving, preferredCurrency)
                : null;
              const minFareDisplay =
                bestPromotion?.minimumFare != null && bestPromotion.minimumFare > 0
                  ? formatCurrencyDisplay(bestPromotion.minimumFare, preferredCurrency)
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
                        Hiệu lực đến {new Date(bestPromotion.validUntil).toLocaleDateString("vi-VN")}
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
              aria-label="Trang trước"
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
              aria-label="Trang tiếp"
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
