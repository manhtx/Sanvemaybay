import { useEffect, useState } from "react";
import { Outlet, Link, useLocation } from "react-router";
import { Navbar } from "../components/Navbar";
import { RouteMetadata } from "../components/RouteMetadata";
import { Search, Compass, Bell, Bookmark } from "lucide-react";
import {
  LOCALE_CHANGE_EVENT,
  getDictionary,
  normalizeLocale,
  persistLocale,
  readStoredLocale,
  syncDocumentLang,
  type Locale,
} from "../domain/i18n";

function BottomNav({ locale }: { locale: Locale }) {
  const location = useLocation();
  const dict = getDictionary(locale);
  const navItems = [
    { label: dict.bottomNav.search, href: "/search", icon: Search },
    { label: dict.bottomNav.deals, href: "/deals", icon: Compass },
    { label: dict.bottomNav.watch, href: "/watch", icon: Bell },
    { label: dict.bottomNav.saved, href: "/saved", icon: Bookmark },
  ];

  return (
    <nav
      aria-label={dict.bottomNav.ariaLabel}
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 border-t border-[#ebebeb] lg:hidden flex items-center justify-around py-2 shadow-xs backdrop-blur-md"
    >
      {navItems.map(({ label, href, icon: Icon }) => {
        const active = location.pathname === href || (href === "/deals" && location.pathname.startsWith("/deals"));
        return (
          <Link
            key={href}
            to={href}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] py-1 px-3 text-[11px] font-medium transition-colors ${
              active ? "text-[var(--color-primary)] font-semibold" : "text-[var(--color-muted)] hover:text-[var(--color-ink)]"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function Footer({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  return (
    <footer className="bg-[#f7f7f7] border-t border-[#ebebeb] mt-20 mb-14 lg:mb-0">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-12 py-12">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-[#dddddd]">
          <div>
            <span className="text-base font-bold text-[#222222] tracking-tight">Farely</span>
            <p className="text-[#6a6a6a] text-xs mt-1 max-w-lg leading-relaxed">
              {dict.footer.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[var(--color-ink)]">
            <Link to="/deals" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.deals}</Link>
            <Link to="/route/HAN-SGN" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.calendar90d}</Link>
            <Link to="/explore" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.exploreCheap}</Link>
            <Link to="/calendar" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.travelCalendar}</Link>
            <Link to="/tet-2027" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.tet2027}</Link>
            <Link to="/search" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.search}</Link>
            <Link to="/advisor" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.advisor}</Link>
            <Link to="/watch" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.watch}</Link>
            <Link to="/saved" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.saved}</Link>
            <Link to="/metrics" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.metrics}</Link>
            <Link to="/privacy" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.privacy}</Link>
            <Link to="/terms" className="hover:text-[var(--color-primary)] transition-colors">{dict.footer.links.terms}</Link>
            <a href="mailto:support@farely.manhtx.com" className="text-[var(--color-primary)] hover:underline transition-colors font-semibold">
              {dict.footer.links.support}
            </a>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#6a6a6a]">
          <p>{dict.footer.copyright}</p>
          <div className="max-w-xl space-y-1.5 text-[11px] leading-relaxed">
            <p data-testid="footer-freshness-disclosure">
              {dict.footer.freshnessDisclosure}
            </p>
            <p data-testid="footer-affiliate-disclosure">
              {dict.footer.affiliateDisclosure}
            </p>
            <p data-testid="footer-currency-disclosure">
              {dict.footer.currencyDisclosure}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

export interface RootProps {
  initialLocale?: Locale;
}

export function Root({ initialLocale }: RootProps) {
  const [locale, setLocale] = useState<Locale>(() =>
    normalizeLocale(initialLocale ?? readStoredLocale()),
  );
  const dict = getDictionary(locale);

  useEffect(() => {
    syncDocumentLang(locale);
  }, [locale]);

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  const handleLocaleChange = (next: Locale) => {
    const normalized = persistLocale(next);
    setLocale(normalized);
  };

  return (
    <div className="min-h-screen bg-[#ffffff] text-[#222222] flex flex-col font-sans antialiased">
      <RouteMetadata />
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[100] -translate-y-20 rounded-lg bg-[#222222] px-4 py-2 text-xs font-semibold text-white shadow-xl transition-transform focus:translate-y-0"
      >
        {dict.nav.skipToContent}
      </a>
      <Navbar locale={locale} onLocaleChange={handleLocaleChange} />
      <div id="main-content" tabIndex={-1} className="pt-20 flex-1">
        <Outlet />
        <Footer locale={locale} />
      </div>
      <BottomNav locale={locale} />
    </div>
  );
}
