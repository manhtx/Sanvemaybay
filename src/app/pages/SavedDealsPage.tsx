import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Bookmark, Check, Compass, Copy, Download, Trash2 } from "lucide-react";
import { Deal } from "../data/deals";
import { getObservedFares } from "../data/api";
import { REFERENCE_RATE_DISCLAIMER, type SupportedCurrency } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import {
  buildTripPlanDownloadFilename,
  formatTripPlanJson,
  formatTripPlanText,
} from "../domain/tripPlanShare";
import { getPreferredCurrency, getUserPreferences, usePreferredCurrency } from "../lib/preferences";
import {
  syncSavedWithRemote,
  mutateBookmarkOptimistic,
  SavedOpportunityRecord,
} from "../lib/bookmarks";
import {
  listSavedTripPlans,
  removeSavedTripPlan,
  type SavedTripPlan,
} from "../lib/savedTripPlans";
import { DealCard, SavedCardMeta } from "../components/DealCard";
import { SavedComparisonPanel } from "../components/SavedComparisonPanel";
import { WatchModal } from "../components/WatchModal";

interface SavedCardEntry {
  opportunityId: string;
  deal: Deal;
  savedMeta: Omit<SavedCardMeta, "onRemove">;
}

function formatSavedPlanDate(savedAt: string, locale: Locale = "vi"): string {
  const parsed = Date.parse(savedAt);
  if (Number.isNaN(parsed)) return savedAt;
  return new Date(parsed).toLocaleDateString(locale === "en" ? "en-US" : "vi-VN");
}

function buildAdvisorPlanUrl(
  plan: Pick<SavedTripPlan, "origin" | "budget" | "days" | "travelers">,
): string {
  const params = new URLSearchParams({
    origin: plan.origin,
    budget: String(plan.budget),
    days: String(plan.days),
    travelers: String(plan.travelers),
  });
  return `/advisor?${params.toString()}`;
}

export interface SavedTripPlansSectionProps {
  plans: SavedTripPlan[];
  onDeletePlan: (id: string) => void;
  preferredCurrency?: SupportedCurrency;
  locale?: Locale;
}

export function SavedTripPlansSection({
  plans,
  onDeletePlan,
  preferredCurrency = getPreferredCurrency(getUserPreferences()),
  locale: controlledLocale,
}: SavedTripPlansSectionProps) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const sp = getDictionary(activeLocale).savedPage;

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      setInternalLocale(normalizeLocale(detail?.locale ?? readStoredLocale()));
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  const [copiedPlanId, setCopiedPlanId] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  const handleCopyPlan = async (plan: SavedTripPlan) => {
    const planLabel = plan.name ?? plan.origin;
    const summaryText = formatTripPlanText(plan, { preferredCurrency });
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard ||
      typeof navigator.clipboard.writeText !== "function"
    ) {
      setCopiedPlanId(null);
      setShareNotice(
        `${sp.clipboardUnavailablePrefix} ${planLabel}. ${sp.clipboardUnavailableSuffix}`,
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedPlanId(plan.id);
      setShareNotice(
        `${sp.copiedNoticePrefix} ${planLabel} ${sp.copiedNoticeSuffix}`,
      );
    } catch {
      setCopiedPlanId(null);
      setShareNotice(
        `${sp.copyFailedPrefix} ${planLabel}. ${sp.copyFailedSuffix}`,
      );
    }
  };

  const handleDownloadPlan = (plan: SavedTripPlan, format: "md" | "json") => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }
    const content =
      format === "json"
        ? formatTripPlanJson(plan, { preferredCurrency })
        : formatTripPlanText(plan, { preferredCurrency });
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
    setShareNotice(`${sp.downloadedNoticePrefix} ${filename}.`);
  };

  return (
    <section
      aria-label={sp.tripPlansAriaLabel}
      data-testid="saved-trip-plans-section"
      className="rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--color-hairline-soft)]">
        <div>
          <h2 className="text-lg font-bold text-[var(--color-ink)] inline-flex items-center gap-2">
            <Compass className="w-5 h-5 text-[var(--color-primary)]" />
            {sp.tripPlansTitle}
          </h2>
          <p className="text-xs text-[var(--color-muted)] mt-1">
            {sp.tripPlansSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold tabular-nums text-[var(--color-muted)]">
            {plans.length} {sp.tripPlansCountSuffix}
          </span>
          <Link
            to="/advisor"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-full border border-[var(--color-hairline)] bg-[var(--color-canvas)] hover:bg-[var(--color-surface-soft)] text-xs font-semibold text-[var(--color-ink)] transition"
          >
            <Compass className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            {sp.openAdvisorCta}
          </Link>
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="py-6 text-center space-y-3">
          <p className="text-sm text-[var(--color-muted)]">
            {sp.tripPlansEmptyBody}
          </p>
          <Link
            to="/advisor"
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] text-white font-semibold text-xs transition shadow-xs"
          >
            {sp.tripPlansEmptyCta}
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const budgetDisplay = formatCurrencyDisplay(plan.budget, preferredCurrency);
            return (
            <li
              key={plan.id}
              data-testid={`saved-trip-plan-${plan.id}`}
              className="rounded-[var(--radius-md)] border border-[var(--color-hairline-soft)] bg-[var(--color-canvas)] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--color-ink)]">
                    {plan.name ?? `${sp.departFromPrefix} ${plan.origin}`}
                  </h3>
                  <span className="shrink-0 rounded-full border border-[var(--color-hairline)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-muted)]">
                    {plan.origin}
                  </span>
                </div>
                <p className="text-sm font-bold tabular-nums text-[var(--color-primary)]">
                  {sp.budgetPrefix} {budgetDisplay.vndFormatted}
                  {budgetDisplay.referenceText && (
                    <span className="block text-[11px] font-normal text-[var(--color-muted)]">
                      {budgetDisplay.referenceText}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[var(--color-muted)]">
                  {plan.days} {sp.daysUnit} · {plan.travelers} {sp.travelersUnit}
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  {sp.savedOnPrefix} {formatSavedPlanDate(plan.savedAt, activeLocale)}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-hairline-soft)]">
                <Link
                  to={buildAdvisorPlanUrl(plan)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:underline"
                >
                  {sp.continueInAdvisor}
                </Link>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyPlan(plan)}
                    aria-label={`${sp.copyAriaPrefix} ${plan.name ?? plan.origin}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-canvas)] transition"
                  >
                    {copiedPlanId === plan.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedPlanId === plan.id ? sp.copiedButton : sp.copyButton}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPlan(plan, "md")}
                    aria-label={`${sp.downloadMdAriaPrefix} ${plan.name ?? plan.origin}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-canvas)] transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {sp.downloadMdButton}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPlan(plan, "json")}
                    aria-label={`${sp.downloadJsonAriaPrefix} ${plan.name ?? plan.origin}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-canvas)] transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {sp.downloadJsonButton}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePlan(plan.id)}
                    aria-label={`${sp.deleteAriaPrefix} ${plan.name ?? plan.origin}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {sp.deleteButton}
                  </button>
                </div>
              </div>
            </li>
            );
          })}
        </ul>
      )}
      {plans.length > 0 && (
        <p className="text-[11px] text-[var(--color-muted)]">
          {sp.exportDisclaimer}
        </p>
      )}
      {shareNotice && (
        <p
          role="status"
          aria-live="polite"
          className="text-xs font-medium text-[var(--color-ink)]"
        >
          {shareNotice}
        </p>
      )}
    </section>
  );
}

