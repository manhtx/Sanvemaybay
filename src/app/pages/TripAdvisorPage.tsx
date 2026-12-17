import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  AlertTriangle,
  BedDouble,
  Bookmark,
  BookmarkPlus,
  CalendarDays,
  Check,
  Compass,
  Copy,
  Download,
  Info,
  MapPin,
  RotateCcw,
  Sun,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { getDeals, getTrackedRoutes } from "../data/api";
import { Deal, formatVND } from "../data/deals";
import {
  DEFAULT_ORIGIN_HUBS,
  formatOriginLabel,
  mergeOriginOptions,
  type OriginOption,
} from "../data/origins";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { GLOBAL_HUBS } from "../domain/globalHubs";
import {
  estimateHotelIntelligence,
  type HotelSeason,
} from "../domain/hotelIntelligence";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
  type LocaleDictionary,
} from "../domain/i18n";
import {
  buildTripAdvice,
  TripAdvice,
  type TripAdvisorHotelTier,
} from "../domain/tripAdvisor";
import type { TripBudgetEpistemic } from "../domain/tripBudget";
import {
  buildTripPlanDownloadFilename,
  formatTripPlanJson,
  formatTripPlanText,
  type TripPlanShareOptions,
} from "../domain/tripPlanShare";
import type { SupportedCurrency } from "../domain/currency";
import {
  evaluateVisaRequirements,
  inferDealConnectionType,
  type VisaEntryStatus,
} from "../domain/visaRequirements";
import {
  getPreferredCurrency,
  getUserPreferences,
  type UserPreferences,
} from "../lib/preferences";
import {
  MAX_TRIP_DAYS,
  MAX_TRIP_TRAVELERS,
  MIN_TRIP_DAYS,
  MIN_TRIP_TRAVELERS,
  listSavedTripPlans,
  removeSavedTripPlan,
  saveTripPlan,
  type SavedTripPlan,
} from "../lib/savedTripPlans";

type TripAdvisorCopy = LocaleDictionary["tripAdvisor"];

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

