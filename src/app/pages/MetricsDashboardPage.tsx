import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Activity, ArrowRight, BadgeCheck, BarChart3, Clock, Download, Gauge, RefreshCw, ShieldCheck } from "lucide-react";
import { ProductEvent, readLocalProductEvents } from "../lib/analytics";
import { ObservedFaresCacheEntry, readObservedFaresCache } from "../lib/feedCache";
import { formatVND } from "../data/deals";
import { computeFunnelMetrics } from "../domain/funnelMetrics";
import { computeDecisionMetrics } from "../domain/decisionMetrics";
import { computeQualifiedSavingsSummary } from "../domain/qualifiedSavings";
import { computeWebVitalsSummary, WebVitalStatus } from "../domain/webVitalsSummary";
import { buildProductionHealthView } from "../domain/productionHealthView";
import { CapabilityName, HealthStatus, RouteFreshnessInfo } from "../domain/productionHealth";
import {
  buildB2BIntelligenceReport,
  formatB2BIntelligenceCsv,
  formatB2BIntelligenceJson,
  NON_OTA_INDICATIVE_DISCLAIMER,
} from "../domain/b2bIntelligenceExport";

const WEB_VITAL_STATUS_BADGE: Record<WebVitalStatus, { label: string; className: string }> = {
  pass: {
    label: "Đạt chuẩn",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  warn: {
    label: "Vượt ngưỡng",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  insufficient_data: {
    label: "Chưa đủ dữ liệu",
    className: "bg-stone-100 text-[var(--color-muted)] border-[var(--color-hairline)]",
  },
};

const HEALTH_STATUS_BADGE: Record<HealthStatus, { label: string; className: string }> = {
  GREEN: {
    label: "GREEN — Ổn định",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  AMBER: {
    label: "AMBER — Cần theo dõi",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  RED: {
    label: "RED — Thiếu dữ liệu / Suy giảm",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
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

const CAPABILITY_LABEL_VI: Record<CapabilityName, string> = {
  SERVICE_AVAILABILITY: "Khả dụng dịch vụ",
  OBSERVED_OPPORTUNITY_HEALTH: "Cơ hội quan sát",
  LIVE_VERIFY_HEALTH: "Xác minh trực tiếp",
  DATA_FRESHNESS: "Độ tươi dữ liệu",
  ROUTE_COVERAGE: "Độ phủ tuyến bay",
  WATCH_HEALTH: "Theo dõi giá",
  NOTIFICATION_HEALTH: "Gửi cảnh báo",
};

function readCurrentObservedCache(): ObservedFaresCacheEntry | undefined {
  return readObservedFaresCache(
    typeof window === "undefined" ? undefined : window.localStorage,
    Date.now(),
    true,
  );
}

export function MetricsDashboardPage() {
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
              <span>Funnel chuyển đổi sản phẩm (1 trang)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Đo lường hành trình: Tìm → Xem → Đặt vé → Tạo cảnh báo
            </h1>
            <p className="text-sm text-[var(--color-muted)] mt-1">
              Dữ liệu sự kiện ẩn danh qua <code>track-event</code> (không lưu email, IP thô hay PII). Tổng sự kiện ghi nhận trên phiên thiết bị: <strong>{summary.totalEvents}</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-hairline)] bg-white hover:bg-stone-50 text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#0068b8]" />
            <span>Làm mới số liệu</span>
          </button>
        </header>

        {/* 4-Step Funnel Cards */}
        <section
          data-testid="funnel-steps-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {summary.steps.map((step) => {
            const barWidth = Math.round((step.count / maxStepCount) * 100);
            return (
              <div
                key={step.stepKey}
                data-testid={`funnel-step-${step.stepKey}`}
                className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-[#0068b8]">{step.labelVi}</div>
                  <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-2">
                    {step.count}
                  </div>
                  <p className="text-xs text-[var(--color-muted)] mt-1 leading-relaxed">
                    {step.descriptionVi}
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
                        ? `Bước trước: ${step.conversionFromPrevPercent}%`
                        : "Đỉnh phễu"}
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
          aria-label="Thời gian ra quyết định"
          data-testid="decision-metrics-grid"
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <div
            data-testid="decision-median-card"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[#0068b8]">
              <span>Trung vị thời gian quyết định</span>
              <Clock className="w-3.5 h-3.5" />
            </div>
            <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
              {decisionSummary.medianSeconds !== null ? `${decisionSummary.medianSeconds}s` : "—"}
            </div>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed">
              Khoảng thời gian trung vị từ lúc xem chi tiết đến khi bấm đặt vé hoặc đối chiếu giá.
            </p>
          </div>

          <div
            data-testid="decision-average-card"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[#0068b8]">
              <span>Trung bình thời gian quyết định</span>
              <Clock className="w-3.5 h-3.5" />
            </div>
            <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
              {decisionSummary.averageSeconds !== null ? `${decisionSummary.averageSeconds}s` : "—"}
            </div>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed">
              Giá trị trung bình trên các phiên ghép cặp hợp lệ (đã loại bỏ ngoại lệ).
            </p>
          </div>

          <div
            data-testid="decision-sample-count-card"
            className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between text-xs font-bold text-[#0068b8]">
              <span>Số mẫu ghép cặp hợp lệ</span>
              <BarChart3 className="w-3.5 h-3.5" />
            </div>
            <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
              {decisionSummary.sampleCount}
            </div>
            <p className="text-xs text-[var(--color-muted)] leading-relaxed">
              Tổng số cặp sự kiện xem → bấm đặt/đối chiếu được ghép theo mã cơ hội ẩn danh.
            </p>
          </div>
        </section>

        {/* Qualified Savings Opportunity (North Star Proxy) */}
        <section
          aria-label="Cơ hội tiết kiệm đạt chuẩn"
          data-testid="qualified-savings-section"
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-[#0068b8]" />
              <span>Cơ hội tiết kiệm đạt chuẩn (Qualified Savings Opportunity)</span>
            </h2>
            <span
              data-testid="qualified-savings-rate-badge"
              className="inline-flex items-center self-start sm:self-auto px-2.5 py-0.5 rounded-full border text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200 tabular-nums"
            >
              {qualifiedSavingsSummary.qualificationRatePercent !== null
                ? `${qualifiedSavingsSummary.qualificationRatePercent}% đạt chuẩn (${qualifiedSavingsSummary.qualified.dealCount}/${qualifiedSavingsSummary.totalDealsEvaluated})`
                : "Chưa có dữ liệu quan sát"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              data-testid="qualified-savings-count-card"
              className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
            >
              <div className="text-xs font-bold text-[#0068b8]">
                Deal đạt chuẩn (Live verified)
              </div>
              <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
                {qualifiedSavingsSummary.qualified.dealCount}
              </div>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                Chỉ tính nguồn <code>live_source</code> / <code>live_affiliate</code> còn hạn tươi, độ tin cậy ≥ 60% và baseline hợp lệ.
              </p>
            </div>

            <div
              data-testid="qualified-savings-total-card"
              className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
            >
              <div className="text-xs font-bold text-[#0068b8]">
                Tổng tiết kiệm đạt chuẩn (VND)
              </div>
              <div className="text-3xl font-extrabold text-emerald-700 tabular-nums mt-1">
                {formatVND(qualifiedSavingsSummary.qualified.totalSavingsVnd)}
              </div>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                Tổng mức tiết kiệm so với baseline của các deal đạt chuẩn (tách biệt hoàn toàn khỏi deal tham khảo).
              </p>
            </div>

            <div
              data-testid="qualified-savings-median-card"
              className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 flex flex-col justify-between gap-2"
            >
              <div className="text-xs font-bold text-[#0068b8]">
                Trung vị tiết kiệm / deal (VND)
              </div>
              <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
                {qualifiedSavingsSummary.qualified.medianSavingsVnd !== null
                  ? formatVND(qualifiedSavingsSummary.qualified.medianSavingsVnd)
                  : "—"}
              </div>
              <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                Trung vị mức tiết kiệm VND trên mỗi cơ hội đạt chuẩn.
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
                  Đạt chuẩn: {qualifiedSavingsSummary.qualified.dealCount} deal ({formatVND(qualifiedSavingsSummary.qualified.totalSavingsVnd)})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  data-testid="indicative-excluded-summary"
                  className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold"
                >
                  Tham khảo / Loại trừ: {qualifiedSavingsSummary.indicativeOrExcluded.dealCount} deal ({formatVND(qualifiedSavingsSummary.indicativeOrExcluded.indicativeSavingsVnd)} không cộng vào tổng đạt chuẩn)
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] text-[var(--color-muted)] pt-1 border-t border-[var(--color-hairline-soft)]">
              <span>
                Indicative/Chưa xác thực:{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {qualifiedSavingsSummary.indicativeOrExcluded.byReason.indicative_or_unverified}
                </strong>
              </span>
              <span>·</span>
              <span>
                Quá hạn (Stale):{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {qualifiedSavingsSummary.indicativeOrExcluded.byReason.stale}
                </strong>
              </span>
              <span>·</span>
              <span>
                Baseline bất thường (Suspicious):{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {qualifiedSavingsSummary.indicativeOrExcluded.byReason.suspicious}
                </strong>
              </span>
              <span>·</span>
              <span>
                Độ tin cậy thấp:{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {qualifiedSavingsSummary.indicativeOrExcluded.byReason.low_confidence}
                </strong>
              </span>
            </div>
          </div>
        </section>

        {/* Core Web Vitals p75 Summary */}
        <section
          aria-label="Core Web Vitals p75"
          data-testid="web-vitals-summary-section"
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[#0068b8]" />
              <span>Hiệu năng thực tế (Core Web Vitals p75)</span>
            </h2>
            <span
              data-testid="web-vitals-overall-status"
              className={`inline-flex items-center self-start sm:self-auto px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${WEB_VITAL_STATUS_BADGE[webVitalsSummary.overallStatus].className}`}
            >
              {WEB_VITAL_STATUS_BADGE[webVitalsSummary.overallStatus].label} ({webVitalsSummary.totalSamples} mẫu)
            </span>
          </div>

          <div
            data-testid="web-vitals-grid"
            className="grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            {webVitalsSummary.orderedMetrics.map((item) => {
              const badge = WEB_VITAL_STATUS_BADGE[item.status];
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
                      className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <div className="text-3xl font-extrabold text-[var(--color-ink)] tabular-nums mt-1">
                    {formattedP75}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--color-muted)] pt-2 border-t border-[var(--color-hairline-soft)]">
                    <span>Mục tiêu: {formattedTarget}</span>
                    <span className="tabular-nums">{item.sampleCount} mẫu</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* System Health & Route Freshness (Read-Only) */}
        <section
          aria-label="Sức khỏe hệ thống và độ tươi tuyến bay"
          data-testid="production-health-section"
          className="space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0068b8]" />
              <span>Sức khỏe hệ thống &amp; Độ tươi dữ liệu tuyến bay</span>
            </h2>
            <span
              data-testid="system-health-overall-status"
              className={`inline-flex items-center self-start sm:self-auto px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${HEALTH_STATUS_BADGE[healthView.report.overall_status].className}`}
            >
              {HEALTH_STATUS_BADGE[healthView.report.overall_status].label}
            </span>
          </div>

          <div
            data-testid="capability-health-grid"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {healthView.orderedCapabilities.map((cap) => {
              const badge = HEALTH_STATUS_BADGE[cap.status];
              return (
                <div
                  key={cap.capability}
                  data-testid={`capability-card-${cap.capability.toLowerCase()}`}
                  className="rounded-2xl border border-[var(--color-hairline)] bg-white p-4 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--color-ink)]">
                      {CAPABILITY_LABEL_VI[cap.capability]}
                    </span>
                    <span
                      data-testid={`capability-status-${cap.capability.toLowerCase()}`}
                      className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 ${badge.className}`}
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
                Độ tươi từng tuyến bay (cô lập theo tuyến)
              </h3>
              <span className="text-[11px] text-[var(--color-muted)] tabular-nums">
                Tươi: {healthView.freshnessSummary.freshCount} · Suy giảm:{" "}
                {healthView.freshnessSummary.degradedCount} · Quá hạn:{" "}
                {healthView.freshnessSummary.staleCount} · Chưa quét:{" "}
                {healthView.freshnessSummary.neverAttemptedCount}
              </span>
            </div>

            {healthView.routeFreshness.length === 0 ? (
              <div
                data-testid="route-freshness-empty"
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--color-surface-soft)] text-xs"
              >
                <span className="text-[var(--color-muted)]">
                  Chưa có quan sát tuyến bay nào trên phiên thiết bị này.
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
                            ? `${route.age_minutes} phút trước`
                            : "Chưa có lượt thành công"}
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
          aria-label="Xuất dữ liệu B2B Route Intelligence"
          data-testid="b2b-intelligence-export-section"
          className="rounded-2xl border border-[var(--color-hairline)] bg-white p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[var(--color-ink)] flex items-center gap-2">
                <Download className="w-4 h-4 text-[#0068b8]" />
                <span>Xuất dữ liệu B2B Route Intelligence (Phi PII)</span>
              </h2>
              <p className="text-xs text-[var(--color-muted)] mt-1">
                Tổng hợp theo tuyến bay từ các quan sát giá hiện có:{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {b2bReport.totalRoutes}
                </strong>{" "}
                tuyến bay ·{" "}
                <strong className="text-[var(--color-ink)] tabular-nums">
                  {b2bReport.totalDealsConsidered}
                </strong>{" "}
                mẫu giá hợp lệ (VND, không PII, không hoa hồng).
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
                <span>Tải JSON</span>
              </button>
              <button
                type="button"
                data-testid="b2b-export-csv-btn"
                onClick={handleExportB2BCsv}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0068b8] hover:bg-[#005596] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải CSV</span>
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
              Tuyến bay được quan tâm nhất
            </h2>
            {summary.topRoutes.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)]">
                Chưa có sự kiện gắn mã tuyến. Hãy thử mở{" "}
                <Link to="/route/HAN-SGN" className="text-[#0068b8] underline">
                  Lịch giá HAN-SGN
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
                      {item.count} sự kiện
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
                <span>Nhật ký sự kiện gần nhất (tối đa 15 sự kiện)</span>
              </h2>
            </div>

            {summary.recentEvents.length === 0 ? (
              <p className="text-xs text-[var(--color-muted)]">Chưa có sự kiện nào được ghi nhận.</p>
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
                      {ev.createdAt ? new Date(ev.createdAt).toLocaleTimeString("vi-VN") : ""}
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
