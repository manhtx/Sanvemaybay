import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { List, Map as MapIcon, Search } from "lucide-react";
import { DestinationCard } from "../components/DestinationCard";
import { FareMap } from "../components/FareMap";
import { getTrackedRoutes, type TrackedRoute } from "../data/routeApi";
import { LoadFailed, StaleNotice } from "../components/FeedNotice";
import { BudgetField, MonthField, OriginField } from "../components/Filters";
import { COPY, fill } from "../copy";
import { cityName } from "../data/airports";
import { findDestinations, type ExploreFilters, type ExploreSort } from "../domain/fareFilters";
import { getUserPreferences, saveUserPreferences } from "../lib/preferences";
import { useFares } from "../lib/useFares";
import { useLocale } from "../lib/useLocale";

const SORTS: ExploreSort[] = ["price", "saving", "soonest"];

/** Filters live in the URL, so a view can be shared. Old /deals and /search links still work. */
export function readFilters(params: URLSearchParams, homeAirport: string): ExploreFilters {
  const from = (params.get("from") ?? params.get("origin") ?? "").toUpperCase();
  const month = params.get("month") ?? "";
  const budget = Number(params.get("budget"));
  const sort = params.get("sort") as ExploreSort;
  return {
    from: /^[A-Z]{3}$/.test(from) ? from : homeAirport,
    month: /^\d{4}-\d{2}$/.test(month) ? month : "",
    budget: Number.isFinite(budget) && budget > 0 ? budget : null,
    direct: params.get("direct") === "1",
    weekend: params.get("weekend") === "1",
    region: params.get("region") ?? "",
    q: params.get("q") ?? params.get("to") ?? params.get("destination") ?? "",
    sort: SORTS.includes(sort) ? sort : "saving",
  };
}

