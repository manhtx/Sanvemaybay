import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Activity, ArrowRight, BadgeCheck, BarChart3, Clock, Download, Gauge, RefreshCw, ShieldCheck } from "lucide-react";
import { ProductEvent, readLocalProductEvents } from "../lib/analytics";
import { ObservedFaresCacheEntry, readObservedFaresCache } from "../lib/feedCache";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";
import { REFERENCE_RATE_DISCLAIMER } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { computeFunnelMetrics } from "../domain/funnelMetrics";
import { computeDecisionMetrics } from "../domain/decisionMetrics";
import { computeQualifiedSavingsSummary } from "../domain/qualifiedSavings";
import { computeWebVitalsSummary, WebVitalStatus } from "../domain/webVitalsSummary";
import { buildProductionHealthView } from "../domain/productionHealthView";
import { HealthStatus, RouteFreshnessInfo } from "../domain/productionHealth";
import {
  buildB2BIntelligenceReport,
  formatB2BIntelligenceCsv,
  formatB2BIntelligenceJson,
  NON_OTA_INDICATIVE_DISCLAIMER,
} from "../domain/b2bIntelligenceExport";

const WEB_VITAL_STATUS_CLASS: Record<WebVitalStatus, string> = {
  pass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  warn: "bg-amber-50 text-amber-800 border-amber-200",
  insufficient_data: "bg-stone-100 text-[var(--color-muted)] border-[var(--color-hairline)]",
};

const HEALTH_STATUS_CLASS: Record<HealthStatus, string> = {
  GREEN: "bg-emerald-50 text-emerald-700 border-emerald-200",
  AMBER: "bg-amber-50 text-amber-800 border-amber-200",
  RED: "bg-rose-50 text-rose-700 border-rose-200",
};

