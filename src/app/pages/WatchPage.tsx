import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Bell, Pause, Play, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { DestinationPhoto } from "../components/DestinationPhoto";
import { WatchDialog, type WatchRequest } from "../components/WatchDialog";
import { COPY, fill } from "../copy";
import { cityName } from "../data/airports";
import { getPriceHistory } from "../data/api";
import type { Deal, PricePoint } from "../data/deals";
import { deleteWatch, getWatches, pauseWatch, resumeWatch } from "../data/watchApi";
import { bestFareFor, isReached } from "../domain/watchNews";
import type { WatchIntent, WatchStatus } from "../domain/watch";
import { FRESH_FARE_MINUTES } from "../domain/priceVerdict";
import { getBookmarkedDealIds, getLocalSavedRecord, mutateBookmarkOptimistic, syncSavedWithRemote, type SavedOpportunityRecord } from "../lib/bookmarks";
import { formatAge, formatPrice, formatTrip } from "../lib/format";
import { getUserPreferences } from "../lib/preferences";
import { routePath } from "../lib/routes";
import { useFares } from "../lib/useFares";
import { useLocale } from "../lib/useLocale";
import { useSession } from "../lib/useSession";

const STATUS_STYLE: Record<WatchStatus, string> = {
  matched: "bg-lime text-forest",
  monitoring: "bg-lime-soft text-forest",
  degraded: "bg-sand text-ink",
  needs_attention: "bg-sand text-ink",
  sync_failed: "bg-[#fbeae8] text-danger",
  paused: "bg-canvas text-muted",
  expired: "bg-canvas text-muted",
};

function Sparkline({ points }: { points: PricePoint[] }) {
  if (points.length < 2) return null;
  const prices = points.map((point) => point.price);
  const low = Math.min(...prices);
  const range = Math.max(...prices) - low || 1;
  const at = (price: number, index: number) => `${((index / (points.length - 1)) * 96 + 2).toFixed(1)},${(30 - ((price - low) / range) * 26).toFixed(1)}`;
  const line = prices.map(at).join(" ");
  return (
    <svg viewBox="0 0 100 34" className="h-9 w-28" aria-hidden="true">
      <polyline points={line} fill="none" stroke="#083c34" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx={line.split(" ").at(-1)!.split(",")[0]} cy={line.split(" ").at(-1)!.split(",")[1]} r="2.6" fill="#d0f864" stroke="#083c34" strokeWidth="1.2" />
    </svg>
  );
}

