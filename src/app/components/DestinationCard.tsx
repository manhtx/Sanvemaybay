import { Link } from "react-router";
import { ArrowDown, ArrowUp } from "lucide-react";
import { COPY } from "../copy";
import { cityName, countryName } from "../data/airports";
import type { Deal } from "../data/deals";
import { provenChange } from "../domain/fareFilters";
import { FRESH_FARE_MINUTES } from "../domain/priceVerdict";
import { formatAge, formatPrice, formatTrip, useApproxPrice } from "../lib/format";
import { farePath } from "../lib/routes";
import { useLocale } from "../lib/useLocale";
import { DestinationPhoto } from "./DestinationPhoto";
import { SaveButton } from "./SaveButton";

interface DestinationCardProps {
  fare: Deal;
  /** tall = home page, wide = list beside the map */
  shape?: "tall" | "wide";
  eager?: boolean;
  active?: boolean;
  onHover?: (code: string | null) => void;
}

export function DestinationCard({ fare, shape = "wide", eager, active = false, onHover }: DestinationCardProps) {
  const locale = useLocale();
  const copy = COPY[locale].common;
  const approx = useApproxPrice()(fare.price);
  const change = provenChange(fare);
  const saving = change != null && change < 0;
  const old = (fare.freshnessMinutes ?? Number.POSITIVE_INFINITY) > FRESH_FARE_MINUTES;
  const age = formatAge(fare.freshnessMinutes, locale);

  return (
    <article
      onPointerEnter={() => onHover?.(fare.toCode)}
      onPointerLeave={() => onHover?.(null)}
      className={`group relative isolate overflow-hidden rounded-[var(--radius-card)] bg-forest text-white ${
        shape === "tall" ? "aspect-[4/5] sm:aspect-[5/6] lg:aspect-auto lg:h-[min(36vw,476px)]" : "aspect-[16/10] sm:aspect-[2/1]"
      } ${active ? "outline-3 outline-offset-2 outline-lime" : ""}`}
    >
      <DestinationPhoto
        code={fare.toCode}
        eager={eager}
        sizes={shape === "tall" ? "(min-width: 1024px) 30vw, 100vw" : "(min-width: 1024px) 460px, 100vw"}
        className="absolute inset-0 -z-20 h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-black/80 via-black/25 to-transparent" />
      <SaveButton fare={fare} className="absolute right-3 top-3 z-10" />
      <Link to={farePath(fare)} className="absolute inset-0 flex flex-col justify-end p-4 focus-visible:-outline-offset-4 focus-visible:outline-lime sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <h3 className="font-display text-3xl font-medium leading-tight text-white">{cityName(fare.toCode, locale, fare.to)}</h3>
            <p className="text-sm text-white/90">
              {countryName(fare.toCode, locale, fare.country)}, {fare.stops === 0 ? copy.direct.toLowerCase() : `${fare.stops} ${copy.stop}`}
            </p>
            <p className="text-sm text-white/90">{formatTrip(fare.departDate, fare.returnDate, locale)}</p>
          </div>
          <div className="shrink-0">
            <p className={`w-fit rounded-xl px-3 py-1.5 text-lg font-bold tabular-nums ${saving ? "bg-lime text-forest" : "bg-white text-ink"}`}>
              {formatPrice(fare.price)}
            </p>
            {approx && <p className="mt-1 text-xs text-white/90">≈ {approx}</p>}
          </div>
        </div>
        <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-white/85">
          {saving && (
            <span className="inline-flex items-center gap-1 font-semibold text-lime">
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              {-change}% {copy.below}
            </span>
          )}
          {change != null && change > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold">
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              {change}% {copy.above}
            </span>
          )}
          {age && <span>{old ? `${copy.old}, ${age}` : `${copy.updated} ${age}`}</span>}
        </p>
      </Link>
    </article>
  );
}
