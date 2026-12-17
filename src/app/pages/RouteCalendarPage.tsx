import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { Bell, Calendar, Clock, ExternalLink, Grid3X3, Plane, ShieldCheck } from "lucide-react";
import { getObservedFares } from "../data/api";
import { Deal } from "../data/deals";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { getDestinationVisual } from "../data/destinations";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import {
  buildRouteCalendar90Days,
  CalendarPriceTier,
  parseRoutePairSlug,
  POPULAR_ROUTE_PAIRS,
  RouteCalendarDayCell,
} from "../domain/routeCalendar";
import { buildTripMatrix, TripMatrixCombination } from "../domain/tripMatrix";
import { compareTrueCostWithVietnamAirlines } from "../domain/costEpistemic";
import { WatchModal } from "../components/WatchModal";
import { trackProductEvent } from "../lib/analytics";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";

const AIRPORT_CODES = [
  "HAN",
  "SGN",
  "DAD",
  "PQC",
  "CXR",
  "HUI",
  "HPH",
  "BKK",
  "HKT",
  "SIN",
  "ICN",
  "PUS",
  "TPE",
  "KUL",
  "NRT",
  "HND",
  "KIX",
  "HKG",
  "DXB",
  "DOH",
  "LHR",
  "CDG",
  "FRA",
  "AMS",
  "SYD",
  "MEL",
  "LAX",
  "SFO",
] as const;

