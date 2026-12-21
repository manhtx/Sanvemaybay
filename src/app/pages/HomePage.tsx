import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight } from "lucide-react";
import { DestinationCard } from "../components/DestinationCard";
import { DestinationPhoto } from "../components/DestinationPhoto";
import { LoadFailed, StaleNotice } from "../components/FeedNotice";
import { BudgetField, MonthField, OriginField } from "../components/Filters";
import { COPY, fill } from "../copy";
import { cityName } from "../data/airports";
import { findDestinations } from "../domain/fareFilters";
import { hasPhoto } from "../data/photos";
import { trackProductEvent } from "../lib/analytics";
import { getUserPreferences, saveUserPreferences } from "../lib/preferences";
import { useFares } from "../lib/useFares";
import { useLocale } from "../lib/useLocale";

export function HomePage() {
  const locale = useLocale();
  const copy = COPY[locale];
  const navigate = useNavigate();
  const [from, setFrom] = useState(() => getUserPreferences().homeAirport);
  // Only this origin's fares: the all-origin feed is capped and drops pricier routes.
  const { fares, ageMinutes, failed, loading, reload } = useFares({ origin: from });
  const [month, setMonth] = useState("");
  const [budget, setBudget] = useState<number | null>(null);

  const picks = useMemo(() => {
    const found = findDestinations(fares, { from, month, budget, direct: false, weekend: false, region: "", q: "", sort: "saving" });
    return [...found.filter((item) => hasPhoto(item.code)), ...found.filter((item) => !hasPhoto(item.code))].slice(0, 3);
  }, [fares, from, month, budget]);

  const exploreUrl = `/explore?${new URLSearchParams({ from, ...(month && { month }), ...(budget && { budget: String(budget) }) })}`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void trackProductEvent({ eventType: "search", metadata: { route: from, source: "home" } });
    navigate(exploreUrl);
  };

  return (
    <main className="mx-auto max-w-[1320px] px-4 pt-6 sm:px-8 sm:pt-8">
      <section className="grid gap-8 pt-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)] lg:gap-10 lg:pt-12">
        <div className="flex flex-col justify-center">
          <h1 className="lg:text-[clamp(2.8rem,4.4vw,4.1rem)]">
            {copy.home.titleA}
            <br />
            <em className="mark">{copy.home.titleB}</em>
          </h1>
          <p className="mt-5 max-w-md text-lg text-body">{copy.home.lead}</p>
          <form onSubmit={submit} className="mt-7 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <OriginField
              value={from}
              onChange={(code) => {
                setFrom(code);
                saveUserPreferences({ homeAirport: code });
              }}
            />
            <MonthField value={month} onChange={setMonth} />
            <BudgetField value={budget} onChange={setBudget} />
            <button type="submit" className="btn btn-primary sm:col-span-3 lg:col-span-1">
              {copy.home.search}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <div aria-busy={loading}>
          <StaleNotice ageMinutes={ageMinutes} className="mb-4" />
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2>{fill(copy.home.picks, { city: cityName(from, locale) })}</h2>
            <Link to={exploreUrl} className="inline-flex min-h-11 items-center font-semibold text-forest underline-offset-4 hover:underline">
              {copy.home.all}
            </Link>
          </div>
          {failed && picks.length === 0 ? (
            <LoadFailed onRetry={reload} />
          ) : loading ? (
            <div className="grid gap-4 sm:grid-cols-3" role="status" aria-label={copy.common.loading}>
              {[0, 1, 2].map((key) => (
                <div key={key} className="aspect-[4/5] animate-pulse rounded-[var(--radius-card)] bg-line sm:aspect-[5/6] lg:aspect-auto lg:h-[min(36vw,476px)]" />
              ))}
            </div>
          ) : picks.length === 0 ? (
            <p className="card p-6 text-body">{fill(copy.home.empty, { city: cityName(from, locale) })}</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              {picks.map(({ fare }) => (
                <DestinationCard key={fare.id} fare={fare} shape="tall" eager />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mt-10 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Link to="/tet-2027" className="group grid overflow-hidden rounded-[var(--radius-card)] bg-forest text-white sm:grid-cols-[1.1fr_1fr]">
          <DestinationPhoto code="HAN" sizes="(min-width: 1024px) 440px, 100vw" className="h-44 w-full sm:h-full" />
          <div className="flex flex-col justify-center p-6 sm:p-8">
            <h2 className="text-white">{copy.home.tetTitle}</h2>
            <p className="mt-2 text-white/85">{copy.home.tetBody}</p>
            <span className="btn btn-lime mt-5 w-fit">
              {copy.home.tetCta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </Link>
        <Link to={`/explore?from=${from}&weekend=1`} className="flex flex-col justify-center rounded-[var(--radius-card)] bg-lime-soft p-6 hover:bg-lime sm:p-8">
          <h2>{copy.home.weekendTitle}</h2>
          <p className="mt-2 text-body">{copy.home.weekendBody}</p>
          <span className="mt-5 inline-flex items-center gap-2 font-semibold text-forest">
            {copy.home.weekendCta}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </Link>
      </section>

      <section className="mt-16 grid gap-8 lg:grid-cols-[1fr_2fr]">
        <h2>{copy.home.howTitle}</h2>
        <dl className="grid gap-8 sm:grid-cols-3">
          {copy.home.how.map(([title, body]) => (
            <div key={title}>
              <dt className="font-semibold text-ink">{title}</dt>
              <dd className="mt-1 text-body">{body}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
