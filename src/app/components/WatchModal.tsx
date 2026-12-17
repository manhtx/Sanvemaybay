import { useState, useEffect } from "react";
import { X, Bell, Check, ChevronDown, ChevronUp, Mail, Send, ShieldCheck } from "lucide-react";
import { createWatch } from "../data/watchApi";
import {
  MINIMUM_USER_AGE,
  PRIVACY_POLICY_PATH,
  TERMS_OF_SERVICE_PATH,
  validateExplicitConsent,
} from "../domain/consentPolicy";
import { type SupportedCurrency } from "../domain/currency";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import {
  getPreferredCurrency,
  getUserPreferences,
  subscribeCurrencyChange,
} from "../lib/preferences";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { trackProductEvent } from "../lib/analytics";

export interface WatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  opportunity?: {
    id?: string;
    originCode?: string;
    originName?: string;
    destinationCode?: string;
    destinationName?: string;
    price?: number;
    departDate?: string;
    returnDate?: string;
    stops?: number;
  } | null;
  initialOrigin?: string;
  initialDestination?: string;
  currentPrice?: number;
  targetPrice?: number;
  sourceContext?: string;
  locale?: Locale;
  preferredCurrency?: SupportedCurrency;
}

const WATCH_AIRPORT_CODES = [
  "HAN",
  "SGN",
  "DAD",
  "PQC",
  "CXR",
  "HUI",
  "HPH",
  "BKK",
  "SIN",
  "ICN",
  "TPE",
  "KUL",
  "NRT",
  "HKG",
] as const;

