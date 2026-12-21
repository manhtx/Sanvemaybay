import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { Bell, CalendarDays, CircleUser, Compass, House } from "lucide-react";
import { Toaster } from "sonner";
import { RouteMetadata } from "../components/RouteMetadata";
import { COPY } from "../copy";
import { getWatches } from "../data/watchApi";
import { bestFareFor, isReached } from "../domain/watchNews";
import { getNextLocale, persistLocale, syncDocumentLang } from "../domain/i18n";
import { getUserPreferences } from "../lib/preferences";
import { loadFares } from "../lib/useFares";
import { useLocale } from "../lib/useLocale";

const DEFAULT_ROUTE: Record<string, string> = { HAN: "/route/HAN-BKK", SGN: "/route/SGN-BKK" };

function calendarPath(): string {
  return DEFAULT_ROUTE[getUserPreferences().homeAirport] ?? DEFAULT_ROUTE.HAN;
}

function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className={`font-display text-[1.75rem] font-medium leading-none tracking-tight ${onDark ? "text-white" : "text-forest"}`}>
      farely<span className={`ml-0.5 inline-block h-2 w-2 rounded-full bg-lime ${onDark ? "" : "ring-1 ring-forest/20"}`} aria-hidden="true" />
    </span>
  );
}

/** True when a tracked route has reached its target. Loads fares only for people who track something. */
function useWatchNews(pathname: string): boolean {
  const [news, setNews] = useState(false);
  useEffect(() => {
    let active = true;
    void getWatches()
      .then(async (watches) => {
        if (watches.length === 0) return false;
        const { fares } = await loadFares();
        return watches.some((watch) => isReached(watch, bestFareFor(watch, fares)));
      })
      .catch(() => false)
      .then((found) => active && setNews(found));
    return () => {
      active = false;
    };
  }, [pathname]);
  return news;
}

export function Root() {
  const locale = useLocale();
  const copy = COPY[locale];
  const { pathname } = useLocation();
  const news = useWatchNews(pathname);

  useEffect(() => {
    syncDocumentLang(locale);
  }, [locale]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const links = [
    { to: "/explore", label: copy.nav.explore, icon: Compass, active: pathname === "/explore", news: false },
    { to: calendarPath(), label: copy.nav.calendar, icon: CalendarDays, active: pathname.startsWith("/route") || pathname.startsWith("/deals"), news: false },
    { to: "/watch", label: copy.nav.watch, icon: Bell, active: pathname === "/watch", news },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink antialiased">
      <RouteMetadata />
      <a href="#main-content" className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-xl bg-forest px-4 py-3 text-sm font-semibold text-white focus:translate-y-0">
        {copy.nav.skip}
      </a>

      <header className="sticky top-0 z-40 bg-forest text-white">
        <div className="mx-auto flex h-[72px] max-w-[1320px] items-center gap-10 px-4 sm:px-8">
          <Link to="/" aria-label={`Farely, ${copy.nav.home}`} className="flex min-h-11 items-center">
            <Logo onDark />
          </Link>
          <nav aria-label={copy.nav.main} className="hidden h-full items-stretch gap-8 md:flex">
            {links.map(({ to, label, active, news: dot }) => (
              <Link
                key={label}
                to={to}
                aria-current={active ? "page" : undefined}
                className={`relative flex items-center text-[0.9375rem] font-medium ${
                  active ? "text-white after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:rounded-t after:bg-lime" : "text-white/80 hover:text-white"
                }`}
              >
                {label}
                {dot && <span className="ml-1.5 h-2.5 w-2.5 rounded-full bg-lime ring-1 ring-forest"><span className="sr-only">, {copy.nav.watchNews}</span></span>}
              </Link>
            ))}
            <Link to="/tet-2027" className={`relative flex items-center text-[0.9375rem] font-medium ${pathname === "/tet-2027" ? "text-white after:absolute after:inset-x-0 after:bottom-0 after:h-1 after:rounded-t after:bg-lime" : "text-white/80 hover:text-white"}`}>
              {copy.nav.tet}
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              data-testid="locale-toggle"
              data-locale={locale}
              onClick={() => persistLocale(getNextLocale(locale))}
              aria-label={copy.nav.language}
              className="flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              {locale === "vi" ? "EN" : "VI"}
            </button>
            <NavLink to="/auth" aria-label={copy.nav.account} className="flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10">
              <CircleUser className="h-6 w-6" strokeWidth={1.6} aria-hidden="true" />
            </NavLink>
          </div>
        </div>
      </header>

      <div id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </div>

      <footer className="mt-20 border-t border-line pb-24 md:pb-0">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-4 py-10 sm:px-8 md:grid-cols-[1.1fr_1.5fr]">
          <div className="space-y-4">
            <Logo />
            <p className="max-w-sm text-sm text-body">{copy.footer.tagline}</p>
          </div>
          <div className="space-y-2 text-sm text-muted">
            <p data-testid="footer-freshness-disclosure">{copy.footer.data}</p>
            <p data-testid="footer-affiliate-disclosure">{copy.footer.affiliate}</p>
            <p data-testid="footer-currency-disclosure">{copy.footer.currency}</p>
            <p className="flex flex-wrap gap-x-6 pt-2 font-medium text-forest">
              <Link to="/privacy" className="py-2 hover:underline">{copy.footer.privacy}</Link>
              <Link to="/terms" className="py-2 hover:underline">{copy.footer.terms}</Link>
              <Link to="/photos" className="py-2 hover:underline">{copy.footer.photos}</Link>
            </p>
          </div>
        </div>
      </footer>

      <nav aria-label={copy.nav.mobile} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {[{ to: "/", label: copy.nav.home, icon: House, active: pathname === "/", news: false }, ...links].map(({ to, label, icon: Icon, active, news: dot }) => (
          <Link
            key={label}
            to={to}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[60px] flex-col items-center justify-center gap-1 text-xs font-medium ${active ? "text-forest" : "text-muted"}`}
          >
            <span className={`relative rounded-full px-4 py-0.5 ${active ? "bg-lime" : ""}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
              {dot && <span className="absolute right-3 top-0 h-2.5 w-2.5 rounded-full bg-lime ring-1 ring-forest"><span className="sr-only">{copy.nav.watchNews}</span></span>}
            </span>
            {label}
          </Link>
        ))}
      </nav>
      <Toaster position="top-center" />
    </div>
  );
}
