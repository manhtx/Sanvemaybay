import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";

export interface TermsPageProps {
  locale?: Locale;
}

export function TermsPage({ locale: controlledLocale }: TermsPageProps = {}) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const copy = getDictionary(activeLocale).authAndLegal.terms;

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  return (
    <main className="min-h-screen px-4 pb-20 pt-24 text-[#222222] sm:px-6 bg-white">
      <article className="mx-auto max-w-3xl rounded-[14px] border border-[#dddddd] bg-white p-6 sm:p-10 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-[#0084e6] font-mono">{copy.eyebrow}</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#222222]">{copy.title}</h1>
        <p className="mt-2 text-xs text-[#6a6a6a]">{copy.updatedAt}</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#3f3f3f]">
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.minAgeTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.minAgeBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.scopeTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.scopeBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.pricingTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.pricingBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.alertsTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.alertsBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.acceptableUseTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.acceptableUseBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.thirdPartyLinksTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.thirdPartyLinksBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.affiliateDisclosureTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.affiliateDisclosureBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.supportTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.supportPrefix}<a href="mailto:support@farely.manhtx.com" className="text-[#0084e6] hover:underline font-medium">support@farely.manhtx.com</a>{copy.supportPeriod}</p>
          </section>
        </div>
        <Link to="/privacy" className="mt-8 inline-flex min-h-10 items-center rounded-lg border border-[#dddddd] bg-[#f7f7f7] px-4 font-semibold text-xs text-[#222222] hover:bg-[#ebebeb] transition">{copy.privacyLink}</Link>
      </article>
    </main>
  );
}
