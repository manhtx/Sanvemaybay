import { Check, Minus, ShieldCheck } from "lucide-react";

import {
  CORE_DISCOVERY_CAPABILITIES,
  DEAL_SCORE_COMMISSION_BIAS_PERCENT,
  PLAN_TIER_MATRIX,
  PLAN_TIERS,
  PlanCapability,
  hasTierCapability,
} from "../domain/planTiers";

const CAPABILITY_LABELS: Readonly<Record<PlanCapability, string>> = {
  core_deal_feed: "Bảng tin cơ hội bay cốt lõi",
  price_history: "Lịch sử biến động giá",
  risk_warnings: "Cảnh báo rủi ro tự nối chuyến & vé tách",
  true_cost_breakdown: "Phân tích tổng chi phí thực tế",
  deal_comparison: "So sánh các lựa chọn chuyến bay",
  basic_watch_alerts: "Theo dõi giá cơ bản (tối đa 5 cảnh báo)",
  unlimited_watch_alerts: "Không giới hạn cảnh báo theo dõi",
  multi_region_matrix: "Ma trận theo dõi đa khu vực",
  advanced_trip_budget_optimizer: "Tối ưu ngân sách chuyến đi nâng cao",
  priority_price_forecasts: "Dự báo xu hướng giá ưu tiên",
  intelligence_exports: "Xuất dữ liệu phân tích hành trình",
};

const CAPABILITY_ORDER = Object.keys(
  PLAN_TIER_MATRIX.free.capabilities,
) as PlanCapability[];

const CORE_DISCOVERY_SET = new Set<PlanCapability>(CORE_DISCOVERY_CAPABILITIES);

export interface PlanTiersSummaryProps {
  /** Optional current count of watches on WatchPage for read-only quota context. */
  activeWatchCount?: number;
}

/**
 * Read-only capability matrix for Free vs Premium tiers and the 0% Deal Score
 * commission-bias guarantee. Contains zero billing, pricing, or checkout controls.
 */
export function PlanTiersSummary({ activeWatchCount }: PlanTiersSummaryProps) {
  const freeTier = PLAN_TIER_MATRIX.free;

  return (
    <section
      aria-label="Phạm vi gói Free và Premium"
      data-testid="plan-tiers-summary"
      className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-stone-100 pb-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-stone-900">
            Phạm vi tính năng Free &amp; Premium
          </h2>
          <p className="text-xs text-stone-600 max-w-2xl">
            Gói {freeTier.label} giữ nguyên toàn bộ năng lực khám phá cơ hội cốt
            lõi và giới hạn tối đa{" "}
            <span className="font-semibold text-stone-900">
              {freeTier.maxActiveWatchAlerts} cảnh báo theo dõi
            </span>
            {typeof activeWatchCount === "number" &&
            freeTier.maxActiveWatchAlerts !== null
              ? ` (đang dùng ${activeWatchCount}/${freeTier.maxActiveWatchAlerts})`
              : ""}
            .
          </p>
        </div>

        <div
          data-testid="commission-bias-guarantee"
          className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 shrink-0"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            Cam kết{" "}
            <strong className="font-mono">
              {DEAL_SCORE_COMMISSION_BIAS_PERCENT}%
            </strong>{" "}
            thiên lệch hoa hồng trong Deal Score
          </span>
        </div>
      </div>

      {/* Tier cards (read-only summary) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PLAN_TIERS.map((tierKey) => {
          const tier = PLAN_TIER_MATRIX[tierKey];
          const alertLimitText =
            tier.maxActiveWatchAlerts === null
              ? "Không giới hạn cảnh báo theo dõi"
              : `Tối đa ${tier.maxActiveWatchAlerts} cảnh báo theo dõi`;

          return (
            <div
              key={tier.tier}
              data-testid={`plan-tier-card-${tier.tier}`}
              className="rounded-lg border border-stone-200 bg-stone-50/60 p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-stone-900">
                  {tier.label}
                </h3>
                {tier.retainsCoreDiscovery && (
                  <span className="text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-800">
                    Giữ nguyên khám phá cốt lõi
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-600 leading-relaxed">
                {tier.description}
              </p>
              <div className="text-xs font-medium text-stone-800 pt-1">
                Giới hạn theo dõi:{" "}
                <span className="font-mono">{alertLimitText}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Capability matrix */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-stone-200 text-stone-500 uppercase text-[10px] tracking-wider">
              <th scope="col" className="py-2 pr-4 font-semibold">
                Năng lực
              </th>
              {PLAN_TIERS.map((tierKey) => (
                <th
                  key={tierKey}
                  scope="col"
                  className="py-2 px-3 text-center font-semibold w-28"
                >
                  {PLAN_TIER_MATRIX[tierKey].label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {CAPABILITY_ORDER.map((capability) => {
              const isCore = CORE_DISCOVERY_SET.has(capability);
              return (
                <tr key={capability} data-capability={capability}>
                  <td className="py-2 pr-4 text-stone-700">
                    <span>{CAPABILITY_LABELS[capability]}</span>
                    {isCore && (
                      <span className="ml-2 text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5">
                        Cốt lõi
                      </span>
                    )}
                  </td>
                  {PLAN_TIERS.map((tierKey) => {
                    const enabled = hasTierCapability(tierKey, capability);
                    return (
                      <td key={tierKey} className="py-2 px-3 text-center">
                        {enabled ? (
                          <span
                            className="inline-flex items-center justify-center text-emerald-700"
                            aria-label={`${PLAN_TIER_MATRIX[tierKey].label}: Có`}
                          >
                            <Check className="w-4 h-4" />
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center justify-center text-stone-400"
                            aria-label={`${PLAN_TIER_MATRIX[tierKey].label}: Không`}
                          >
                            <Minus className="w-4 h-4" />
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
