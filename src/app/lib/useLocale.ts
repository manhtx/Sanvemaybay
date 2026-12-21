import { useEffect, useState } from "react";
import { LOCALE_CHANGE_EVENT, normalizeLocale, readStoredLocale, type Locale } from "../domain/i18n";

/** The visitor's language, kept in sync with the switch in the header. */
export function useLocale(): Locale {
  const [locale, setLocale] = useState<Locale>(() => readStoredLocale());
  useEffect(() => {
    const update = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      setLocale(normalizeLocale(detail?.locale ?? readStoredLocale()));
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, update);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, update);
  }, []);
  return locale;
}
