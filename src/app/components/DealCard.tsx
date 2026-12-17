import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Bell, Calendar, Clock, Heart, Plane, ShieldCheck, Trash2 } from "lucide-react";
import { Deal, formatVND } from "../data/deals";
import { getDestinationVisual, getDestinationWebpPath } from "../data/destinations";
import {
  createOpportunitySnapshot,
  isBookmarkedDeal,
  mutateBookmarkOptimistic,
} from "../lib/bookmarks";
import { trackProductEvent } from "../lib/analytics";
import { convertFromVnd, type SupportedCurrency } from "../domain/currency";
import {
  LOCALE_CHANGE_EVENT,
  formatFreshnessLabel,
  getDictionary,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { getPreferredCurrency, getUserPreferences } from "../lib/preferences";
import { isPartnerAffiliateDeal } from "../lib/bookingUrls";

export interface SavedCardMeta {
  savedPrice: number;
  savedAt: string;
  priceDiff: number | null;
  priceDiffPercent: number | null;
  hasCurrentObservation: boolean;
  onRemove?: () => void;
}

export interface DealCardProps {
  deal: Deal;
  onWatch?: (deal: Deal) => void;
  savedMeta?: SavedCardMeta;
  preferredCurrency?: SupportedCurrency;
  locale?: Locale;
}

function formatShortDate(dateStr: string | undefined, locale: Locale) {
  if (!dateStr) return "";
  const parsed = Date.parse(dateStr);
  if (!Number.isFinite(parsed)) return dateStr;
  return new Date(parsed).toLocaleDateString(locale === "en" ? "en-US" : "vi-VN", {
    day: "2-digit",
    month: "2-digit",
  });
}

function getFreshnessMinutes(deal: Deal): number {
  const minutes = Number(deal.freshnessMinutes);
  if (Number.isFinite(minutes) && minutes >= 0) {
    return minutes;
  }
  const parsed = Date.parse(String(deal.observedAt ?? ""));
  if (Number.isFinite(parsed)) {
    return Math.max(0, Math.round((Date.now() - parsed) / 60_000));
  }
  return Number.NaN;
}

export function getConfidenceBadgeInfo(
  confidence?: number,
  locale: Locale = "vi",
): {
  level: "high" | "medium" | "low";
  label: string;
  className: string;
} {
  const { dealCard } = getDictionary(locale);
  const c = confidence ?? 0;
  if (c >= 0.75) {
    return {
      level: "high",
      label: dealCard.confidenceHigh,
      className: "bg-emerald-50 text-emerald-900 border-emerald-300",
    };
  }
  if (c >= 0.5) {
    return {
      level: "medium",
      label: dealCard.confidenceMedium,
      className: "bg-sky-50 text-sky-900 border-sky-300",
    };
  }
  return {
    level: "low",
    label: dealCard.confidenceLow,
    className: "bg-stone-100 text-stone-800 border-stone-300",
  };
}

export function isQualifiedDiscountForDisplay(deal: Deal): boolean {
  if (deal.needsVerification) return false;
  // Phase 3.2: Only display strikethrough & % discount when discount_percent != null AND confidence >= medium (0.5)
  const hasExplicitNull = deal.discountPercent === null;
  if (hasExplicitNull) return false;
  const numericDiscount = deal.discountPercent != null ? deal.discountPercent : deal.discount;
  if (!(numericDiscount > 0)) return false;
  const confidence = deal.confidence ?? 0;
  return confidence >= 0.5;
}

export function DealCard({
  deal,
  onWatch,
  savedMeta,
  preferredCurrency,
  locale: controlledLocale,
}: DealCardProps) {
  const targetId = deal.opportunityId || deal.id;
  const [bookmarked, setBookmarked] = useState(
    () => isBookmarkedDeal(targetId) || isBookmarkedDeal(deal.id),
  );
  const [imgFailed, setImgFailed] = useState(false);
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const dict = getDictionary(activeLocale);

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  const effectiveCurrency = preferredCurrency ?? getPreferredCurrency(getUserPreferences());
  const convertedReference =
    effectiveCurrency !== "VND" && Number.isFinite(deal.price) && deal.price > 0
      ? convertFromVnd(deal.price, effectiveCurrency)
      : null;

  const cardTarget = `/deals/${deal.id}`;
  const visual = getDestinationVisual(deal.toCode, deal.to, deal.country);
  const hostedWebp = getDestinationWebpPath(deal.toCode);
  const customLocalImage =
    deal.image && deal.image.startsWith("/") ? deal.image : null;
  const imageSrc = !imgFailed ? (customLocalImage ?? hostedWebp) : null;

  const confBadge = getConfidenceBadgeInfo(deal.confidence, activeLocale);
  const showDiscount = isQualifiedDiscountForDisplay(deal);
  const isPartnerAffiliate = isPartnerAffiliateDeal(deal);
  const discountVal = deal.discountPercent != null ? deal.discountPercent : deal.discount;
  const freshnessLabel =
    activeLocale === "vi" && deal.expiresIn && deal.expiresIn.startsWith("Cập nhật")
      ? deal.expiresIn
      : formatFreshnessLabel(getFreshnessMinutes(deal), activeLocale);
  const tripPassengerLabel = deal.returnDate
    ? dict.dealCard.roundTripPassenger
    : dict.dealCard.oneWayPassenger;
  const stopsLabel =
    deal.stops === 0
      ? dict.dealCard.nonstop
      : `${deal.stops} ${deal.stops === 1 ? dict.dealCard.stopSingular : dict.dealCard.stopPlural}`;

  // Accessible WCAG AA color-coded discount pill (>= 5.5:1 contrast)
  const discountBadgeClass =
    discountVal >= 30
      ? "bg-rose-700 text-white"
      : discountVal >= 15
        ? "bg-amber-400 text-[#111827]"
        : "bg-emerald-700 text-white";

  const toggleBookmark = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const next = !bookmarked;
    setBookmarked(next);
    void mutateBookmarkOptimistic(targetId, next, createOpportunitySnapshot(deal));
    void trackProductEvent({
      eventType: "bookmark",
      entityId: deal.id,
      metadata: { bookmarked: next ? "true" : "false" },
    });
  };

  const handleWatchClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onWatch?.(deal);
  };

  const handleRemoveClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    savedMeta?.onRemove?.();
  };

  const departFormatted = formatShortDate(deal.departDate, activeLocale);
  const returnFormatted = formatShortDate(deal.returnDate, activeLocale);
  const dateRangeText = returnFormatted
    ? `${departFormatted} – ${returnFormatted}`
    : `${dict.dealCard.departPrefix} ${departFormatted}`;

  return (
    <article
      data-testid="deal-card"
      className="group relative min-w-0 flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-hairline)] bg-[var(--color-surface-card)] overflow-hidden transition-shadow hover:shadow-md"
    >
      {/* Top Visual Banner: Self-hosted WebP or Illustrated Airport + Country Flag Card */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--color-surface-strong)]">
        <Link
          to={cardTarget}
          aria-label={`${dict.dealCard.cardAriaPrefix} ${deal.fromCode} ${dict.dealCard.cardAriaTo} ${deal.toCode}, ${formatVND(deal.price)}`}
          className="block h-full w-full"
        >
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={`${visual.city} (${deal.toCode}) — ${dict.dealCard.imageAltFrom} ${deal.fromCode}`}
              width={640}
              height={400}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              data-testid="deal-card-airport-illustration"
              aria-hidden="true"
              style={{
                background: `linear-gradient(135deg, ${visual.accentFrom} 0%, ${visual.accentTo} 100%)`,
              }}
              className="h-full w-full p-4 flex flex-col justify-between text-white select-none"
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl leading-none">
                  {visual.flag}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-xs">
                  {visual.country || dict.dealCard.internationalFallback}
                </span>
              </div>
              <div>
                <div className="text-2xl font-extrabold tracking-wider leading-tight">
                  {deal.fromCode} → {visual.code}
                </div>
                <div className="text-xs text-white/85 font-medium truncate">
                  {visual.city}
                </div>
              </div>
            </div>
          )}
        </Link>

        {/* Top-left Confidence Badge */}
        <div
          className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border shadow-xs ${confBadge.className}`}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>{confBadge.label}</span>
        </div>

        {/* Top-right Action Buttons (44x44 touch targets) */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 z-10">
          {onWatch && (
            <button
              type="button"
              aria-label={dict.dealCard.watchAriaLabel}
              onClick={handleWatchClick}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/45 hover:bg-black/65 text-white transition-colors"
            >
              <Bell className="w-4 h-4" />
            </button>
          )}
          {savedMeta?.onRemove ? (
            <button
              type="button"
              aria-label={dict.dealCard.removeBookmarkAriaLabel}
              onClick={handleRemoveClick}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/45 hover:bg-rose-700 text-white transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              aria-label={
                bookmarked
                  ? dict.dealCard.removeBookmarkAriaLabel
                  : dict.dealCard.saveBookmarkAriaLabel
              }
              onClick={toggleBookmark}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-black/45 hover:bg-black/65 text-white transition-colors"
            >
              <Heart
                className={`w-4 h-4 transition-colors ${
                  bookmarked ? "fill-sky-300 text-sky-300" : "text-white"
                }`}
              />
            </button>
          )}
        </div>

        {/* Bottom-left Discount Pill ONLY when qualified (or verification warning) */}
        {deal.needsVerification ? (
          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-semibold shadow-xs">
            {dict.dealCard.needsVerification}
          </div>
        ) : showDiscount ? (
          <div
            className={`absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold shadow-xs ${discountBadgeClass}`}
          >
            ↓ {discountVal.toFixed(1)}%
          </div>
        ) : null}
      </div>

      {/* Card Content Body — Theme Tokens, Sans-Serif + tabular-nums, Zero Overlap */}
      <Link to={cardTarget} className="flex-1 p-4 flex flex-col justify-between gap-3 min-w-0">
        <div className="space-y-1.5 min-w-0">
          {/* Row 1: Route & Country Flag (NO fake star rating!) */}
          <div className="flex items-start justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <div className="text-base font-bold text-[var(--color-ink)] leading-snug truncate group-hover:text-[var(--color-primary)] transition-colors">
                {deal.fromCode} → {deal.toCode}
                <span className="font-normal text-sm text-[var(--color-muted)] ml-1.5">
                  ({deal.to || visual.city})
                </span>
              </div>
              <div className="text-xs text-[var(--color-muted)] truncate">
                {deal.from} → {deal.to || visual.city}
              </div>
            </div>
            <span className="text-base shrink-0 leading-snug" aria-hidden="true">
              {visual.flag}
            </span>
          </div>

          {/* Row 2: Airline, Stops & Duration */}
          <div className="text-xs text-[var(--color-body)] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
            <Plane className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
            <span className="font-medium truncate max-w-[180px]">{deal.airline}</span>
            <span aria-hidden="true">·</span>
            <span>{stopsLabel}</span>
            {deal.duration && (
              <>
                <span aria-hidden="true">·</span>
                <span>{deal.duration}</span>
              </>
            )}
          </div>

          {/* Row 3: Dates & "Khứ hồi · 1 người lớn" */}
          <div className="text-xs text-[var(--color-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>{dateRangeText}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>{tripPassengerLabel}</span>
          </div>
        </div>

        {/*Saved-vs-Current comparison block when rendered on /saved */}
        {savedMeta && (
          <div className="rounded-lg bg-[var(--color-surface-soft)] border border-[var(--color-hairline-soft)] p-2.5 grid grid-cols-2 gap-2 text-xs">
            <div>
              <div className="text-[11px] text-[var(--color-muted)]">
                {dict.dealCard.savedPriceLabel}
              </div>
              <div className="font-bold text-[var(--color-ink)] tabular-nums">
                {savedMeta.savedPrice > 0 ? formatVND(savedMeta.savedPrice) : "—"}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--color-muted)]">
                {dict.dealCard.priceChangeLabel}
              </div>
              {savedMeta.hasCurrentObservation && savedMeta.priceDiff !== null ? (
                <div
                  className={`font-semibold tabular-nums ${
                    savedMeta.priceDiff < 0
                      ? "text-emerald-800"
                      : savedMeta.priceDiff > 0
                        ? "text-amber-800"
                        : "text-[var(--color-muted)]"
                  }`}
                >
                  {savedMeta.priceDiff === 0
                    ? dict.dealCard.priceUnchanged
                    : `${savedMeta.priceDiff < 0 ? "↓ " : "↑ "}${formatVND(Math.abs(savedMeta.priceDiff))} (${savedMeta.priceDiffPercent}%)`}
                </div>
              ) : (
                <div className="text-[var(--color-muted)]">{dict.dealCard.awaitingRescan}</div>
              )}
            </div>
          </div>
        )}

        {/* Row 4: Price + Conditional Strikethrough + Freshness ("Cập nhật X giờ trước") */}
        <div className="pt-2.5 border-t border-[var(--color-hairline-soft)] space-y-1 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
              <span className="text-lg font-bold text-[var(--color-ink)] tabular-nums">
                {formatVND(deal.price)}
              </span>
              {showDiscount && deal.normalPrice > deal.price && (
                <span
                  data-testid="deal-card-strikethrough"
                  className="text-xs text-[var(--color-muted)] line-through tabular-nums"
                >
                  {formatVND(deal.normalPrice)}
                </span>
              )}
            </div>

            {!showDiscount && !deal.needsVerification && deal.discountPercent === null && (
              <span className="text-[11px] text-[var(--color-muted)]">
                {dict.dealCard.insufficientHistory}
              </span>
            )}
          </div>

          {convertedReference && (
            <div
              data-testid="deal-card-reference-currency"
              title={convertedReference.disclaimer}
              className="text-[11px] text-[var(--color-muted)] tabular-nums"
            >
              ≈ {convertedReference.formatted} ({dict.disclosures.currencyReferencePrefix} · {convertedReference.rateAsOf.slice(0, 10)})
            </div>
          )}

          {isPartnerAffiliate && (
            <div
              data-testid="deal-card-affiliate-disclosure"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950"
            >
              <span>{dict.disclosures.affiliateBadge}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-muted)]">
            <span className="inline-flex items-center gap-1 truncate">
              <Clock className="w-3 h-3 shrink-0" />
              <span className="truncate">{freshnessLabel}</span>
            </span>
            <span className="font-semibold text-[var(--color-primary)] shrink-0">
              {dict.dealCard.detailsCta}
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}
