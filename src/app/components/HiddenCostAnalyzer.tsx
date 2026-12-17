import { useEffect, useMemo, useState } from "react";
import { CheckCircle, HelpCircle, Info, Luggage, Scale } from "lucide-react";
import { Deal } from "../data/deals";
import {
  CARRIER_20KG_BAGGAGE_TARIFFS,
  compareTrueCostWithVietnamAirlines,
  evaluateTrueCost,
  getCarrier20kgBaggageTariff,
} from "../domain/costEpistemic";
import {
  normalizeCurrency,
  REFERENCE_RATE_DISCLAIMER,
  type SupportedCurrency,
} from "../domain/currency";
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

interface HiddenCostAnalyzerProps {
  deal: Deal;
  vietnamAirlinesComparableFare?: number | null;
  locale?: Locale;
  preferredCurrency?: SupportedCurrency;
}

function AnalyzerCurrencyValue({
  amountVnd,
  preferredCurrency,
  prefix,
  referenceClassName = "block text-[10px] font-normal text-stone-500 tabular-nums",
}: {
  amountVnd: number;
  preferredCurrency: SupportedCurrency;
  prefix?: string;
  referenceClassName?: string;
}) {
  const display = formatCurrencyDisplay(amountVnd, preferredCurrency);
  return (
    <>
      {prefix}
      {display.vndFormatted}
      {display.referenceText && (
        <span className={referenceClassName}>{display.referenceText}</span>
      )}
    </>
  );
}

function formatInlineCurrencyDisplay(
  amountVnd: number,
  preferredCurrency: SupportedCurrency,
): string {
  const display = formatCurrencyDisplay(amountVnd, preferredCurrency);
  return display.referenceText
    ? `${display.vndFormatted} ${display.referenceText}`
    : display.vndFormatted;
}

