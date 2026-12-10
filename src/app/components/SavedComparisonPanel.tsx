import { Scale, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Deal, formatVND } from "../data/deals";
import {
  compareDeals,
  DealComparisonRow,
  explainTradeoff,
  identifyDominatedOptions,
} from "../domain/dealComparison";

export interface SavedComparisonEntry {
  row: DealComparisonRow;
  deal: Deal;
  isDominated: boolean;
  isBestTotal: boolean;
  tradeoffSummary: string | null;
}

export interface SavedComparisonViewModel {
  entries: SavedComparisonEntry[];
  cheapestRow: DealComparisonRow | null;
  dominatedCount: number;
}

export function formatDurationMinutesVi(minutes: number | undefined): string {
  if (minutes === undefined || !Number.isFinite(minutes)) {
    return "Chưa rõ";
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m (${minutes} phút)`;
  if (hours > 0) return `${hours}h (${minutes} phút)`;
  return `${mins} phút`;
}

export function formatRiskLabelVi(risk: Deal["aiInsight"]["risk"]): string {
  switch (risk) {
    case "low":
      return "Thấp";
    case "medium":
      return "Trung bình";
    case "high":
      return "Cao";
  }
}

export function getRiskBadgeClass(risk: Deal["aiInsight"]["risk"]): string {
  switch (risk) {
    case "low":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "medium":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "high":
      return "bg-rose-50 text-rose-800 border-rose-200";
  }
}

export function buildSavedComparisonView(deals: Deal[]): SavedComparisonViewModel {
  if (deals.length === 0) {
    return { entries: [], cheapestRow: null, dominatedCount: 0 };
  }

  const rows = compareDeals(deals);
  const dominatedIds = identifyDominatedOptions(rows);

  let cheapestRow = rows[0];
  for (const row of rows) {
    if (row.totalCost < cheapestRow.totalCost) {
      cheapestRow = row;
    }
  }

  const entries: SavedComparisonEntry[] = rows.map((row, index) => {
    const isBestTotal = row.totalCost === cheapestRow.totalCost;
    const isDominated = dominatedIds.has(row.id);
    const tradeoffSummary =
      row.id === cheapestRow.id ? null : explainTradeoff(cheapestRow, row);

    return {
      row,
      deal: deals[index],
      isDominated,
      isBestTotal,
      tradeoffSummary,
    };
  });

  return {
    entries,
    cheapestRow,
    dominatedCount: dominatedIds.size,
  };
}

export interface SavedComparisonPanelProps {
  deals: Deal[];
}

export function SavedComparisonPanel({ deals }: SavedComparisonPanelProps) {
  if (deals.length < 2) {
    return null;
  }

  const { entries, dominatedCount } = buildSavedComparisonView(deals);

  return (
    <section
      aria-label="So sánh chi phí thực tế các cơ hội đã lưu"
      className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-hairline-soft)]">
        <div className="flex items-center gap-2.5">
          <Scale className="w-5 h-5 text-[var(--color-primary)] shrink-0" />
          <div>
            <h2 className="text-base font-bold text-[var(--color-ink)]">
              So sánh chi phí thực &amp; đánh đổi
            </h2>
            <p className="text-xs text-[var(--color-muted)]">
              Đối chiếu giá vé, tổng chi phí thực tế, thời gian bay, điểm dừng và rủi ro giữa{" "}
              {entries.length} hành trình đã lưu.
            </p>
          </div>
        </div>
        {dominatedCount > 0 && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-900 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            {dominatedCount} phương án kém tối ưu
          </span>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[var(--color-hairline-soft)] text-[var(--color-muted)] text-xs">
              <th className="py-2.5 pr-4 font-semibold">Hành trình</th>
              <th className="py-2.5 px-3 font-semibold text-right">Giá vé</th>
              <th className="py-2.5 px-3 font-semibold text-right">Tổng chi phí thực</th>
              <th className="py-2.5 px-3 font-semibold">Thời gian bay</th>
              <th className="py-2.5 px-3 font-semibold">Điểm dừng</th>
              <th className="py-2.5 px-3 font-semibold">Rủi ro</th>
              <th className="py-2.5 px-3 font-semibold">Hoàn / đổi vé</th>
              <th className="py-2.5 pl-3 font-semibold">Đánh đổi (so với rẻ nhất)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-hairline-soft)]">
            {entries.map((entry) => {
              const { row, deal, isDominated, isBestTotal, tradeoffSummary } = entry;
              return (
                <tr
                  key={row.id}
                  data-dominated={isDominated ? "true" : "false"}
                  className={isDominated ? "opacity-75 bg-stone-50/60" : ""}
                >
                  <td className="py-3 pr-4 align-top">
                    <div className="font-semibold text-[var(--color-ink)]">{row.route}</div>
                    <div className="text-xs text-[var(--color-muted)] mt-0.5">{deal.airline}</div>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {isBestTotal && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" />
                          Tổng chi phí thấp nhất
                        </span>
                      )}
                      {isDominated && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-900 border border-amber-200">
                          <AlertTriangle className="w-3 h-3" />
                          Kém tối ưu
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top text-right tabular-nums text-[var(--color-ink)]">
                    {formatVND(row.ticketPrice)}
                  </td>
                  <td className="py-3 px-3 align-top text-right tabular-nums font-bold text-[var(--color-ink)]">
                    {formatVND(row.totalCost)}
                  </td>
                  <td className="py-3 px-3 align-top tabular-nums text-[var(--color-ink)]">
                    {formatDurationMinutesVi(row.durationMinutes)}
                  </td>
                  <td className="py-3 px-3 align-top text-[var(--color-ink)]">
                    {row.stops === 0 ? "Bay thẳng" : `${row.stops} điểm dừng`}
                  </td>
                  <td className="py-3 px-3 align-top">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${getRiskBadgeClass(
                        row.risk,
                      )}`}
                    >
                      {formatRiskLabelVi(row.risk)}
                    </span>
                  </td>
                  <td className="py-3 px-3 align-top text-xs text-[var(--color-muted)]">
                    {row.refundPolicy ?? "Chưa rõ chính sách"}
                  </td>
                  <td className="py-3 pl-3 align-top text-xs text-[var(--color-ink)] max-w-[260px]">
                    {tradeoffSummary ?? "Phương án tham chiếu chi phí thấp nhất."}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
