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
    <main className="min-h-[70vh] px-4 pt-20 text-center ">
      <p className="text-sm font-bold uppercase tracking-widest text-forest">{dict.code}</p>
      <h1 className="mb-3 mt-3 !text-4xl">
        {dict.title}
      </h1>
      <p className="mx-auto mt-3 max-w-md text-muted leading-relaxed">
        {dict.description}
      </p>
      <Link
        to="/"
        className="btn btn-primary mt-6"
      >
        {dict.backHomeCta}
      </Link>
    </main>
  );
}
