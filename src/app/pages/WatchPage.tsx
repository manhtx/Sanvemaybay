import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  Bell,
  Plus,
  Play,
  Pause,
  Trash2,
  ExternalLink,
  Luggage,
} from "lucide-react";

import { getObservedFares } from "../data/api";
import { Deal } from "../data/deals";
import {
  deleteWatch,
  getWatches,
  pauseWatch,
  resumeWatch,
} from "../data/watchApi";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  Locale,
  LocaleDictionary,
  normalizeLocale,
  readStoredLocale,
} from "../domain/i18n";
import { formatWatchStatusLabel, WatchIntent } from "../domain/watch";
import { evaluateWatchQuota } from "../domain/planTiers";
import {
  evaluateWatchesAgainstDeals,
  WatchEvaluationStatus,
} from "../domain/watchEvaluationView";
import { WatchModal } from "../components/WatchModal";
import { PlanTiersSummary } from "../components/PlanTiersSummary";
import { trackProductEvent } from "../lib/analytics";
import {
  getPreferredCurrency,
  getUserPreferences,
  subscribeCurrencyChange,
} from "../lib/preferences";
import { MINIMUM_USER_AGE, PRIVACY_POLICY_PATH, TERMS_OF_SERVICE_PATH, validateExplicitConsent } from "../domain/consentPolicy";

function formatLastChecked(
  dateString: string | null | undefined,
  wp: LocaleDictionary["watchPage"],
): { text: string; isDegraded: boolean } {
  if (!dateString) {
    return { text: wp.lastCheckedPending, isDegraded: false };
  }
  const ms = Date.now() - new Date(dateString).getTime();
  const minutes = Math.floor(ms / (1000 * 60));
  const isDegraded = minutes > 6 * 60;

  let text = wp.lastCheckedJustNow;
  if (minutes >= 1 && minutes < 60) text = `${minutes} ${wp.minutesAgoSuffix}`;
  else if (minutes >= 60 && minutes < 24 * 60) text = `${Math.floor(minutes / 60)} ${wp.hoursAgoSuffix}`;
  else if (minutes >= 24 * 60) text = `${Math.floor(minutes / (24 * 60))} ${wp.daysAgoSuffix}`;

  return { text, isDegraded };
}

