import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  AlertTriangle,
  BedDouble,
  Bookmark,
  BookmarkPlus,
  CalendarDays,
  Compass,
  Info,
  MapPin,
  RotateCcw,
  Sun,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { getDeals } from "../data/api";
import { Deal, formatVND } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  estimateHotelIntelligence,
  NON_LIVE_HOTEL_DISCLOSURE_VI,
  type HotelSeason,
} from "../domain/hotelIntelligence";
import { buildTripAdvice, TripAdvice } from "../domain/tripAdvisor";
import type { TripBudgetEpistemic } from "../domain/tripBudget";
import {
  evaluateVisaRequirements,
  inferDealConnectionType,
  type VisaEntryStatus,
} from "../domain/visaRequirements";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";
import {
  listSavedTripPlans,
  removeSavedTripPlan,
  saveTripPlan,
  type SavedTripPlan,
} from "../lib/savedTripPlans";

function getEpistemicBadge(epistemic: TripBudgetEpistemic): { label: string; className: string } {
  switch (epistemic) {
    case "OBSERVED_FLIGHT":
      return {
        label: "Dữ liệu vé quan sát",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "ASSUMED_REFERENCE":
      return {
        label: "Giả định tham chiếu",
        className: "bg-sky-50 text-sky-700 border-sky-200",
      };
    case "USER_ADJUSTED":
      return {
        label: "Người dùng chỉnh",
        className: "bg-violet-50 text-violet-700 border-violet-200",
      };
    case "UNKNOWN":
      return {
        label: "Chưa rõ",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
  }
}

function getVisaStatusBadgeClass(status: VisaEntryStatus): string {
  switch (status) {
    case "DOMESTIC":
    case "VISA_EXEMPT":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "EVISA_OR_CONDITIONAL":
      return "bg-sky-50 text-sky-700 border-sky-200";
    case "VISA_REQUIRED":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "UNKNOWN":
    default:
      return "bg-stone-100 text-stone-700 border-stone-200";
  }
}

export interface TripAdvisorPageProps {
  initialDeals?: Deal[];
}

export function TripAdvisorPage({ initialDeals }: TripAdvisorPageProps) {
  const [deals, setDeals] = useState<Deal[]>(() => initialDeals ?? []);
  const [loading, setLoading] = useState(() => !initialDeals);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [origin, setOrigin] = useState(() => getUserPreferences().homeAirport);
  const [budget, setBudget] = useState(() => getUserPreferences().budget);
  const preferredCurrency = getPreferredCurrency(getUserPreferences());
  const budgetDisplay = formatCurrencyDisplay(budget, preferredCurrency);
  const [days, setDays] = useState(4);
  const [travelers, setTravelers] = useState(1);
  const [seasonOverride, setSeasonOverride] = useState<"auto" | HotelSeason>("auto");
  const [submitted, setSubmitted] = useState(true);
  const [savedPlans, setSavedPlans] = useState<SavedTripPlan[]>(() => listSavedTripPlans());
  const [saveFeedback, setSaveFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSavePlan = () => {
    const saved = saveTripPlan({ origin, budget, days, travelers });
    if (!saved) {
      setSaveFeedback({
        type: "error",
        text: "Vui lòng nhập điểm khởi hành (2–10 ký tự chữ/số), ngân sách (> 0), số ngày (1–30) và số khách (1–20) hợp lệ để lưu.",
      });
      return;
    }
    setSavedPlans(listSavedTripPlans());
    setSaveFeedback({
      type: "success",
      text: `Đã lưu kế hoạch ${saved.origin} · ${formatVND(saved.budget)} · ${saved.days} ngày · ${saved.travelers} khách.`,
    });
  };

  const handleLoadPlan = (plan: SavedTripPlan) => {
    setOrigin(plan.origin);
    setBudget(plan.budget);
    setDays(plan.days);
    setTravelers(plan.travelers);
    setSubmitted(true);
    setSaveFeedback({
      type: "success",
      text: `Đã tải lại kế hoạch ${plan.origin} · ${formatVND(plan.budget)} · ${plan.days} ngày · ${plan.travelers} khách.`,
    });
  };

  const handleRemovePlan = (id: string) => {
    setSavedPlans(removeSavedTripPlan(id));
    setSaveFeedback(null);
  };

  const advice: TripAdvice[] = useMemo(
    () =>
      submitted
        ? buildTripAdvice(deals, {
            origin,
            budget,
            days,
            travelers,
            useDestinationReferences: true,
          })
        : [],
    [deals, origin, budget, days, travelers, submitted],
  );

  useEffect(() => {
    if (initialDeals) {
      setDeals(initialDeals);
      setLoading(false);
      setLoadError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    getDeals()
      .then((rows) => {
        if (!cancelled) {
          setDeals(rows);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Không thể tải dữ liệu deal hiện tại. Vui lòng thử lại sau.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialDeals]);

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 pt-10 pb-20 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-8">
          <Compass className="mx-auto mb-3 h-11 w-11 text-[var(--color-primary)]" />
          <h1 className="text-3xl sm:text-4xl font-black text-stone-900 tracking-tight">
            Cố Vấn Hành Trình
          </h1>
          <p className="text-stone-600 mt-2 text-sm max-w-2xl mx-auto">
            Tách bạch giá vé máy bay quan sát thực tế và giả định chi phí tại điểm đến theo từng hạng mục, giúp bạn đối chiếu ngân sách minh bạch.
          </p>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
          }}
          className="mb-8 grid grid-cols-1 gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-4"
        >
          <label className="text-xs font-semibold text-stone-700">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-sky-600" />
              Điểm khởi hành
            </span>
            <input
              aria-label="Điểm khởi hành"
              value={origin}
              onChange={(event) => setOrigin(event.target.value.toUpperCase())}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            />
          </label>

          <label className="text-xs font-semibold text-stone-700">
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-emerald-600" />
              Ngân sách (VND)
            </span>
            <input
              aria-label="Ngân sách"
              type="number"
              min={1}
              value={budget}
              onChange={(event) => setBudget(Number(event.target.value))}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            />
            {budgetDisplay.referenceText && (
              <span className="mt-1 block text-[11px] font-normal text-stone-500 tabular-nums">
                {budgetDisplay.referenceText}
              </span>
            )}
          </label>

          <label className="text-xs font-semibold text-stone-700">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-violet-600" />
              Số ngày
            </span>
            <input
              aria-label="Số ngày"
              type="number"
              min={1}
              max={30}
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            />
          </label>

          <label className="text-xs font-semibold text-stone-700">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-600" />
              Số khách
            </span>
            <input
              aria-label="Số khách"
              type="number"
              min={1}
              max={20}
              value={travelers}
              onChange={(event) => setTravelers(Number(event.target.value))}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            />
          </label>

          <label className="text-xs font-semibold text-stone-700 sm:col-span-2 lg:col-span-4">
            <span className="inline-flex items-center gap-1.5">
              <Sun className="w-4 h-4 text-amber-500" />
              Mùa lưu trú tham chiếu (điều chỉnh giá phòng giả định)
            </span>
            <select
              aria-label="Mùa lưu trú tham chiếu"
              value={seasonOverride}
              onChange={(event) =>
                setSeasonOverride(event.target.value as "auto" | HotelSeason)
              }
              className="mt-1.5 w-full sm:w-80 block rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            >
              <option value="auto">Tự động theo tháng khởi hành</option>
              <option value="low">Mùa thấp điểm (-15%)</option>
              <option value="shoulder">Mùa trung bình (0%)</option>
              <option value="peak">Mùa cao điểm (+25%)</option>
            </select>
          </label>

          <div className="sm:col-span-2 lg:col-span-4 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[var(--color-primary)] py-3 px-4 text-sm font-bold text-white transition-opacity hover:opacity-90"
            >
              Tìm hành trình phù hợp
            </button>
            <button
              type="button"
              onClick={handleSavePlan}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-stone-50 py-3 px-4 text-sm font-bold text-stone-800 transition hover:bg-stone-100"
            >
              <BookmarkPlus className="w-4 h-4 text-[var(--color-primary)]" />
              Lưu kế hoạch
            </button>
          </div>

          {saveFeedback && (
            <p
              role="status"
              className={`sm:col-span-2 lg:col-span-4 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                saveFeedback.type === "error"
                  ? "border-red-200 bg-red-50 text-red-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {saveFeedback.text}
            </p>
          )}
        </form>

        <section
          aria-label="Kế hoạch đã lưu"
          className="mb-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-stone-900 inline-flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[var(--color-primary)]" />
              Kế hoạch đã lưu ({savedPlans.length})
            </h2>
          </div>
          {savedPlans.length === 0 ? (
            <p className="text-xs text-stone-500">
              Chưa có kế hoạch nào được lưu. Nhấn &ldquo;Lưu kế hoạch&rdquo; để lưu lại bộ lọc ngân sách hiện tại.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {savedPlans.map((plan) => {
                const planBudgetDisplay = formatCurrencyDisplay(plan.budget, preferredCurrency);
                return (
                <li
                  key={plan.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="text-xs text-stone-700">
                    <span className="font-bold text-stone-900">{plan.origin}</span>
                    {" · "}
                    <span className="font-semibold text-emerald-700">{planBudgetDisplay.vndFormatted}</span>
                    {planBudgetDisplay.referenceText && (
                      <span className="ml-1 text-[11px] text-stone-500 tabular-nums">
                        ({planBudgetDisplay.referenceText})
                      </span>
                    )}
                    {" · "}
                    <span>{plan.days} ngày</span>
                    {" · "}
                    <span>{plan.travelers} khách</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadPlan(plan)}
                      aria-label={`Tải kế hoạch ${plan.origin} ${plan.days} ngày`}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Tải lại
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemovePlan(plan.id)}
                      aria-label={`Xóa kế hoạch ${plan.origin} ${plan.days} ngày`}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa
                    </button>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </section>

        {loading && (
          <p className="text-center text-sm text-stone-500 py-8">Đang tải dữ liệu hành trình…</p>
        )}

        {!loading && loadError && (
          <p className="text-center text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-6">
            {loadError}
          </p>
        )}

        {!loading && !loadError && submitted && advice.length === 0 && (
          <p className="text-center text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-2xl p-6">
            Chưa có deal còn hiệu lực từ {origin || "điểm khởi hành này"} nằm trong ngân sách {formatVND(budget)}. Hãy thử tăng ngân sách hoặc chọn sân bay khác.
          </p>
        )}

        <div className="mb-6 flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
          <Info className="h-4 w-4 shrink-0 text-sky-700 mt-0.5" />
          <div className="space-y-1">
            <p>{NON_LIVE_HOTEL_DISCLOSURE_VI}</p>
            {preferredCurrency !== "VND" && (
              <p data-testid="trip-advisor-currency-disclaimer" className="text-sky-800">
                {REFERENCE_RATE_DISCLAIMER}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {advice.map((item) => {
            const isDomestic =
              item.deal.tripType === "domestic" ||
              (item.deal.region === "domestic" && item.deal.country === "Việt Nam");
            const connectionType = inferDealConnectionType({
              stops: item.deal.stops,
              tags: item.deal.aiInsight?.tags,
              riskDetails: item.deal.aiInsight?.riskDetails,
            });
            const visaGuidance = evaluateVisaRequirements({
              destinationCode: item.deal.toCode,
              country: item.deal.country,
              isDomestic,
              stops: item.deal.stops,
              stopCity: item.deal.stopCity,
              connectionType,
              observedFareVnd: item.deal.price,
            });
            const visaFeeDisplay =
              visaGuidance.referenceFeeVnd !== null
                ? formatCurrencyDisplay(visaGuidance.referenceFeeVnd, preferredCurrency)
                : null;
            const hotelIntel = estimateHotelIntelligence({
              destinationCode: item.deal.toCode,
              isDomestic: item.deal.tripType === "domestic",
              nights: item.tripBudget.nights,
              travelers: item.tripBudget.travelers,
              season: seasonOverride === "auto" ? undefined : seasonOverride,
              departDate: item.deal.departDate,
              stops: item.deal.stops,
              stopCity: item.deal.stopCity,
            });
            return (
            <article
              key={item.deal.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-stone-900 text-xl font-bold">
                      {item.deal.fromCode} → {item.deal.to} ({item.deal.toCode})
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {item.deal.airline} · {item.tripBudget.nights} đêm ({item.tripBudget.days} ngày) · {item.tripBudget.travelers} khách
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-extrabold text-emerald-700">
                    {item.fitScore}/100
                  </span>
                </div>

                {item.isPartialEstimate && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                    <span>
                      Ước tính một phần: một số hạng mục tại điểm đến chưa có dữ liệu tham chiếu nên được giữ ở trạng thái &ldquo;Chưa rõ&rdquo; (không ép về 0 đ).
                    </span>
                  </div>
                )}

                <p className="text-stone-600 text-xs mt-3 leading-relaxed">{item.reason}</p>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 border border-stone-200 p-3 text-xs">
                  {(() => {
                    const flightDisplay = formatCurrencyDisplay(item.observedFlightTotalVnd, preferredCurrency);
                    const destDisplay = formatCurrencyDisplay(item.assumedDestinationTotalVnd, preferredCurrency);
                    const totalDisplay = formatCurrencyDisplay(item.estimatedTripBudget, preferredCurrency);
                    return (
                      <>
                        <div>
                          <span className="block text-stone-500">Vé quan sát</span>
                          <strong className="text-emerald-700 font-bold tabular-nums">
                            {flightDisplay.vndFormatted}
                          </strong>
                          {flightDisplay.referenceText && (
                            <span className="block text-[11px] text-stone-500 tabular-nums">
                              {flightDisplay.referenceText}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="block text-stone-500">Chi phí điểm đến</span>
                          <strong className="text-sky-700 font-bold tabular-nums">
                            {destDisplay.vndFormatted}
                          </strong>
                          {destDisplay.referenceText && (
                            <span className="block text-[11px] text-stone-500 tabular-nums">
                              {destDisplay.referenceText}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="block text-stone-500">Tổng ước tính</span>
                          <strong className="text-stone-900 font-extrabold tabular-nums">
                            {totalDisplay.vndFormatted}
                          </strong>
                          {totalDisplay.referenceText && (
                            <span className="block text-[11px] text-stone-500 tabular-nums">
                              {totalDisplay.referenceText}
                            </span>
                          )}
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div className="mt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-stone-500 mb-2">
                    Chi tiết từng hạng mục
                  </h3>
                  <ul className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
                    {item.tripBudget.items.map((lineItem) => {
                      const badge = getEpistemicBadge(lineItem.epistemic);
                      return (
                        <li
                          key={lineItem.category}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs bg-white"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-stone-800">{lineItem.labelVi}</span>
                              <span
                                className={`inline-block rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-500 truncate">{lineItem.detailVi}</p>
                          </div>
                          <span className="shrink-0 text-right font-bold text-stone-900 tabular-nums">
                            {lineItem.amountVnd !== null ? (
                              (() => {
                                const lineDisplay = formatCurrencyDisplay(lineItem.amountVnd, preferredCurrency);
                                return (
                                  <>
                                    <span>{lineDisplay.vndFormatted}</span>
                                    {lineDisplay.referenceText && (
                                      <span className="block text-[10px] font-normal text-stone-500">
                                        {lineDisplay.referenceText}
                                      </span>
                                    )}
                                  </>
                                );
                              })()
                            ) : (
                              "Chưa rõ"
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-stone-500 inline-flex items-center gap-1.5">
                      <BedDouble className="h-3.5 w-3.5 text-sky-600" />
                      Hạng lưu trú tham chiếu ({hotelIntel.rooms} phòng · {hotelIntel.nights} đêm)
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                        {hotelIntel.seasonAdjustment.labelVi} ({hotelIntel.seasonAdjustment.adjustmentLabelVi})
                      </span>
                      <span className="rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600">
                        Giả định · Không phải tồn phòng trực tiếp
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {hotelIntel.tiers.map((tier) => {
                      const nightlyDisplay = formatCurrencyDisplay(tier.adjustedNightlyVnd, preferredCurrency);
                      const stayAmount =
                        tier.tier === "overnight_transit"
                          ? tier.singleTransitNightVnd
                          : tier.totalForNightsVnd;
                      const stayDisplay = formatCurrencyDisplay(stayAmount, preferredCurrency);
                      return (
                      <div
                        key={tier.tier}
                        className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
                      >
                        <div className="font-semibold text-stone-800">{tier.labelVi}</div>
                        <div className="mt-0.5 font-bold text-stone-900 tabular-nums">
                          {nightlyDisplay.vndFormatted}
                          <span className="font-normal text-stone-500">/đêm/phòng</span>
                          {nightlyDisplay.referenceText && (
                            <span className="block text-[10px] font-normal text-stone-500">
                              {nightlyDisplay.referenceText}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-600 tabular-nums">
                          {tier.tier === "overnight_transit"
                            ? `1 đêm quá cảnh: ${stayDisplay.vndFormatted}`
                            : `Tổng ${hotelIntel.nights} đêm: ${stayDisplay.vndFormatted}`}
                          {stayDisplay.referenceText && (
                            <span className="block text-[10px] text-stone-500">
                              {stayDisplay.referenceText}
                            </span>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>

                  <div
                    className={`mt-2 rounded-xl border px-3 py-2 text-[11px] leading-relaxed ${
                      hotelIntel.overnightTransitGuidance.mayNeedTransitHotel
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-stone-200 bg-stone-50 text-stone-600"
                    }`}
                  >
                    <p className="font-semibold">
                      Quá cảnh qua đêm: {hotelIntel.overnightTransitGuidance.reasonVi}
                    </p>
                    <p className="mt-0.5">{hotelIntel.overnightTransitGuidance.guidanceVi}</p>
                  </div>
                </div>

                <div
                  data-testid="trip-advisor-visa-section"
                  className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-stone-600">
                      Visa &amp; nhập cảnh ({visaGuidance.countryNameVi})
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        data-testid="trip-advisor-visa-status"
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getVisaStatusBadgeClass(visaGuidance.entryStatus)}`}
                      >
                        {visaGuidance.entryStatusLabelVi}
                      </span>
                      <span className="inline-block rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 tabular-nums">
                        {visaFeeDisplay
                          ? `${visaGuidance.feeEpistemicLabelVi}: ${visaFeeDisplay.vndFormatted}${visaFeeDisplay.referenceText ? ` (${visaFeeDisplay.referenceText})` : ""}`
                          : `${visaGuidance.feeEpistemicLabelVi} lệ phí`}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-stone-700 leading-relaxed">{visaGuidance.summaryVi}</p>

                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-600">
                    <span>
                      Thời hạn lưu trú:{" "}
                      <strong className="text-stone-800">
                        {visaGuidance.maxStayDays !== null
                          ? `Tối đa ${visaGuidance.maxStayDays} ngày`
                          : visaGuidance.entryStatus === "DOMESTIC"
                            ? "Không giới hạn (nội địa)"
                            : "Chưa rõ"}
                      </strong>
                    </span>
                    {visaGuidance.passportValidityMonths > 0 && (
                      <span>
                        Hộ chiếu:{" "}
                        <strong className="text-stone-800">
                          Còn hạn ≥ {visaGuidance.passportValidityMonths} tháng
                        </strong>
                      </span>
                    )}
                  </div>

                  {visaGuidance.transit.hasTransitWarning && (
                    <div
                      data-testid="trip-advisor-transit-warning"
                      className={`mt-2.5 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
                        visaGuidance.transit.riskLevel === "high"
                          ? "border-red-200 bg-red-50 text-red-900"
                          : "border-amber-200 bg-amber-50 text-amber-900"
                      }`}
                    >
                      <div className="flex items-start gap-1.5 font-semibold">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>
                          {visaGuidance.transit.isSelfTransferOrSeparateTicket
                            ? "Cảnh báo visa quá cảnh (tự nối chuyến / tách vé)"
                            : "Lưu ý visa quá cảnh (chặng dừng)"}
                          {visaGuidance.transit.transitHubLabel
                            ? ` · ${visaGuidance.transit.transitHubLabel}`
                            : ""}
                        </span>
                      </div>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {visaGuidance.transit.warningsVi.map((warning, idx) => (
                          <li key={`visa-transit-warn-${idx}`}>{warning}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p
                    data-testid="trip-advisor-visa-disclaimer"
                    className="mt-2 text-[11px] text-stone-500 leading-relaxed"
                  >
                    {visaGuidance.epistemicDisclaimerVi} Vui lòng kiểm tra thông tin chính thức tại Đại sứ quán/Lãnh sự quán hoặc IATA Timatic trước khi đặt vé.
                  </p>
                </div>

                <div className="mt-3 flex items-start gap-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2.5 text-[11px] text-stone-600 leading-relaxed">
                  <Info className="h-3.5 w-3.5 shrink-0 text-stone-400 mt-0.5" />
                  <div>
                    <p>{item.tripBudget.reference.assumptionNoteVi}</p>
                    <p className="mt-1">{hotelIntel.reference.assumptionNoteVi}</p>
                    <p className="mt-1 text-stone-500">{item.epistemicDisclaimerVi}</p>
                    <p className="mt-1 text-stone-500">{hotelIntel.nonLiveDisclosureVi}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
                {(() => {
                  const remainingDisplay = formatCurrencyDisplay(item.budgetRemaining, preferredCurrency);
                  return (
                    <div className="text-xs text-stone-600 tabular-nums">
                      Còn lại:{" "}
                      <strong className="text-emerald-700">{remainingDisplay.vndFormatted}</strong>
                      {remainingDisplay.referenceText && (
                        <span className="ml-1 text-[11px] text-stone-500">
                          ({remainingDisplay.referenceText})
                        </span>
                      )}
                    </div>
                  );
                })()}
                <Link
                  to={`/deals/${item.deal.id}`}
                  className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-700"
                >
                  Xem deal và bằng chứng
                </Link>
              </div>
            </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
