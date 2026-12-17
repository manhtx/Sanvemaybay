import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  Bell,
  Plus,
  Play,
  Pause,
  Trash2,
  ExternalLink,
} from "lucide-react";

import { getObservedFares } from "../data/api";
import { Deal, formatVND } from "../data/deals";
import {
  deleteWatch,
  getWatches,
  pauseWatch,
  resumeWatch,
} from "../data/watchApi";
import { formatWatchStatusLabel, WatchIntent } from "../domain/watch";
import {
  evaluateWatchesAgainstDeals,
  WatchEvaluationStatus,
} from "../domain/watchEvaluationView";
import { WatchModal } from "../components/WatchModal";
import { PlanTiersSummary } from "../components/PlanTiersSummary";
import { trackProductEvent } from "../lib/analytics";
import { getUserPreferences } from "../lib/preferences";
import { MINIMUM_USER_AGE, PRIVACY_POLICY_PATH, TERMS_OF_SERVICE_PATH, validateExplicitConsent } from "../domain/consentPolicy";

function formatLastChecked(dateString?: string | null): { text: string; isDegraded: boolean } {
  if (!dateString) {
    return { text: "Đang chờ lượt kiểm tra đầu tiên", isDegraded: false };
  }
  const ms = Date.now() - new Date(dateString).getTime();
  const minutes = Math.floor(ms / (1000 * 60));
  const isDegraded = minutes > 6 * 60;

  let text = "Vừa xong";
  if (minutes >= 1 && minutes < 60) text = `${minutes} phút trước`;
  else if (minutes >= 60 && minutes < 24 * 60) text = `${Math.floor(minutes / 60)} giờ trước`;
  else if (minutes >= 24 * 60) text = `${Math.floor(minutes / (24 * 60))} ngày trước`;

  return { text, isDegraded };
}

function getTargetEvaluationBadge(status: WatchEvaluationStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case "target_met":
      return {
        label: "ĐẠT MỤC TIÊU",
        className: "bg-emerald-100 text-emerald-800 border-emerald-300",
      };
    case "above_target":
      return {
        label: "CAO HƠN MỤC TIÊU",
        className: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "no_recent_data":
      return {
        label: "CHƯA CÓ DỮ LIỆU MỚI",
        className: "bg-stone-100 text-stone-600 border-stone-200",
      };
  }
}