export function HiddenCostAnalyzer({
  deal,
  vietnamAirlinesComparableFare = null,
  locale: controlledLocale,
  preferredCurrency: controlledCurrency,
}: HiddenCostAnalyzerProps) {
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
  const activeCurrency = controlledCurrency
    ? normalizeCurrency(controlledCurrency)
    : internalCurrency;
  const copy = getDictionary(activeLocale).hiddenCostAnalyzer;
  const [userCosts, setUserCosts] = useState({ baggage: 0, seat: 0, payment: 0 });
  const [include20kgBaggage, setInclude20kgBaggage] = useState(true);
  const [customVnFare, setCustomVnFare] = useState<number>(
    vietnamAirlinesComparableFare && vietnamAirlinesComparableFare > 0
      ? vietnamAirlinesComparableFare
      : 0,
  );

  const isInternational =
    deal.tripType === "international" ||
    (deal.region !== "domestic" && deal.country !== "Việt Nam");
  const tripLegs: 1 | 2 = deal.returnDate ? 2 : 1;

  const trueCost = useMemo(() => {
    return evaluateTrueCost({
      basePrice: deal.advertisedTotal,
      airlineCode: deal.airlineCode,
      airline: deal.airline,
      isInternational,
      region: deal.region,
      providedHiddenCosts: deal.hiddenCosts,
    });
  }, [deal, isInternational]);

  const carrierTariff = useMemo(
    () => getCarrier20kgBaggageTariff(deal.airlineCode || deal.airline),
    [deal.airlineCode, deal.airline],
  );

  const effectiveVnFare =
    customVnFare > 0
      ? customVnFare
      : vietnamAirlinesComparableFare && vietnamAirlinesComparableFare > 0
        ? vietnamAirlinesComparableFare
        : null;

  const fairComparison = useMemo(
    () =>
      compareTrueCostWithVietnamAirlines({
        basePrice: deal.advertisedTotal,
        airlineCode: deal.airlineCode,
        airline: deal.airline,
        isInternational,
        tripLegs: include20kgBaggage ? tripLegs : (1 as const),
        vietnamAirlinesReferenceFareVnd: effectiveVnFare,
      }),
    [
      deal.advertisedTotal,
      deal.airlineCode,
      deal.airline,
      isInternational,
      include20kgBaggage,
      tripLegs,
      effectiveVnFare,
    ],
  );

  const userExtra = userCosts.baggage + userCosts.seat + userCosts.payment;
  const activeTotalWith20kg = include20kgBaggage
    ? fairComparison.candidateAllInWith20kgVnd + userExtra
    : deal.advertisedTotal + userExtra;
  const grandEstimatedTotal = carrierTariff
    ? activeTotalWith20kg
    : trueCost.estimatedTotal + userExtra;

  const userFields = useMemo(
    () =>
      [
        ["baggage", copy.userFields.baggage],
        ["seat", copy.userFields.seat],
        ["payment", copy.userFields.payment],
      ] as const,
    [copy.userFields.baggage, copy.userFields.payment, copy.userFields.seat],
  );

  const unknownComponents = useMemo(() => {
    const base = trueCost.components.filter(
      (c) => c.state === "UNKNOWN" || c.state === "OPTIONAL",
    );
    const hasTaxesComponent = trueCost.components.some((c) => c.category === "taxes_fees");
    if (!hasTaxesComponent) {
      const unknownTaxFee = trueCost.itemizedFees.find(
        (fee) =>
          fee.id === "taxes_and_fees" &&
          (fee.status === "UNKNOWN" || fee.status === "OPTIONAL"),
      );
      if (unknownTaxFee) {
        return [
          {
            category: "taxes_fees" as const,
            label: unknownTaxFee.name,
            amount: unknownTaxFee.amount,
            state: unknownTaxFee.status,
            note: unknownTaxFee.explanation,
          },
          ...base,
        ];
      }
    }
    return base;
  }, [trueCost.components, trueCost.itemizedFees]);

  const resolvedTotalLabel =
    activeLocale === "en"
      ? trueCost.totalLabel === "Tổng ước tính"
        ? copy.totalEstimatedLabel
        : copy.totalCostLabel
      : trueCost.totalLabel;

  return (
    <div
      data-testid="hidden-cost-analyzer"
      className="bg-white border border-stone-200 rounded-xl p-5 shadow-xs space-y-5"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-sky-50 text-[#0068b8] rounded-lg flex items-center justify-center shrink-0">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-stone-900 font-bold text-sm">{copy.title}</h3>
            <p className="text-stone-500 text-xs">{copy.subtitle}</p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-800 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={include20kgBaggage}
            onChange={(e) => setInclude20kgBaggage(e.target.checked)}
            className="rounded accent-[#0068b8]"
          />
          <Luggage className="w-3.5 h-3.5 text-[#0068b8]" />
          <span>
            {copy.toggle20kgPrefix} ({tripLegs === 2 ? copy.legsRoundTrip : copy.legsOneWay})
          </span>
        </label>
      </div>

      {/* Fair 20kg Comparison Card: Vietjet / AirAsia / Scoot vs Vietnam Airlines */}
      <div
        data-testid="fair-baggage-comparison"
        className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#0068b8]">
              {copy.fairComparisonTitle}
            </div>
            <div className="text-xs text-stone-600 mt-0.5">
              {fairComparison.candidateCarrierName} ({fairComparison.candidateCarrierCode}) ·{" "}
              {isInternational ? copy.internationalRoute : copy.domesticRoute}
            </div>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-stone-500 block">
              {copy.totalWith20kgPrefix} (
              {tripLegs === 2 && include20kgBaggage ? copy.directionRoundTrip : copy.directionOneWay})
            </span>
            <span
              data-testid="true-cost-20kg-total"
              className="text-base font-bold text-stone-900 tabular-nums"
            >
              <AnalyzerCurrencyValue
                amountVnd={
                  include20kgBaggage
                    ? fairComparison.candidateAllInWith20kgVnd
                    : deal.advertisedTotal
                }
                preferredCurrency={activeCurrency}
                referenceClassName="block text-[11px] font-normal text-stone-500 tabular-nums"
              />
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-lg bg-white border border-stone-200 p-3 space-y-1">
            <div className="font-semibold text-stone-900">
              {fairComparison.candidateCarrierName}
            </div>
            <div className="flex justify-between text-stone-600">
              <span>{copy.observedFareLabel}</span>
              <span className="font-semibold text-stone-900 tabular-nums text-right">
                <AnalyzerCurrencyValue
                  amountVnd={deal.advertisedTotal}
                  preferredCurrency={activeCurrency}
                />
              </span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>
                {copy.bag20kgPrefix} (
                {include20kgBaggage ? `${tripLegs} ${copy.legsUnit}` : copy.offLabel}):
              </span>
              <span className="font-semibold text-amber-800 tabular-nums text-right">
                {!include20kgBaggage ? (
                  formatCurrencyDisplay(0, activeCurrency).vndFormatted
                ) : fairComparison.candidateBaggage20kgVnd === 0 ? (
                  copy.included23kg
                ) : (
                  <AnalyzerCurrencyValue
                    amountVnd={fairComparison.candidateBaggage20kgVnd}
                    preferredCurrency={activeCurrency}
                    prefix="+"
                  />
                )}
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-white border border-stone-200 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-stone-900">{copy.vnCarrierLabel}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                {copy.vnZero20kgBadge}
              </span>
            </div>
            <label className="flex items-center justify-between gap-2 text-stone-600">
              <span>{copy.vnReferenceFareLabel}</span>
              <input
                aria-label={copy.vnReferenceFareAria}
                type="number"
                min={0}
                step={100000}
                value={effectiveVnFare ?? ""}
                onChange={(e) => setCustomVnFare(Math.max(0, Number(e.target.value) || 0))}
                placeholder={copy.vnReferenceFarePlaceholder}
                className="w-32 rounded border border-stone-300 bg-white px-2 py-1 text-right text-xs text-stone-900 tabular-nums focus:border-[#0068b8] focus:outline-none"
              />
            </label>
            {effectiveVnFare !== null && effectiveVnFare > 0 && activeCurrency !== "VND" && (
              <div
                data-testid="vn-reference-fare-display"
                className="text-right text-[10px] text-stone-500 tabular-nums"
              >
                {formatInlineCurrencyDisplay(effectiveVnFare, activeCurrency)}
              </div>
            )}
            {fairComparison.deltaVsVietnamAirlinesVnd !== null && (
              <div
                data-testid="vn-comparison-verdict"
                className={`text-[11px] font-semibold pt-0.5 ${
                  fairComparison.deltaVsVietnamAirlinesVnd < 0
                    ? "text-emerald-800"
                    : fairComparison.deltaVsVietnamAirlinesVnd > 0
                      ? "text-amber-800"
                      : "text-stone-700"
                }`}
              >
                {fairComparison.deltaVsVietnamAirlinesVnd < 0
                  ? `${copy.verdictCheaperPrefix} ${fairComparison.candidateCarrierCode} ${copy.verdictCheaperMiddle} ${formatInlineCurrencyDisplay(Math.abs(fairComparison.deltaVsVietnamAirlinesVnd), activeCurrency)}`
                  : fairComparison.deltaVsVietnamAirlinesVnd > 0
                    ? `${copy.verdictVnCheaperPrefix} ${formatInlineCurrencyDisplay(fairComparison.deltaVsVietnamAirlinesVnd, activeCurrency)}!`
                    : copy.verdictEqual}
              </div>
            )}
          </div>
        </div>

        {/* Reference tariff mini-table + explicit source & updatedAt */}
        <div className="text-[11px] text-stone-600 pt-1 border-t border-sky-200/80 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{copy.tariffSourceLabel}</strong> {fairComparison.tariffSourceName}
            </span>
            <span className="text-stone-500">
              {copy.tariffUpdatedLabel} <strong>{fairComparison.tariffUpdatedAt}</strong>
            </span>
          </div>
          <div className="text-stone-500">
            {copy.referencePerLegPrefix} ({copy.referencePerLegUpdatedPrefix}{" "}
            {CARRIER_20KG_BAGGAGE_TARIFFS.VJ.updatedAt}): Vietjet{" "}
            {formatInlineCurrencyDisplay(
              isInternational
                ? CARRIER_20KG_BAGGAGE_TARIFFS.VJ.international20kgVnd
                : CARRIER_20KG_BAGGAGE_TARIFFS.VJ.domestic20kgVnd,
              activeCurrency,
            )}{" "}
            · AirAsia{" "}
            {formatInlineCurrencyDisplay(
              isInternational
                ? CARRIER_20KG_BAGGAGE_TARIFFS.AK.international20kgVnd
                : CARRIER_20KG_BAGGAGE_TARIFFS.AK.domestic20kgVnd,
              activeCurrency,
            )}{" "}
            · Scoot{" "}
            {formatInlineCurrencyDisplay(
              isInternational
                ? CARRIER_20KG_BAGGAGE_TARIFFS.TR.international20kgVnd
                : CARRIER_20KG_BAGGAGE_TARIFFS.TR.domestic20kgVnd,
              activeCurrency,
            )}{" "}
            · {copy.vnReferenceZeroNote}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {/* 1. GIÁ ĐÃ BIẾT */}
        <div className="space-y-2">
          <div className="text-stone-600 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
            <span>{copy.knownSectionTitle}</span>
            <span className="text-[10px] text-emerald-700 font-semibold">
              {copy.knownSectionBadge}
            </span>
          </div>
          <div className="flex items-center justify-between p-3 bg-stone-50 border border-stone-200 rounded-lg">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span className="text-stone-900 text-sm font-medium">
                {copy.observedBaseFareLabel}
              </span>
            </div>
            <span className="text-emerald-700 text-sm font-bold tabular-nums text-right">
              <AnalyzerCurrencyValue
                amountVnd={deal.advertisedTotal}
                preferredCurrency={activeCurrency}
              />
            </span>
          </div>

          {trueCost.components
            .filter((c) => c.state === "KNOWN" && c.category !== "fare")
            .map((cost, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 bg-stone-50 border border-stone-200 rounded-lg"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <div>
                    <span className="text-stone-800 text-sm">
                      {activeLocale === "en" ? copy.feeCategories[cost.category] : cost.label}
                    </span>
                    {cost.note && (
                      <span className="text-emerald-700 text-xs ml-2">({cost.note})</span>
                    )}
                  </div>
                </div>
                <span className="text-sm text-emerald-700 font-semibold tabular-nums text-right">
                  {cost.amount === 0 ? (
                    copy.includedLabel
                  ) : (
                    <AnalyzerCurrencyValue
                      amountVnd={cost.amount ?? 0}
                      preferredCurrency={activeCurrency}
                      prefix="+"
                    />
                  )}
                </span>
              </div>
            ))}
        </div>

        {/* 2. CÓ THỂ PHÁT SINH */}
        <div className="pt-3 border-t border-stone-100 space-y-2">
          <div className="text-stone-600 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
            <span>{copy.estimatedSectionTitle}</span>
            <span className="text-[10px] text-amber-700 font-semibold">
              {copy.estimatedSectionBadge}
            </span>
          </div>

          {trueCost.components
            .filter((c) => c.state === "ESTIMATED")
            .map((cost, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 bg-amber-50/60 border border-amber-200 rounded-lg"
              >
                <div>
                  <span className="text-stone-900 text-sm font-medium">
                    {activeLocale === "en" ? copy.feeCategories[cost.category] : cost.label}
                  </span>
                  {cost.note && <p className="text-[11px] text-stone-600">{cost.note}</p>}
                </div>
                <span className="text-sm text-amber-800 font-semibold tabular-nums text-right">
                  <AnalyzerCurrencyValue
                    amountVnd={cost.amount ?? 0}
                    preferredCurrency={activeCurrency}
                    prefix="+"
                  />
                </span>
              </div>
            ))}

          <div className="pt-2 space-y-2">
            <span className="text-[11px] text-stone-600 block font-medium">
              {copy.userEstimatePrompt}
            </span>
            {userFields.map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 text-xs text-stone-600"
              >
                <span>{label}</span>
                <input
                  aria-label={label}
                  type="number"
                  min={0}
                  step={50000}
                  value={userCosts[key] || ""}
                  onChange={(event) =>
                    setUserCosts((current) => ({
                      ...current,
                      [key]: Math.max(0, Number(event.target.value) || 0),
                    }))
                  }
                  placeholder="0"
                  className="w-32 bg-white border border-stone-300 text-stone-900 rounded-lg px-2 py-1.5 text-right tabular-nums text-xs focus:border-[#0068b8] focus:outline-none"
                />
              </label>
            ))}
          </div>
        </div>

        {/* 3. CHƯA XÁC ĐỊNH */}
        <div className="pt-3 border-t border-stone-100 space-y-2">
          <div className="text-stone-600 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
            <span>{copy.unknownSectionTitle}</span>
            <span className="text-[10px] text-stone-500">{copy.unknownSectionBadge}</span>
          </div>

          <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600 leading-relaxed space-y-1.5">
            {unknownComponents.map((c, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <HelpCircle className="w-3.5 h-3.5 mt-0.5 text-stone-400 shrink-0" />
                <div>
                  <span className="text-stone-800 font-medium">
                    {activeLocale === "en" ? copy.feeCategories[c.category] : c.label}:{" "}
                  </span>
                  <span className="text-stone-600">{c.note}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Divider & Total */}
      <div className="border-t border-stone-200 pt-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-stone-900 font-semibold text-sm">{resolvedTotalLabel}</span>
            <p className="text-[11px] text-stone-500">{copy.totalSubnote}</p>
          </div>
          <div className="text-right">
            <div
              data-testid="hidden-cost-grand-total"
              className="text-stone-900 text-xl font-bold tabular-nums"
            >
              <AnalyzerCurrencyValue
                amountVnd={grandEstimatedTotal}
                preferredCurrency={activeCurrency}
                referenceClassName="block text-xs font-normal text-stone-500 tabular-nums"
              />
            </div>
            <div className="text-stone-500 text-xs tabular-nums">
              {copy.originalObservedPrefix}{" "}
              {formatInlineCurrencyDisplay(deal.advertisedTotal, activeCurrency)}
            </div>
          </div>
        </div>
      </div>

      {/* Epistemic disclaimer */}
      <div className="flex items-start gap-3 p-3 rounded-lg bg-sky-50 border border-sky-200">
        <Info className="w-4 h-4 text-[#0068b8] mt-0.5 shrink-0" />
        <p className="text-stone-700 text-xs leading-relaxed">{copy.epistemicDisclaimer}</p>
      </div>

      {activeCurrency !== "VND" && (
        <p
          data-testid="hidden-cost-currency-disclaimer"
          className="text-[11px] text-stone-500 leading-relaxed"
        >
          {REFERENCE_RATE_DISCLAIMER}
        </p>
      )}
    </div>
  );
}