export function ExplorePage() {
  const locale = useLocale();
  const copy = COPY[locale];
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params, getUserPreferences().homeAirport);
  // Scope to the chosen airport so cheaper routes from other origins cannot hide its fares.
  const { fares, ageMinutes, failed, loading, reload } = useFares({ origin: filters.from });
  const [active, setActive] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);

  const found = useMemo(
    () => findDestinations(fares, filters),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- filters are derived from params
    [fares, params],
  );
  const [routes, setRoutes] = useState<TrackedRoute[]>([]);
  useEffect(() => {
    let active = true;
    void getTrackedRoutes().then((rows) => active && setRoutes(rows));
    return () => {
      active = false;
    };
  }, []);
  // Tracked destinations from the origin that have no fare right now: still shown on the map.
  const planned = useMemo(() => {
    if (failed) return [];
    const priced = new Set(found.map((item) => item.code));
    return routes
      .filter((route) => route.originCode === filters.from && !priced.has(route.destinationCode))
      .map((route) => ({ code: route.destinationCode, name: route.destinationName }));
  }, [routes, found, filters.from, failed]);
  const regions = useMemo(() => new Set(fares.filter((fare) => fare.fromCode === filters.from).map((fare) => fare.region)), [fares, filters.from]);

  const update = (patch: Partial<Record<keyof ExploreFilters, string | number | boolean | null>>) => {
    const merged = { ...filters, ...patch };
    const next = new URLSearchParams({ from: String(merged.from) });
    for (const key of ["month", "budget", "region", "q"] as const) if (merged[key]) next.set(key, String(merged[key]));
    for (const key of ["direct", "weekend"] as const) if (merged[key]) next.set(key, "1");
    if (merged.sort !== "saving") next.set("sort", String(merged.sort));
    setParams(next, { replace: true });
  };

  return (
    <main className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-8 sm:pt-8">
      <h1>
        {copy.explore.title} <em className="mark">{copy.explore.titleMark}</em>
      </h1>

      <div className="card mt-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <OriginField
          value={filters.from}
          onChange={(from) => {
            saveUserPreferences({ homeAirport: from });
            update({ from });
          }}
        />
        <MonthField value={filters.month} onChange={(month) => update({ month })} />
        <BudgetField value={filters.budget} onChange={(budget) => update({ budget })} />
        <div>
          <label htmlFor="explore-query" className="mb-1.5 block">
            {copy.common.to}
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input id="explore-query" type="search" className="field !pl-10" placeholder={copy.explore.search} value={filters.q} onChange={(event) => update({ q: event.target.value })} />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="chip" aria-pressed={filters.direct} onClick={() => update({ direct: !filters.direct })}>
          {copy.common.direct}
        </button>
        <button type="button" className="chip" aria-pressed={filters.weekend} onClick={() => update({ weekend: !filters.weekend })}>
          {copy.explore.weekend}
        </button>
        {(["domestic", "asia", "oceania", "middle_east", "europe", "americas"] as const)
          .filter((region) => regions.has(region) || filters.region === region)
          .map((region) => (
            <button key={region} type="button" className="chip" aria-pressed={filters.region === region} onClick={() => update({ region: filters.region === region ? "" : region })}>
              {copy.explore.regions[region]}
            </button>
          ))}
      </div>

      <StaleNotice ageMinutes={ageMinutes} className="mt-5" />

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <section aria-busy={loading}>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2>{fill(copy.explore.list, { city: cityName(filters.from, locale) })}</h2>
              {!loading && <p className="text-sm text-muted" aria-live="polite">{fill(copy.explore.count, { n: found.length })}. {copy.common.return}.</p>}
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <label htmlFor="explore-sort" className="sr-only">{copy.explore.sort}</label>
              <select id="explore-sort" className="field !w-auto" value={filters.sort} onChange={(event) => update({ sort: event.target.value })}>
                {SORTS.map((sort) => (
                  <option key={sort} value={sort}>
                    {copy.explore.sorts[sort]}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-quiet lg:!hidden" aria-expanded={showMap} onClick={() => setShowMap(!showMap)}>
                {showMap ? <List className="h-4 w-4" aria-hidden="true" /> : <MapIcon className="h-4 w-4" aria-hidden="true" />}
                {showMap ? copy.explore.showList : copy.explore.showMap}
              </button>
            </div>
          </div>
          <div className={showMap ? "hidden lg:block" : ""}>
            {failed && found.length > 0 && <LoadFailed onRetry={reload} />}
            {failed && found.length === 0 ? (
              <LoadFailed onRetry={reload} />
            ) : loading ? (
              <div className="grid gap-4" role="status" aria-label={copy.common.loading}>
                {[0, 1, 2].map((key) => (
                  <div key={key} className="aspect-[2/1] animate-pulse rounded-[var(--radius-card)] bg-line" />
                ))}
              </div>
            ) : found.length === 0 ? (
              <div className="card flex flex-col items-start gap-3 p-6">
                <h3>{copy.explore.emptyTitle}</h3>
                <p className="text-body">{copy.explore.emptyBody}</p>
                <button type="button" className="btn btn-quiet" onClick={() => setParams({ from: filters.from }, { replace: true })}>
                  {copy.explore.clear}
                </button>
              </div>
            ) : (
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {found.map(({ code, fare }, index) => (
                  <li key={code}>
                    <DestinationCard fare={fare} active={active === code} onHover={setActive} eager={index < 2} />
                  </li>
                ))}
              {planned.map((item) => (
                  <li key={`planned-${item.code}`} className="card flex items-center justify-between gap-3 p-4 text-muted">
                    <span className="font-medium text-ink">{cityName(item.code, locale, item.name)}</span>
                    <span className="text-sm">{locale === "vi" ? "Chưa có giá" : "No fare yet"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <div className={`lg:sticky lg:top-24 lg:block ${showMap ? "" : "hidden"}`}>
          <FareMap origin={filters.from} destinations={found} planned={planned} active={active} onHover={setActive} />
        </div>
      </div>
    </main>
  );
}