export function WatchModal({
  isOpen,
  onClose,
  onSuccess,
  opportunity,
  initialOrigin,
  initialDestination,
  currentPrice,
  targetPrice: propTargetPrice,
  sourceContext,
  locale: controlledLocale,
  preferredCurrency: controlledCurrency,
}: WatchModalProps) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const [internalCurrency, setInternalCurrency] = useState<SupportedCurrency>(() =>
    getPreferredCurrency(getUserPreferences()),
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      setInternalLocale(normalizeLocale(detail?.locale ?? readStoredLocale()));
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    const unsubscribeCurrency = subscribeCurrencyChange((nextCurrency) => {
      setInternalCurrency(nextCurrency);
    });
    return () => {
      window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
      unsubscribeCurrency();
    };
  }, []);

  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const activeCurrency = controlledCurrency ?? internalCurrency;
  const copy = getDictionary(activeLocale).watchModal;

  const defaultOrigin = opportunity?.originCode || initialOrigin || "HAN";
  const defaultDestination = opportunity?.destinationCode || initialDestination || "SGN";
  const effectiveCurrentPrice = opportunity?.price || currentPrice || 2_500_000;

  const [originCode, setOriginCode] = useState(defaultOrigin);
  const [destinationCode, setDestinationCode] = useState(defaultDestination);
  const [targetPrice, setTargetPrice] = useState<number>(
    propTargetPrice || Math.round(effectiveCurrentPrice * 0.95),
  );
  const [email, setEmail] = useState("");
  const [channel, setChannel] = useState<"email" | "telegram">("email");
  const [telegramId, setTelegramId] = useState("");
  const [frequency, setFrequency] = useState<"instant" | "daily">("instant");
  const [maxStops, setMaxStops] = useState<number | undefined>(opportunity?.stops);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      setConsentAccepted(false);
      setError(null);
      setOriginCode(opportunity?.originCode || initialOrigin || "HAN");
      setDestinationCode(opportunity?.destinationCode || initialDestination || "SGN");
      setTargetPrice(propTargetPrice || Math.round(effectiveCurrentPrice * 0.95));
      setMaxStops(opportunity?.stops);

      if (isSupabaseConfigured) {
        supabase.auth.getSession().then(({ data }) => {
          if (data.session?.user?.email) {
            setEmail(data.session.user.email);
          }
        });
      }
    }
  }, [isOpen, opportunity, initialOrigin, initialDestination, propTargetPrice, effectiveCurrentPrice]);

  if (!isOpen) return null;

  const getAirportName = (code: string): string => {
    return copy.airports[code as keyof typeof copy.airports] ?? code;
  };
  const effectiveOriginName = opportunity?.originName || getAirportName(originCode);
  const effectiveDestName = opportunity?.destinationName || getAirportName(destinationCode);
  const currentPriceDisplay = formatCurrencyDisplay(effectiveCurrentPrice, activeCurrency);
  const targetPriceDisplay = formatCurrencyDisplay(targetPrice, activeCurrency);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !email.includes("@")) {
      setError(copy.validationInvalidEmail);
      return;
    }
    if (originCode === destinationCode) {
      setError(copy.validationSameAirport);
      return;
    }
    if (!(targetPrice >= 100_000)) {
      setError(copy.validationInvalidTarget);
      return;
    }
    if (channel === "telegram" && !/^-?\d{5,20}$/.test(telegramId.trim())) {
      setError(copy.validationInvalidTelegram);
      return;
    }
    const consentError = validateExplicitConsent(consentAccepted, "alert");
    if (consentError) {
      setError(activeLocale === "en" ? copy.validationConsentRequired : consentError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await createWatch({
        originCode,
        originName: effectiveOriginName,
        destinationCode,
        destinationName: effectiveDestName,
        currentPrice: effectiveCurrentPrice,
        targetPrice,
        maxStops,
        dateFrom: opportunity?.departDate,
        dateTo: opportunity?.returnDate || opportunity?.departDate,
        email: email.trim(),
        frequency,
        channel,
        telegramId: channel === "telegram" ? telegramId.trim() : undefined,
      });

      if (res.success) {
        setIsSuccess(true);
        const eventMeta = {
          watch_id: res.watchId,
          opportunity_id: opportunity?.id || null,
          route: `${originCode}-${destinationCode}`,
          target_price: targetPrice,
          channel,
          source: sourceContext || "modal",
        };
        void trackProductEvent({
          eventType: "watch_created",
          entityId: res.watchId,
          metadata: eventMeta,
        });
        void trackProductEvent({
          eventType: "alert_created",
          entityId: res.watchId,
          metadata: eventMeta,
        });
        if (onSuccess) onSuccess();
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setError(res.error || copy.submitErrorFallback);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : undefined;
      setError(message || copy.submitExceptionFallback);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
      <div
        className="relative w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl text-stone-900 max-h-[92vh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="watch-modal-title"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 transition"
          aria-label={copy.closeAriaLabel}
        >
          <X className="w-5 h-5" />
        </button>

        {isSuccess ? (
          <div className="text-center py-8 space-y-3" data-testid="watch-modal-success">
            <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-stone-900">{copy.successTitle}</h3>
            <p className="text-sm text-stone-600">
              {copy.successNotifyPrefix} <strong className="text-stone-900">{email}</strong>
              {channel === "telegram" ? ` & Telegram (${telegramId})` : ""} {copy.successRoutePrefix}{" "}
              <strong>{originCode} → {destinationCode}</strong> {copy.successPricePrefix}{" "}
              <strong>
                {targetPriceDisplay.vndFormatted}
                {targetPriceDisplay.referenceText ? ` (${targetPriceDisplay.referenceText})` : ""}
              </strong>
              {copy.successPriceSuffix}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex items-center gap-2 text-[#0068b8] text-xs font-semibold uppercase tracking-wider mb-1">
                <Bell className="w-4 h-4" />
                <span>{copy.eyebrow}</span>
              </div>
              <h2 id="watch-modal-title" className="text-xl font-bold text-stone-900">
                {effectiveOriginName} ({originCode}) → {effectiveDestName} ({destinationCode})
              </h2>
              {opportunity?.departDate && (
                <p className="text-xs text-stone-500 mt-1">
                  {copy.dateWindowPrefix} {opportunity.departDate}{" "}
                  {opportunity.returnDate ? `— ${opportunity.returnDate}` : copy.oneWayBadge}
                </p>
              )}
            </div>

            {/* Editable route selector when not pinned to a specific opportunity */}
            {!opportunity && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="watch-origin-select" className="block text-xs font-medium text-stone-600 mb-1">
                    {copy.originLabel}
                  </label>
                  <select
                    id="watch-origin-select"
                    value={originCode}
                    onChange={(e) => setOriginCode(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-900"
                  >
                    {WATCH_AIRPORT_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code} — {getAirportName(code)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="watch-dest-select" className="block text-xs font-medium text-stone-600 mb-1">
                    {copy.destinationLabel}
                  </label>
                  <select
                    id="watch-dest-select"
                    value={destinationCode}
                    onChange={(e) => setDestinationCode(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-900"
                  >
                    {WATCH_AIRPORT_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code} — {getAirportName(code)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Primary Condition: "Giá dưới X đ" */}
            <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="watch-target-number" className="text-xs font-bold text-stone-800">
                  {copy.targetLabel}
                </label>
                <span className="text-xs text-stone-500 text-right" data-testid="watch-current-price">
                  {copy.latestPricePrefix} {currentPriceDisplay.vndFormatted}
                  {currentPriceDisplay.referenceText ? ` (${currentPriceDisplay.referenceText})` : ""}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="watch-target-number"
                  aria-label={copy.targetInputAriaLabel}
                  type="number"
                  min={100000}
                  max={200000000}
                  step={50000}
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base font-bold text-stone-900 tabular-nums focus:border-[#0068b8] focus:outline-none"
                />
              </div>

              {targetPriceDisplay.referenceText && (
                <p className="text-[11px] text-stone-600" data-testid="watch-target-reference">
                  {targetPriceDisplay.referenceText}
                </p>
              )}

              {/* Quick preset chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: copy.discount5, factor: 0.95 },
                  { label: copy.discount10, factor: 0.9 },
                  { label: copy.discount15, factor: 0.85 },
                ].map((preset) => {
                  const val = Math.round((effectiveCurrentPrice * preset.factor) / 10_000) * 10_000;
                  const presetDisplay = formatCurrencyDisplay(val, activeCurrency);
                  return (
                    <button
                      key={preset.factor}
                      type="button"
                      onClick={() => setTargetPrice(val)}
                      className="px-2.5 py-1 rounded-full bg-white border border-stone-300 hover:border-[#0068b8] text-[11px] font-semibold text-stone-700 cursor-pointer"
                    >
                      {preset.label} ({presetDisplay.vndFormatted}
                      {presetDisplay.referenceText ? ` · ${presetDisplay.referenceText}` : ""})
                    </button>
                  );
                })}
              </div>

              {currentPriceDisplay.disclaimer && (
                <p className="text-[11px] text-stone-500" data-testid="watch-currency-disclaimer">
                  {currentPriceDisplay.disclaimer}
                </p>
              )}
            </div>

            {/* Channel selection: Email or Email + Telegram */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="watch-email" className="block text-xs font-medium text-stone-700">
                  {copy.notifyViaLabel}
                </label>
                <div className="inline-flex rounded-lg border border-stone-300 p-0.5 bg-stone-50 text-xs">
                  <button
                    type="button"
                    onClick={() => setChannel("email")}
                    className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                      channel === "email" ? "bg-white text-[#0068b8] shadow-xs" : "text-stone-600"
                    }`}
                  >
                    {copy.channelEmail}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel("telegram")}
                    className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                      channel === "telegram" ? "bg-white text-[#0068b8] shadow-xs" : "text-stone-600"
                    }`}
                  >
                    {copy.channelEmailTelegram}
                  </button>
                </div>
              </div>

              <div className="relative">
                <Mail className="absolute left-3 top-3 w-4 h-4 text-stone-400" />
                <input
                  id="watch-email"
                  type="email"
                  required
                  placeholder={copy.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-stone-300 bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-[#0068b8]"
                />
              </div>

              {channel === "telegram" && (
                <div className="relative">
                  <Send className="absolute left-3 top-3 w-4 h-4 text-stone-400" />
                  <input
                    id="watch-telegram-id"
                    aria-label={copy.telegramAriaLabel}
                    type="text"
                    required
                    placeholder={copy.telegramPlaceholder}
                    value={telegramId}
                    onChange={(e) => setTelegramId(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-stone-300 bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-[#0068b8]"
                  />
                </div>
              )}
            </div>

            {/* Optional Advanced settings */}
            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-1.5 text-xs text-stone-600 hover:text-stone-900 transition cursor-pointer"
              >
                <span>{copy.advancedToggle}</span>
                {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showAdvanced && (
                <div className="mt-3 p-3.5 rounded-xl border border-stone-200 bg-stone-50 space-y-3">
                  <div className="space-y-1">
                    <span className="block text-xs text-stone-600 font-medium">{copy.frequencyLabel}</span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setFrequency("instant")}
                        className={`p-2 rounded-lg border text-center transition cursor-pointer ${
                          frequency === "instant"
                            ? "border-[#0068b8] bg-sky-50 text-[#0068b8] font-bold"
                            : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                        }`}
                      >
                        {copy.frequencyInstant}
                      </button>
                      <button
                        type="button"
                        onClick={() => setFrequency("daily")}
                        className={`p-2 rounded-lg border text-center transition cursor-pointer ${
                          frequency === "daily"
                            ? "border-[#0068b8] bg-sky-50 text-[#0068b8] font-bold"
                            : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                        }`}
                      >
                        {copy.frequencyDaily}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="watch-max-stops" className="block text-xs text-stone-600 font-medium">
                      {copy.maxStopsLabel}
                    </label>
                    <select
                      id="watch-max-stops"
                      value={maxStops ?? ""}
                      onChange={(e) => setMaxStops(e.target.value === "" ? undefined : Number(e.target.value))}
                      className="w-full py-2 px-3 rounded-lg border border-stone-300 bg-white text-xs text-stone-900"
                    >
                      <option value="">{copy.maxStopsAny}</option>
                      <option value="0">{copy.maxStopsDirect}</option>
                      <option value="1">{copy.maxStopsOne}</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Explicit Decree 13 consent and minimum-age notice */}
            <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
              <label
                htmlFor="watch-modal-consent"
                className="flex items-start gap-2.5 cursor-pointer text-xs text-stone-700 leading-relaxed"
              >
                <input
                  id="watch-modal-consent"
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => {
                    setConsentAccepted(e.target.checked);
                    if (e.target.checked) {
                      setError(null);
                    }
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#0068b8] focus:ring-[#0068b8] shrink-0"
                />
                <span>
                  {copy.consentPrefix}
                  {MINIMUM_USER_AGE}
                  {copy.consentMiddle}
                  <a
                    href={PRIVACY_POLICY_PATH}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0068b8] hover:underline font-medium"
                  >
                    {copy.privacyPolicyLink}
                  </a>
                  {copy.consentAnd}
                  <a
                    href={TERMS_OF_SERVICE_PATH}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0068b8] hover:underline font-medium"
                  >
                    {copy.termsOfServiceLink}
                  </a>
                  .
                </span>
              </label>
            </div>

            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg" role="alert">
                {error}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between gap-3 border-t border-stone-100">
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                <ShieldCheck className="w-3.5 h-3.5 text-stone-400" />
                <span>{copy.noSpamNote}</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-50 text-xs font-bold text-white transition shadow-xs cursor-pointer"
              >
                {submitting ? copy.submittingButton : copy.submitButton}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
