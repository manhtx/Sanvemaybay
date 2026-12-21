import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeftRight, ExternalLink, Luggage } from "lucide-react";
import { DestinationPhoto } from "../components/DestinationPhoto";
import { FareCalendar } from "../components/FareCalendar";
import { LoadFailed, StaleNotice } from "../components/FeedNotice";
import { useTrackedRoutes } from "../components/Filters";
import { PriceLineChart } from "../components/PriceLineChart";
import { PriceVerdictPanel } from "../components/PriceVerdictPanel";
import { SaveButton } from "../components/SaveButton";
import { WatchDialog, type WatchRequest } from "../components/WatchDialog";
import { COPY, fill } from "../copy";
import { cityName, countryName } from "../data/airports";
import { getPriceHistory } from "../data/api";
import type { Deal, PricePoint } from "../data/deals";
import { checkedBagFee } from "../domain/checkedBag";
import { judgePrice, mergeDailyLowest } from "../domain/priceVerdict";
import { parseRoutePairSlug } from "../domain/routeCalendar";
import { evaluateVisaRequirements } from "../domain/visaRequirements";
import { trackProductEvent } from "../lib/analytics";
import { buildGoogleFlightsUrl, getEffectiveDealBookingUrl, isPartnerAffiliateDeal } from "../lib/bookingUrls";
import { durationMinutes, formatAge, formatDay, formatDuration, formatPrice, formatPriceShort, formatTrip, nightsBetween, useApproxPrice } from "../lib/format";
import { routePath } from "../lib/routes";
import { useFares } from "../lib/useFares";
import { useLocale } from "../lib/useLocale";

const MAX_FLIGHTS = 8;

function FlightRow({ fare, withBag }: { fare: Deal; withBag: boolean }) {
  const locale = useLocale();
  const { route: copy, common } = COPY[locale];
  const approx = useApproxPrice();
  const bag = withBag ? checkedBagFee(fare) : 0;
  const total = fare.price + (bag ?? 0);
  const nights = nightsBetween(fare.departDate, fare.returnDate);
  const age = formatAge(fare.freshnessMinutes, locale);
  const url = getEffectiveDealBookingUrl(fare, buildGoogleFlightsUrl(fare));

  return (
    <li className="card grid gap-4 p-4 sm:grid-cols-[1.2fr_1fr_auto] sm:items-center sm:p-5">
      <div>
        <p className="font-semibold">{fare.airline}</p>
        <p className="text-sm text-muted">
          {fare.stops === 0 ? common.direct : `${fare.stops} ${common.stop}`}, {formatDuration(fare.duration, locale)}
        </p>
        <p className="text-sm text-muted">
          {formatTrip(fare.departDate, fare.returnDate, locale)}
          {nights && `, ${nights} ${common.nights}`}
        </p>
      </div>
      <div className="sm:text-right">
        <p className="text-xl font-bold tabular-nums">{formatPrice(total)}</p>
        {approx(total) && <p className="text-sm text-muted">≈ {approx(total)}</p>}
        <p className="text-sm text-muted">
          {withBag && bag === 0 && `${copy.bagIncluded}. `}
          {withBag && bag != null && bag > 0 && `${fill(copy.bagAdded, { fee: formatPriceShort(bag, locale) })}. `}
          {withBag && bag == null && (locale === "vi" ? "Chưa rõ phí hành lý. " : "Bag fee unknown. ")}
          {age && `${common.updated} ${age}`}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="btn btn-primary flex-1"
          onClick={() => void trackProductEvent({ eventType: "verify_click", entityId: fare.id, metadata: { route: `${fare.fromCode}-${fare.toCode}`, provider: fare.source ?? null } })}
        >
          {copy.view}
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
        <SaveButton fare={fare} className="border border-line" />
      </div>
      {isPartnerAffiliateDeal(fare) && <p className="text-xs text-muted sm:col-span-3">{copy.partner}</p>}
    </li>
  );
}

export function RoutePage() {
  const { routePair } = useParams();
  const pair = parseRoutePairSlug(routePair);
  if (!pair) return <Navigate to="/explore" replace />;
  return <RouteView key={`${pair.origin}-${pair.destination}`} from={pair.origin} to={pair.destination} />;
}