function getTargetEvaluationBadge(
  status: WatchEvaluationStatus,
  wp: LocaleDictionary["watchPage"],
): {
  label: string;
  className: string;
} {
  switch (status) {
    case "target_met":
      return {
        label: wp.badgeTargetMet,
        className: "bg-emerald-100 text-emerald-800 border-emerald-300",
      };
    case "above_target":
      return {
        label: wp.badgeAboveTarget,
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "no_recent_data":
      return {
        label: wp.badgeNoRecentData,
        className: "bg-stone-100 text-stone-600 border-stone-200",
      };
  }
}

export interface WatchPageProps {
  locale?: Locale;
  initialWatches?: WatchIntent[];
  initialObservedFares?: Deal[];
  initialInclude20kgBaggage?: boolean;
}

export function WatchPage({
  locale: controlledLocale,
  initialWatches,
  initialObservedFares,
  initialInclude20kgBaggage = false,
}: WatchPageProps = {}) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const dict = getDictionary(activeLocale);
  const wp = dict.watchPage;

  const [preferredCurrency, setPreferredCurrency] = useState(() =>
    getPreferredCurrency(getUserPreferences()),
  );
  const [watches, setWatches] = useState<WatchIntent[]>(() => initialWatches ?? []);
  const [observedFares, setObservedFares] = useState<Deal[]>(() => initialObservedFares ?? []);
  const [loading, setLoading] = useState(() => initialWatches === undefined);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [include20kgBaggage, setInclude20kgBaggage] = useState<boolean>(initialInclude20kgBaggage);

  const watchQuota = evaluateWatchQuota(watches, "free");
  const isWatchLimitReached = !watchQuota.canCreateWatch;

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    const unsubscribeCurrency = subscribeCurrencyChange((nextCurrency) => {
      setPreferredCurrency(nextCurrency);
    });
    return () => {
      window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
      unsubscribeCurrency();
    };
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [list, observedRes] = await Promise.all([
        getWatches(),
        getObservedFares({ page: 1, pageSize: 120, sort: "price_asc" }).catch(() => ({
          fares: [] as Deal[],
        })),
      ]);
      setWatches(list);
      setObservedFares(observedRes.fares);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialWatches === undefined) {
      void loadData();
    }
    void trackProductEvent({ eventType: "page_view", metadata: { page: "watch" } });
  }, []);

  async function handleTogglePause(watch: WatchIntent) {
    if (watch.status === "paused") {
      await resumeWatch(watch.id);
    } else {
      await pauseWatch(watch.id);
    }
    await loadData();
  }

  async function handleDelete(id: string) {
    if (window.confirm(wp.deleteConfirm)) {
      await deleteWatch(id);
      await loadData();
    }
  }

  function handleOpenCreateWatch() {
    if (isWatchLimitReached) {
      setIsCreateOpen(false);
      return;
    }
    const err = validateExplicitConsent(consentAccepted, "watch");
    if (err) {
      setConsentError(err);
      return;
    }
    setConsentError(null);
    setIsCreateOpen(true);
  }

  return (
    <main className="min-h-screen bg-[var(--canvas-bg)] text-stone-900 pt-24 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-stone-200 pb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
              {wp.title}
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-1 max-w-xl">
              {wp.subtitle}
            </p>
            <div className="text-xs text-stone-500 mt-1">{wp.totalRoutesLabel} {watches.length}</div>
            {watchQuota.maxActiveWatchAlerts !== null && (
              <div
                data-testid="watch-quota-status"
                className={`text-xs mt-1 font-medium ${
                  isWatchLimitReached ? "text-amber-700" : "text-stone-500"
                }`}
              >
                {wp.quotaStatusPrefix} {watchQuota.activeCount}/{watchQuota.maxActiveWatchAlerts}
              </div>
            )}
          </div>

          <div>
            <button
              type="button"
              data-testid="create-watch-button"
              onClick={handleOpenCreateWatch}
              disabled={isWatchLimitReached}
              aria-disabled={isWatchLimitReached}
              aria-describedby={isWatchLimitReached ? "watch-quota-notice" : undefined}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition shadow-xs ${
                isWatchLimitReached
                  ? "bg-stone-200 text-stone-500 cursor-not-allowed"
                  : "bg-[#0084e6] hover:bg-[#006ec4] text-white cursor-pointer"
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>{wp.createWatchCta}</span>
            </button>
          </div>
        </div>

        {isWatchLimitReached && (
          <div
            id="watch-quota-notice"
            role="alert"
            data-testid="watch-quota-notice"
            className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-xs space-y-1"
          >
            <p className="text-xs sm:text-sm font-bold">{wp.quotaLimitNoticeTitle}</p>
            <p className="text-xs text-amber-900 leading-relaxed">{wp.quotaLimitNoticeBody}</p>
          </div>
        )}

        {/* Explicit consent control for watch creation */}
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs space-y-2">
          <label htmlFor="watch-consent" className="flex items-start gap-2.5 cursor-pointer text-xs sm:text-sm text-stone-700 leading-relaxed">
            <input
              id="watch-consent"
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => {
                setConsentAccepted(e.target.checked);
                if (e.target.checked) setConsentError(null);
              }}
              className="mt-1 h-4 w-4 rounded border-stone-300 text-[#0084e6] focus:ring-[#0084e6] shrink-0"
            />
            <span>
              {wp.consentPrefix}{MINIMUM_USER_AGE}{wp.consentMiddle}
              <Link to={PRIVACY_POLICY_PATH} className="text-[#0084e6] hover:underline font-medium">
                {wp.privacyPolicyLink}
              </Link>
              {wp.consentAnd}
              <Link to={TERMS_OF_SERVICE_PATH} className="text-[#0084e6] hover:underline font-medium">
                {wp.termsOfServiceLink}
              </Link>
              .
            </span>
          </label>
          {consentError && (
            <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {consentError}
            </p>
          )}
        </div>

        {/* 20kg Checked-Baggage True-Cost Evaluation Toggle */}
        <div className="rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={include20kgBaggage}
            data-testid="toggle-20kg-baggage"
            onClick={() => setInclude20kgBaggage((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 min-h-[40px] text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
              include20kgBaggage
                ? "bg-sky-50 border-sky-300 text-sky-900"
                : "bg-white border-stone-300 text-stone-800 hover:bg-stone-50"
            }`}
          >
            <Luggage className="w-3.5 h-3.5 text-[#0084e6] shrink-0" />
            <span>{include20kgBaggage ? wp.baggageToggleActive : wp.baggageToggleLabel}</span>
          </button>
          {include20kgBaggage && (
            <p
              data-testid="watch-baggage-tariff-note"
              className="text-[11px] text-stone-500 leading-relaxed"
            >
              {wp.baggageTariffNote}
            </p>
          )}
        </div>

        {/* Monitoring Ledger List */}
        {loading ? (
          <div className="text-center py-16 text-stone-500 text-xs font-mono">{wp.loadingText}</div>
        ) : watches.length === 0 ? (
          <div className="text-center py-16 px-4 rounded-xl border border-dashed border-stone-300 bg-white space-y-3 shadow-sm">
            <Bell className="w-8 h-8 text-stone-400 mx-auto" />
            <div>
              <h2 className="text-base font-bold text-stone-900">{wp.emptyTitle}</h2>
              <p className="text-xs text-stone-500 max-w-md mx-auto mt-1">
                {wp.emptyBody}
              </p>
            </div>
            <div className="pt-2">
              <Link
                to="/deals"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0084e6] hover:bg-[#006ec4] text-xs font-semibold text-white transition shadow-xs"
              >
                {wp.emptyCta}
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {(() => {
              const evaluations = evaluateWatchesAgainstDeals(watches, observedFares, {
                include20kgBaggage,
              });
              return watches.map((watch) => {
                const meta = formatWatchStatusLabel(watch.status);
                const checkInfo = formatLastChecked(watch.lastCheckedAt, wp);
                const isDegraded = checkInfo.isDegraded || watch.status === "degraded";
                const evaluation = evaluations.get(watch.id);
                const evalStatus: WatchEvaluationStatus = evaluation?.status ?? "no_recent_data";
                const evalBadge = getTargetEvaluationBadge(evalStatus, wp);
                const lowestFare = evaluation?.lowestObservedPriceVnd ?? watch.latestPrice ?? null;
                const priceDeltaVnd = evaluation?.priceDeltaVnd ?? null;
                const bestDeal = evaluation?.bestDeal ?? null;
                const baggageFeeVnd =
                  include20kgBaggage && bestDeal ? evaluation?.bestDealBaggageFeeVnd ?? null : null;
                const baggageFeeDisplay =
                  baggageFeeVnd != null && baggageFeeVnd > 0
                    ? formatCurrencyDisplay(baggageFeeVnd, preferredCurrency)
                    : null;
                const targetDisplay = watch.targetPrice
                  ? formatCurrencyDisplay(watch.targetPrice, preferredCurrency)
                  : null;
                const lowestDisplay = lowestFare != null
                  ? formatCurrencyDisplay(lowestFare, preferredCurrency)
                  : null;
                const deltaDisplay = priceDeltaVnd != null && priceDeltaVnd !== 0
                  ? formatCurrencyDisplay(Math.abs(priceDeltaVnd), preferredCurrency)
                  : null;

                return (
                  <div
                    key={watch.id}
                    className={`p-4 rounded-xl border transition-colors bg-white shadow-sm ${
                      isDegraded
                        ? "border-amber-300 bg-amber-50/50"
                        : evalStatus === "target_met"
                        ? "border-emerald-300 hover:border-emerald-400"
                        : "border-stone-200 hover:border-stone-300"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      {/* Route & Intent Header */}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-base font-bold text-stone-900">
                            {watch.originCode} <span className="text-blue-600 font-light">→</span> {watch.destinationCode}
                          </span>
                          <span className="text-xs text-stone-500">
                            ({watch.originName || watch.originCode} - {watch.destinationName || watch.destinationCode})
                          </span>

                          <span
                            className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${
                              isDegraded
                                ? "bg-amber-100 text-amber-800 border-amber-300"
                                : "bg-stone-100 text-stone-700 border-stone-200"
                            }`}
                          >
                            {isDegraded ? wp.statusDegraded : meta.label}
                          </span>

                          <span
                            className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${evalBadge.className}`}
                          >
                            {evalBadge.label}
                          </span>
                        </div>

                      <div className="text-xs text-stone-600 flex flex-wrap items-center gap-3">
                        <span>
                          {watch.dateFrom
                            ? `${wp.datePrefix} ${watch.dateFrom}${watch.dateTo ? ` ${wp.dateToSeparator} ${watch.dateTo}` : ""}`
                            : wp.anyDates}
                        </span>
                        {typeof watch.maxStops === "number" && (
                          <span>{wp.maxStopsPrefix} {watch.maxStops} {wp.maxStopsSuffix}</span>
                        )}
                        {watch.email && <span>{wp.alertEmailPrefix} {watch.email}</span>}
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleTogglePause(watch)}
                        title={watch.status === "paused" ? wp.resumeTitle : wp.pauseTitle}
                        className="px-2.5 py-1 rounded-lg border border-stone-300 text-stone-700 hover:text-stone-900 hover:bg-stone-50 transition text-xs flex items-center gap-1 cursor-pointer"
                      >
                        {watch.status === "paused" ? (
                          <>
                            <Play className="w-3 h-3 text-emerald-600" />
                            <span>{wp.resumeLabel}</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-3 h-3 text-amber-600" />
                            <span>{wp.pauseLabel}</span>
                          </>
                        )}
                      </button>

                      {bestDeal ? (
                        <Link
                          to={`/deals/${bestDeal.id}`}
                          title={wp.viewMatchedTitle}
                          className={`px-2.5 py-1 rounded-lg transition text-xs flex items-center gap-1 font-semibold ${
                            evalStatus === "target_met"
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                              : "border border-stone-300 text-stone-700 hover:text-stone-900 hover:bg-stone-50"
                          }`}
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{wp.viewMatchedLabel}</span>
                        </Link>
                      ) : (
                        <Link
                          to={`/deals?destination=${watch.destinationCode}`}
                          title={wp.viewDealsTitle}
                          className="px-2.5 py-1 rounded-lg border border-stone-300 text-stone-700 hover:text-stone-900 hover:bg-stone-50 transition text-xs flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{wp.viewDealsLabel}</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(watch.id)}
                        title={wp.deleteLabel}
                        className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        aria-label={wp.deleteLabel}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Fact Ledger Row: Target, Latest Price, Last Checked */}
                  <div className="mt-3 pt-3 border-t border-stone-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                        {wp.targetLabel}
                      </span>
                      <p className="font-mono font-bold text-emerald-700 mt-0.5">
                        {targetDisplay ? `≤ ${targetDisplay.vndFormatted}` : wp.anyPriceDrop}
                      </p>
                      {targetDisplay?.referenceText && (
                        <p className="text-[11px] font-mono text-stone-500 mt-0.5">
                          {targetDisplay.referenceText}
                        </p>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                        {include20kgBaggage && bestDeal
                          ? wp.lowestObservedWithBaggageLabel
                          : wp.lowestObservedLabel}
                      </span>
                      <p
                        data-testid={`watch-lowest-price-${watch.id}`}
                        className="font-mono font-bold text-stone-900 mt-0.5"
                      >
                        {lowestDisplay ? lowestDisplay.vndFormatted : wp.awaitingScan}
                      </p>
                      {lowestDisplay?.referenceText && (
                        <p className="text-[11px] font-mono text-stone-500 mt-0.5">
                          {lowestDisplay.referenceText}
                        </p>
                      )}
                      {baggageFeeVnd != null && (
                        <p
                          data-testid={`watch-baggage-fee-${watch.id}`}
                          className="text-[11px] font-mono text-sky-700 mt-0.5"
                        >
                          {baggageFeeVnd === 0
                            ? wp.baggageIncludedZeroLabel
                            : baggageFeeDisplay
                              ? `${wp.baggageFeeIncludedPrefix} +${baggageFeeDisplay.vndFormatted}${baggageFeeDisplay.referenceText ? ` (${baggageFeeDisplay.referenceText})` : ""}`
                              : ""}
                        </p>
                      )}
                      {priceDeltaVnd != null && (
                        <p
                          className={`text-[11px] font-mono mt-0.5 ${
                            priceDeltaVnd <= 0 ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"
                          }`}
                        >
                          {priceDeltaVnd < 0 && deltaDisplay
                            ? `${wp.cheaperThanTargetPrefix} ${deltaDisplay.vndFormatted}${deltaDisplay.referenceText ? ` (${deltaDisplay.referenceText})` : ""}`
                            : priceDeltaVnd === 0
                            ? wp.exactTarget
                            : deltaDisplay
                            ? `${wp.aboveTargetPrefix}${deltaDisplay.vndFormatted}${deltaDisplay.referenceText ? ` (${deltaDisplay.referenceText})` : ""}`
                            : ""}
                        </p>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                        {wp.lastCheckedLabel}
                      </span>
                      <p className={`font-mono mt-0.5 ${isDegraded ? "text-amber-700 font-semibold" : "text-stone-700"}`}>
                        {checkInfo.text}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                        {wp.statusLabel}
                      </span>
                      <p className="font-mono text-stone-700 mt-0.5">
                        {watch.status === "matched"
                          ? wp.statusMatched
                          : isDegraded
                          ? wp.statusNoNewScan
                          : wp.statusActive}
                      </p>
                    </div>
                  </div>
                </div>
                );
              });
            })()}
          </div>
        )}

        {preferredCurrency !== "VND" && (
          <p
            data-testid="watch-currency-disclaimer"
            className="text-[11px] text-stone-500 leading-relaxed"
          >
            {REFERENCE_RATE_DISCLAIMER}
          </p>
        )}

        {/* Read-only Free vs Premium capability matrix & 0% commission-bias guarantee */}
        <PlanTiersSummary activeWatchCount={watchQuota.activeCount} />

        {/* Modal for manual adding */}
        <WatchModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onSuccess={() => loadData()}
          initialOrigin={getUserPreferences().homeAirport || "HAN"}
          initialDestination="BKK"
          sourceContext="watch_page"
        />
      </div>
    </main>
  );
}
