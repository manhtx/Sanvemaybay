import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { AlertCircle, Bell, Calendar, Clock, Luggage, Plane, RefreshCw, Sparkles } from "lucide-react";
import { getObservedFares } from "../data/api";
import { Deal } from "../data/deals";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";
import {
  buildTet2027RouteBoards,
  TET_2027_WINDOW,
  TetRouteBoardRow,
  TetRouteDefinition,
} from "../domain/tet2027";
import { WatchModal } from "../components/WatchModal";
import { trackProductEvent } from "../lib/analytics";

export interface Tet2027PageProps {
  initialFares?: Deal[];
  initialLoading?: boolean;
  initialLoadError?: boolean;
  locale?: Locale;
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

export interface LoadTet2027FaresParams {
  setFares: (fares: Deal[]) => void;
  setLoading: (loading: boolean) => void;
  setLoadError: (hasError: boolean) => void;
  isCancelled?: () => boolean;
}

export async function loadTet2027Fares({
  setFares,
  setLoading,
  setLoadError,
  isCancelled = () => false,
}: LoadTet2027FaresParams): Promise<void> {
  setLoading(true);
  setLoadError(false);
  void trackProductEvent({
    eventType: "page_view",
    metadata: { page: "/tet-2027" },
  });

  try {
    const res = await getObservedFares({
      departDateFrom: TET_2027_WINDOW.fullStart,
      departDateTo: TET_2027_WINDOW.fullEnd,
      sort: "price_asc",
      pageSize: 100,
    });
    if (!isCancelled()) {
      setFares(res?.fares ?? []);
      setLoadError(false);
    }
  } catch {
    if (!isCancelled()) {
      setFares([]);
      setLoadError(true);
    }
  } finally {
    if (!isCancelled()) {
      setLoading(false);
    }
  }
}

export function Tet2027Page({
  initialFares = [],
  initialLoading = true,
  initialLoadError = false,
  locale: controlledLocale,
}: Tet2027PageProps = {}) {
  const activeLocale = useLocale(controlledLocale);
  const dict = getDictionary(activeLocale).tet2027;
  const preferredCurrency = getPreferredCurrency(getUserPreferences());
  const [fares, setFares] = useState<Deal[]>(initialFares);
  const [loading, setLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloadCount, setReloadCount] = useState(0);
  const [activeTab, setActiveTab] = useState<"outbound_home" | "return_work">("outbound_home");
  const [watchTarget, setWatchTarget] = useState<TetRouteDefinition | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadTet2027Fares({
      setFares,
      setLoading,
      setLoadError,
      isCancelled: () => cancelled,
    });
    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  const boards = useMemo(() => buildTet2027RouteBoards({ fares }), [fares]);
  const rows: TetRouteBoardRow[] =
    activeTab === "outbound_home" ? boards.outboundHome : boards.returnWork;

  return (
    <main className="min-h-screen bg-[var(--canvas-bg)] text-[var(--color-ink)] pt-24 pb-20 px-4 sm:px-8 lg:px-12">
      <div className="max-w-[1280px] mx-auto space-y-8">
        {/* Tet 2027 Banner */}
        <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-rose-50/50 p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-700 text-white text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{dict.heroBadge}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)]">
            {dict.title}
          </h1>
          <p className="text-sm text-[var(--color-body)] max-w-3xl leading-relaxed">
            {dict.subtitlePrefix}
            <strong>{dict.subtitleStrong}</strong>
            {dict.subtitleSuffix}
          </p>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveTab("outbound_home")}
              className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                activeTab === "outbound_home"
                  ? "bg-rose-700 text-white"
                  : "bg-white border border-[var(--color-hairline)] text-[var(--color-ink)] hover:bg-stone-50"
              }`}
            >
              {dict.tabOutboundHome}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("return_work")}
              className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                activeTab === "return_work"
                  ? "bg-rose-700 text-white"
                  : "bg-white border border-[var(--color-hairline)] text-[var(--color-ink)] hover:bg-stone-50"
              }`}
            >
              {dict.tabReturnWork}
            </button>
          </div>
        </section>

        {/* Route Board Cards */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-2xl border border-[var(--color-hairline)] bg-stone-50 animate-pulse"
              />
            ))}
          </div>
        ) : loadError ? (
          <section
            data-testid="tet-2027-load-error"
            className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-[var(--color-ink)]">
                  {dict.loadErrorTitle}
                </h2>
                <p className="text-xs sm:text-sm text-[var(--color-body)]">
                  {dict.loadErrorBody}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReloadCount((c) => c + 1)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 self-start sm:self-auto shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{dict.retryCta}</span>
            </button>
          </section>
        ) : (
          <section
            data-testid="tet-2027-route-board"
            className="grid grid-cols-1 md:grid-cols-2 gap-5"
          >
            {rows.map((row) => {
              const def = row.definition;
              const baseFareDisplay =
                row.lowestBaseFare !== null
                  ? formatCurrencyDisplay(row.lowestBaseFare, preferredCurrency)
                  : null;
              const tetLuggageDisplay =
                row.lowestWith20kgTetLuggage !== null
                  ? formatCurrencyDisplay(row.lowestWith20kgTetLuggage, preferredCurrency)
                  : null;
              const alertTargetDisplay = formatCurrencyDisplay(
                def.suggestedAlertPriceVnd,
                preferredCurrency,
              );
              return (
                <article
                  key={def.pair}
                  data-testid={`tet-route-${def.pair}`}
                  className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-lg font-bold text-[var(--color-ink)]">
                        {def.originName} ({def.origin}) → {def.destinationName} ({def.destination})
                      </div>
                      <div className="text-xs text-[var(--color-muted)] mt-0.5">
                        {dict.peakWindowLabel}{" "}
                        {def.direction === "outbound_home"
                          ? "25/01/2027 – 06/02/2027"
                          : "08/02/2027 – 20/02/2027"}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-950 text-[11px] font-semibold shrink-0">
                      {dict.priorityScanBadge}
                    </span>
                  </div>

                  {row.bestDeal && baseFareDisplay && tetLuggageDisplay ? (
                    <div className="rounded-xl bg-[var(--color-surface-soft)] border border-[var(--color-hairline-soft)] p-3.5 grid grid-cols-2 gap-3">
                      <div>
                        <div className="text-[11px] text-[var(--color-muted)]">{dict.lowestBaseFareLabel}</div>
                        <div className="text-base font-bold text-[var(--color-ink)] tabular-nums">
                          {baseFareDisplay.vndFormatted}
                        </div>
                        {baseFareDisplay.referenceText && (
                          <div className="text-[11px] text-[var(--color-muted)] tabular-nums">
                            ({baseFareDisplay.referenceText})
                          </div>
                        )}
                        <div className="text-[11px] text-[var(--color-muted)] flex items-center gap-1 mt-0.5">
                          <Plane className="w-3 h-3 text-[#0068b8]" />
                          <span>
                            {row.bestDeal.airline} · {row.bestDeal.departDate}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--color-muted)] flex items-center gap-1">
                          <Luggage className="w-3 h-3 text-[#0068b8]" />
                          <span>{dict.totalWith20kgLabel}</span>
                        </div>
                        <div className="text-base font-bold text-emerald-800 tabular-nums">
                          {tetLuggageDisplay.vndFormatted}
                        </div>
                        {tetLuggageDisplay.referenceText && (
                          <div className="text-[11px] text-[var(--color-muted)] tabular-nums">
                            ({tetLuggageDisplay.referenceText})
                          </div>
                        )}
                        {row.freshnessHours !== null && (
                          <div className="text-[11px] text-[var(--color-muted)] flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            <span>
                              {dict.updatedPrefix}
                              {Math.round(row.freshnessHours)}
                              {dict.updatedSuffix}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-stone-50 border border-dashed border-stone-300 p-3.5 text-xs text-[var(--color-muted)]">
                      {dict.emptyFallbackPrefix}
                      <strong className="text-[var(--color-ink)]">
                        {alertTargetDisplay.vndFormatted}
                        {alertTargetDisplay.referenceText
                          ? ` (${alertTargetDisplay.referenceText})`
                          : ""}
                      </strong>
                      {dict.emptyFallbackSuffix}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Link
                      to={`/route/${def.pair}`}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#0068b8]" />
                      <span>{dict.viewCalendarCta}</span>
                    </Link>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setWatchTarget(def)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>
                          {dict.alertButtonPrefix}
                          {alertTargetDisplay.vndFormatted}
                        </span>
                      </button>
                      {row.bestDeal && (
                        <Link
                          to={`/deals/${row.bestDeal.id}`}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center"
                        >
                          {dict.detailsCta}
                        </Link>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </div>

      <WatchModal
        isOpen={Boolean(watchTarget)}
        onClose={() => setWatchTarget(null)}
        initialOrigin={watchTarget?.origin ?? "SGN"}
        initialDestination={watchTarget?.destination ?? "HAN"}
        currentPrice={watchTarget?.suggestedAlertPriceVnd ?? 3_200_000}
        targetPrice={watchTarget?.suggestedAlertPriceVnd ?? 3_200_000}
        opportunity={
          watchTarget
            ? {
                originCode: watchTarget.origin,
                originName: watchTarget.originName,
                destinationCode: watchTarget.destination,
                destinationName: watchTarget.destinationName,
                price: watchTarget.suggestedAlertPriceVnd,
                departDate:
                  watchTarget.direction === "outbound_home"
                    ? TET_2027_WINDOW.outboundHomeStart
                    : TET_2027_WINDOW.returnWorkStart,
                returnDate:
                  watchTarget.direction === "outbound_home"
                    ? TET_2027_WINDOW.outboundHomeEnd
                    : TET_2027_WINDOW.returnWorkEnd,
              }
            : null
        }
        sourceContext="tet_2027"
      />
    </main>
  );
}