function RouteView({ from, to }: { from: string; to: string }) {
  const locale = useLocale();
  const { route: copy, common } = COPY[locale];
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { fares, failed, loading, reload } = useFares({ origin: from, destination: to });
  const routes = useTrackedRoutes();
  const [history, setHistory] = useState<PricePoint[] | null>(null);
  const [withBag, setWithBag] = useState(false);
  const [watch, setWatch] = useState<WatchRequest | null>(null);

  useEffect(() => {
    let active = true;
    void getPriceHistory(from, to).then((points) => active && setHistory(points));
    void trackProductEvent({ eventType: "detail_view", metadata: { route: `${from}-${to}` } });
    return () => {
      active = false;
    };
  }, [from, to]);

  const upcoming = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return fares.filter((fare) => fare.departDate.slice(0, 10) >= today).sort((a, b) => a.price - b.price);
  }, [fares]);
  const best = upcoming[0] ?? null;
  const newestAge = upcoming.reduce<number | null>(
    (age, fare) => (fare.freshnessMinutes == null ? age : Math.min(age ?? Number.POSITIVE_INFINITY, fare.freshnessMinutes)),
    null,
  );
  // The chart shows every day with a scan, including today. The verdict compares with
  // earlier days only, so today's fare is never judged against itself.
  const chart = useMemo(() => mergeDailyLowest(history ?? [], upcoming), [history, upcoming]);
  const todayIso = new Date().toISOString().slice(0, 10);
  // One timeline: past scan days, then the lowest current fare for each upcoming departure date.
  const shown = useMemo(() => {
    const horizon = new Date(Date.now() + 183 * 86_400_000).toISOString().slice(0, 10);
    const past = chart.filter((point) => point.date <= todayIso).slice(-90);
    const lowest = new Map<string, number>();
    for (const fare of upcoming) {
      if (!fare.departDate || fare.departDate <= todayIso || fare.departDate > horizon || !(fare.price > 0)) continue;
      lowest.set(fare.departDate, Math.min(fare.price, lowest.get(fare.departDate) ?? Number.POSITIVE_INFINITY));
    }
    const future = [...lowest].map(([date, price]) => ({ date, price })).sort((x, y) => x.date.localeCompare(y.date));
    return [...past, ...future];
  }, [chart, upcoming, todayIso]);
  const earlier = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return chart.filter((point) => point.date < today);
  }, [chart]);
  const verdict = useMemo(
    () => judgePrice({ price: best?.price ?? null, ageMinutes: best?.freshnessMinutes ?? null, history: earlier }),
    [best, earlier],
  );

  const requested = params.get("day");
  const day = requested && upcoming.some((fare) => fare.departDate.startsWith(requested)) ? requested : (best?.departDate.slice(0, 10) ?? null);
  const flights = useMemo(
    () =>
      upcoming
        .filter((fare) => day && fare.departDate.startsWith(day))
        .map((fare) => ({ fare, total: fare.price + (withBag ? (checkedBagFee(fare) ?? 0) : 0) }))
        .sort((a, b) => a.total - b.total || durationMinutes(a.fare.duration) - durationMinutes(b.fare.duration))
        .slice(0, MAX_FLIGHTS),
    [upcoming, day, withBag],
  );

  const name = (code: string) => cityName(code, locale, code === to ? best?.to : best?.from);
  const visa = evaluateVisaRequirements({ destinationCode: to, country: best?.country });
  const origins = [...new Set([from, ...routes.map((route) => route.originCode)])];
  const targets = [...new Set([to, ...routes.filter((route) => route.originCode === from).map((route) => route.destinationCode)])];
  const openWatch = () => setWatch({ from, to, day: day ?? undefined });
  const age = formatAge(best?.freshnessMinutes, locale);

  return (
    <main className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-8 sm:pt-8">
      <section className="relative isolate overflow-hidden rounded-[var(--radius-card)] bg-forest">
        <DestinationPhoto code={to} eager sizes="(min-width: 1320px) 1256px, 100vw" className="absolute inset-0 -z-20 h-full w-full" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-black/75 via-black/45 to-black/10" />
        <div className="px-5 pb-6 pt-24 sm:px-9 sm:pb-9 sm:pt-32">
          <h1 className="text-white">{fill(copy.title, { city: name(to) })}</h1>
          <p className="mt-2 text-white/90">
            {name(from)} ({from}) – {name(to)} ({to})
          </p>
        </div>
      </section>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-40 flex-1 sm:flex-none">
          <label htmlFor="route-from" className="mb-1.5 block">{common.from}</label>
          <select
            id="route-from"
            className="field"
            value={from}
            onChange={(event) => {
              const next = event.target.value;
              const keeps = routes.some((route) => route.originCode === next && route.destinationCode === to);
              navigate(routePath(next, keeps ? to : (routes.find((route) => route.originCode === next)?.destinationCode ?? to)));
            }}
          >
            {origins.map((code) => <option key={code} value={code}>{cityName(code, locale)} ({code})</option>)}
          </select>
        </div>
        {routes.some((route) => route.originCode === to && route.destinationCode === from) && (
          <Link to={routePath(to, from)} aria-label={copy.swap} className="flex h-[46px] w-[46px] items-center justify-center rounded-full border border-line bg-white text-forest hover:border-forest">
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
        <div className="min-w-40 flex-1 sm:flex-none">
          <label htmlFor="route-to" className="mb-1.5 block">{common.to}</label>
          <select id="route-to" className="field" value={to} onChange={(event) => navigate(routePath(from, event.target.value))}>
            {targets.map((code) => <option key={code} value={code}>{cityName(code, locale)} ({code})</option>)}
          </select>
        </div>
      </div>

      {failed && upcoming.length === 0 ? (
        <div className="mt-8"><LoadFailed onRetry={reload} /></div>
      ) : (
        <>
          <StaleNotice ageMinutes={newestAge} className="mt-5" />
          <div className="mt-6 grid gap-6 lg:grid-cols-[1.55fr_1fr]" aria-busy={loading || history === null}>
            <section className="card p-5 sm:p-7">
              {loading ? (
                <div role="status" aria-label={common.loading} className="h-64 animate-pulse rounded-xl bg-canvas" />
              ) : best ? (
                <>
                  <p className="text-muted">{copy.lowest}</p>
                  <p className="mt-1 font-display text-[clamp(2.3rem,5vw,3.4rem)] font-medium leading-tight tabular-nums text-forest" data-testid="lowest-fare">{formatPrice(best.price)}</p>
                  <p className="text-muted">
                    {best.returnDate ? common.return : common.oneWay}, {formatTrip(best.departDate, best.returnDate, locale)}
                    {age && `. ${common.updated} ${age}`}
                  </p>
                  <h2 className="mb-1 mt-8">{copy.history}</h2>
                  <p className="mb-4 text-sm text-muted">{copy.historyHint}</p>
                  {shown.length > 1 ? (
                    <>
                      <p className="mb-2 text-sm text-muted">{copy.futureLegend}</p>
                      {!shown.some((point) => point.date <= todayIso) && (
                        <p className="mb-2 text-sm text-muted">{locale === "vi" ? "Tuyến này chưa có lịch sử giá đã qua; lịch sử sẽ dần đầy đủ theo các lượt quét." : "No past prices for this route yet; history builds up with each scan."}</p>
                      )}
                      <PriceLineChart data={shown} futureFrom={todayIso} referencePrice={verdict.typical ?? 0} referenceLabel={copy.typicalLabel} formatPrice={(value) => formatPriceShort(value, locale)} height={210} />
                    </>
                  ) : (
                    history && <p className="text-body">{copy.noHistory}</p>
                  )}
                </>
              ) : (
                <div className="py-6">
                  <h2>{copy.noFare}</h2>
                  <p className="mt-2 text-body">{copy.noFareBody}</p>
                </div>
              )}
            </section>
            {loading || history === null ? (
              <div className="min-h-64 animate-pulse rounded-[var(--radius-card)] bg-line" />
            ) : (
              <PriceVerdictPanel verdict={verdict} price={best?.price ?? null} ageMinutes={best?.freshnessMinutes ?? null} onTrack={openWatch} />
            )}
          </div>

          {best && (
            <>
              <div className="card mt-14 p-5 sm:p-7">
              <section>
                <h2>{copy.calendar}</h2>
                <p className="mb-5 mt-1 text-muted">{copy.calendarHint}</p>
                <FareCalendar
                  fares={upcoming}
                  selected={day}
                  onSelect={(date) => {
                    setParams({ day: date }, { replace: true, preventScrollReset: true });
                    document.getElementById("flights")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  }}
                />
              </section>

              <section id="flights" className="mt-10 scroll-mt-24 border-t border-line pt-10">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 aria-live="polite">{day ? fill(copy.flights, { day: formatDay(day, locale) }) : copy.pick}</h2>
                  <button type="button" className="chip" aria-pressed={withBag} onClick={() => setWithBag(!withBag)}>
                    <Luggage className="h-4 w-4" aria-hidden="true" />
                    {copy.bag}
                  </button>
                </div>
                {withBag && <p className="-mt-2 mb-4 text-sm text-muted">{copy.bagNote}</p>}
                <ul className="grid gap-3">
                  {flights.map(({ fare }) => <FlightRow key={fare.id} fare={fare} withBag={withBag} />)}
                </ul>
              </section>
            </div>
            </>
          )}

          <section className="mt-14">
            <h2>{copy.good}</h2>
            <dl className="mt-4 grid gap-6 md:grid-cols-2">
              <div>
                <dt className="font-semibold">{countryName(to, locale, best?.country)}</dt>
                <dd className="mt-1 text-body">
                  {locale === "vi" ? `${visa.entryStatusLabelVi}. ${visa.summaryVi}` : copy.visaNote}
                  {locale === "vi" && visa.entryStatus !== "DOMESTIC" && <span className="mt-1 block text-sm text-muted">{copy.visaNote}</span>}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">{common.stop.charAt(0).toUpperCase() + common.stop.slice(1)}</dt>
                <dd className="mt-1 text-body">{copy.transfer}</dd>
              </div>
            </dl>
          </section>
        </>
      )}
      {watch && <WatchDialog request={watch} onClose={() => setWatch(null)} />}
    </main>
  );
}
