import { Bell } from "lucide-react";
import { COPY, fill } from "../copy";
import type { PriceVerdict } from "../domain/priceVerdict";
import { formatAge, formatPriceShort } from "../lib/format";
import { useLocale } from "../lib/useLocale";

interface PriceVerdictPanelProps {
  verdict: PriceVerdict;
  price: number | null;
  ageMinutes: number | null;
  onTrack: () => void;
}

export function PriceVerdictPanel({ verdict, price, ageMinutes, onTrack }: PriceVerdictPanelProps) {
  const locale = useLocale();
  const copy = COPY[locale].route;
  const { level, differencePercent, low, typical, high, days } = verdict;
  const p = Math.abs(differencePercent ?? 0);
  const why =
    level === "typical"
      ? fill(p === 0 ? copy.why.typicalSame : differencePercent! < 0 ? copy.why.typicalBelow : copy.why.typicalAbove, { p })
      : fill(copy.why[level], { p, d: days, age: formatAge(ageMinutes, locale) ?? "" });

  // Scale runs a little past the usual range so extreme prices stay visible.
  const from = low != null && high != null ? Math.min(low, price ?? low) * 0.94 : 0;
  const to = low != null && high != null ? Math.max(high, price ?? high) * 1.06 : 1;
  const at = (value: number) => `${((value - from) / (to - from)) * 100}%`;

  return (
    <section aria-labelledby="verdict-title" className="flex flex-col self-start rounded-[var(--radius-card)] bg-forest p-6 text-white sm:p-7">
      <h2 id="verdict-title" className="text-white" data-level={level}>
        {level === "good" ? <span className="mark text-forest">{copy.verdict.good}</span> : copy.verdict[level]}
      </h2>
      <p className="mt-3 text-white/90">{why}</p>
      <p className="mt-1 text-white/90">{copy.advice[level]}</p>

      {low != null && typical != null && high != null && price != null && (
        <div className="mt-6">
          <div className="relative h-2 rounded-full bg-white/25">
            <span className="absolute inset-y-0 rounded-full bg-white/50" style={{ left: at(low), right: `calc(100% - ${at(high)})` }} />
            <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-forest bg-lime" style={{ left: at(price) }} />
          </div>
          <dl className="mt-3 grid grid-cols-3 text-sm">
            {[
              [copy.low, low, "text-left"],
              [copy.typicalLabel, typical, "text-center"],
              [copy.high, high, "text-right"],
            ].map(([label, value, align]) => (
              <div key={String(label)} className={String(align)}>
                <dt className="text-white/75">{label}</dt>
                <dd className="font-semibold tabular-nums">{formatPriceShort(Number(value), locale)}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-white/75">{fill(copy.basis, { d: days })}</p>
        </div>
      )}

      <button type="button" className="btn btn-lime mt-6 w-full" onClick={onTrack}>
        <Bell className="h-4 w-4" aria-hidden="true" />
        {copy.track}
      </button>
    </section>
  );
}
