import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Bell } from "lucide-react";
import { DestinationPhoto } from "../components/DestinationPhoto";
import { LoadFailed, StaleNotice } from "../components/FeedNotice";
import { WatchDialog, type WatchRequest } from "../components/WatchDialog";
import { COPY } from "../copy";
import { cityName } from "../data/airports";
import type { TetDirection } from "../domain/tet2027";
import { buildTetRows, TET_PERIODS, type TetPeriod } from "../domain/tetFares";
import { formatPrice, formatTrip } from "../lib/format";
import { routePath } from "../lib/routes";
import { useFares } from "../lib/useFares";
import { useLocale } from "../lib/useLocale";

const PERIODS: TetPeriod[] = ["before", "peak", "after"];

export function Tet2027Page() {
  const locale = useLocale();
  const { tet: copy } = COPY[locale];
  const { fares, ageMinutes, failed, loading, reload } = useFares({ region: "domestic" });
  const [direction, setDirection] = useState<TetDirection>("outbound_home");
  const [watch, setWatch] = useState<WatchRequest | null>(null);
  const rows = useMemo(() => buildTetRows(fares, direction), [fares, direction]);

  return (
    <main className="mx-auto max-w-[1320px] px-4 pt-4 sm:px-8 sm:pt-6">
      <section className="relative isolate overflow-hidden rounded-[var(--radius-card)] bg-forest">
        <DestinationPhoto code="HAN" eager sizes="(min-width: 1320px) 1256px, 100vw" className="absolute inset-0 -z-20 h-full w-full" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-black/80 via-black/55 to-black/15" />
        <div className="max-w-2xl px-5 py-12 sm:px-9 sm:py-16">
          <p className="font-semibold text-lime">{copy.eyebrow}</p>
          <h1 className="mt-2 text-white">
            {copy.title} <em>{copy.titleMark}</em>
          </h1>
          <p className="mt-4 text-lg text-white/90">{copy.lead}</p>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
        {(["outbound_home", "return_work"] as const).map((key) => (
          <button key={key} type="button" className="chip" aria-pressed={direction === key} onClick={() => setDirection(key)}>
            {key === "outbound_home" ? copy.home : copy.back}
          </button>
        ))}
        <p className="text-sm text-muted">{direction === "outbound_home" ? copy.homeHint : copy.backHint}. {copy.luggage}.</p>
      </div>
      <StaleNotice ageMinutes={ageMinutes} className="mt-5" />

      {failed && fares.length === 0 ? (
        <div className="mt-6"><LoadFailed onRetry={reload} /></div>
      ) : (
        <ul className="mt-6 grid gap-3" aria-busy={loading}>
          {rows.map(({ route, fares: periods }) => {
            const totals = PERIODS.flatMap((period) => (periods[period] ? [periods[period].total] : []));
            const lowest = totals.length > 1 ? Math.min(...totals) : null;
            const name = `${cityName(route.origin, locale)} – ${cityName(route.destination, locale)}`;
            return (
              <li key={route.pair} className="card grid gap-4 p-4 lg:grid-cols-[1.1fr_2.2fr_auto] lg:items-center lg:p-5">
                <div>
                  <h2 className="!text-xl">{name}</h2>
                  <Link to={routePath(route.origin, route.destination)} className="inline-flex min-h-11 items-center text-sm font-medium text-forest underline underline-offset-4">{copy.seeRoute}</Link>
                </div>
                <dl className="grid grid-cols-3 gap-2">
                  {PERIODS.map((period) => {
                    const cell = periods[period];
                    const [from, to] = TET_PERIODS[direction][period];
                    return (
                      <div key={period} className={`rounded-xl px-2 py-3 text-center sm:px-3 ${cell && cell.total === lowest ? "bg-lime text-forest" : "bg-canvas"}`}>
                        <dt className="text-xs">
                          <span className="block font-semibold">{copy.periods[period]}</span>
                          {formatTrip(from, to, locale)}
                        </dt>
                        <dd className="mt-1 text-sm font-bold tabular-nums sm:text-base">
                          {loading ? "…" : cell ? (
                            <Link to={`${routePath(route.origin, route.destination)}?day=${cell.fare.departDate.slice(0, 10)}`} className="hover:underline">{formatPrice(cell.total)}</Link>
                          ) : (
                            <span className="font-normal text-muted">{copy.none}</span>
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                <button type="button" className="btn btn-quiet" aria-label={`${copy.track}: ${name}`} onClick={() => setWatch({ from: route.origin, to: route.destination, day: TET_PERIODS[direction].peak[0] })}>
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {copy.track}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {watch && <WatchDialog request={watch} onClose={() => setWatch(null)} />}
    </main>
  );
}