export interface SavedDealsPageProps {
  locale?: Locale;
  initialDeals?: Deal[];
}

function buildInitialSavedEntries(deals: Deal[] | undefined): SavedCardEntry[] {
  if (!deals || deals.length === 0) return [];
  return deals.map((deal) => ({
    opportunityId: deal.opportunityId ?? deal.id,
    deal,
    savedMeta: {
      savedPrice: deal.price,
      savedAt: "2026-12-16T08:00:00.000Z",
      priceDiff: 0,
      priceDiffPercent: 0,
      hasCurrentObservation: true,
    },
  }));
}

export function SavedDealsPage({
  locale: controlledLocale,
  initialDeals,
}: SavedDealsPageProps = {}) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const dict = getDictionary(activeLocale);
  const sp = dict.savedPage;

  const [items, setItems] = useState<SavedCardEntry[]>(() =>
    buildInitialSavedEntries(initialDeals),
  );
  const [savedPlans, setSavedPlans] = useState<SavedTripPlan[]>(() => listSavedTripPlans());
  const [loading, setLoading] = useState(() => initialDeals === undefined);
  const [selectedWatchDeal, setSelectedWatchDeal] = useState<Deal | null>(null);
  const preferredCurrency = usePreferredCurrency();

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      setInternalLocale(normalizeLocale(detail?.locale ?? readStoredLocale()));
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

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
        const airline = snap?.airline || matchedActive?.airline || sp.airlineUpdating;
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
              expiresIn: sp.expiresFromSaved,
              image: "",
              flightNumber: "",
              aiInsight: {
                reason: sp.savedInsightReason,
                tags: [sp.savedInsightTag],
                risk: "medium",
                riskDetails: sp.savedInsightRiskDetails,
                recommendation: "wait",
                recommendationNote: sp.savedInsightNote,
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
    if (initialDeals === undefined) {
      void loadSavedData();
    }
  }, [initialDeals]);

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

  const handleDeleteTripPlan = (planId: string) => {
    setSavedPlans(removeSavedTripPlan(planId));
  };

  return (
    <main className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] pt-8 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center justify-between pb-6 border-b border-[var(--color-hairline-soft)]">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] tracking-tight">
              {sp.title}
            </h1>
            <p className="text-[var(--color-muted)] text-xs sm:text-sm mt-1">
              {sp.subtitle}
            </p>
          </div>
          <span className="text-xs font-semibold tabular-nums text-[var(--color-muted)]">
            {items.length} {sp.itineraryCountSuffix}
          </span>
        </div>

        {loading ? (
          <div className="text-[var(--color-muted)] text-sm py-16 text-center">
            {sp.loadingText}
          </div>
        ) : items.length > 0 ? (
          <div className="space-y-6">
            {items.length >= 2 && (
              <SavedComparisonPanel deals={items.map((item) => item.deal)} locale={activeLocale} />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((item) => (
                <DealCard
                  key={item.opportunityId}
                  deal={item.deal}
                  locale={activeLocale}
                  preferredCurrency={preferredCurrency}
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
              {sp.emptyBody}
            </p>
            <Link
              to="/deals"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-active)] text-white font-semibold text-xs transition shadow-xs"
            >
              {sp.emptyCta}
            </Link>
          </div>
        )}

        <SavedTripPlansSection
          plans={savedPlans}
          onDeletePlan={handleDeleteTripPlan}
          preferredCurrency={preferredCurrency}
          locale={activeLocale}
        />

        {preferredCurrency !== "VND" && (items.length > 0 || savedPlans.length > 0) && (
          <p
            data-testid="saved-deals-currency-disclaimer"
            className="text-[11px] text-[var(--color-muted)] leading-relaxed"
          >
            {activeLocale === "en" ? dict.disclosures.currencyDisclaimer : REFERENCE_RATE_DISCLAIMER}
          </p>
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
