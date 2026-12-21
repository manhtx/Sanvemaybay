import { useSyncExternalStore } from "react";
import { LOCALE_CHANGE_EVENT, normalizeLocale, readStoredLocale, type Locale } from "../domain/i18n";

// Remembered here too, so the switch works when the browser blocks storage.
let chosen: Locale | null = null;

function subscribe(notify: () => void): () => void {
  const update = (event: Event) => {
    chosen = normalizeLocale((event as CustomEvent<{ locale?: Locale }>).detail?.locale ?? readStoredLocale());
    notify();
  };
  window.addEventListener(LOCALE_CHANGE_EVENT, update);
  return () => window.removeEventListener(LOCALE_CHANGE_EVENT, update);
}

/**
 * The visitor's language. React re-reads the value right after subscribing, so a
 * switch made while a page is still mounting is never missed.
 */
export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, () => chosen ?? readStoredLocale(), () => readStoredLocale());
}
