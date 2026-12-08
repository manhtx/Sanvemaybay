import { useState, useEffect } from "react";
import { X, Bell, Check, ChevronDown, ChevronUp, Mail, Send, ShieldCheck } from "lucide-react";
import { formatVND } from "../data/deals";
import { createWatch } from "../data/watchApi";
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
}

const WATCH_AIRPORTS = [
  { code: "HAN", name: "Hà Nội" },
  { code: "SGN", name: "TP. Hồ Chí Minh" },
  { code: "DAD", name: "Đà Nẵng" },
  { code: "PQC", name: "Phú Quốc" },
  { code: "CXR", name: "Nha Trang" },
  { code: "HUI", name: "Huế" },
  { code: "HPH", name: "Hải Phòng" },
  { code: "BKK", name: "Bangkok" },
  { code: "SIN", name: "Singapore" },
  { code: "ICN", name: "Seoul" },
  { code: "TPE", name: "Đài Bắc" },
  { code: "KUL", name: "Kuala Lumpur" },
  { code: "NRT", name: "Tokyo" },
  { code: "HKG", name: "Hồng Kông" },
];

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
}: WatchModalProps) {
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
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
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

  const originMeta = WATCH_AIRPORTS.find((a) => a.code === originCode);
  const destMeta = WATCH_AIRPORTS.find((a) => a.code === destinationCode);
  const effectiveOriginName = opportunity?.originName || originMeta?.name || originCode;
  const effectiveDestName = opportunity?.destinationName || destMeta?.name || destinationCode;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !email.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    if (originCode === destinationCode) {
      setError("Điểm đi và điểm đến không được trùng nhau.");
      return;
    }
    if (!(targetPrice >= 100_000)) {
      setError("Vui lòng nhập mức giá mục tiêu hợp lệ (≥ 100.000₫).");
      return;
    }
    if (channel === "telegram" && !/^-?\d{5,20}$/.test(telegramId.trim())) {
      setError("Telegram Chat ID phải là dãy chữ số hợp lệ (5–20 chữ số).");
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
        setError(res.error || "Không thể tạo theo dõi lúc này. Vui lòng thử lại.");
      }
    } catch (err: any) {
      setError(err?.message || "Đã xảy ra lỗi khi tạo theo dõi.");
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
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        {isSuccess ? (
          <div className="text-center py-8 space-y-3" data-testid="watch-modal-success">
            <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Check className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-stone-900">Đã lưu cảnh báo giá</h3>
            <p className="text-sm text-stone-600">
              Farely sẽ báo tới <strong className="text-stone-900">{email}</strong>
              {channel === "telegram" ? ` & Telegram (${telegramId})` : ""} ngay khi tuyến{" "}
              <strong>{originCode} → {destinationCode}</strong> có giá ≤{" "}
              <strong>{formatVND(targetPrice)}</strong>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex items-center gap-2 text-[#0068b8] text-xs font-semibold uppercase tracking-wider mb-1">
                <Bell className="w-4 h-4" />
                <span>Cảnh báo đơn giản: Giá dưới ngưỡng bạn đặt</span>
              </div>
              <h2 id="watch-modal-title" className="text-xl font-bold text-stone-900">
                {effectiveOriginName} ({originCode}) → {effectiveDestName} ({destinationCode})
              </h2>
              {opportunity?.departDate && (
                <p className="text-xs text-stone-500 mt-1">
                  Khung ngày: {opportunity.departDate}{" "}
                  {opportunity.returnDate ? `— ${opportunity.returnDate}` : "(Một chiều)"}
                </p>
              )}
            </div>

            {/* Editable route selector when not pinned to a specific opportunity */}
            {!opportunity && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="watch-origin-select" className="block text-xs font-medium text-stone-600 mb-1">
                    Điểm đi
                  </label>
                  <select
                    id="watch-origin-select"
                    value={originCode}
                    onChange={(e) => setOriginCode(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-900"
                  >
                    {WATCH_AIRPORTS.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="watch-dest-select" className="block text-xs font-medium text-stone-600 mb-1">
                    Điểm đến
                  </label>
                  <select
                    id="watch-dest-select"
                    value={destinationCode}
                    onChange={(e) => setDestinationCode(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-900"
                  >
                    {WATCH_AIRPORTS.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} — {a.name}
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
                  Báo cho tôi khi giá dưới (₫):
                </label>
                <span className="text-xs text-stone-500">
                  Gần nhất: {formatVND(effectiveCurrentPrice)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="watch-target-number"
                  aria-label="Giá dưới (₫)"
                  type="number"
                  min={100000}
                  max={200000000}
                  step={50000}
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base font-bold text-stone-900 tabular-nums focus:border-[#0068b8] focus:outline-none"
                />
              </div>

              {/* Quick preset chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { label: "Giảm 5%", factor: 0.95 },
                  { label: "Giảm 10%", factor: 0.9 },
                  { label: "Giảm 15%", factor: 0.85 },
                ].map((preset) => {
                  const val = Math.round((effectiveCurrentPrice * preset.factor) / 10_000) * 10_000;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setTargetPrice(val)}
                      className="px-2.5 py-1 rounded-full bg-white border border-stone-300 hover:border-[#0068b8] text-[11px] font-semibold text-stone-700 cursor-pointer"
                    >
                      {preset.label} ({formatVND(val)})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Channel selection: Email or Email + Telegram */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="watch-email" className="block text-xs font-medium text-stone-700">
                  Nhận thông báo qua
                </label>
                <div className="inline-flex rounded-lg border border-stone-300 p-0.5 bg-stone-50 text-xs">
                  <button
                    type="button"
                    onClick={() => setChannel("email")}
                    className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                      channel === "email" ? "bg-white text-[#0068b8] shadow-xs" : "text-stone-600"
                    }`}
                  >
                    Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setChannel("telegram")}
                    className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                      channel === "telegram" ? "bg-white text-[#0068b8] shadow-xs" : "text-stone-600"
                    }`}
                  >
                    Email + Telegram
                  </button>
                </div>
              </div>

              <div className="relative">
                <Mail className="absolute left-3 top-3 w-4 h-4 text-stone-400" />
                <input
                  id="watch-email"
                  type="email"
                  required
                  placeholder="traveler@example.com"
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
                    aria-label="Telegram Chat ID"
                    type="text"
                    required
                    placeholder="Telegram Chat ID (ví dụ: 123456789)"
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
                <span>Tùy chọn nâng cao (tần suất, điểm dừng)</span>
                {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showAdvanced && (
                <div className="mt-3 p-3.5 rounded-xl border border-stone-200 bg-stone-50 space-y-3">
                  <div className="space-y-1">
                    <span className="block text-xs text-stone-600 font-medium">Tần suất gửi tin</span>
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
                        Khi có lượt quét khớp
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
                        Tổng hợp 1 lần/ngày
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="watch-max-stops" className="block text-xs text-stone-600 font-medium">
                      Số điểm dừng tối đa
                    </label>
                    <select
                      id="watch-max-stops"
                      value={maxStops ?? ""}
                      onChange={(e) => setMaxStops(e.target.value === "" ? undefined : Number(e.target.value))}
                      className="w-full py-2 px-3 rounded-lg border border-stone-300 bg-white text-xs text-stone-900"
                    >
                      <option value="">Bất kỳ số điểm dừng</option>
                      <option value="0">Bay thẳng (0 điểm dừng)</option>
                      <option value="1">Tối đa 1 điểm dừng</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-lg" role="alert">
                {error}
              </p>
            )}

            <div className="pt-2 flex items-center justify-between gap-3 border-t border-stone-100">
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                <ShieldCheck className="w-3.5 h-3.5 text-stone-400" />
                <span>Không spam · Hủy đăng ký 1 chạm</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-primary-hover)] disabled:opacity-50 text-xs font-bold text-white transition shadow-xs cursor-pointer"
              >
                {submitting ? "Đang lưu..." : "Bắt đầu theo dõi"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
