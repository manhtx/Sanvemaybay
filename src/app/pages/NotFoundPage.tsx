import { Link } from "react-router";
import {
  getDictionary,
  normalizeLocale,
  type Locale,
} from "../domain/i18n";
import { useLocale } from "../lib/useLocale";

export interface NotFoundPageProps {
  locale?: Locale;
}

function usePageLocale(controlledLocale?: Locale): Locale {
  const locale = useLocale();
  return controlledLocale ? normalizeLocale(controlledLocale) : locale;
}

export function NotFoundPage({ locale: controlledLocale }: NotFoundPageProps = {}) {
  const activeLocale = usePageLocale(controlledLocale);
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
