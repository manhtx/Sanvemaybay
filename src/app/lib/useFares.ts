import { useCallback, useEffect, useState } from "react";
import { getObservedFares, type ObservedFareQuery } from "../data/api";
import type { Deal } from "../data/deals";

const PAGE_SIZE = 120;
const GLOBAL_MAX_PAGES = 12;
const ORIGIN_MAX_PAGES = 48;
const CONCURRENT_PAGES = 6;
const CACHE_MS = 60_000;

export interface FareFeed {
  fares: Deal[];
  /** Age of the newest fare in the feed. */
  ageMinutes: number | null;
  failed: boolean;
}

const cache = new Map<string, { at: number; feed: Promise<FareFeed> }>();

async function fetchAll(query: ObservedFareQuery): Promise<FareFeed> {
  const page = (number: number) =>
    getObservedFares({ ...query, includeStale: true, sort: "price_asc", page: number, pageSize: PAGE_SIZE });
  const first = await page(1);
  const availablePages = Math.ceil(first.total / PAGE_SIZE);
  const pages = Math.min(query.origin ? ORIGIN_MAX_PAGES : GLOBAL_MAX_PAGES, availablePages);
  const rest = [];
  for (let start = 2; start <= pages; start += CONCURRENT_PAGES) {
    const size = Math.min(CONCURRENT_PAGES, pages - start + 1);
    rest.push(...await Promise.all(Array.from({ length: size }, (_, index) => page(start + index))));
  }
  const byId = new Map([first, ...rest].flatMap((result) => result.fares).map((fare) => [fare.id, fare]));
  return {
    fares: [...byId.values()],
    ageMinutes: first.feedAgeMinutes ?? null,
    failed: (Boolean(query.origin) && availablePages > pages) ||
      [first, ...rest].some((result) => result.status === "provider_unavailable"),
  };
}

/** Every known fare for a query, all pages, briefly shared between pages of the app. */
export function loadFares(query: ObservedFareQuery = {}): Promise<FareFeed> {
  const key = JSON.stringify(query);
  const known = cache.get(key);
  if (known && Date.now() - known.at < CACHE_MS) return known.feed;
  const feed = fetchAll(query).then((result) => {
    if (result.failed) cache.delete(key);
    return result;
  });
  cache.set(key, { at: Date.now(), feed });
  feed.catch(() => cache.delete(key));
  return feed;
}

export function useFares(query: ObservedFareQuery = {}): FareFeed & { loading: boolean; reload: () => void } {
  const key = JSON.stringify(query);
  const [state, setState] = useState<{ key: string; feed: FareFeed } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadFares(JSON.parse(key) as ObservedFareQuery)
      .catch((): FareFeed => ({ fares: [], ageMinutes: null, failed: true }))
      .then((feed) => {
        if (active) setState({ key, feed });
      });
    return () => {
      active = false;
    };
  }, [key, attempt]);

  const reload = useCallback(() => {
    setState(null);
    setAttempt((value) => value + 1);
  }, []);

  const current = state?.key === key ? state.feed : null;
  return { ...(current ?? { fares: [], ageMinutes: null, failed: false }), loading: !current, reload };
}
