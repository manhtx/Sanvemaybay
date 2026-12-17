import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { Menu, X, Plane, Bell, Globe } from "lucide-react";
import {
  LOCALE_CHANGE_EVENT,
  getDictionary,
  getNextLocale,
  normalizeLocale,
  persistLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";

import {
  DEFAULT_CURRENCY,
  SUPPORTED_CURRENCIES,
  normalizeCurrency,
  type SupportedCurrency,
} from "../domain/currency";
import {
  getPreferredCurrency,
  getUserPreferences,
  saveUserPreferences,
  subscribeCurrencyChange,
} from "../lib/preferences";

export interface NavbarProps {
  locale?: Locale;
  onLocaleChange?: (next: Locale) => void;
  currency?: SupportedCurrency;
  onCurrencyChange?: (next: SupportedCurrency) => void;
}

export function applyNavbarCurrencySelection(
  nextCurrency: unknown,
  storage?: Storage,
): SupportedCurrency {
  const normalized = normalizeCurrency(nextCurrency, DEFAULT_CURRENCY);
  const saved = saveUserPreferences({ preferredCurrency: normalized }, storage);
  return getPreferredCurrency(saved);
}

export function Navbar({
  locale: controlledLocale,
  onLocaleChange,
  currency: controlledCurrency,
  onCurrencyChange,
}: NavbarProps) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const [internalCurrency, setInternalCurrency] = useState<SupportedCurrency>(() =>
    getPreferredCurrency(getUserPreferences()),
  );
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const activeCurrency = controlledCurrency
    ? normalizeCurrency(controlledCurrency, DEFAULT_CURRENCY)
    : internalCurrency;
  const dict = getDictionary(activeLocale);

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  useEffect(() => {
    return subscribeCurrencyChange((next) => {
      setInternalCurrency(next);
    });
  }, []);

  const handleToggleLocale = () => {
    const next = getNextLocale(activeLocale);
    persistLocale(next);
    if (!controlledLocale) {
      setInternalLocale(next);
    }
    onLocaleChange?.(next);
  };

  const handleSelectCurrency = (nextValue: string) => {
    const next = applyNavbarCurrencySelection(nextValue);
    if (!controlledCurrency) {
      setInternalCurrency(next);
    }
    onCurrencyChange?.(next);
  };

  const navLinks = [
    { label: dict.nav.findFlights, href: "/search" },
    { label: dict.nav.calendar90d, href: "/route/HAN-SGN" },
    { label: dict.nav.travelCalendar, href: "/calendar" },
    { label: dict.nav.exploreCheap, href: "/explore" },
    { label: dict.nav.tripAdvisor, href: "/advisor" },
    { label: dict.nav.tet2027, href: "/tet-2027" },
    { label: dict.nav.deals, href: "/deals" },
    { label: dict.nav.watchAlerts, href: "/watch" },
  ];

  const isActive = (href: string) => {
    if (href === "/deals") return location.pathname === "/deals" || location.pathname.startsWith("/deals/");
    if (href.startsWith("/route/")) return location.pathname.startsWith("/route/");
    return location.pathname === href;
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#ffffff] border-b border-[#ebebeb] transition-all">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 lg:px-12 h-20 flex items-center justify-between gap-4">

        {/* Brand: Airbnb-style clean mark with Sky Blue identity */}
        <Link to="/" className="flex items-center gap-2 group shrink-0 min-h-[44px]" aria-label={dict.nav.brandAriaLabel}>
          <div className="w-9 h-9 rounded-full bg-[var(--color-primary)] flex items-center justify-center text-white shadow-xs transition-transform group-hover:scale-105">
            <Plane className="w-5 h-5 -rotate-45" />
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-bold tracking-tight text-[var(--color-primary)]">
              farely
            </span>
          </div>
        </Link>

        {/* Center: Airbnb-style Product Tabs */}
        <nav aria-label={dict.nav.ariaLabel} className="hidden md:flex items-center gap-1 lg:gap-1.5">
          {navLinks.map(({ label, href }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                to={href}
                className={`px-3 py-2.5 rounded-full text-sm whitespace-nowrap transition-all duration-150 ${
                  active
                    ? "font-semibold text-[#222222] bg-[#f7f7f7]"
                    : "font-normal text-[#6a6a6a] hover:text-[#222222] hover:bg-[#f7f7f7]"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Right side: User menu & quick actions */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            to="/watch"
            className="hidden sm:flex items-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-full text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] transition-colors"
          >
            <Bell className="w-4 h-4 text-[var(--color-primary)]" />
            <span>{dict.nav.createAlert}</span>
          </Link>

          <Link
            to="/explore"
            aria-label={dict.nav.exploreAriaLabel}
            className="min-w-[44px] min-h-[44px] items-center justify-center rounded-full text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] transition-colors hidden sm:flex"
            title={dict.nav.exploreAriaLabel}
          >
            <Globe className="w-4 h-4 text-[var(--color-muted)]" />
          </Link>

          <select
            data-testid="currency-selector"
            data-currency={activeCurrency}
            aria-label={dict.nav.currencySelectorAriaLabel}
            value={activeCurrency}
            onChange={(e) => handleSelectCurrency(e.target.value)}
            className="min-h-[44px] max-w-[92px] sm:max-w-[180px] px-2.5 py-1.5 rounded-full border border-[var(--color-hairline)] bg-white text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] transition-colors cursor-pointer truncate"
          >
            {SUPPORTED_CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {dict.nav.currencyLabels[code]}
              </option>
            ))}
          </select>

          <button
            type="button"
            data-testid="locale-toggle"
            data-locale={activeLocale}
            onClick={handleToggleLocale}
            aria-label={dict.nav.languageToggleAriaLabel}
            aria-pressed={activeLocale === "en"}
            className="flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] rounded-full border border-[var(--color-hairline)] bg-white text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] transition-colors"
          >
            <span className={activeLocale === "vi" ? "text-[var(--color-primary)]" : "text-[var(--color-muted)]"}>
              {dict.nav.languageLabelVi}
            </span>
            <span className="text-[var(--color-muted)]">/</span>
            <span className={activeLocale === "en" ? "text-[var(--color-primary)]" : "text-[var(--color-muted)]"}>
              {dict.nav.languageLabelEn}
            </span>
          </button>

          {/* Airbnb Pill User Menu Button */}
          <Link
            to="/auth"
            className="flex items-center gap-2 px-3 py-1.5 min-h-[44px] rounded-full border border-[var(--color-hairline)] hover:shadow-md transition-shadow bg-white text-[var(--color-ink)]"
            aria-label={dict.nav.accountAriaLabel}
          >
            <Menu className="w-4 h-4 text-[var(--color-ink)]" />
            <div className="w-6 h-6 rounded-full bg-[#525252] text-white flex items-center justify-center text-[10px] font-bold">
              U
            </div>
          </Link>

          {/* Mobile hamburger toggle */}
          <button
            type="button"
            aria-label={mobileOpen ? dict.nav.closeMenu : dict.nav.openMenu}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] lg:hidden transition-colors"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#ebebeb] bg-white px-6 py-4 md:hidden space-y-2 shadow-lg animate-in slide-in-from-top-2">
          {navLinks.map(({ label, href }) => (
            <Link
              key={href}
              to={href}
              onClick={() => setMobileOpen(false)}
              className={`block px-4 py-3 rounded-xl text-sm transition-colors ${
                isActive(href)
                  ? "bg-[#f7f7f7] text-[#222222] font-semibold"
                  : "text-[#6a6a6a] hover:text-[#222222] hover:bg-[#f7f7f7]"
              }`}
            >
              {label}
            </Link>
          ))}
          <div className="pt-2 border-t border-[#ebebeb]">
            <Link
              to="/auth"
              onClick={() => setMobileOpen(false)}
              className="block px-4 py-3 rounded-xl text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-surface-soft)]"
            >
              {dict.nav.authAction}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
