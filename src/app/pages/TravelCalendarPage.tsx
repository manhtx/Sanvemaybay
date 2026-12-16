import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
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
  buildTravelCalendar,
  ConfidenceTier,
} from "../domain/travelCalendar";
import { trackProductEvent } from "../lib/analytics";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";

const BUDGET_OPTIONS = [
  { value: 0, label: "Không giới hạn ngân sách" },
  { value: 2_000_000, label: "Dưới 2.000.000₫" },
  { value: 3_500_000, label: "Dưới 3.500.000₫" },
  { value: 5_000_000, label: "Dưới 5.000.000₫" },
  { value: 10_000_000, label: "Dưới 10.000.000₫" },
];

function getConfidenceBadge(tier: ConfidenceTier): { label: string; className: string } {
  switch (tier) {
    case "high":
      return {
        label: "Độ tin cậy cao",
        className: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "medium":
      return {
        label: "Độ tin cậy trung bình",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "low":
      return {
        label: "Ít mẫu / Cần xác minh",
        className: "bg-stone-100 text-stone-700 border-stone-200",
      };
  }
}

function formatFreshness(hours: number | null): string {
  if (hours === null) return "Chưa rõ độ mới";
  if (hours < 1) return "Mới cập nhật (<1h)";
  return `Quan sát ${Math.round(hours)}h trước`;
}

export function TravelCalendarPage() {
  const [fares, setFares] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [originCode, setOriginCode] = useState("ALL");
  const [maxBudget, setMaxBudget] = useState<number>(0);
  const [include20kg, setInclude20kg] = useState(false);
  const [onlyConfident, setOnlyConfident] = useState(false);
  const preferredCurrency = getPreferredCurrency(getUserPreferences());

  useEffect(() => {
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
  }, []);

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

  return (
    <main className="min-h-screen bg-[var(--canvas-bg)] text-[var(--color-ink)] pt-24 pb-20 px-4 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto space-y-8">
        {/* Hero */}
        <section className="rounded-2xl border border-[var(--color-hairline)] bg-gradient-to-br from-emerald-50/70 via-white to-sky-50/60 p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-700 text-white text-xs font-bold">
            <Calendar className="w-3.5 h-3.5" />
            <span>Lịch du lịch &amp; Mùa lễ Việt Nam</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
            Lịch săn vé theo tháng &amp; dịp lễ Việt Nam
          </h1>
          <p className="text-sm text-[var(--color-body)] max-w-3xl leading-relaxed">
            Tổng hợp dữ liệu giá vé quan sát còn hiệu lực (tối đa 48 giờ) theo điểm xuất phát, điểm đến, từng tháng và các kỳ nghỉ lễ lớn tại Việt Nam. Độ mạnh của deal và độ tin cậy dữ liệu được tách bạch rõ ràng.
          </p>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--color-muted)] pt-1">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              Loại bỏ dữ liệu quá hạn (&gt;48h) và giá không hợp lệ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-sky-700" />
              Đang hiển thị {calendar.summary.includedFares} quan sát hợp lệ
              {calendar.summary.staleExcludedCount > 0 &&
                ` · Đã lọc ${calendar.summary.staleExcludedCount} giá quá hạn`}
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
          aria-label="Bộ lọc lịch du lịch"
          className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-muted)] flex items-center gap-1.5">
                <Plane className="w-3.5 h-3.5" />
                Điểm xuất phát
              </span>
              <select
                aria-label="Điểm xuất phát"
                value={originCode}
                onChange={(e) => setOriginCode(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 text-sm font-medium text-[var(--color-ink)]"
              >
                <option value="ALL">Mọi sân bay xuất phát</option>
                {calendar.origins.map((origin) => (
                  <option key={origin.code} value={origin.code}>
                    {formatOriginLabel(origin)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-muted)] flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" />
                Ngân sách tối đa
              </span>
              <select
                aria-label="Ngân sách tối đa"
                value={maxBudget}
                onChange={(e) => setMaxBudget(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 text-sm font-medium text-[var(--color-ink)]"
              >
                {BUDGET_OPTIONS.map((opt) => (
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
                onChange={(e) => setInclude20kg(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span className="text-xs sm:text-sm font-medium text-[var(--color-ink)] inline-flex items-center gap-1.5">
                <Luggage className="w-4 h-4 text-[var(--color-muted)]" />
                Gồm 20kg ký gửi
              </span>
            </label>

            <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--color-hairline)] bg-stone-50/70 cursor-pointer self-end">
              <input
                type="checkbox"
                checked={onlyConfident}
                onChange={(e) => setOnlyConfident(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span className="text-xs sm:text-sm font-medium text-[var(--color-ink)] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                Lọc độ tin cậy ≥ 50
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
                  <span>Cửa sổ giá tốt nhất (Xếp hạng theo giá trị &amp; độ tin cậy)</span>
                </h2>
              </div>

              {calendar.bestValueWindows.length === 0 ? (
                <div className="rounded-2xl border border-[var(--color-hairline)] bg-white p-8 text-center text-sm text-[var(--color-muted)]">
                  Không có quan sát còn hạn phù hợp với bộ lọc hiện tại. Hãy thử mở rộng ngân sách hoặc chọn mọi sân bay xuất phát.
                </div>
              ) : (
                <div
                  data-testid="travel-calendar-best-windows"
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
                >
                  {calendar.bestValueWindows.slice(0, 6).map((win) => {
                    const badge = getConfidenceBadge(win.confidenceTier);
                    return (
                      <article
                        key={`${win.kind}-${win.key}`}
                        className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-900 text-white">
                              #{win.valueRank} · {win.kind === "holiday" ? "Dịp lễ" : "Theo tháng"}
                            </span>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}>
                              {badge.label}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-[var(--color-ink)]">
                            {win.labelVi}
                          </h3>
                          <p className="text-xs text-[var(--color-muted)]">
                            {win.bestDeal.from} ({win.bestDeal.fromCode}) → {win.bestDeal.to} ({win.bestDeal.toCode}) · {win.fareCount} quan sát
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
                            <span>Điểm cơ hội: {win.dealStrengthScore}/100</span>
                            <span>{formatFreshness(win.freshnessHours)}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <Link
                            to={`/route/${win.routePair}`}
                            className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--color-hairline)] text-xs font-semibold text-[var(--color-ink)] hover:bg-stone-50"
                          >
                            Lịch giá {win.routePair}
                          </Link>
                          <Link
                            to={`/deal/${win.bestDeal.id}`}
                            className="inline-flex items-center justify-center min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--color-primary)] text-white text-xs font-semibold hover:opacity-95"
                          >
                            Xem chi tiết deal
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
                <span>Các kỳ nghỉ lễ Việt Nam</span>
              </h2>
              <div
                data-testid="travel-calendar-holidays"
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                {calendar.holidayWindows.map((item) => {
                  const badge = getConfidenceBadge(item.confidenceTier);
                  return (
                    <article
                      key={item.window.id}
                      className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-bold text-[var(--color-ink)]">
                            {item.window.nameVi}
                          </h3>
                          <p className="text-xs text-[var(--color-muted)]">
                            {item.window.startDate} → {item.window.endDate} · {item.window.descriptionVi}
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
                                    Từ {holidayDisplay.vndFormatted}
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
                              {item.bestDeal.fromCode} → {item.bestDeal.to} ({item.bestDeal.toCode}) · {item.fareCount} giá quan sát
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/route/${item.bestDeal.fromCode.toUpperCase()}-${item.bestDeal.toCode.toUpperCase()}`}
                              className="inline-flex items-center justify-center min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--color-hairline)] text-xs font-semibold hover:bg-stone-50"
                            >
                              Xem chặng
                            </Link>
                            <Link
                              to={`/deal/${item.bestDeal.id}`}
                              className="inline-flex items-center justify-center min-h-[38px] px-3 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800"
                            >
                              Chi tiết
                            </Link>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-stone-100 text-xs text-[var(--color-muted)]">
                          Chưa có dữ liệu quan sát còn hạn (&le;48h) cho kỳ nghỉ này theo bộ lọc hiện tại.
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
                <span>Tổng hợp theo tháng khởi hành</span>
              </h2>
              {calendar.months.length === 0 ? (
                <div className="rounded-2xl border border-[var(--color-hairline)] bg-white p-8 text-center text-sm text-[var(--color-muted)]">
                  Chưa có dữ liệu tháng phù hợp bộ lọc.
                </div>
              ) : (
                <div
                  data-testid="travel-calendar-months"
                  className="space-y-4"
                >
                  {calendar.months.map((month) => {
                    const badge = getConfidenceBadge(month.confidenceTier);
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
                                    {month.monthLabelVi}
                                  </h3>
                                  <p className="text-xs text-[var(--color-muted)] tabular-nums">
                                    {month.fareCount} quan sát · {month.destinationCount} điểm đến · Trung vị {medianDisplay.vndFormatted}
                                    {medianDisplay.referenceText && ` (${medianDisplay.referenceText})`}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}>
                                    {badge.label} ({month.confidenceScore}/100)
                                  </span>
                                  <span className="text-right">
                                    <span className="block text-base font-bold text-[var(--color-primary)] tabular-nums">
                                      Thấp nhất {lowestDisplay.vndFormatted}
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
                                    {dest.hasDirectFlight ? "Có bay thẳng" : "Có nối chuyến"} · {dest.fareCount} mẫu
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
                                  Lịch 90 ngày ({dest.routePair})
                                </Link>
                                <span className="text-stone-300">·</span>
                                <Link
                                  to={`/deal/${dest.bestDeal.id}`}
                                  className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
                                >
                                  Xem deal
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
