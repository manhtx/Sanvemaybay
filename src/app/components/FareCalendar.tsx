import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { COPY } from "../copy";
import type { Deal } from "../data/deals";
import { buildFareCalendar, type FareDay } from "../domain/fareCalendar";
import { formatDay, formatMonth, formatPrice, formatPriceShort } from "../lib/format";
import { useLocale } from "../lib/useLocale";

const TIERS: Record<FareDay["tier"], string> = {
  cheapest: "bg-lime text-forest",
  cheap: "bg-lime-soft text-forest",
  normal: "bg-white text-ink",
  expensive: "bg-canvas text-muted",
  none: "text-muted/80",
};

interface FareCalendarProps {
  fares: Deal[];
  selected: string | null;
  onSelect: (date: string) => void;
}

export function FareCalendar({ fares, selected, onSelect }: FareCalendarProps) {
  const locale = useLocale();
  const copy = COPY[locale].route;
  const months = useMemo(() => buildFareCalendar(fares), [fares]);
  const initial = Math.max(0, months.findIndex(({ month, days }) => (selected ? selected.startsWith(month) : days.some((day) => day.fare))));
  const [picked, setPicked] = useState<number | null>(null);
  const index = Math.min(picked ?? initial, months.length - 1);
  const weekdays = Array.from({ length: 7 }, (_, day) =>
    new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-GB", { weekday: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day))),
  );

  const renderMonth = ({ month, offset, days }: (typeof months)[number], second: boolean) => (
    <div key={month} className={second ? "hidden md:block" : ""}>
      <h3 className="mb-3 text-center">{formatMonth(month, locale)}</h3>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted" aria-hidden="true">
        {weekdays.map((label, day) => <span key={day} className="py-1">{label}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: offset }, (_, blank) => <span key={blank} />)}
        {days.map(({ date, fare, tier }) =>
          fare ? (
            <button
              key={date}
              type="button"
              aria-pressed={selected === date}
              aria-label={`${formatDay(date, locale)}, ${formatPrice(fare.price)}${tier === "cheapest" ? `, ${copy.cheapest}` : ""}`}
              onClick={() => onSelect(date)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl border ${TIERS[tier]} ${
                selected === date ? "border-forest ring-2 ring-forest" : "border-line hover:border-forest"
              }`}
            >
              <span className="text-sm font-semibold tabular-nums">{Number(date.slice(8))}</span>
              <span className="text-[0.6875rem] font-medium tabular-nums">{formatPriceShort(fare.price, locale).replace(/\s?(tr|m)$/, "")}</span>
            </button>
          ) : (
            <span key={date} className={`flex min-h-14 items-center justify-center rounded-xl text-sm tabular-nums ${TIERS.none}`}>
              {Number(date.slice(8))}
            </span>
          ),
        )}
      </div>
    </div>
  );

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" aria-label={copy.prev} disabled={index === 0} onClick={() => setPicked(index - 1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white disabled:opacity-40">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-body">
          <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-lime" />{copy.cheapest}</li>
          <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-lime-soft ring-1 ring-line" />{copy.low}</li>
          <li className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-canvas ring-1 ring-line" />{copy.high}</li>
          <li>{locale === "vi" ? "Đơn vị: triệu ₫" : "In million ₫"}</li>
        </ul>
        <button type="button" aria-label={copy.next} disabled={index >= months.length - 1} onClick={() => setPicked(index + 1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-white disabled:opacity-40">
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="grid gap-8 md:grid-cols-2">{months.slice(index, index + 2).map((month, position) => renderMonth(month, position === 1))}</div>
    </div>
  );
}
