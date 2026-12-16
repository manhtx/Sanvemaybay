import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Calendar, Clock, Compass, Luggage, Plane, ShieldCheck, Wallet } from "lucide-react";
import { getDeals, getObservedFares } from "../data/api";
import { Deal, formatVND } from "../data/deals";
import { getDestinationVisual, getDestinationWebpPath } from "../data/destinations";
import { rankCheapDestinations } from "../domain/cheapDestinations";
import {
  joinRankedDestinationsWithContext,
  VisaBadgeTone,
} from "../domain/exploreDestinationContext";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  buildOriginMonthCheapestMatrix,
  buildRollingMonthOptions,
} from "../domain/exploreWindows";
import {
  buildExploreOriginOptions,
  getRegionalHubByCode,
  REGIONAL_ORIGIN_HUBS,
  resolveHubCurrency,
} from "../domain/regionalHubs";
import {
  convertVndToGlobalHubCurrency,
  getGlobalHubByCode,
  GLOBAL_HUBS,
} from "../domain/globalHubs";
import { trackProductEvent } from "../lib/analytics";

const VISA_BADGE_CLASS_BY_TONE: Record<VisaBadgeTone, string> = {
  neutral: "bg-stone-100 text-stone-700 border-stone-200",
  positive: "bg-emerald-50 text-emerald-800 border-emerald-200",
  caution: "bg-amber-50 text-amber-800 border-amber-200",
  warning: "bg-rose-50 text-rose-800 border-rose-200",
  unknown: "bg-slate-100 text-slate-700 border-slate-200",
};

const ORIGIN_OPTIONS = [
  { code: "HAN", label: "Hà Nội (HAN)" },
  { code: "SGN", label: "TP. Hồ Chí Minh (SGN)" },
  { code: "DAD", label: "Đà Nẵng (DAD)" },
  { code: "HPH", label: "Hải Phòng (HPH)" },
  { code: "CXR", label: "Nha Trang (CXR)" },
  { code: "PQC", label: "Phú Quốc (PQC)" },
  { code: "ALL", label: "Mọi sân bay xuất phát" },
];

const BUDGET_OPTIONS = [
  { value: 0, label: "Không giới hạn ngân sách" },
  { value: 2_000_000, label: "Dưới 2.000.000₫" },
  { value: 3_500_000, label: "Dưới 3.500.000₫" },
  { value: 5_000_000, label: "Dưới 5.000.000₫" },
  { value: 10_000_000, label: "Dưới 10.000.000₫" },
];

export interface ExplorePageProps {
  initialOriginCode?: string;
  initialFares?: Deal[];
}