export interface RouteCalendarPageProps {
  locale?: Locale;
  initialFares?: Deal[];
  initialReturnFares?: Deal[];
  initialLoading?: boolean;
  initialViewMode?: "heatmap" | "matrix";
  initialSelectedDate?: string;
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

function formatCompactPrice(price: number, locale: Locale): string {
  if (price >= 1_000_000) {
    const formatted = (price / 1_000_000).toFixed(2).replace(/\.?0+$/, "");
    return locale === "vi" ? `${formatted.replace(".", ",")}tr` : `${formatted}M`;
  }
  return `${Math.round(price / 1_000)}k`;
}

function formatMonthLabel(monthKey: string, monthLabelVi: string, locale: Locale, monthNames: string[]): string {
  if (locale === "vi") {
    return monthLabelVi;
  }
  const [yearStr, monthStr] = monthKey.split("-");
  const monthIdx = Number(monthStr) - 1;
  const monthName = monthNames[monthIdx] ?? monthStr;
  return `${monthName} ${yearStr}`;
}

function resolveAirportCity(code: string, airportLabels: Record<string, string>): string {
  const label = airportLabels[code];
  if (label && label.includes("—")) {
    return label.split("—")[1].trim();
  }
  return getDestinationVisual(code).city;
}

function tierClasses(tier: CalendarPriceTier, selected: boolean): string {
  const ring = selected ? "ring-2 ring-[#0068b8] ring-offset-1" : "";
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
}

export function RouteCalendarPage({
  locale: controlledLocale,
  initialFares,
  initialReturnFares,
  initialLoading,
  initialViewMode = "heatmap",
  initialSelectedDate,
}: RouteCalendarPageProps = {}) {
  const activeLocale = useLocale(controlledLocale);
  const dict = getDictionary(activeLocale);
  const rc = dict.routeCalendar;

  const { routePair } = useParams();
  const navigate = useNavigate();

  const parsed = parseRoutePairSlug(routePair) ?? { origin: "HAN", destination: "SGN" };
  const preferredCurrency = getPreferredCurrency(getUserPreferences());
  const [fares, setFares] = useState<Deal[]>(initialFares ?? []);
  const [returnFares, setReturnFares] = useState<Deal[]>(initialReturnFares ?? []);
  const [loading, setLoading] = useState(
    initialLoading ?? (initialFares === undefined && initialReturnFares === undefined),
  );
  const [directOnly, setDirectOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"heatmap" | "matrix">(initialViewMode);
  const [selectedCell, setSelectedCell] = useState<RouteCalendarDayCell | null>(null);
  const [selectedCombo, setSelectedCombo] = useState<TripMatrixCombination | null>(null);
  const [watchOpen, setWatchOpen] = useState(false);

  useEffect(() => {
    if (initialFares !== undefined || initialReturnFares !== undefined) {
      return;
    }
    let cancelled = false;
    async function load() {
      setLoading(true);
      setSelectedCell(null);
      setSelectedCombo(null);
      void trackProductEvent({
        eventType: "search",
        entityId: `${parsed.origin}-${parsed.destination}`,
        metadata: {
          route: `${parsed.origin}-${parsed.destination}`,
          source: "route_calendar",
        },
      });
      const [outboundResult, returnResult] = await Promise.all([
        getObservedFares({
          origin: parsed.origin,
          destination: parsed.destination,
          directOnly: directOnly ? true : undefined,
          sort: "price_asc",
          pageSize: 100,
        }),
        getObservedFares({
          origin: parsed.destination,
          destination: parsed.origin,
          directOnly: directOnly ? true : undefined,
          sort: "price_asc",
          pageSize: 100,
        }),
      ]);
      if (!cancelled) {
        setFares(outboundResult?.fares ?? []);
        setReturnFares(returnResult?.fares ?? []);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [parsed.origin, parsed.destination, directOnly, initialFares, initialReturnFares]);

  const calendar = useMemo(
    () =>
      buildRouteCalendar90Days({
        origin: parsed.origin,
        destination: parsed.destination,
        fares,
        horizonDays: 90,
        directOnly,
      }),
    [parsed.origin, parsed.destination, fares, directOnly],
  );

  const tripMatrix = useMemo(
    () =>
      buildTripMatrix({
        origin: parsed.origin,
        destination: parsed.destination,
        outboundFares: fares,
        returnFares,
        directOnly,
      }),
    [parsed.origin, parsed.destination, fares, returnFares, directOnly],
  );

  const originCity = resolveAirportCity(parsed.origin, rc.airportLabels);
  const destCity = resolveAirportCity(parsed.destination, rc.airportLabels);

  const effectiveSelectedCell = useMemo(() => {
    if (selectedCell) return selectedCell;
    if (!initialSelectedDate) return null;
    for (const month of calendar.months) {
      const match = month.days.find((d) => d.date === initialSelectedDate);
      if (match) return match;
    }
    return null;
  }, [selectedCell, initialSelectedDate, calendar.months]);

  const activeDeal = effectiveSelectedCell?.bestDeal ?? null;
  const activeTrueCost20kg = useMemo(() => {
    if (!activeDeal) return null;
    const isInternational =
      activeDeal.tripType === "international" ||
      (activeDeal.region !== "domestic" && activeDeal.country !== "Việt Nam");
    return compareTrueCostWithVietnamAirlines({
      basePrice: activeDeal.price,
      airlineCode: activeDeal.airlineCode,
      airline: activeDeal.airline,
      isInternational,
      tripLegs: activeDeal.returnDate ? 2 : 1,
    });
  }, [activeDeal]);

  function handleRouteSwitch(nextOrigin: string, nextDestination: string) {
    if (nextOrigin === nextDestination) return;
    navigate(`/route/${nextOrigin}-${nextDestination}`);
  }

  return (
    <main className="min-h-screen bg-[var(--canvas-bg)] text-[var(--color-ink)] pt-24 pb-20 px-4 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto space-y-8">
        {/* Header & Route Switcher */}
        <section className="space-y-4 border-b border-[var(--color-hairline)] pb-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0068b8] text-xs font-semibold mb-2">
                <Calendar className="w-3.5 h-3.5" />
                <span>{rc.heroBadge}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {rc.titlePrefix} {originCity} ({parsed.origin}) → {destCity} ({parsed.destination})
              </h1>
              <p className="text-sm text-[var(--color-muted)] mt-1">
                {rc.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label={rc.originAriaLabel}
                value={parsed.origin}
                onChange={(e) => handleRouteSwitch(e.target.value, parsed.destination)}
                className="min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm font-semibold text-[var(--color-ink)]"
              >
                {AIRPORT_CODES.map((code) => (
                  <option key={code} value={code} disabled={code === parsed.destination}>
                    {rc.fromPrefix} {rc.airportLabels[code] ?? code}
                  </option>
                ))}
              </select>

              <select
                aria-label={rc.destinationAriaLabel}
                value={parsed.destination}
                onChange={(e) => handleRouteSwitch(parsed.origin, e.target.value)}
                className="min-h-[44px] rounded-xl border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm font-semibold text-[var(--color-ink)]"
              >
                {AIRPORT_CODES.map((code) => (
                  <option key={code} value={code} disabled={code === parsed.origin}>
                    {rc.toPrefix} {rc.airportLabels[code] ?? code}
                  </option>
                ))}
              </select>

              <label className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--color-hairline)] bg-white text-xs font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={directOnly}
                  onChange={(e) => setDirectOnly(e.target.checked)}
                  className="accent-[#0068b8]"
                />
                <span>{rc.directOnly}</span>
              </label>

              <button
                type="button"
                onClick={() => setWatchOpen(true)}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                <span>{rc.createAlertCta}</span>
              </button>
            </div>
          </div>

          {/* View Mode Toggle + Popular Route Quick Pills */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[var(--color-muted)] mr-1">{rc.popularRoutesLabel}</span>
              {POPULAR_ROUTE_PAIRS.map((item) => {
                const active = item.pair === `${parsed.origin}-${parsed.destination}`;
                return (
                  <Link
                    key={item.pair}
                    to={`/route/${item.pair}`}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      active
                        ? "bg-[#0068b8] text-white border-[#0068b8]"
                        : "bg-white text-[var(--color-ink)] border-[var(--color-hairline)] hover:bg-[var(--color-surface-soft)]"
                    }`}
                  >
                    {item.pair}
                  </Link>
                );
              })}
            </div>

            <div
              role="tablist"
              aria-label={rc.viewModeAriaLabel}
              className="inline-flex items-center rounded-xl border border-[var(--color-hairline)] bg-white p-1 shrink-0 self-start sm:self-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "heatmap"}
                data-testid="view-toggle-heatmap"
                onClick={() => setViewMode("heatmap")}
                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "heatmap"
                    ? "bg-[#0068b8] text-white"
                    : "text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{rc.viewHeatmap}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "matrix"}
                data-testid="view-toggle-matrix"
                onClick={() => setViewMode("matrix")}
                className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "matrix"
                    ? "bg-[#0068b8] text-white"
                    : "text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                <span>{rc.viewMatrix}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Summary KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {viewMode === "heatmap" ? (
            <>
              {(() => {
                const lowestDisplay =
                  calendar.lowestPrice !== null
                    ? formatCurrencyDisplay(calendar.lowestPrice, preferredCurrency)
                    : null;
                const medianDisplay =
                  calendar.medianObservedPrice !== null
                    ? formatCurrencyDisplay(calendar.medianObservedPrice, preferredCurrency)
                    : null;
                return (
                  <>
                    <div className="rounded-xl border border-[var(--color-hairline)] bg-white p-4">
                      <div className="text-xs text-[var(--color-muted)]">{rc.lowestPrice90dLabel}</div>
                      <div className="text-xl font-bold text-emerald-800 tabular-nums mt-1">
                        {lowestDisplay ? lowestDisplay.vndFormatted : rc.awaitingScan}
                      </div>
                      {lowestDisplay?.referenceText && (
                        <div className="text-xs text-[var(--color-muted)] tabular-nums mt-0.5">
                          {lowestDisplay.referenceText}
                        </div>
                      )}
                      {calendar.lowestDate && (
                        <div className="text-xs text-[var(--color-muted)] mt-0.5">
                          {rc.departDatePrefix} {calendar.lowestDate}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-[var(--color-hairline)] bg-white p-4">
                      <div className="text-xs text-[var(--color-muted)]">{rc.medianObservedLabel}</div>
                      <div className="text-xl font-bold text-[var(--color-ink)] tabular-nums mt-1">
                        {medianDisplay ? medianDisplay.vndFormatted : "—"}
                      </div>
                      {medianDisplay?.referenceText && (
                        <div className="text-xs text-[var(--color-muted)] tabular-nums mt-0.5">
                          {medianDisplay.referenceText}
                        </div>
                      )}
                      <div className="text-xs text-[var(--color-muted)] mt-0.5">
                        {calendar.observedDayCount} / {calendar.horizonDays} {rc.observedDaysSuffix}
                      </div>
                    </div>
                  </>
                );
              })()}
            </>
          ) : (
            <>
              {(() => {
                const cheapestDisplay = tripMatrix.cheapestCombination
                  ? formatCurrencyDisplay(tripMatrix.cheapestCombination.totalPrice, preferredCurrency)
                  : null;
                const medianMatrixDisplay =
                  tripMatrix.medianTotalPrice !== null
                    ? formatCurrencyDisplay(tripMatrix.medianTotalPrice, preferredCurrency)
                    : null;
                return (
                  <>
                    <div className="rounded-xl border border-[var(--color-hairline)] bg-white p-4">
                      <div className="text-xs text-[var(--color-muted)]">{rc.cheapestComboLabel}</div>
                      <div className="text-xl font-bold text-emerald-800 tabular-nums mt-1">
                        {cheapestDisplay ? cheapestDisplay.vndFormatted : rc.awaitingScan}
                      </div>
                      {cheapestDisplay?.referenceText && (
                        <div className="text-xs text-[var(--color-muted)] tabular-nums mt-0.5">
                          {cheapestDisplay.referenceText}
                        </div>
                      )}
                      {tripMatrix.cheapestCombination && (
                        <div className="text-xs text-[var(--color-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {rc.departShort} {tripMatrix.cheapestCombination.outboundDate} · {rc.returnShort} {tripMatrix.cheapestCombination.returnDate} ({tripMatrix.cheapestCombination.durationDays} {rc.daysUnit})
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {tripMatrix.cheapestCombination.freshnessLabel}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-[var(--color-hairline)] bg-white p-4">
                      <div className="text-xs text-[var(--color-muted)]">{rc.medianComboLabel}</div>
                      <div className="text-xl font-bold text-[var(--color-ink)] tabular-nums mt-1">
                        {medianMatrixDisplay ? medianMatrixDisplay.vndFormatted : "—"}
                      </div>
                      {medianMatrixDisplay?.referenceText && (
                        <div className="text-xs text-[var(--color-muted)] tabular-nums mt-0.5">
                          {medianMatrixDisplay.referenceText}
                        </div>
                      )}
                      <div className="text-xs text-[var(--color-muted)] mt-0.5">
                        {tripMatrix.observedCombinationCount} {rc.freshCombosSuffix}
                      </div>
                    </div>
                  </>
                );
              })()}
            </>
          )}

          <div className="rounded-xl border border-[var(--color-hairline)] bg-white p-4 flex flex-col justify-between">
            <div className="text-xs font-semibold text-[var(--color-ink)]">{rc.heatmapScaleTitle}</div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] mt-2">
              <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-semibold">{rc.tierCheapest}</span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-950 border border-emerald-300 font-semibold">{rc.tierLow}</span>
              <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-950 border border-sky-200 font-semibold">{rc.tierTypical}</span>
              <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-950 border border-amber-300 font-semibold">{rc.tierHigh}</span>
            </div>
          </div>
        </section>

        {/* Selected Day Inspector Drawer */}
        {viewMode === "heatmap" && activeDeal && effectiveSelectedCell && (
          <section
            data-testid="calendar-selected-day-card"
            className="rounded-2xl border-2 border-[#0068b8] bg-sky-50/40 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0068b8]">
                <span>{rc.selectedDatePrefix} {effectiveSelectedCell.date}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {rc.updatedPrefix} {effectiveSelectedCell.freshnessLabel}
                </span>
                {effectiveSelectedCell.needsVerification && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                    {rc.needsVerificationBadge}
                  </span>
                )}
              </div>
              <div className="text-lg font-bold text-[var(--color-ink)] flex flex-wrap items-center gap-2">
                <Plane className="w-4 h-4 text-[#0068b8]" />
                <span>{activeDeal.airline}</span>
                <span>·</span>
                <span>{activeDeal.stops === 0 ? rc.directFlight : `${activeDeal.stops} ${rc.stopsSuffix}`}</span>
                <span>·</span>
                <span className="tabular-nums text-emerald-800">
                  {formatCurrencyDisplay(activeDeal.price, preferredCurrency).vndFormatted}
                </span>
                {formatCurrencyDisplay(activeDeal.price, preferredCurrency).referenceText && (
                  <span className="text-xs font-normal text-[var(--color-muted)] tabular-nums">
                    ({formatCurrencyDisplay(activeDeal.price, preferredCurrency).referenceText})
                  </span>
                )}
              </div>
              {activeTrueCost20kg && (
                <p className="text-xs text-[var(--color-muted)]">
                  {rc.estimatedTotalWith20kgLabel}{" "}
                  <strong className="text-[var(--color-ink)] tabular-nums">
                    {formatCurrencyDisplay(activeTrueCost20kg.candidateAllInWith20kgVnd, preferredCurrency).vndFormatted}
                  </strong>
                  {formatCurrencyDisplay(activeTrueCost20kg.candidateAllInWith20kgVnd, preferredCurrency).referenceText && (
                    <span className="ml-1 tabular-nums">
                      ({formatCurrencyDisplay(activeTrueCost20kg.candidateAllInWith20kgVnd, preferredCurrency).referenceText})
                    </span>
                  )}{" "}
                  ({activeDeal.returnDate ? `${rc.roundTripReturnPrefix} ${activeDeal.returnDate}` : rc.oneWayLabel})
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setWatchOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold text-[var(--color-ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-[#0068b8]" />
                <span>{rc.alertWhenCheaper}</span>
              </button>
              <Link
                to={`/deals/${activeDeal.id}`}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>{rc.viewDetailsAndBook}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>
        )}

        {/* Selected Matrix Combination Inspector Drawer */}
        {viewMode === "matrix" && selectedCombo && (
          <section
            data-testid="matrix-selected-combo-card"
            className="rounded-2xl border-2 border-[#0068b8] bg-sky-50/40 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0068b8]">
                <span>
                  {rc.departShort} {selectedCombo.outboundDate} · {rc.returnShort} {selectedCombo.returnDate} ({selectedCombo.durationDays} {rc.daysUnit})
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {rc.updatedPrefix} {selectedCombo.freshnessLabel}
                </span>
                {selectedCombo.needsVerification && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
                    {rc.needsVerificationBadge}
                  </span>
                )}
              </div>
              <div className="text-lg font-bold text-[var(--color-ink)] flex flex-wrap items-center gap-2">
                <Plane className="w-4 h-4 text-[#0068b8]" />
                <span>{rc.roundTripTotalLabel}</span>
                <span className="tabular-nums text-emerald-800">
                  {formatCurrencyDisplay(selectedCombo.totalPrice, preferredCurrency).vndFormatted}
                </span>
                {formatCurrencyDisplay(selectedCombo.totalPrice, preferredCurrency).referenceText && (
                  <span className="text-xs font-normal text-[var(--color-muted)] tabular-nums">
                    ({formatCurrencyDisplay(selectedCombo.totalPrice, preferredCurrency).referenceText})
                  </span>
                )}
              </div>
              <div className="text-xs text-[var(--color-muted)] space-y-0.5">
                <div>
                  {rc.outboundLegPrefix} ({selectedCombo.outboundDate}): {selectedCombo.outboundDeal.airline} ·{" "}
                  {selectedCombo.outboundDeal.stops === 0 ? rc.directFlight : `${selectedCombo.outboundDeal.stops} ${rc.stopsSuffix}`} ·{" "}
                  <strong className="text-[var(--color-ink)] tabular-nums">
                    {formatCurrencyDisplay(selectedCombo.outboundDeal.price, preferredCurrency).vndFormatted}
                  </strong>
                  {formatCurrencyDisplay(selectedCombo.outboundDeal.price, preferredCurrency).referenceText && (
                    <span className="ml-1 tabular-nums">
                      ({formatCurrencyDisplay(selectedCombo.outboundDeal.price, preferredCurrency).referenceText})
                    </span>
                  )}
                </div>
                <div>
                  {rc.returnLegPrefix} ({selectedCombo.returnDate}): {selectedCombo.returnDeal.airline} ·{" "}
                  {selectedCombo.returnDeal.stops === 0 ? rc.directFlight : `${selectedCombo.returnDeal.stops} ${rc.stopsSuffix}`} ·{" "}
                  <strong className="text-[var(--color-ink)] tabular-nums">
                    {formatCurrencyDisplay(selectedCombo.returnDeal.price, preferredCurrency).vndFormatted}
                  </strong>
                  {formatCurrencyDisplay(selectedCombo.returnDeal.price, preferredCurrency).referenceText && (
                    <span className="ml-1 tabular-nums">
                      ({formatCurrencyDisplay(selectedCombo.returnDeal.price, preferredCurrency).referenceText})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setWatchOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold text-[var(--color-ink)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5 text-[#0068b8]" />
                <span>{rc.alertWhenCheaper}</span>
              </button>
              <Link
                to={`/deals/${selectedCombo.outboundDeal.id}`}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>{rc.outboundDetailsCta}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <Link
                to={`/deals/${selectedCombo.returnDeal.id}`}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold text-[var(--color-ink)] inline-flex items-center gap-1.5"
              >
                <span>{rc.returnDetailsCta}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>
        )}

        {/* 90-Day Monthly Heatmap Grids or Flexible 3-7 Day Matrix */}
        {loading ? (
          <div
            role="status"
            aria-label={rc.loadingAriaLabel}
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-72 rounded-2xl border border-[var(--color-hairline)] bg-stone-50 animate-pulse"
              />
            ))}
          </div>
        ) : viewMode === "heatmap" ? (
          <section
            data-testid="route-calendar-heatmap"
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            {calendar.months.map((month) => (
              <div
                key={month.monthKey}
                className="rounded-2xl border border-[var(--color-hairline)] bg-white p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[var(--color-ink)]">
                    {formatMonthLabel(month.monthKey, month.monthLabelVi, activeLocale, rc.monthNames)}
                  </h2>
                  <span className="text-xs text-[var(--color-muted)]">
                    {month.days.filter((d) => d.minPrice !== null).length} {rc.daysWithFaresSuffix}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[var(--color-muted)]">
                  {rc.weekdayHeaders.map((w) => (
                    <div key={w} className="py-1">
                      {w}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: month.leadingEmptySlots }).map((_, idx) => (
                    <div key={`pad-${idx}`} className="h-16" aria-hidden="true" />
                  ))}

                  {month.days.map((cell) => {
                    const isSelected = effectiveSelectedCell?.date === cell.date;
                    const hasPrice = cell.minPrice !== null;
                    const cellDisplay = hasPrice
                      ? formatCurrencyDisplay(cell.minPrice!, preferredCurrency)
                      : null;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        disabled={!hasPrice}
                        data-testid={hasPrice ? `calendar-cell-${cell.date}` : undefined}
                        onClick={() => hasPrice && setSelectedCell(cell)}
                        aria-label={
                          cellDisplay
                            ? `${rc.cellAriaDatePrefix} ${cell.date}, ${rc.cellAriaLowestFare} ${cellDisplay.vndFormatted}${cellDisplay.referenceText ? ` (${cellDisplay.referenceText})` : ""}, ${rc.cellAriaUpdated} ${cell.freshnessLabel}`
                            : `${rc.cellAriaDatePrefix} ${cell.date}, ${rc.cellAriaNoData}`
                        }
                        className={`h-16 rounded-lg border p-1 flex flex-col justify-between text-left transition-all ${tierClasses(
                          cell.tier,
                          isSelected,
                        )} ${hasPrice ? "cursor-pointer" : "cursor-default"}`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-[11px] font-bold leading-none">
                            {cell.dayOfMonth}
                          </span>
                          {cell.needsVerification && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-amber-500"
                              title={rc.needsVerificationTitle}
                            />
                          )}
                        </div>
                        {cellDisplay ? (
                          <div className="min-w-0">
                            <div className="text-[11px] font-extrabold leading-tight tabular-nums truncate">
                              {formatCompactPrice(cell.minPrice!, activeLocale)}
                            </div>
                            <div className="text-[9px] opacity-80 leading-tight truncate">
                              {cellDisplay.reference
                                ? `${cellDisplay.reference.formatted} · ${cell.freshnessLabel}`
                                : cell.freshnessLabel}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[10px] leading-tight">—</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        ) : (
          <section
            data-testid="route-trip-matrix"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--color-ink)]">
                  {rc.matrixTitle}
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  {rc.matrixSubtitlePrefix} ({parsed.origin} → {parsed.destination}) {rc.matrixSubtitleAnd} ({parsed.destination} → {parsed.origin}) {rc.matrixSubtitleSuffix}
                </p>
              </div>
              <span className="text-xs font-semibold text-[var(--color-muted)]">
                {tripMatrix.observedCombinationCount} {rc.validCombosSuffix}
              </span>
            </div>

            {tripMatrix.rows.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-1.5 text-left">
                  <thead>
                    <tr className="text-[11px] font-semibold text-[var(--color-muted)]">
                      <th className="py-1.5 px-2 min-w-[120px]">{rc.matrixDepartureCol}</th>
                      {tripMatrix.durations.map((dur) => (
                        <th key={dur} className="py-1.5 px-2 text-center min-w-[110px]">
                          {dur} {rc.matrixDurationSuffix}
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
                            {rc.matrixOutboundFromPrefix} {formatCompactPrice(row.bestOutboundPrice, activeLocale)}
                            {rowOutboundDisplay.reference ? ` (${rowOutboundDisplay.reference.formatted})` : ""} · {row.outboundFreshnessLabel}
                          </div>
                        </td>
                        {tripMatrix.durations.map((dur) => {
                          const cell = row.cells[dur];
                          const combo = cell?.combination ?? null;
                          const isSelected = selectedCombo?.id === combo?.id;
                          const comboDisplay = combo
                            ? formatCurrencyDisplay(combo.totalPrice, preferredCurrency)
                            : null;
                          return (
                            <td key={dur} className="p-0">
                              <button
                                type="button"
                                disabled={!combo}
                                data-testid={
                                  combo ? `matrix-cell-${row.outboundDate}-${dur}` : undefined
                                }
                                onClick={() => combo && setSelectedCombo(combo)}
                                aria-label={
                                  combo && comboDisplay
                                    ? `${rc.matrixCellAriaDepart} ${combo.outboundDate}, ${rc.matrixCellAriaReturn} ${combo.returnDate} (${combo.durationDays} ${rc.daysUnit}), ${rc.matrixCellAriaTotal} ${comboDisplay.vndFormatted}${comboDisplay.referenceText ? ` (${comboDisplay.referenceText})` : ""}, ${rc.matrixCellAriaUpdated} ${combo.freshnessLabel}`
                                    : `${rc.matrixCellAriaDepart} ${row.outboundDate}, ${dur} ${rc.daysUnit}, ${rc.matrixCellAriaNoPair}`
                                }
                                className={`w-full h-16 rounded-lg border p-1.5 flex flex-col justify-between text-left transition-all ${tierClasses(
                                  cell?.tier ?? "empty",
                                  Boolean(combo && isSelected),
                                )} ${combo ? "cursor-pointer" : "cursor-default"}`}
                              >
                                {combo && comboDisplay ? (
                                  <>
                                    <div className="flex items-center justify-between w-full gap-1">
                                      <span className="text-[10px] font-semibold opacity-85 truncate">
                                        {rc.matrixReturnShortPrefix} {combo.returnDate.slice(5)}
                                      </span>
                                      {combo.needsVerification && (
                                        <span
                                          className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                                          title={rc.needsVerificationTitle}
                                        />
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-xs font-extrabold leading-tight tabular-nums truncate">
                                        {formatCompactPrice(combo.totalPrice, activeLocale)}
                                      </div>
                                      <div className="text-[9px] opacity-80 leading-tight truncate">
                                        {comboDisplay.reference
                                          ? `${comboDisplay.reference.formatted} · ${combo.freshnessLabel}`
                                          : combo.freshnessLabel}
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
            )}
          </section>
        )}

        {/* Empty observation callout */}
        {!loading &&
          ((viewMode === "heatmap" && calendar.observedDayCount === 0) ||
            (viewMode === "matrix" && tripMatrix.observedCombinationCount === 0)) && (
          <section className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center space-y-3">
            <ShieldCheck className="w-8 h-8 text-[#0068b8] mx-auto" />
            <h2 className="text-lg font-bold text-[var(--color-ink)]">
              {rc.emptyTitlePrefix} {parsed.origin} → {parsed.destination}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--color-muted)] max-w-lg mx-auto">
              {rc.emptyBody}
            </p>
            <button
              type="button"
              onClick={() => setWatchOpen(true)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>{rc.emptyCtaPrefix} {parsed.origin} → {parsed.destination}</span>
            </button>
          </section>
        )}

        {preferredCurrency !== "VND" && (
          <p
            data-testid="route-calendar-currency-disclaimer"
            className="text-[11px] text-[var(--color-muted)] leading-relaxed"
          >
            {REFERENCE_RATE_DISCLAIMER}
          </p>
        )}
      </div>

      <WatchModal
        isOpen={watchOpen}
        onClose={() => setWatchOpen(false)}
        initialOrigin={parsed.origin}
        initialDestination={parsed.destination}
        currentPrice={
          (viewMode === "matrix"
            ? selectedCombo?.totalPrice ?? tripMatrix.cheapestCombination?.totalPrice
            : activeDeal?.price ?? calendar.lowestPrice) ?? 2_500_000
        }
        opportunity={
          viewMode === "matrix" && selectedCombo
            ? {
                id: selectedCombo.outboundDeal.id,
                originCode: selectedCombo.outboundDeal.fromCode,
                originName: selectedCombo.outboundDeal.from,
                destinationCode: selectedCombo.outboundDeal.toCode,
                destinationName: selectedCombo.outboundDeal.to,
                price: selectedCombo.totalPrice,
                departDate: selectedCombo.outboundDate,
                returnDate: selectedCombo.returnDate,
                stops: Math.max(selectedCombo.outboundDeal.stops, selectedCombo.returnDeal.stops),
              }
            : activeDeal
            ? {
                id: activeDeal.id,
                originCode: activeDeal.fromCode,
                originName: activeDeal.from,
                destinationCode: activeDeal.toCode,
                destinationName: activeDeal.to,
                price: activeDeal.price,
                departDate: activeDeal.departDate,
                returnDate: activeDeal.returnDate || undefined,
                stops: activeDeal.stops,
              }
            : null
        }
        sourceContext="route_calendar"
      />
    </main>
  );
}