function getEpistemicBadge(
  epistemic: TripBudgetEpistemic,
  badges: TripAdvisorCopy["epistemicBadges"],
): { label: string; className: string } {
  switch (epistemic) {
    case "OBSERVED_FLIGHT":
      return {
        label: badges.OBSERVED_FLIGHT,
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "ASSUMED_REFERENCE":
      return {
        label: badges.ASSUMED_REFERENCE,
        className: "bg-sky-50 text-sky-700 border-sky-200",
      };
    case "USER_ADJUSTED":
      return {
        label: badges.USER_ADJUSTED,
        className: "bg-violet-50 text-violet-700 border-violet-200",
      };
    case "UNKNOWN":
      return {
        label: badges.UNKNOWN,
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

const ORIGIN_PARAM_REGEX = /^[A-Z0-9]{2,10}$/;
const DEFAULT_TRIP_DAYS = 4;
const DEFAULT_TRIP_TRAVELERS = 1;

export interface TripAdvisorInitialParams {
  origin: string;
  budget: number;
  days: number;
  travelers: number;
}

function parsePositiveFiniteNumber(raw: string | null): number | null {
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseBoundedInteger(raw: string | null, min: number, max: number): number | null {
  const parsed = parsePositiveFiniteNumber(raw);
  if (parsed === null || !Number.isInteger(parsed)) return null;
  return parsed >= min && parsed <= max ? parsed : null;
}

/**
 * Parses and validates initial TripAdvisor parameters from URL search params,
 * falling back to saved user preferences and safe defaults for missing or invalid values.
 */
export function parseTripAdvisorSearchParams(
  searchParams: URLSearchParams,
  preferences: Pick<UserPreferences, "homeAirport" | "budget"> = getUserPreferences(),
): TripAdvisorInitialParams {
  const rawOrigin = searchParams.get("origin");
  const normalizedOrigin = rawOrigin ? rawOrigin.trim().toUpperCase() : "";
  const origin = ORIGIN_PARAM_REGEX.test(normalizedOrigin)
    ? normalizedOrigin
    : preferences.homeAirport || "HAN";

  const budget = parsePositiveFiniteNumber(searchParams.get("budget")) ?? preferences.budget;
  const days =
    parseBoundedInteger(searchParams.get("days"), MIN_TRIP_DAYS, MAX_TRIP_DAYS) ??
    DEFAULT_TRIP_DAYS;
  const travelers =
    parseBoundedInteger(
      searchParams.get("travelers"),
      MIN_TRIP_TRAVELERS,
      MAX_TRIP_TRAVELERS,
    ) ?? DEFAULT_TRIP_TRAVELERS;

  return { origin, budget, days, travelers };
}

export interface TripAdvisorPageProps {
  initialDeals?: Deal[];
  locale?: Locale;
}

/**
 * Builds a SavedTripPlan-compatible payload and TripPlanShareOptions from a generated TripAdvice card
 * so travelers can copy or export the itinerary directly without saving to /saved first.
 */
export function buildAdviceSharePayload(
  item: TripAdvice,
  {
    budget,
    preferredCurrency,
    exportedAt = new Date().toISOString(),
  }: {
    budget: number;
    preferredCurrency: SupportedCurrency;
    exportedAt?: string;
  },
): { plan: SavedTripPlan; options: TripPlanShareOptions } {
  const safeBudget =
    Number.isFinite(budget) && budget > 0 ? budget : item.estimatedTripBudget;
  const plan: SavedTripPlan = {
    id: item.deal.id,
    origin: item.deal.fromCode,
    budget: safeBudget,
    days: item.tripBudget.days,
    travelers: item.tripBudget.travelers,
    name: `${item.deal.fromCode} → ${item.deal.to} (${item.deal.toCode})`,
    savedAt: exportedAt,
  };
  const options: TripPlanShareOptions = {
    preferredCurrency,
    destination: `${item.deal.to} (${item.deal.toCode})`,
    departureDate: item.deal.departDate ?? null,
    returnDate: item.deal.returnDate ?? null,
    tripBudget: item.tripBudget,
    exportedAt,
  };
  return { plan, options };
}

export function TripAdvisorPage({ initialDeals, locale }: TripAdvisorPageProps) {
  const [searchParams] = useSearchParams();
  const preferences = getUserPreferences();
  const [initialParams] = useState(() =>
    parseTripAdvisorSearchParams(searchParams, preferences),
  );
  const activeLocale = useLocale(locale);
  const dict = getDictionary(activeLocale);
  const ta = dict.tripAdvisor;
  const [deals, setDeals] = useState<Deal[]>(() => initialDeals ?? []);
  const [loading, setLoading] = useState(() => !initialDeals);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [origin, setOrigin] = useState(initialParams.origin);
  const [trackedOriginOptions, setTrackedOriginOptions] = useState<OriginOption[]>(() =>
    mergeOriginOptions(undefined, DEFAULT_ORIGIN_HUBS),
  );
  const [budget, setBudget] = useState(initialParams.budget);
  const preferredCurrency = getPreferredCurrency(preferences);
  const budgetDisplay = formatCurrencyDisplay(budget, preferredCurrency);
  const [days, setDays] = useState(initialParams.days);
  const [travelers, setTravelers] = useState(initialParams.travelers);
  const [hotelTier, setHotelTier] = useState<TripAdvisorHotelTier>("three_star");
  const [seasonOverride, setSeasonOverride] = useState<"auto" | HotelSeason>("auto");
  const [submitted, setSubmitted] = useState(true);
  const [savedPlans, setSavedPlans] = useState<SavedTripPlan[]>(() => listSavedTripPlans());
  const [saveFeedback, setSaveFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [copiedAdviceId, setCopiedAdviceId] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<{
    dealId: string;
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSavePlan = () => {
    const saved = saveTripPlan({ origin, budget, days, travelers });
    if (!saved) {
      setSaveFeedback({
        type: "error",
        text: ta.savePlanInvalidError,
      });
      return;
    }
    setSavedPlans(listSavedTripPlans());
    setSaveFeedback({
      type: "success",
      text: `${ta.savePlanSuccessPrefix} ${saved.origin} · ${formatVND(saved.budget)} · ${saved.days} ${ta.daysUnit} · ${saved.travelers} ${ta.travelersUnit}.`,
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
      text: `${ta.loadPlanSuccessPrefix} ${plan.origin} · ${formatVND(plan.budget)} · ${plan.days} ${ta.daysUnit} · ${plan.travelers} ${ta.travelersUnit}.`,
    });
  };

  const handleRemovePlan = (id: string) => {
    setSavedPlans(removeSavedTripPlan(id));
    setSaveFeedback(null);
  };

  const handleCopyAdvice = async (item: TripAdvice) => {
    const routeLabel = `${item.deal.fromCode} → ${item.deal.to} (${item.deal.toCode})`;
    const { plan, options } = buildAdviceSharePayload(item, {
      budget,
      preferredCurrency,
    });
    const summaryText = formatTripPlanText(plan, options);

    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard ||
      typeof navigator.clipboard.writeText !== "function"
    ) {
      setCopiedAdviceId(null);
      setShareFeedback({
        dealId: item.deal.id,
        type: "error",
        text: `${ta.clipboardUnavailablePrefix} ${routeLabel}. ${ta.clipboardUnavailableSuffix}`,
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedAdviceId(item.deal.id);
      setShareFeedback({
        dealId: item.deal.id,
        type: "success",
        text: `${ta.copiedNoticePrefix} ${routeLabel} ${ta.copiedNoticeSuffix}`,
      });
    } catch {
      setCopiedAdviceId(null);
      setShareFeedback({
        dealId: item.deal.id,
        type: "error",
        text: `${ta.copyFailedPrefix} ${routeLabel}. ${ta.copyFailedSuffix}`,
      });
    }
  };

  const handleDownloadAdvice = (item: TripAdvice, format: "md" | "json") => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }
    const { plan, options } = buildAdviceSharePayload(item, {
      budget,
      preferredCurrency,
    });
    const content =
      format === "json"
        ? formatTripPlanJson(plan, options)
        : formatTripPlanText(plan, options);
    const mimeType =
      format === "json"
        ? "application/json;charset=utf-8"
        : "text/markdown;charset=utf-8";
    const filename = buildTripPlanDownloadFilename(plan, format);

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setShareFeedback({
      dealId: item.deal.id,
      type: "success",
      text: `${ta.downloadedNoticePrefix} ${filename}.`,
    });
  };

  const advice: TripAdvice[] = useMemo(
    () =>
      submitted
        ? buildTripAdvice(deals, {
            origin,
            budget,
            days,
            travelers,
            hotelTier,
            useDestinationReferences: true,
          })
        : [],
    [deals, origin, budget, days, travelers, hotelTier, submitted],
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
          setLoadError(ta.loadErrorText);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialDeals, ta.loadErrorText]);

  useEffect(() => {
    let cancelled = false;
    getTrackedRoutes()
      .then((routes) => {
        if (!cancelled) {
          setTrackedOriginOptions(mergeOriginOptions(routes, DEFAULT_ORIGIN_HUBS));
        }
      })
      .catch(() => {
        // Keep default origin hubs when tracked routes fail to load
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const originOptions = useMemo(() => {
    const dealRoutes = deals.map((deal) => ({
      originCode: deal.fromCode,
      originName: deal.from,
    }));
    const globalHubOptions: OriginOption[] = GLOBAL_HUBS.map((hub) => ({
      code: hub.code,
      name: hub.name,
    }));
    const merged = mergeOriginOptions(dealRoutes, [
      ...trackedOriginOptions,
      ...globalHubOptions,
    ]);
    const normalizedOrigin = origin.trim().toUpperCase();
    if (normalizedOrigin && !merged.some((opt) => opt.code === normalizedOrigin)) {
      return [...merged, { code: normalizedOrigin, name: normalizedOrigin }];
    }
    return merged;
  }, [deals, trackedOriginOptions, origin]);

  const hasNonVndAdvice = useMemo(
    () =>
      advice.some(
        (item) => Boolean(item.deal.currency) && item.deal.currency.trim().toUpperCase() !== "VND",
      ),
    [advice],
  );

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900 pt-10 pb-20 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-8">
          <Compass className="mx-auto mb-3 h-11 w-11 text-[var(--color-primary)]" />
          <h1 className="text-3xl sm:text-4xl font-black text-stone-900 tracking-tight">
            {ta.title}
          </h1>
          <p className="text-stone-600 mt-2 text-sm max-w-2xl mx-auto">
            {ta.subtitle}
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
              {ta.originLabel}
            </span>
            <select
              aria-label={ta.originAriaLabel}
              value={origin}
              onChange={(event) => setOrigin(event.target.value.toUpperCase())}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            >
              {originOptions.map((option) => (
                <option key={option.code} value={option.code}>
                  {formatOriginLabel(option)}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-stone-700">
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-emerald-600" />
              {ta.budgetLabel}
            </span>
            <input
              aria-label={ta.budgetAriaLabel}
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
              {ta.daysLabel}
            </span>
            <input
              aria-label={ta.daysAriaLabel}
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
              {ta.travelersLabel}
            </span>
            <input
              aria-label={ta.travelersAriaLabel}
              type="number"
              min={1}
              max={20}
              value={travelers}
              onChange={(event) => setTravelers(Number(event.target.value))}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            />
          </label>

          <label className="text-xs font-semibold text-stone-700 sm:col-span-1 lg:col-span-2">
            <span className="inline-flex items-center gap-1.5">
              <BedDouble className="w-4 h-4 text-sky-600" />
              {ta.hotelTierLabel}
            </span>
            <select
              aria-label={ta.hotelTierAriaLabel}
              value={hotelTier}
              onChange={(event) =>
                setHotelTier(event.target.value as TripAdvisorHotelTier)
              }
              className="mt-1.5 w-full block rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            >
              <option value="budget">{ta.hotelTierOptions.budget}</option>
              <option value="three_star">{ta.hotelTierOptions.three_star}</option>
              <option value="four_star">{ta.hotelTierOptions.four_star}</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-stone-700 sm:col-span-1 lg:col-span-2">
            <span className="inline-flex items-center gap-1.5">
              <Sun className="w-4 h-4 text-amber-500" />
              {ta.seasonLabel}
            </span>
            <select
              aria-label={ta.seasonAriaLabel}
              value={seasonOverride}
              onChange={(event) =>
                setSeasonOverride(event.target.value as "auto" | HotelSeason)
              }
              className="mt-1.5 w-full block rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-900 focus:border-stone-500 focus:outline-none"
            >
              <option value="auto">{ta.seasonOptions.auto}</option>
              <option value="low">{ta.seasonOptions.low}</option>
              <option value="shoulder">{ta.seasonOptions.shoulder}</option>
              <option value="peak">{ta.seasonOptions.peak}</option>
            </select>
          </label>

          <div className="sm:col-span-2 lg:col-span-4 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[var(--color-primary)] py-3 px-4 text-sm font-bold text-white transition-opacity hover:opacity-90"
            >
              {ta.submitCta}
            </button>
            <button
              type="button"
              onClick={handleSavePlan}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-stone-50 py-3 px-4 text-sm font-bold text-stone-800 transition hover:bg-stone-100"
            >
              <BookmarkPlus className="w-4 h-4 text-[var(--color-primary)]" />
              {ta.savePlanCta}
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
          aria-label={ta.savedPlansAriaLabel}
          className="mb-8 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-stone-900 inline-flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[var(--color-primary)]" />
              {ta.savedPlansTitle} ({savedPlans.length})
            </h2>
          </div>
          {savedPlans.length === 0 ? (
            <p className="text-xs text-stone-500">
              {ta.savedPlansEmpty}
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
                    <span>{plan.days} {ta.daysUnit}</span>
                    {" · "}
                    <span>{plan.travelers} {ta.travelersUnit}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadPlan(plan)}
                      aria-label={`${ta.loadPlanAriaPrefix} ${plan.origin} ${plan.days} ${ta.daysUnit}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {ta.loadPlanCta}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemovePlan(plan.id)}
                      aria-label={`${ta.removePlanAriaPrefix} ${plan.origin} ${plan.days} ${ta.daysUnit}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {ta.removePlanCta}
                    </button>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </section>

        {loading && (
          <p className="text-center text-sm text-stone-500 py-8">{ta.loadingText}</p>
        )}

        {!loading && loadError && (
          <p className="text-center text-sm text-red-700 bg-red-50 border border-red-200 rounded-2xl p-6">
            {loadError}
          </p>
        )}

        {!loading && !loadError && submitted && advice.length === 0 && (
          <p className="text-center text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-2xl p-6">
            {ta.emptyPrefix} {origin || ta.emptyDefaultOrigin} {ta.emptyMiddle} {formatVND(budget)}. {ta.emptySuffix}
          </p>
        )}

        <div className="mb-6 flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
          <Info className="h-4 w-4 shrink-0 text-sky-700 mt-0.5" />
          <div className="space-y-1">
            <p>{ta.nonLiveHotelDisclosure}</p>
            {(preferredCurrency !== "VND" || hasNonVndAdvice) && (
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
                      {item.deal.airline} · {item.tripBudget.nights} {ta.nightsUnit} ({item.tripBudget.days} {ta.daysUnit}) · {item.tripBudget.travelers} {ta.travelersUnit}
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
                      {ta.partialEstimateWarning}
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
                          <span className="block text-stone-500">{ta.observedFlightLabel}</span>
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
                          <span className="block text-stone-500">{ta.destinationCostLabel}</span>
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
                          <span className="block text-stone-500">{ta.estimatedTotalLabel}</span>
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
                    {ta.breakdownTitle}
                  </h3>
                  <ul className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
                    {item.tripBudget.items.map((lineItem) => {
                      const badge = getEpistemicBadge(lineItem.epistemic, ta.epistemicBadges);
                      const lineLabel =
                        activeLocale === "en"
                          ? ta.budgetCategoryLabels[lineItem.category]
                          : lineItem.labelVi;
                      return (
                        <li
                          key={lineItem.category}
                          className="flex items-center justify-between gap-3 px-3 py-2 text-xs bg-white"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-stone-800">{lineLabel}</span>
                              <span
                                className={`inline-block rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                            {activeLocale === "vi" && (
                              <p className="text-[11px] text-stone-500 truncate">{lineItem.detailVi}</p>
                            )}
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
                              ta.unknownAmountLabel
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
                      {ta.hotelSectionTitle} ({hotelIntel.rooms} {ta.roomsUnit} · {hotelIntel.nights} {ta.nightsUnit})
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                        {activeLocale === "en"
                          ? ta.hotelSeasonLabels[hotelIntel.seasonAdjustment.season]
                          : `${hotelIntel.seasonAdjustment.labelVi} (${hotelIntel.seasonAdjustment.adjustmentLabelVi})`}
                      </span>
                      <span className="rounded-full border border-stone-200 bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-600">
                        {ta.hotelAssumedBadge}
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
                      const tierLabel =
                        activeLocale === "en" ? ta.hotelTierLabels[tier.tier] : tier.labelVi;
                      return (
                      <div
                        key={tier.tier}
                        className={`rounded-xl border px-3 py-2 text-xs ${
                          tier.tier === hotelTier
                            ? "border-sky-400 bg-sky-50/70 ring-1 ring-sky-300"
                            : "border-stone-200 bg-stone-50"
                        }`}
                      >
                        <div className="font-semibold text-stone-800">{tierLabel}</div>
                        <div className="mt-0.5 font-bold text-stone-900 tabular-nums">
                          {nightlyDisplay.vndFormatted}
                          <span className="font-normal text-stone-500">{ta.hotelPerNightSuffix}</span>
                          {nightlyDisplay.referenceText && (
                            <span className="block text-[10px] font-normal text-stone-500">
                              {nightlyDisplay.referenceText}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-stone-600 tabular-nums">
                          {tier.tier === "overnight_transit"
                            ? `${ta.hotelTransitSingleNightPrefix} ${stayDisplay.vndFormatted}`
                            : `${ta.hotelTotalPrefix} ${hotelIntel.nights} ${ta.nightsUnit}: ${stayDisplay.vndFormatted}`}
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
                      {ta.overnightTransitPrefix}{" "}
                      {activeLocale === "en"
                        ? hotelIntel.overnightTransitGuidance.mayNeedTransitHotel
                          ? ta.overnightTransitNeededReason
                          : ta.overnightTransitNotNeededReason
                        : hotelIntel.overnightTransitGuidance.reasonVi}
                    </p>
                    <p className="mt-0.5">
                      {activeLocale === "en"
                        ? hotelIntel.overnightTransitGuidance.mayNeedTransitHotel
                          ? ta.overnightTransitNeededGuidance
                          : ta.overnightTransitNotNeededGuidance
                        : hotelIntel.overnightTransitGuidance.guidanceVi}
                    </p>
                  </div>
                </div>

                <div
                  data-testid="trip-advisor-visa-section"
                  className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-stone-600">
                      {ta.visaSectionTitle} ({visaGuidance.countryNameVi})
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        data-testid="trip-advisor-visa-status"
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getVisaStatusBadgeClass(visaGuidance.entryStatus)}`}
                      >
                        {activeLocale === "en"
                          ? ta.visaStatusLabels[visaGuidance.entryStatus]
                          : visaGuidance.entryStatusLabelVi}
                      </span>
                      <span className="inline-block rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 tabular-nums">
                        {visaFeeDisplay
                          ? `${activeLocale === "en" ? ta.epistemicBadges.ASSUMED_REFERENCE : visaGuidance.feeEpistemicLabelVi}: ${visaFeeDisplay.vndFormatted}${visaFeeDisplay.referenceText ? ` (${visaFeeDisplay.referenceText})` : ""}`
                          : activeLocale === "en"
                            ? ta.visaUnknownFee
                            : `${visaGuidance.feeEpistemicLabelVi} lệ phí`}
                      </span>
                    </div>
                  </div>

                  {activeLocale === "vi" && (
                    <p className="mt-2 text-stone-700 leading-relaxed">{visaGuidance.summaryVi}</p>
                  )}

                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-600">
                    <span>
                      {ta.visaMaxStayLabel}{" "}
                      <strong className="text-stone-800">
                        {visaGuidance.maxStayDays !== null
                          ? `${ta.visaMaxStayDaysPrefix} ${visaGuidance.maxStayDays} ${ta.daysUnit}`
                          : visaGuidance.entryStatus === "DOMESTIC"
                            ? ta.visaDomesticUnlimited
                            : ta.unknownAmountLabel}
                      </strong>
                    </span>
                    {visaGuidance.passportValidityMonths > 0 && (
                      <span>
                        {ta.visaPassportLabel}{" "}
                        <strong className="text-stone-800">
                          {ta.visaPassportValidityPrefix} {visaGuidance.passportValidityMonths} {ta.monthsUnit}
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
                            ? ta.transitWarningSelfTransfer
                            : ta.transitWarningLayover}
                          {visaGuidance.transit.transitHubLabel
                            ? ` · ${visaGuidance.transit.transitHubLabel}`
                            : ""}
                        </span>
                      </div>
                      {activeLocale === "vi" && (
                        <ul className="mt-1 list-disc pl-4 space-y-0.5">
                          {visaGuidance.transit.warningsVi.map((warning, idx) => (
                            <li key={`visa-transit-warn-${idx}`}>{warning}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <p
                    data-testid="trip-advisor-visa-disclaimer"
                    className="mt-2 text-[11px] text-stone-500 leading-relaxed"
                  >
                    {activeLocale === "en"
                      ? `${ta.visaDisclaimerPrefix} ${ta.visaDisclaimerSuffix}`
                      : `${visaGuidance.epistemicDisclaimerVi} ${ta.visaDisclaimerSuffix}`}
                  </p>
                </div>

                <div className="mt-3 flex items-start gap-2 rounded-xl bg-stone-50 border border-stone-200 px-3 py-2.5 text-[11px] text-stone-600 leading-relaxed">
                  <Info className="h-3.5 w-3.5 shrink-0 text-stone-400 mt-0.5" />
                  <div>
                    <p>
                      {activeLocale === "en"
                        ? ta.budgetAssumptionNote
                        : item.tripBudget.reference.assumptionNoteVi}
                    </p>
                    <p className="mt-1">
                      {activeLocale === "en"
                        ? ta.hotelAssumptionNote
                        : hotelIntel.reference.assumptionNoteVi}
                    </p>
                    <p className="mt-1 text-stone-500">
                      {activeLocale === "en"
                        ? ta.epistemicDisclaimerNote
                        : item.epistemicDisclaimerVi}
                    </p>
                    <p className="mt-1 text-stone-500">
                      {activeLocale === "en"
                        ? ta.nonLiveHotelDisclosure
                        : hotelIntel.nonLiveDisclosureVi}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-stone-100 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {(() => {
                    const remainingDisplay = formatCurrencyDisplay(item.budgetRemaining, preferredCurrency);
                    return (
                      <div className="text-xs text-stone-600 tabular-nums">
                        {ta.budgetRemainingLabel}{" "}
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
                    {ta.viewDealCta}
                  </Link>
                </div>

                {(() => {
                  const routeLabel = `${item.deal.fromCode} → ${item.deal.to} (${item.deal.toCode})`;
                  return (
                    <div
                      data-testid={`trip-advisor-share-actions-${item.deal.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100"
                    >
                      <span className="text-[11px] text-stone-500">
                        {ta.shareExportHint}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyAdvice(item)}
                          aria-label={`${ta.copySummaryAriaPrefix} ${routeLabel}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 transition"
                        >
                          {copiedAdviceId === item.deal.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedAdviceId === item.deal.id ? ta.copiedSummaryCta : ta.copySummaryCta}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadAdvice(item, "md")}
                          aria-label={`${ta.downloadMdAriaPrefix} ${routeLabel}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {ta.downloadMdCta}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadAdvice(item, "json")}
                          aria-label={`${ta.downloadJsonAriaPrefix} ${routeLabel}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100 transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {ta.downloadJsonCta}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {shareFeedback?.dealId === item.deal.id && (
                  <p
                    role="status"
                    className={`rounded-xl border px-3 py-1.5 text-[11px] font-medium ${
                      shareFeedback.type === "error"
                        ? "border-red-200 bg-red-50 text-red-700"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {shareFeedback.text}
                  </p>
                )}
              </div>
            </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
