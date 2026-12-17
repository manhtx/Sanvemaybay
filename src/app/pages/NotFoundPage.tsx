import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";

export interface NotFoundPageProps {
  locale?: Locale;
}

function useLocale(controlledLocale?: Locale): Locale {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      setInternalLocale(normalizeLocale(detail?.locale ?? readStoredLocale()));
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);
  return controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
}

export function NotFoundPage({ locale: controlledLocale }: NotFoundPageProps = {}) {
  const activeLocale = useLocale(controlledLocale);
  const dict = getDictionary(activeLocale).notFound;

  return (
    <main className="min-h-[70vh] px-4 pt-32 text-center bg-white text-[#222222]">
      <p className="text-sm font-bold uppercase tracking-widest text-[#0084e6] font-mono">{dict.code}</p>
      <h1 className="mt-3 text-3xl font-extrabold text-[#222222]">
        {dict.title}
      </h1>
      <p className="mx-auto mt-3 max-w-md text-[#6a6a6a] text-sm leading-relaxed">
        {dict.description}
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex rounded-lg bg-[#0084e6] hover:bg-[#006ec4] active:bg-[#005ba3] px-5 py-2.5 font-bold text-xs text-white transition-colors shadow-sm cursor-pointer"
      >
        {dict.backHomeCta}
      </Link>
    </main>
  );
}
