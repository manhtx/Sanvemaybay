import { useMemo, useState } from "react";
import { CheckCircle, HelpCircle, Info, Luggage, Scale } from "lucide-react";
import { Deal, formatVND } from "../data/deals";
import {
  CARRIER_20KG_BAGGAGE_TARIFFS,
  compareTrueCostWithVietnamAirlines,
  evaluateTrueCost,
  getCarrier20kgBaggageTariff,
} from "../domain/costEpistemic";

interface HiddenCostAnalyzerProps {
  deal: Deal;
  vietnamAirlinesComparableFare?: number | null;
}

export function HiddenCostAnalyzer({
  deal,
  vietnamAirlinesComparableFare = null,
}: HiddenCostAnalyzerProps) {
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
        ["baggage", "Hành lý phát sinh thêm"],
        ["seat", "Chọn chỗ"],
        ["payment", "Phí thanh toán"],
      ] as const,
    [],
  );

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
            <h3 className="text-stone-900 font-bold text-sm">
              Tổng Chi Phí Thật (True Cost & Hành Lý 20kg)
            </h3>
            <p className="text-stone-500 text-xs">
              Cộng kiện ký gửi 20kg theo bảng phí hãng để so sánh công bằng với Vietnam Airlines
            </p>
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
          <span>Cộng 20kg ký gửi ({tripLegs === 2 ? "khứ hồi 2 chặng" : "1 chặng"})</span>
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
              So sánh công bằng kèm 20kg hành lý ký gửi
            </div>
            <div className="text-xs text-stone-600 mt-0.5">
              {fairComparison.candidateCarrierName} ({fairComparison.candidateCarrierCode}) ·{" "}
              {isInternational ? "Chặng quốc tế" : "Chặng nội địa"}
            </div>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-stone-500 block">
              Tổng vé + 20kg ({tripLegs === 2 && include20kgBaggage ? "2 chiều" : "1 chiều"})
            </span>
            <span
              data-testid="true-cost-20kg-total"
              className="text-base font-bold text-stone-900 tabular-nums"
            >
              {formatVND(
                include20kgBaggage
                  ? fairComparison.candidateAllInWith20kgVnd
                  : deal.advertisedTotal,
              )}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-lg bg-white border border-stone-200 p-3 space-y-1">
            <div className="font-semibold text-stone-900">
              {fairComparison.candidateCarrierName}
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Giá vé quan sát:</span>
              <span className="font-semibold text-stone-900 tabular-nums">
                {formatVND(deal.advertisedTotal)}
              </span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Kiện 20kg ({include20kgBaggage ? `${tripLegs} chặng` : "tắt"}):</span>
              <span className="font-semibold text-amber-800 tabular-nums">
                {!include20kgBaggage
                  ? "0₫"
                  : fairComparison.candidateBaggage20kgVnd === 0
                    ? "Đã gồm (23kg)"
                    : `+${formatVND(fairComparison.candidateBaggage20kgVnd)}`}
              </span>
            </div>
          </div>

          <div className="rounded-lg bg-white border border-stone-200 p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-stone-900">
                Vietnam Airlines (VN · gồm 23kg)
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                0₫ phí 20kg
              </span>
            </div>
            <label className="flex items-center justify-between gap-2 text-stone-600">
              <span>Giá VN đối chiếu:</span>
              <input
                aria-label="Giá Vietnam Airlines đối chiếu"
                type="number"
                min={0}
                step={100000}
                value={effectiveVnFare ?? ""}
                onChange={(e) => setCustomVnFare(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Nhập giá VN (₫)"
                className="w-32 rounded border border-stone-300 bg-white px-2 py-1 text-right text-xs text-stone-900 tabular-nums focus:border-[#0068b8] focus:outline-none"
              />
            </label>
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
                  ? `Sau khi cộng 20kg, ${fairComparison.candidateCarrierCode} vẫn rẻ hơn VN ${formatVND(Math.abs(fairComparison.deltaVsVietnamAirlinesVnd))}`
                  : fairComparison.deltaVsVietnamAirlinesVnd > 0
                    ? `Sau khi cộng 20kg, Vietnam Airlines rẻ hơn ${formatVND(fairComparison.deltaVsVietnamAirlinesVnd)}!`
                    : "Tổng chi phí kèm 20kg ngang bằng Vietnam Airlines"}
              </div>
            )}
          </div>
        </div>

        {/* Reference tariff mini-table + explicit source & updatedAt */}
        <div className="text-[11px] text-stone-600 pt-1 border-t border-sky-200/80 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Nguồn biểu phí:</strong> {fairComparison.tariffSourceName}
            </span>
            <span className="text-stone-500">
              Cập nhật bảng phí: <strong>{fairComparison.tariffUpdatedAt}</strong>
            </span>
          </div>
          <div className="text-stone-500">
            Tham chiếu 20kg/chặng (cập nhật {CARRIER_20KG_BAGGAGE_TARIFFS.VJ.updatedAt}): Vietjet{" "}
            {formatVND(
              isInternational
                ? CARRIER_20KG_BAGGAGE_TARIFFS.VJ.international20kgVnd
                : CARRIER_20KG_BAGGAGE_TARIFFS.VJ.domestic20kgVnd,
            )}{" "}
            · AirAsia{" "}
            {formatVND(
              isInternational
                ? CARRIER_20KG_BAGGAGE_TARIFFS.AK.international20kgVnd
                : CARRIER_20KG_BAGGAGE_TARIFFS.AK.domestic20kgVnd,
            )}{" "}
            · Scoot{" "}
            {formatVND(
              isInternational
                ? CARRIER_20KG_BAGGAGE_TARIFFS.TR.international20kgVnd
                : CARRIER_20KG_BAGGAGE_TARIFFS.TR.domestic20kgVnd,
            )}{" "}
            · Vietnam Airlines 0₫ (Phổ thông Tiêu chuẩn 23kg).
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {/* 1. GIÁ ĐÃ BIẾT */}
        <div className="space-y-2">
          <div className="text-stone-600 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
            <span>1. Chi phí đã biết</span>
            <span className="text-[10px] text-emerald-700 font-semibold">
              Giá quan sát từ nguồn quét
            </span>
          </div>
          <div className="flex items-center justify-between p-3 bg-stone-50 border border-stone-200 rounded-lg">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span className="text-stone-900 text-sm font-medium">Giá vé cơ bản quan sát</span>
            </div>
            <span className="text-emerald-700 text-sm font-bold tabular-nums">
              {formatVND(deal.advertisedTotal)}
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
                    <span className="text-stone-800 text-sm">{cost.label}</span>
                    {cost.note && (
                      <span className="text-emerald-700 text-xs ml-2">({cost.note})</span>
                    )}
                  </div>
                </div>
                <span className="text-sm text-emerald-700 font-semibold tabular-nums">
                  {cost.amount === 0 ? "Bao gồm" : `+${formatVND(cost.amount ?? 0)}`}
                </span>
              </div>
            ))}
        </div>

        {/* 2. CÓ THỂ PHÁT SINH */}
        <div className="pt-3 border-t border-stone-100 space-y-2">
          <div className="text-stone-600 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
            <span>2. Có thể phát sinh</span>
            <span className="text-[10px] text-amber-700 font-semibold">
              Dự kiến theo hãng và hạng vé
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
                  <span className="text-stone-900 text-sm font-medium">{cost.label}</span>
                  {cost.note && <p className="text-[11px] text-stone-600">{cost.note}</p>}
                </div>
                <span className="text-sm text-amber-800 font-semibold tabular-nums">
                  +{formatVND(cost.amount ?? 0)}
                </span>
              </div>
            ))}

          <div className="pt-2 space-y-2">
            <span className="text-[11px] text-stone-600 block font-medium">
              Tự ước tính thêm theo nhu cầu:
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
            <span>3. Chưa xác định</span>
            <span className="text-[10px] text-stone-500">Cần đối chiếu tại bước thanh toán</span>
          </div>

          <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600 leading-relaxed space-y-1.5">
            {trueCost.components
              .filter((c) => c.state === "UNKNOWN" || c.state === "OPTIONAL")
              .map((c, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <HelpCircle className="w-3.5 h-3.5 mt-0.5 text-stone-400 shrink-0" />
                  <div>
                    <span className="text-stone-800 font-medium">{c.label}: </span>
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
            <span className="text-stone-900 font-semibold text-sm">{trueCost.totalLabel}</span>
            <p className="text-[11px] text-stone-500">
              Chưa bao gồm các phụ phí thanh toán chưa xác định
            </p>
          </div>
          <div className="text-right">
            <div className="text-stone-900 text-xl font-bold tabular-nums">
              {formatVND(grandEstimatedTotal)}
            </div>
            <div className="text-stone-500 text-xs">
              Giá quan sát gốc: {formatVND(deal.advertisedTotal)}
            </div>
          </div>
        </div>
      </div>

      {/* Epistemic disclaimer */}
      <div className="flex items-start gap-3 p-3 rounded-lg bg-sky-50 border border-sky-200">
        <Info className="w-4 h-4 text-[#0068b8] mt-0.5 shrink-0" />
        <p className="text-stone-700 text-xs leading-relaxed">
          Hành lý, chỗ ngồi và phí thanh toán có thể chưa được nhà cung cấp trả về. Farely không tự
          động coi các chi phí chưa rõ là 0₫. Luôn đối chiếu kỹ hạng vé (ví dụ Economy Lite vs
          Classic) và phụ phí thanh toán trước khi hoàn tất đặt vé.
        </p>
      </div>
    </div>
  );
}
