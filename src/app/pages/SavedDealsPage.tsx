import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Bookmark } from "lucide-react";
import { Deal } from "../data/deals";
import { getObservedFares } from "../data/api";
import {
  syncSavedWithRemote,
  mutateBookmarkOptimistic,
  SavedOpportunityRecord,
} from "../lib/bookmarks";
import { DealCard, SavedCardMeta } from "../components/DealCard";
import { SavedComparisonPanel } from "../components/SavedComparisonPanel";
import { WatchModal } from "../components/WatchModal";

interface SavedCardEntry {
  opportunityId: string;
  deal: Deal;
  savedMeta: Omit<SavedCardMeta, "onRemove">;
}

export function SavedDealsPage() {
  const [items, setItems] = useState<SavedCardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedWatchDeal, setSelectedWatchDeal] = useState<Deal | null>(null);

  async function loadSavedData() {
    setLoading(true);
    try {
      const [syncRes, observedRes] = await Promise.all([
        syncSavedWithRemote().catch(() => ({ entries: [] as SavedOpportunityRecord[], authenticated: false })),
        getObservedFares({ page: 1, pageSize: 120 }).catch(() => ({ fares: [] as Deal[] })),
      ]);

      const recordsMap = new Map<string, SavedOpportunityRecord>();
      for (const entry of syncRes.entries) {
        recordsMap.set(entry.opportunityId, entry);
      }

      const activeByOppId = new Map<string, Deal>();
      const activeByRouteDate = new Map<string, Deal>();
      for (const fare of observedRes.fares) {
        if (fare.opportunityId) activeByOppId.set(fare.opportunityId, fare);
        activeByOppId.set(fare.id, fare);
        if (fare.id.startsWith("observed-")) {
          activeByOppId.set(fare.id.slice("observed-".length), fare);
        }
        const routeKey = `${fare.fromCode}:${fare.toCode}:${fare.departDate}`;
        if (!activeByRouteDate.has(routeKey)) {
          activeByRouteDate.set(routeKey, fare);
        }
      }

      const displayItems: SavedCardEntry[] = [];
      for (const [oppId, record] of recordsMap.entries()) {
        const snap = record.snapshotData;
        const matchedActive =
          activeByOppId.get(oppId) ||
          (snap ? activeByRouteDate.get(`${snap.fromCode}:${snap.toCode}:${snap.departDate}`) : undefined);

        const fromCode = snap?.fromCode || matchedActive?.fromCode || oppId.split(":")[0] || "HAN";
        const toCode = snap?.toCode || matchedActive?.toCode || oppId.split(":")[1] || "SGN";
        const fromCity = snap?.fromCity || matchedActive?.from || fromCode;
        const toCity = snap?.toCity || matchedActive?.to || toCode;
        const departDate = snap?.departDate || matchedActive?.departDate || oppId.split(":")[2] || "";
        const returnDate = snap?.returnDate || matchedActive?.returnDate || undefined;
        const savedPrice = Number(snap?.savedPrice) || Number(matchedActive?.price) || 0;
        const airline = snap?.airline || matchedActive?.airline || "Đang cập nhật hãng";
        const stops = snap?.stops ?? matchedActive?.stops ?? 0;

        let currentPrice: number | null = null;
        let priceDiff: number | null = null;
        let priceDiffPercent: number | null = null;

        if (matchedActive && matchedActive.price > 0) {
          currentPrice = matchedActive.price;
          if (savedPrice > 0) {
            priceDiff = currentPrice - savedPrice;
            priceDiffPercent = Math.round((priceDiff / savedPrice) * 100);
          }
        }

        const effectivePrice = currentPrice ?? savedPrice;
        const cardDeal: Deal = matchedActive
          ? { ...matchedActive, opportunityId: oppId }
          : {
              id: oppId,
              opportunityId: oppId,
              from: fromCity,
              fromCode,
              to: toCity,
              toCode,
              country: "",
              region: "asia",
              price: effectivePrice,
              normalPrice: effectivePrice,
              discount: 0,
              discountPercent: null,
              currency: "VND",
              airline,
              airlineCode: "",
              departDate,
              returnDate,
              duration: "",
              stops,
              stopCity: null,
              seatsLeft: 0,
              expiresIn: "Cập nhật từ bản lưu",
              image: "",
              flightNumber: "",
              aiInsight: {
                reason: "Hành trình đã lưu để theo dõi biến động giá.",
                tags: ["Đã lưu"],
                risk: "medium",
                riskDetails: "Kiểm tra lại giá mới nhất trước khi đặt.",
                recommendation: "wait",
                recommendationNote: "Theo dõi thêm biến động giá.",
                savingScore: 50,
              },
              hiddenCosts: [],
              advertisedTotal: effectivePrice,
              realTotal: effectivePrice,
              tripType: "international",
              confidence: 0.4,
            };

        displayItems.push({
          opportunityId: oppId,
          deal: cardDeal,
          savedMeta: {
            savedPrice,
            savedAt: record.savedAt,
            priceDiff,
            priceDiffPercent,
            hasCurrentObservation: currentPrice !== null,
          },
        });
      }

      displayItems.sort(
        (a, b) => new Date(b.savedMeta.savedAt).getTime() - new Date(a.savedMeta.savedAt).getTime(),
      );
      setItems(displayItems);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSavedData();
  }, []);

  const handleRemove = async (opportunityId: string) => {
    const previousItems = items;
    setItems((prev) => prev.filter((item) => item.opportunityId !== opportunityId));
    const result = await mutateBookmarkOptimistic(opportunityId, false, undefined, undefined, {
      onRollback: () => {
        setItems(previousItems);
      },
    });
    if (!result.success) {
      setItems(previousItems);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] pt-8 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between pb-6 border-b border-[var(--color-hairline-soft)]">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] tracking-tight">
              Cơ hội đã lưu
            </h1>
            <p className="text-[var(--color-muted)] text-xs sm:text-sm mt-1">
              Ghi nhớ mức giá theo thời gian và đối chiếu biến động với lần quét 48 giờ gần nhất.
            </p>
          </div>
          <span className="text-xs font-semibold tabular-nums text-[var(--color-muted)]">
            {items.length} hành trình
          </span>
        </div>

        {loading ? (
          <div className="text-[var(--color-muted)] text-sm py-16 text-center">
            Đang nạp dữ liệu lưu trữ…
          </div>
        ) : items.length > 0 ? (
          <div className="space-y-6">
            {items.length >= 2 && (
              <SavedComparisonPanel deals={items.map((item) => item.deal)} />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((item) => (
                <DealCard
                  key={item.opportunityId}
                  deal={item.deal}
                  onWatch={(d) => setSelectedWatchDeal(d)}
                  savedMeta={{
                    ...item.savedMeta,
                    onRemove: () => void handleRemove(item.opportunityId),
                  }}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-12 text-center">
            <Bookmark className="w-8 h-8 text-[var(--color-muted)] mx-auto mb-3" />
            <p className="text-[var(--color-muted)] text-sm mb-4">
              Chưa có cơ hội nào được lưu vào danh sách theo dõi.
            </p>
            <Link
              to="/deals"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] text-white font-semibold text-xs transition shadow-xs"
            >
              Khám phá cơ hội hôm nay
            </Link>
          </div>
        )}
      </div>

      {selectedWatchDeal && (
        <WatchModal
          isOpen={Boolean(selectedWatchDeal)}
          onClose={() => setSelectedWatchDeal(null)}
          initialOrigin={selectedWatchDeal.fromCode}
          initialDestination={selectedWatchDeal.toCode}
          currentPrice={selectedWatchDeal.price}
          sourceContext="saved_deals"
        />
      )}
    </main>
  );
}