export function ExplorePage({
  initialOriginCode = "HAN",
  initialFares,
}: ExplorePageProps = {}) {
  const [fares, setFares] = useState<Deal[]>(initialFares ?? []);
  const [loading, setLoading] = useState(initialFares === undefined);
  const [originCode, setOriginCode] = useState(initialOriginCode);
  const [departMonth, setDepartMonth] = useState("ALL");
  const [maxBudget, setMaxBudget] = useState<number>(0);
  const [include20kg, setInclude20kg] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (initialFares !== undefined) {
      return;
    }
    let cancelled = false;
    async function load() {
      setLoading(true);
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

  useEffect(() => {
    void trackProductEvent({
      eventType: "search",
      entityId: originCode,
      metadata: {
        route: originCode,
        source: "explore_cheap_destinations",
      },
    });
  }, [originCode, departMonth, maxBudget, include20kg]);

  const monthOptions = useMemo(() => buildRollingMonthOptions(), []);
  const allOriginOptions = useMemo(() => buildExploreOriginOptions(ORIGIN_OPTIONS), []);
  const domesticOriginOptions = useMemo(
    () => allOriginOptions.filter((opt) => !opt.isRegional),
    [allOriginOptions],
  );
  const regionalOriginOptions = useMemo(
    () => allOriginOptions.filter((opt) => opt.isRegional),
    [allOriginOptions],
  );
  const selectedRegionalHub = useMemo(
    () => getRegionalHubByCode(originCode),
    [originCode],
  );
  const selectedGlobalHub = useMemo(
    () => getGlobalHubByCode(originCode),
    [originCode],
  );
  const activeHubCurrency = useMemo(
    () => resolveHubCurrency(originCode),
    [originCode],
  );

  const ranked = useMemo(
    () =>
      rankCheapDestinations(fares, {
        originCode,
        departMonth,
        maxBudgetVnd: maxBudget > 0 ? maxBudget : null,
        include20kgBaggage: include20kg,
        query,
      }),
    [fares, originCode, departMonth, maxBudget, include20kg, query],
  );

  const rankedWithContext = useMemo(
    () => joinRankedDestinationsWithContext(ranked, { nights: 3 }),
    [ranked],
  );

  const selectedGlobalHubReference = useMemo(() => {
    if (!selectedGlobalHub) return null;
    const sampleAmountVnd =
      ranked.length > 0 ? ranked[0].lowestEffectivePrice : 10_000_000;
    return convertVndToGlobalHubCurrency(sampleAmountVnd, selectedGlobalHub.code);
  }, [selectedGlobalHub, ranked]);

  const matrix = useMemo(
    () =>
      buildOriginMonthCheapestMatrix(fares, {
        origins: ORIGIN_OPTIONS,
        months: monthOptions,
        include20kgBaggage: include20kg,
        maxBudgetVnd: maxBudget > 0 ? maxBudget : null,
      }),
    [fares, monthOptions, include20kg, maxBudget],
  );

  return (
    <main className="min-h-screen bg-[var(--canvas-bg)] text-[var(--color-ink)] pt-24 pb-20 px-4 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto space-y-8">
        {/* Hero Filter Bar: "Đi đâu rẻ từ [sân bay] trong [tháng]" */}
        <section className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-6 sm:p-8 space-y-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[var(--color-hairline)] text-[#0068b8] text-xs font-semibold mb-2">
              <Compass className="w-3.5 h-3.5" />
              <span>Khám phá theo ngân sách thực tế</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">
              Đi đâu rẻ từ{" "}
              <span className="text-[var(--color-primary)]">
                {originCode === "ALL" ? "Việt Nam" : originCode}
              </span>{" "}
              {departMonth === "ALL" ? "trong 90 ngày tới?" : `trong tháng ${departMonth}?`}
            </h1>
            <p className="text-sm text-[var(--color-muted)] mt-1 max-w-2xl">
              Chọn sân bay xuất phát, tháng bay và ngân sách tối đa để xếp hạng tất cả điểm đến theo mức giá thấp nhất đã quan sát (tươi ≤ 48h).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="explore-origin" className="block text-xs font-semibold text-[var(--color-muted)] mb-1">
                Điểm đi
              </label>
              <select
                id="explore-origin"
                value={originCode}
                onChange={(e) => setOriginCode(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm font-semibold"
              >
                <optgroup label="Việt Nam">
                  {domesticOriginOptions.map((o) => (
                    <option key={o.code} value={o.code}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Châu Á - Thái Bình Dương (Hub khu vực)">
                  {regionalOriginOptions.map((o) => (
                    <option key={o.code} value={o.code}>
                      {o.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Hub đường dài toàn cầu">
                  {GLOBAL_HUBS.map((hub) => (
                    <option key={hub.code} value={hub.code}>
                      {hub.name} ({hub.code}) · {hub.currency}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label htmlFor="explore-month" className="block text-xs font-semibold text-[var(--color-muted)] mb-1">
                Tháng khởi hành
              </label>
              <select
                id="explore-month"
                value={departMonth}
                onChange={(e) => setDepartMonth(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm font-semibold"
              >
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="explore-budget" className="block text-xs font-semibold text-[var(--color-muted)] mb-1">
                Ngân sách tối đa / khách
              </label>
              <select
                id="explore-budget"
                value={maxBudget}
                onChange={(e) => setMaxBudget(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm font-semibold"
              >
                {BUDGET_OPTIONS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="explore-query" className="block text-xs font-semibold text-[var(--color-muted)] mb-1">
                Lọc nhanh tên điểm đến
              </label>
              <input
                id="explore-query"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="VD: Đà Nẵng, Bangkok..."
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div
            data-testid="explore-regional-hubs"
            className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--color-hairline-soft)]"
          >
            <span className="text-xs font-semibold text-[var(--color-muted)]">
              Hub khu vực Châu Á - Thái Bình Dương:
            </span>
            {REGIONAL_ORIGIN_HUBS.map((hub) => {
              const isActive = originCode === hub.code;
              return (
                <button
                  key={hub.code}
                  type="button"
                  onClick={() => setOriginCode(isActive ? "HAN" : hub.code)}
                  aria-pressed={isActive}
                  className={`px-2.5 py-1 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#0068b8] bg-[#0068b8] text-white"
                      : "border-[var(--color-hairline)] bg-white text-[var(--color-ink)] hover:border-[#0068b8]/60"
                  }`}
                >
                  {hub.name} ({hub.code}) · {hub.currency}
                </button>
              );
            })}
            {selectedRegionalHub && (
              <span
                data-testid="explore-active-hub-currency"
                className="ml-auto text-xs font-semibold text-[#0068b8]"
              >
                Tiền tệ tham chiếu: {activeHubCurrency}
              </span>
            )}
          </div>

          <div
            data-testid="explore-global-hubs"
            className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--color-hairline-soft)]"
          >
            <span className="text-xs font-semibold text-[var(--color-muted)]">
              Hub đường dài toàn cầu:
            </span>
            {GLOBAL_HUBS.map((hub) => {
              const isActive = originCode === hub.code;
              return (
                <button
                  key={hub.code}
                  type="button"
                  onClick={() => setOriginCode(isActive ? "HAN" : hub.code)}
                  aria-pressed={isActive}
                  className={`px-2.5 py-1 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? "border-[#0068b8] bg-[#0068b8] text-white"
                      : "border-[var(--color-hairline)] bg-white text-[var(--color-ink)] hover:border-[#0068b8]/60"
                  }`}
                >
                  {hub.name} ({hub.code}) · {hub.currency}
                </button>
              );
            })}
            {selectedGlobalHub && (
              <span
                data-testid="explore-active-global-hub-currency"
                className="ml-auto text-xs font-semibold text-[#0068b8]"
              >
                Tiền tệ tham chiếu: {selectedGlobalHub.currency}
              </span>
            )}
          </div>

          {selectedGlobalHubReference && (
            <div
              data-testid="explore-global-hub-disclaimer"
              className="rounded-xl border border-[#0068b8]/25 bg-white px-3.5 py-2.5 text-xs space-y-1"
            >
              <div className="font-semibold text-[var(--color-ink)] tabular-nums">
                Quy đổi tham chiếu {selectedGlobalHubReference.hubName} ({selectedGlobalHubReference.hubCode}) ·{" "}
                {selectedGlobalHubReference.currency}:{" "}
                <span className="text-[#0068b8]">
                  {formatVND(selectedGlobalHubReference.sourceAmountVnd)} ≈{" "}
                  {selectedGlobalHubReference.formatted}
                </span>
              </div>
              <div className="text-[11px] text-[var(--color-muted)] tabular-nums">
                Tỷ giá cố định: 1 {selectedGlobalHubReference.currency} ={" "}
                {selectedGlobalHubReference.rateVndPerUnit.toLocaleString("vi-VN")}₫ · Cập nhật:{" "}
                <span>{selectedGlobalHubReference.rateAsOf}</span>
              </div>
              <p className="text-[11px] text-[var(--color-muted)]">
                {selectedGlobalHubReference.disclaimer}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-ink)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={include20kg}
                onChange={(e) => setInclude20kg(e.target.checked)}
                className="accent-[#0068b8]"
              />
              <Luggage className="w-4 h-4 text-[#0068b8]" />
              <span>Xếp hạng theo Tổng chi phí thật (cộng sẵn 20kg ký gửi cho Vietjet/AirAsia/Scoot)</span>
            </label>

            <span className="text-xs font-semibold text-[var(--color-muted)]">
              Tìm thấy {ranked.length} điểm đến phù hợp
            </span>
          </div>
        </section>

        {/* Per-month cheapest destination summary matrix across origins */}
        {!loading && matrix.months.length > 0 && (
          <section
            data-testid="explore-month-matrix"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 sm:p-6 space-y-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[var(--color-ink)]">
                  Điểm đến rẻ nhất theo sân bay &amp; tháng
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  Chọn nhanh một ô để lọc theo sân bay xuất phát và tháng khởi hành tương ứng.
                </p>
              </div>
              {include20kg && (
                <span className="text-[11px] font-semibold text-[#0068b8]">
                  Đã cộng 20kg ký gửi
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-hairline)] text-[var(--color-muted)]">
                    <th className="py-2 pr-3 font-semibold">Điểm đi</th>
                    {matrix.months.map((m) => (
                      <th key={m.value} className="py-2 px-3 font-semibold whitespace-nowrap">
                        {m.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-hairline-soft)]">
                  {matrix.rows.map((row) => (
                    <tr key={row.originCode}>
                      <td className="py-2.5 pr-3 font-semibold text-[var(--color-ink)] whitespace-nowrap">
                        {row.originLabel}
                      </td>
                      {row.cells.map((cell) => {
                        const isSelected =
                          originCode === cell.originCode && departMonth === cell.month;
                        if (!cell.cheapest) {
                          return (
                            <td
                              key={`${cell.originCode}-${cell.month}`}
                              className="py-2.5 px-3 text-[var(--color-muted)] whitespace-nowrap"
                            >
                              —
                            </td>
                          );
                        }
                        return (
                          <td key={`${cell.originCode}-${cell.month}`} className="py-1.5 px-2">
                            <button
                              type="button"
                              onClick={() => {
                                setOriginCode(cell.originCode);
                                setDepartMonth(cell.month);
                              }}
                              className={`w-full text-left rounded-lg px-2.5 py-1.5 border transition-colors cursor-pointer ${
                                isSelected
                                  ? "border-[#0068b8] bg-[#0068b8]/5"
                                  : "border-[var(--color-hairline-soft)] hover:border-[#0068b8]/60 hover:bg-stone-50"
                              }`}
                            >
                              <div className="font-bold text-[var(--color-ink)] whitespace-nowrap">
                                → {cell.cheapest.destinationCode}
                              </div>
                              <div className="text-[11px] font-semibold text-[#0068b8] tabular-nums whitespace-nowrap">
                                {formatVND(cell.cheapest.lowestEffectivePrice)}
                              </div>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Ranked Destination Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-72 rounded-2xl border border-[var(--color-hairline)] bg-stone-50 animate-pulse"
              />
            ))}
          </div>
        ) : ranked.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-10 text-center space-y-3">
            <h2 className="text-lg font-bold text-[var(--color-ink)]">
              Chưa có điểm đến nào khớp bộ lọc hiện tại
            </h2>
            <p className="text-xs sm:text-sm text-[var(--color-muted)] max-w-md mx-auto">
              Thử nới mức ngân sách, chọn &ldquo;Mọi sân bay xuất phát&rdquo; hoặc xem lịch giá 90 ngày trên các tuyến phổ biến.
            </p>
            <div className="pt-1 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setOriginCode("ALL");
                  setDepartMonth("ALL");
                  setMaxBudget(0);
                  setQuery("");
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold cursor-pointer"
              >
                Xoá bộ lọc
              </button>
              <Link
                to="/route/HAN-SGN"
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-hairline)] bg-white text-xs font-semibold inline-flex items-center"
              >
                Xem lịch giá HAN → SGN
              </Link>
            </div>
          </div>
        ) : (
          <section
            data-testid="cheap-destinations-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {rankedWithContext.map(({ item, context }, index) => {
              const visual = getDestinationVisual(
                item.destinationCode,
                item.destinationName,
                item.country,
              );
              const webp = getDestinationWebpPath(item.destinationCode);
              const visaBadgeClass = VISA_BADGE_CLASS_BY_TONE[context.visa.tone];
              const globalHubConversion = selectedGlobalHub
                ? convertVndToGlobalHubCurrency(
                    item.lowestEffectivePrice,
                    selectedGlobalHub.code,
                  )
                : null;
              return (
                <article
                  key={`${item.originCode}-${item.destinationCode}`}
                  data-testid="cheap-destination-card"
                  className="rounded-2xl border border-[var(--color-hairline)] bg-white overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-stone-100">
                      {webp ? (
                        <img
                          src={webp}
                          alt={`${visual.city} (${item.destinationCode})`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          style={{
                            background: `linear-gradient(135deg, ${visual.accentFrom} 0%, ${visual.accentTo} 100%)`,
                          }}
                          className="w-full h-full p-4 flex flex-col justify-between text-white"
                        >
                          <span className="text-xl">{visual.flag}</span>
                          <span className="text-2xl font-extrabold">
                            {item.originCode} → {item.destinationCode}
                          </span>
                        </div>
                      )}
                      <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/95 text-[11px] font-bold text-[var(--color-ink)] shadow-xs">
                        #{index + 1} rẻ nhất
                      </div>
                      {item.hasDirectFlight && (
                        <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[11px] font-semibold">
                          Có bay thẳng
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-lg font-bold text-[var(--color-ink)]">
                            {visual.city} ({item.destinationCode})
                          </h2>
                          <p className="text-xs text-[var(--color-muted)]">
                            Khởi hành từ {item.originCode} · {visual.country}
                          </p>
                        </div>
                        <span className="text-lg" aria-hidden="true">
                          {visual.flag}
                        </span>
                      </div>

                      <div className="text-xs text-[var(--color-body)] flex flex-wrap items-center gap-1.5">
                        <Plane className="w-3.5 h-3.5 text-[#0068b8]" />
                        <span className="font-medium">{item.bestDeal.airline}</span>
                        <span>·</span>
                        <span>Ngày {item.bestDeal.departDate}</span>
                        <span>·</span>
                        <span>{item.optionCount} lựa chọn</span>
                      </div>

                      <div className="pt-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            data-testid="explore-visa-badge"
                            title={context.visa.summaryVi}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${visaBadgeClass}`}
                          >
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            <span>{context.visa.badgeLabelVi}</span>
                          </span>
                        </div>

                        <div
                          data-testid="explore-destination-cost"
                          className="rounded-lg bg-stone-50 border border-[var(--color-hairline-soft)] px-2.5 py-1.5 text-[11px] text-[var(--color-muted)] flex items-start gap-1.5"
                        >
                          <Wallet className="w-3.5 h-3.5 text-[#0068b8] shrink-0 mt-0.5" />
                          {!context.cost.isUnknown ? (
                            <div className="leading-snug">
                              <span className="font-semibold text-[var(--color-ink)]">
                                Chi phí điểm đến (giả định):{" "}
                              </span>
                              <span className="tabular-nums">
                                {context.cost.dailyLabelVi} · {context.cost.nightsTotalLabelVi}
                              </span>
                            </div>
                          ) : (
                            <div className="leading-snug">
                              <span className="font-semibold text-[var(--color-ink)]">
                                Chi phí điểm đến:{" "}
                              </span>
                              <span>Chưa có dữ liệu tham chiếu</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 pt-3 border-t border-[var(--color-hairline-soft)] space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-[var(--color-muted)]">
                          {include20kg ? "Tổng kèm 20kg ký gửi từ" : "Giá vé thấp nhất từ"}
                        </div>
                        <div className="text-xl font-bold text-[var(--color-ink)] tabular-nums">
                          {formatVND(item.lowestEffectivePrice)}
                        </div>
                        {globalHubConversion ? (
                          <div
                            data-testid="explore-global-hub-conversion"
                            className="text-[11px] font-medium text-[#0068b8] tabular-nums"
                          >
                            ≈ {globalHubConversion.formatted} (tham chiếu ·{" "}
                            {globalHubConversion.rateAsOf.slice(0, 10)})
                          </div>
                        ) : (
                          activeHubCurrency !== "VND" && (
                            <div className="text-[11px] font-medium text-[#0068b8] tabular-nums">
                              {formatCurrencyDisplay(item.lowestEffectivePrice, activeHubCurrency).referenceText}
                            </div>
                          )
                        )}
                        {include20kg && item.baggage20kgAddedVnd > 0 && (
                          <div className="text-[11px] text-[var(--color-muted)]">
                            (Vé gốc {formatVND(item.lowestBasePrice)} + 20kg {formatVND(item.baggage20kgAddedVnd)})
                          </div>
                        )}
                      </div>
                      {item.freshnessHours !== null && (
                        <span className="text-[11px] text-[var(--color-muted)] inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {Math.round(item.freshnessHours)}h trước
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to={`/route/${item.originCode}-${item.destinationCode}`}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold text-center inline-flex items-center justify-center gap-1"
                      >
                        <Calendar className="w-3.5 h-3.5 text-[#0068b8]" />
                        <span>Lịch 90 ngày</span>
                      </Link>
                      <Link
                        to={`/deals/${item.bestDeal.id}`}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold text-center inline-flex items-center justify-center"
                      >
                        Xem vé rẻ nhất →
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}