export function WatchPage() {
  const [watches, setWatches] = useState<WatchIntent[]>([]);
  const [observedFares, setObservedFares] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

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
    loadData();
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
    if (window.confirm("Bạn có chắc muốn ngừng theo dõi tuyến bay này?")) {
      await deleteWatch(id);
      await loadData();
    }
  }

  function handleOpenCreateWatch() {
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
              Tuyến bay bạn đang quan sát
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-1 max-w-xl">
              Hợp đồng giám sát định kỳ. Farely đối chiếu mỗi chu kỳ quét dữ liệu với mục tiêu của bạn và chỉ thông báo khi có biến động giá thực tế.
            </p>
            <div className="text-xs text-stone-500 mt-1">Tổng số tuyến: {watches.length}</div>
          </div>

          <div>
            <button
              type="button"
              onClick={handleOpenCreateWatch}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0084e6] hover:bg-[#006ec4] text-xs font-semibold text-white transition shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo theo dõi mới</span>
            </button>
          </div>
        </div>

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
              Tôi xác nhận mình từ {MINIMUM_USER_AGE} tuổi trở lên, đồng ý để Farely xử lý thông tin theo dõi giá và chấp thuận{" "}
              <Link to={PRIVACY_POLICY_PATH} className="text-[#0084e6] hover:underline font-medium">
                Chính sách quyền riêng tư
              </Link>{" "}
              cùng{" "}
              <Link to={TERMS_OF_SERVICE_PATH} className="text-[#0084e6] hover:underline font-medium">
                Điều khoản sử dụng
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

        {/* Monitoring Ledger List */}
        {loading ? (
          <div className="text-center py-16 text-stone-500 text-xs font-mono">Đang tải sổ theo dõi…</div>
        ) : watches.length === 0 ? (
          <div className="text-center py-16 px-4 rounded-xl border border-dashed border-stone-300 bg-white space-y-3 shadow-sm">
            <Bell className="w-8 h-8 text-stone-400 mx-auto" />
            <div>
              <h2 className="text-base font-bold text-stone-900">Chưa có tuyến bay nào trong sổ theo dõi</h2>
              <p className="text-xs text-stone-500 max-w-md mx-auto mt-1">
                Khi xem một cơ hội trên Farely, bấm [Theo dõi] để nhận cảnh báo khi giá chạm mục tiêu mong muốn.
              </p>
            </div>
            <div className="pt-2">
              <Link
                to="/deals"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0084e6] hover:bg-[#006ec4] text-xs font-semibold text-white transition shadow-xs"
              >
                Khám phá cơ hội hôm nay
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {(() => {
              const evaluations = evaluateWatchesAgainstDeals(watches, observedFares);
              return watches.map((watch) => {
                const meta = formatWatchStatusLabel(watch.status);
                const checkInfo = formatLastChecked(watch.lastCheckedAt);
                const isDegraded = checkInfo.isDegraded || watch.status === "degraded";
                const evaluation = evaluations.get(watch.id);
                const evalStatus: WatchEvaluationStatus = evaluation?.status ?? "no_recent_data";
                const evalBadge = getTargetEvaluationBadge(evalStatus);
                const lowestFare = evaluation?.lowestObservedPriceVnd ?? watch.latestPrice ?? null;
                const priceDeltaVnd = evaluation?.priceDeltaVnd ?? null;
                const bestDeal = evaluation?.bestDeal ?? null;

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
                            {isDegraded ? "MONITORING DEGRADED" : meta.label}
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
                            ? `Ngày: ${watch.dateFrom}${watch.dateTo ? ` đến ${watch.dateTo}` : ""}`
                            : "Mọi ngày bay"}
                        </span>
                        {typeof watch.maxStops === "number" && (
                          <span>· Tối đa {watch.maxStops} điểm dừng</span>
                        )}
                        {watch.email && <span>· Báo về {watch.email}</span>}
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleTogglePause(watch)}
                        title={watch.status === "paused" ? "Tiếp tục theo dõi" : "Tạm dừng"}
                        className="px-2.5 py-1 rounded-lg border border-stone-300 text-stone-700 hover:text-stone-900 hover:bg-stone-50 transition text-xs flex items-center gap-1 cursor-pointer"
                      >
                        {watch.status === "paused" ? (
                          <>
                            <Play className="w-3 h-3 text-emerald-600" />
                            <span>Tiếp tục</span>
                          </>
                        ) : (
                          <>
                            <Pause className="w-3 h-3 text-amber-600" />
                            <span>Tạm dừng</span>
                          </>
                        )}
                      </button>

                      {bestDeal ? (
                        <Link
                          to={`/deals/${bestDeal.id}`}
                          title="Xem chi tiết vé khớp nhất"
                          className={`px-2.5 py-1 rounded-lg transition text-xs flex items-center gap-1 font-semibold ${
                            evalStatus === "target_met"
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                              : "border border-stone-300 text-stone-700 hover:text-stone-900 hover:bg-stone-50"
                          }`}
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Xem vé khớp</span>
                        </Link>
                      ) : (
                        <Link
                          to={`/deals?destination=${watch.destinationCode}`}
                          title="Xem các cơ hội hiện có"
                          className="px-2.5 py-1 rounded-lg border border-stone-300 text-stone-700 hover:text-stone-900 hover:bg-stone-50 transition text-xs flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Xem vé</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDelete(watch.id)}
                        title="Xóa theo dõi"
                        className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        aria-label="Xóa theo dõi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Fact Ledger Row: Target, Latest Price, Last Checked */}
                  <div className="mt-3 pt-3 border-t border-stone-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                        Mục tiêu
                      </span>
                      <p className="font-mono font-bold text-emerald-700 mt-0.5">
                        {watch.targetPrice ? `≤ ${formatVND(watch.targetPrice)}` : "Mọi giá giảm tốt"}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                        Giá thấp nhất ghi nhận
                      </span>
                      <p className="font-mono font-bold text-stone-900 mt-0.5">
                        {lowestFare != null ? formatVND(lowestFare) : "Đang chờ quét"}
                      </p>
                      {priceDeltaVnd != null && (
                        <p
                          className={`text-[11px] font-mono mt-0.5 ${
                            priceDeltaVnd <= 0 ? "text-emerald-700 font-semibold" : "text-amber-700 font-semibold"
                          }`}
                        >
                          {priceDeltaVnd < 0
                            ? `Rẻ hơn mục tiêu ${formatVND(Math.abs(priceDeltaVnd))}`
                            : priceDeltaVnd === 0
                            ? "Đúng bằng mục tiêu (0₫)"
                            : `Cao hơn mục tiêu +${formatVND(priceDeltaVnd)}`}
                        </p>
                      )}
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                        Lần kiểm tra gần nhất
                      </span>
                      <p className={`font-mono mt-0.5 ${isDegraded ? "text-amber-700 font-semibold" : "text-stone-700"}`}>
                        {checkInfo.text}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider">
                        Tình trạng
                      </span>
                      <p className="font-mono text-stone-700 mt-0.5">
                        {watch.status === "matched"
                          ? "Đã có chuyến khớp giá"
                          : isDegraded
                          ? "Chưa có đợt quét mới"
                          : "Đang giám sát chủ động"}
                      </p>
                    </div>
                  </div>
                </div>
                );
              });
            })()}
          </div>
        )}

        {/* Read-only Free vs Premium capability matrix & 0% commission-bias guarantee */}
        <PlanTiersSummary activeWatchCount={watches.length} />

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