function WatchItem({ watch, fare, canPause, onChanged }: { watch: WatchIntent; fare: Deal | null; canPause: boolean; onChanged: () => void }) {
  const locale = useLocale();
  const copy = COPY[locale].watch;
  const [history, setHistory] = useState<PricePoint[]>([]);
  const [busy, setBusy] = useState(false);
  const fresh = fare != null && (fare.freshnessMinutes ?? Number.POSITIVE_INFINITY) <= FRESH_FARE_MINUTES;
  const reached = isReached(watch, fare);
  const status: WatchStatus = reached ? "matched" : watch.status === "matched" ? "monitoring" : watch.status;
  const route = `${cityName(watch.originCode, locale, watch.originName)} – ${cityName(watch.destinationCode, locale, watch.destinationName)}`;

  useEffect(() => {
    let active = true;
    void getPriceHistory(watch.originCode, watch.destinationCode).then((points) => active && setHistory(points.slice(-30)));
    return () => {
      active = false;
    };
  }, [watch.originCode, watch.destinationCode]);

  const act = async (action: (id: string) => Promise<boolean>) => {
    setBusy(true);
    if (!(await action(watch.id))) toast.error(copy.actionFailed);
    setBusy(false);
    onChanged();
  };

  return (
    <li className="card grid grid-cols-[88px_1fr] gap-x-4 gap-y-3 overflow-hidden p-3 sm:p-4 lg:grid-cols-[120px_1.4fr_1fr_1fr_auto_auto] lg:items-center">
      <DestinationPhoto code={watch.destinationCode} sizes="120px" className="row-span-2 h-24 w-full rounded-xl lg:row-span-1 lg:h-20" />
      <div className="min-w-0">
        <Link to={routePath(watch.originCode, watch.destinationCode)} className="font-semibold hover:underline">{route}</Link>
        {watch.dateFrom && <p className="text-sm text-muted">{formatTrip(watch.dateFrom, watch.dateTo ?? undefined, locale)}</p>}
        <span className={`mt-1.5 inline-block rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[status]}`}>{copy.statuses[status]}</span>
      </div>
      <dl className="col-start-2 grid grid-cols-2 gap-3 lg:col-span-2 lg:col-start-auto">
        <div>
          <dt className="text-xs text-muted">{copy.now}</dt>
          <dd className="font-bold tabular-nums">{fare ? formatPrice(fare.price) : <span className="font-normal text-muted">{copy.noData}</span>}</dd>
          {fare && !fresh && <dd className="text-xs text-muted">{COPY[locale].common.old}, {formatAge(fare.freshnessMinutes, locale)}</dd>}
        </div>
        <div>
          <dt className="text-xs text-muted">{copy.target}</dt>
          <dd className="tabular-nums">{watch.targetPrice ? formatPrice(watch.targetPrice) : "–"}</dd>
        </div>
      </dl>
      <div className="hidden lg:block"><Sparkline points={history} /></div>
      <div className="col-span-2 flex justify-end gap-1 lg:col-span-1">
        {canPause && status !== "expired" && status !== "sync_failed" && (
          <button type="button" disabled={busy} aria-label={`${status === "paused" ? copy.resume : copy.pause}: ${route}`} title={status === "paused" ? copy.resume : copy.pause} onClick={() => void act(status === "paused" ? resumeWatch : pauseWatch)} className="flex h-11 w-11 items-center justify-center rounded-full text-forest hover:bg-canvas">
            {status === "paused" ? <Play className="h-5 w-5" aria-hidden="true" /> : <Pause className="h-5 w-5" aria-hidden="true" />}
          </button>
        )}
        <button type="button" disabled={busy} aria-label={`${copy.remove}: ${route}`} title={copy.remove} onClick={() => window.confirm(copy.removeConfirm) && void act(deleteWatch)} className="flex h-11 w-11 items-center justify-center rounded-full text-forest hover:bg-canvas">
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

function SavedList({ fares }: { fares: Deal[] }) {
  const locale = useLocale();
  const { watch: copy, common } = COPY[locale];
  const [saved, setSaved] = useState<SavedOpportunityRecord[]>(() =>
    getBookmarkedDealIds().map((id) => getLocalSavedRecord(id, window.localStorage) ?? { opportunityId: id, snapshotData: null, savedAt: "" }),
  );
  useEffect(() => {
    let active = true;
    void syncSavedWithRemote().then((result) => active && result.authenticated && setSaved(result.entries));
    return () => {
      active = false;
    };
  }, []);

  const visible = saved.filter((record) => record.snapshotData?.fromCode && record.snapshotData?.toCode);
  if (visible.length === 0) {
    return (
      <div className="card flex flex-col items-start gap-3 p-6 sm:p-8">
        <h2>{copy.savedEmptyTitle}</h2>
        <p className="text-body">{copy.savedEmptyBody}</p>
        <Link to="/explore" className="btn btn-primary">{COPY[locale].nav.explore}</Link>
      </div>
    );
  }
  return (
    <ul className="grid gap-3">
      {visible.map((record) => {
        const trip = record.snapshotData!;
        const now = fares
          .filter((fare) => fare.fromCode === trip.fromCode && fare.toCode === trip.toCode && fare.departDate.slice(0, 10) === String(trip.departDate).slice(0, 10))
          .sort((a, b) => a.price - b.price)[0];
        return (
          <li key={record.opportunityId} className="card grid grid-cols-[88px_1fr_auto] items-center gap-4 p-3 sm:grid-cols-[120px_1.3fr_1fr_1fr_auto] sm:p-4">
            <DestinationPhoto code={trip.toCode} sizes="120px" className="h-20 w-full rounded-xl" />
            <div className="min-w-0">
              <Link to={`${routePath(trip.fromCode, trip.toCode)}?day=${String(trip.departDate).slice(0, 10)}`} className="font-semibold hover:underline">
                {cityName(trip.fromCode, locale, trip.fromCity)} – {cityName(trip.toCode, locale, trip.toCity)}
              </Link>
              <p className="text-sm text-muted">{formatTrip(String(trip.departDate), trip.returnDate ?? undefined, locale)}</p>
              <p className="text-sm sm:hidden">{copy.savedAt} {formatPrice(Number(trip.savedPrice))}</p>
            </div>
            <dl className="hidden sm:block"><dt className="text-xs text-muted">{copy.savedAt}</dt><dd className="tabular-nums">{formatPrice(Number(trip.savedPrice))}</dd></dl>
            <dl className="hidden sm:block"><dt className="text-xs text-muted">{copy.now}</dt><dd className="font-bold tabular-nums">{now ? formatPrice(now.price) : <span className="font-normal text-muted">{copy.noData}</span>}</dd></dl>
            <button
              type="button"
              aria-label={`${copy.remove}: ${trip.fromCode} – ${trip.toCode}`}
              className="flex h-11 w-11 items-center justify-center rounded-full text-forest hover:bg-canvas"
              onClick={() =>
                void mutateBookmarkOptimistic(record.opportunityId, false).then((result) =>
                  result.success ? setSaved((list) => list.filter((item) => item !== record)) : toast.error(common.saveFailed),
                )
              }
            >
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function WatchPage() {
  const locale = useLocale();
  const { watch: copy } = COPY[locale];
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "saved" ? "saved" : "watching";
  const [watches, setWatches] = useState<WatchIntent[] | null>(null);
  const [request, setRequest] = useState<WatchRequest | null>(null);
  const { fares } = useFares();
  const { email, ready } = useSession();

  const reload = useCallback(() => {
    void getWatches().then(setWatches);
  }, []);
  useEffect(reload, [reload, email]);

  const news = useMemo(
    () =>
      (watches ?? []).flatMap((watch) => {
        const fare = bestFareFor(watch, fares);
        return fare && isReached(watch, fare) ? [{ watch, fare }] : [];
      }),
    [watches, fares],
  );
  const create = () => {
    const from = getUserPreferences().homeAirport;
    setRequest({ from, to: from === "BKK" ? "HAN" : "BKK" });
  };

  return (
    <main className="mx-auto max-w-[1320px] px-4 pt-8 sm:px-8 lg:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h1>{copy.title}</h1>
          <p className="mt-2 text-lg text-body">{copy.lead}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={create}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {copy.create}
        </button>
      </div>

      <div className="mt-7 flex gap-2">
        {(["watching", "saved"] as const).map((key) => (
          <button key={key} type="button" className="chip" aria-pressed={tab === key} onClick={() => setParams(key === "saved" ? { tab: "saved" } : {}, { replace: true })}>
            {copy.tabs[key]}
          </button>
        ))}
      </div>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          {tab === "saved" ? (
            <SavedList key={email ?? "guest"} fares={fares} />
          ) : watches === null ? (
            <div role="status" aria-label={COPY[locale].common.loading} className="h-28 animate-pulse rounded-[var(--radius-card)] bg-line" />
          ) : watches.length === 0 ? (
            <div className="card flex flex-col items-start gap-3 p-6 sm:p-8">
              <Bell className="h-8 w-8 text-forest" strokeWidth={1.5} aria-hidden="true" />
              <h2>{copy.emptyTitle}</h2>
              <p className="max-w-lg text-body">{copy.emptyBody}</p>
              <button type="button" className="btn btn-lime" onClick={create}>{copy.create}</button>
            </div>
          ) : (
            <ul className="grid gap-3">
              {watches.map((watch) => <WatchItem key={watch.id} watch={watch} fare={bestFareFor(watch, fares)} canPause={Boolean(email) || !watch.email} onChanged={reload} />)}
            </ul>
          )}
        </div>

        <aside className="space-y-4">
          <section className="card p-5">
            <h2 className="!text-xl">{copy.news}</h2>
            {news.length === 0 ? (
              <p className="mt-2 text-sm text-body">{copy.newsEmpty}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {news.map(({ watch, fare }) => (
                  <li key={watch.id} className="py-3">
                    <Link to={`${routePath(fare.fromCode, fare.toCode)}?day=${fare.departDate.slice(0, 10)}`} className="font-semibold hover:underline">
                      {fill(copy.reached, { route: `${cityName(fare.fromCode, locale)} – ${cityName(fare.toCode, locale)}`, price: formatPrice(fare.price) })}
                    </Link>
                    <p className="text-sm text-muted">{fill(copy.reachedBody, { target: formatPrice(watch.targetPrice!) })}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {ready && !email && (
            <section className="rounded-[var(--radius-card)] bg-lime-soft p-5">
              <p>{copy.signIn}</p>
              <Link to="/auth" className="btn btn-primary mt-3">{copy.signInCta}</Link>
            </section>
          )}
        </aside>
      </div>
      {request && <WatchDialog request={request} onClose={() => setRequest(null)} onCreated={reload} />}
    </main>
  );
}