const ROUTE_FRESHNESS_BADGE: Record<RouteFreshnessInfo["status"], { label: string; className: string }> = {
  FRESH: {
    label: "FRESH (≤ 4h)",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  DEGRADED: {
    label: "DEGRADED (4h–12h)",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  STALE: {
    label: "STALE (> 12h)",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  NEVER_ATTEMPTED: {
    label: "NEVER_ATTEMPTED",
    className: "bg-stone-100 text-[var(--color-muted)] border-[var(--color-hairline)]",
  },
};

export interface MetricsDashboardPageProps {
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

function readCurrentObservedCache(): ObservedFaresCacheEntry | undefined {
  return readObservedFaresCache(
    typeof window === "undefined" ? undefined : window.localStorage,
    Date.now(),
    true,
  );
}

export function MetricsDashboardPage({ locale: controlledLocale }: MetricsDashboardPageProps = {}) {
  const activeLocale = useLocale(controlledLocale);
  const dict = getDictionary(activeLocale).metricsDashboard;
  const preferredCurrency = getPreferredCurrency(getUserPreferences());
  const [events, setEvents] = useState<ProductEvent[]>(() => readLocalProductEvents());
  const [observedCache, setObservedCache] = useState<ObservedFaresCacheEntry | undefined>(() =>
    readCurrentObservedCache(),
  );

  function refresh() {
    setEvents(readLocalProductEvents());
    setObservedCache(readCurrentObservedCache());
  }

  useEffect(() => {
    refresh();
  }, []);

  const summary = useMemo(() => computeFunnelMetrics(events), [events]);
  const decisionSummary = useMemo(() => computeDecisionMetrics(events), [events]);
  const webVitalsSummary = useMemo(() => computeWebVitalsSummary(events), [events]);
  const healthView = useMemo(
    () => buildProductionHealthView({ observedCache, events }),
    [observedCache, events],
  );
  const b2bReport = useMemo(
    () =>
      buildB2BIntelligenceReport(observedCache?.fares ?? [], {
        nowIso:
          observedCache?.latestObservedAt ??
          (observedCache?.savedAt ? new Date(observedCache.savedAt).toISOString() : undefined),
      }),
    [observedCache],
  );
  const qualifiedSavingsSummary = useMemo(
    () =>
      computeQualifiedSavingsSummary(observedCache?.fares ?? [], {
        nowIso:
          observedCache?.latestObservedAt ??
          (observedCache?.savedAt ? new Date(observedCache.savedAt).toISOString() : undefined),
      }),
    [observedCache],
  );
  const maxStepCount = Math.max(1, ...summary.steps.map((s) => s.count));
  const totalSavingsDisplay = formatCurrencyDisplay(
    qualifiedSavingsSummary.qualified.totalSavingsVnd,
    preferredCurrency,
  );
  const medianSavingsDisplay =
    qualifiedSavingsSummary.qualified.medianSavingsVnd !== null
      ? formatCurrencyDisplay(qualifiedSavingsSummary.qualified.medianSavingsVnd, preferredCurrency)
      : null;
  const indicativeSavingsDisplay = formatCurrencyDisplay(
    qualifiedSavingsSummary.indicativeOrExcluded.indicativeSavingsVnd,
    preferredCurrency,
  );

  function triggerDownload(filename: string, content: string, mimeType: string) {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function handleExportB2BJson() {
    triggerDownload(
      "farely-b2b-route-intelligence.json",
      formatB2BIntelligenceJson(b2bReport),
      "application/json;charset=utf-8",
    );
  }

  function handleExportB2BCsv() {
    triggerDownload(
      "farely-b2b-route-intelligence.csv",
      formatB2BIntelligenceCsv(b2bReport),
      "text/csv;charset=utf-8",
    );
  }

  return (
    <main className="min-h-screen bg-[var(--canvas-bg)] text-[var(--color-ink)] pt-24 pb-20 px-4 sm:px-8 lg:px-12">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--color-hairline)] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0068b8] text-xs font-semibold mb-2">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{dict.heroBadge}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {dict.title}
            </h1>
            <p className="text-sm text-[var(--color-muted)] mt-1">
              {dict.subtitlePrefix} <code>track-event</code> {dict.subtitleMiddle}{" "}
              <strong>{summary.totalEvents}</strong>
              {dict.subtitleSuffix}
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#0068b8]" />
            <span>{dict.refreshCta}</span>
          </button>
        </header>

        {/* 4-Step Funnel Cards */}
        <section
          data-testid="funnel-steps-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {summary.steps.map((step) => {
            const barWidth = Math.round((step.count / maxStepCount) * 100);
            const stepCopy = dict.funnelSteps[step.stepKey];
            return (
              <div
                key={step.stepKey}
                data-testid={`funnel-step-${step.stepKey}`}
                className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-[#0068b8]">{stepCopy.label}</div>
                  <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-2">
                    {step.count}
                  </div>
                  <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                    {stepCopy.description}
                  </p>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--color-hairline-soft)]">
                  <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
                    <div
                      style={{ width: `${barWidth}%` }}
                      className="h-full bg-[#0068b8] rounded-full transition-all"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--color-muted)]">
                    <span>
                      {step.conversionFromPrevPercent !== null
                        ? `${dict.funnelPrevStepPrefix} ${step.conversionFromPrevPercent}%`
                        : dict.funnelTopOfFunnel}
                    </span>
                    {step.conversionFromTopPercent !== null && (
                      <span className="font-semibold text-[var(--color-ink)]">
                        {step.conversionFromTopPercent}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Decision Time Summary Cards */}
        <section
          aria-label={dict.decisionAriaLabel}
          data-testid="decision-metrics-grid"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <div
            data-testid="decision-median-card"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[#0068b8]">
              <span>{dict.decisionMedianTitle}</span>
              <Clock className="w-3.5 h-3.5" />
            </div>
            <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
              {decisionSummary.medianSeconds !== null ? `${decisionSummary.medianSeconds}s` : "—"}
            </div>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed">
              {dict.decisionMedianDesc}
            </p>
          </div>

          <div
            data-testid="decision-average-card"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[#0068b8]">
              <span>{dict.decisionAverageTitle}</span>
              <Clock className="w-3.5 h-3.5" />
            </div>
            <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
              {decisionSummary.averageSeconds !== null ? `${decisionSummary.averageSeconds}s` : "—"}
            </div>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed">
              {dict.decisionAverageDesc}
            </p>
          </div>

          <div
            data-testid="decision-sample-count-card"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[#0068b8]">
              <span>{dict.decisionSamplesTitle}</span>
              <BarChart3 className="w-3.5 h-3.5" />
            </div>
            <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
              {decisionSummary.sampleCount}
            </div>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed">
              {dict.decisionSamplesDesc}
            </p>
          </div>
        </section>

        {/* Qualified Savings Opportunity (North Star Proxy) */}
        <section
          aria-label={dict.qualifiedSavingsAriaLabel}
          data-testid="qualified-savings-section"
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-[#0068b8]" />
              <span>{dict.qualifiedSavingsTitle}</span>
            </h2>
            <span
              data-testid="qualified-savings-rate-badge"
              className="inline-flex items-center self-start sm:self-auto px-2.5 py-0.5 rounded-full border text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200 tabular-nums"
            >
              {qualifiedSavingsSummary.qualificationRatePercent !== null
                ? `${qualifiedSavingsSummary.qualificationRatePercent}% ${dict.qualifiedRateSuffix} (${qualifiedSavingsSummary.qualified.dealCount}/${qualifiedSavingsSummary.totalDealsEvaluated})`
                : dict.noObservedData}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              data-testid="qualified-savings-count-card"
              className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
            >
              <div className="text-xs font-bold text-[#0068b8]">
                {dict.qualifiedCountTitle}
              </div>
              <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
                {qualifiedSavingsSummary.qualified.dealCount}
              </div>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                {dict.qualifiedCountDescPrefix} <code>live_source</code> {dict.qualifiedCountDescMiddle}{" "}
                <code>live_affiliate</code> {dict.qualifiedCountDescSuffix}
              </p>
            </div>

            <div
              data-testid="qualified-savings-total-card"
              className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
            >
              <div className="text-xs font-bold text-[#0068b8]">
                {dict.qualifiedTotalTitle}
              </div>
              <div className="mt-1">
                <div className="text-3xl font-extrabold text-emerald-700 tabular-nums">
                  {totalSavingsDisplay.vndFormatted}
                </div>
                {totalSavingsDisplay.referenceText && (
                  <div
                    data-testid="qualified-savings-total-reference"
                    className="text-xs font-medium text-[var(--color-muted)] mt-0.5 tabular-nums"
                  >
                    {totalSavingsDisplay.referenceText}
                  </div>
                )}
              </div>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                {dict.qualifiedTotalDesc}
              </p>
            </div>

            <div
              data-testid="qualified-savings-median-card"
              className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
            >
              <div className="text-xs font-bold text-[#0068b8]">
                {dict.qualifiedMedianTitle}
              </div>
              <div className="mt-1">
                <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums">
                  {medianSavingsDisplay ? medianSavingsDisplay.vndFormatted : "—"}
                </div>
                {medianSavingsDisplay?.referenceText && (
                  <div
                    data-testid="qualified-savings-median-reference"
                    className="text-xs font-medium text-[var(--color-muted)] mt-0.5 tabular-nums"
                  >
                    {medianSavingsDisplay.referenceText}
                  </div>
                )}
              </div>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                {dict.qualifiedMedianDesc}
              </p>
            </div>
          </div>

          <div
            data-testid="qualified-vs-indicative-separation"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-4 space-y-2.5 text-xs"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                  {dict.qualifiedBadgePrefix} {qualifiedSavingsSummary.qualified.dealCount} {dict.dealUnit} ({totalSavingsDisplay.vndFormatted}
                  {totalSavingsDisplay.referenceText ? ` · ${totalSavingsDisplay.referenceText}` : ""})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  data-testid="indicative-excluded-summary"
                  className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold"
                >
                  {dict.indicativeExcludedPrefix} {qualifiedSavingsSummary.indicativeOrExcluded.dealCount} {dict.dealUnit} ({indicativeSavingsDisplay.vndFormatted}
                  {indicativeSavingsDisplay.referenceText ? ` · ${indicativeSavingsDisplay.referenceText}` : ""} {dict.indicativeExcludedSuffix})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] text-[var(--color-muted)] pt-1 border-t border-[var(--color-hairline-soft)]">
              <span>
                {dict.reasonIndicativeLabel}{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {qualifiedSavingsSummary.indicativeOrExcluded.byReason.indicative_or_unverified}
                </strong>
              </span>
              <span>·</span>
              <span>
                {dict.reasonStaleLabel}{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {qualifiedSavingsSummary.indicativeOrExcluded.byReason.stale}
                </strong>
              </span>
              <span>·</span>
              <span>
                {dict.reasonSuspiciousLabel}{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {qualifiedSavingsSummary.indicativeOrExcluded.byReason.suspicious}
                </strong>
              </span>
              <span>·</span>
              <span>
                {dict.reasonLowConfidenceLabel}{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {qualifiedSavingsSummary.indicativeOrExcluded.byReason.low_confidence}
                </strong>
              </span>
            </div>
          </div>

          {preferredCurrency !== "VND" && (
            <p
              data-testid="metrics-currency-disclaimer"
              className="text-[11px] text-[var(--color-muted)] leading-relaxed"
            >
              {REFERENCE_RATE_DISCLAIMER}
            </p>
          )}
        </section>

        {/* Core Web Vitals p75 Summary */}
        <section
          aria-label={dict.webVitalsAriaLabel}
          data-testid="web-vitals-summary-section"
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[#0068b8]" />
              <span>{dict.webVitalsTitle}</span>
            </h2>
            <span
              data-testid="web-vitals-overall-status"
              className={`inline-flex items-center self-start sm:self-auto px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${WEB_VITAL_STATUS_CLASS[webVitalsSummary.overallStatus]}`}
            >
              {dict.webVitalStatus[webVitalsSummary.overallStatus]} ({webVitalsSummary.totalSamples} {dict.samplesUnit})
            </span>
          </div>

          <div
            data-testid="web-vitals-grid"
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            {webVitalsSummary.orderedMetrics.map((item) => {
              const statusClass = WEB_VITAL_STATUS_CLASS[item.status];
              const statusLabel = dict.webVitalStatus[item.status];
              const formattedP75 =
                item.p75 !== null
                  ? `${item.p75}${item.unit ? ` ${item.unit}` : ""}`
                  : "—";
              const formattedTarget = `≤ ${item.targetP75}${item.unit ? ` ${item.unit}` : ""}`;

              return (
                <div
                  key={item.metric}
                  data-testid={`web-vital-card-${item.metric.toLowerCase()}`}
                  className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0068b8]">
                      {item.metric} p75
                    </span>
                    <span
                      data-testid={`web-vital-status-${item.metric.toLowerCase()}`}
                      className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${statusClass}`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
                    {formattedP75}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--color-muted)] pt-2 border-t border-[var(--color-hairline-soft)]">
                    <span>{dict.targetPrefix} {formattedTarget}</span>
                    <span className="tabular-nums">{item.sampleCount} {dict.samplesUnit}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* System Health & Route Freshness (Read-Only) */}
        <section
          aria-label={dict.productionHealthAriaLabel}
          data-testid="production-health-section"
          className="space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0068b8]" />
              <span>{dict.productionHealthTitle}</span>
            </h2>
            <span
              data-testid="system-health-overall-status"
              className={`inline-flex items-center self-start sm:self-auto px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${HEALTH_STATUS_CLASS[healthView.report.overall_status]}`}
            >
              {dict.healthStatus[healthView.report.overall_status]}
            </span>
          </div>

          <div
            data-testid="capability-health-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {healthView.orderedCapabilities.map((cap) => {
              const statusClass = HEALTH_STATUS_CLASS[cap.status];
              return (
                <div
                  key={cap.capability}
                  data-testid={`capability-card-${cap.capability.toLowerCase()}`}
                  className="rounded-2xl border border-[var(--color-hairline)] bg-white p-4 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--color-ink)]">
                      {dict.capabilityLabels[cap.capability]}
                    </span>
                    <span
                      data-testid={`capability-status-${cap.capability.toLowerCase()}`}
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${statusClass}`}
                    >
                      {cap.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-muted)] leading-relaxed">
                    {cap.summary}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--color-ink)]">
                {dict.routeFreshnessTitle}
              </h3>
              <span className="text-[11px] text-[var(--color-muted)] tabular-nums">
                {dict.freshnessFreshLabel} {healthView.freshnessSummary.freshCount} · {dict.freshnessDegradedLabel}{" "}
                {healthView.freshnessSummary.degradedCount} · {dict.freshnessStaleLabel}{" "}
                {healthView.freshnessSummary.staleCount} · {dict.freshnessNeverAttemptedLabel}{" "}
                {healthView.freshnessSummary.neverAttemptedCount}
              </span>
            </div>

            {healthView.routeFreshness.length === 0 ? (
              <div
                data-testid="route-freshness-empty"
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--color-surface-soft)] text-xs"
              >
                <span className="text-[var(--color-muted)]">
                  {dict.routeFreshnessEmpty}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${ROUTE_FRESHNESS_BADGE.NEVER_ATTEMPTED.className}`}
                >
                  {ROUTE_FRESHNESS_BADGE.NEVER_ATTEMPTED.label}
                </span>
              </div>
            ) : (
              <div
                data-testid="route-freshness-list"
                className="divide-y divide-[var(--color-hairline-soft)] text-xs"
              >
                {healthView.routeFreshness.map((route) => {
                  const badge = ROUTE_FRESHNESS_BADGE[route.status];
                  return (
                    <div
                      key={route.route_id}
                      data-testid={`route-freshness-${route.route_id}`}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[var(--color-ink)]">{route.route_id}</span>
                        <span className="text-[11px] text-[var(--color-muted)] tabular-nums">
                          {route.age_minutes !== null
                            ? `${route.age_minutes} ${dict.minutesAgoSuffix}`
                            : dict.noSuccessYet}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* B2B Route Intelligence Export (PII-Free) */}
        <section
          aria-label={dict.b2bExportAriaLabel}
          data-testid="b2b-intelligence-export-section"
          className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
                <Download className="w-4 h-4 text-[#0068b8]" />
                <span>{dict.b2bExportTitle}</span>
              </h2>
              <p className="text-xs text-[var(--color-muted)] mt-1">
                {dict.b2bSummaryPrefix}{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {b2bReport.totalRoutes}
                </strong>{" "}
                {dict.b2bRoutesUnit} ·{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {b2bReport.totalDealsConsidered}
                </strong>{" "}
                {dict.b2bSamplesUnit}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="b2b-export-json-btn"
                onClick={handleExportB2BJson}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#0068b8]" />
                <span>{dict.b2bDownloadJson}</span>
              </button>
              <button
                type="button"
                data-testid="b2b-export-csv-btn"
                onClick={handleExportB2BCsv}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0068b8] hover:bg-[#005596] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{dict.b2bDownloadCsv}</span>
              </button>
            </div>
          </div>

          <p
            data-testid="b2b-export-disclaimer"
            className="text-[11px] text-[var(--color-muted)] bg-[var(--color-surface-soft)] rounded-xl p-3 leading-relaxed"
          >
            {NON_OTA_INDICATIVE_DISCLAIMER}
          </p>
        </section>

        {/* Top Routes & Recent Events */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              {dict.topRoutesTitle}
            </h2>
            {summary.topRoutes.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)]">
                {dict.topRoutesEmptyPrefix}{" "}
                <Link to="/route/HAN-SGN" className="text-[#0068b8] underline">
                  {dict.topRoutesEmptyLink}
                </Link>
                .
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {summary.topRoutes.map((item) => (
                  <li
                    key={item.route}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--color-surface-soft)]"
                  >
                    <Link
                      to={
                        /^[A-Z]{3}-[A-Z]{3}$/.test(item.route)
                          ? `/route/${item.route}`
                          : "/explore"
                      }
                      className="font-bold text-[var(--color-ink)] hover:text-[#0068b8] inline-flex items-center gap-1"
                    >
                      <span>{item.route}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                    <span className="font-semibold text-[#0068b8] tabular-nums">
                      {item.count} {dict.eventsUnit}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="lg:col-span-2 rounded-2xl border border-[var(--color-hairline)] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#0068b8]" />
                <span>{dict.recentEventsTitle}</span>
              </h2>
            </div>

            {summary.recentEvents.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)]">{dict.recentEventsEmpty}</p>
            ) : (
              <div className="divide-y divide-[var(--color-hairline-soft)] text-xs">
                {summary.recentEvents.map((ev, idx) => (
                  <div key={`${ev.eventType}-${idx}`} className="py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-bold text-[var(--color-ink)]">{ev.eventType}</span>
                      {ev.metadata?.route && (
                        <span className="ml-2 px-2 py-0.5 rounded bg-stone-100 text-[var(--color-body)] font-medium">
                          {String(ev.metadata.route)}
                        </span>
                      )}
                      {ev.metadata?.source && (
                        <span className="ml-1.5 text-[var(--color-muted)]">
                          ({String(ev.metadata.source)})
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[var(--color-muted)] tabular-nums shrink-0">
                      {ev.createdAt
                        ? new Date(ev.createdAt).toLocaleTimeString(
                            activeLocale === "en" ? "en-US" : "vi-VN",
                          )
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
