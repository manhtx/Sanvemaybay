import { Link } from "react-router";
import {
  getDictionary,
  normalizeLocale,
  type Locale,
} from "../domain/i18n";
import { useLocale } from "../lib/useLocale";

export interface TermsPageProps {
  locale?: Locale;
}

export function TermsPage({ locale: controlledLocale }: TermsPageProps = {}) {
  const internalLocale = useLocale();
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const copy = getDictionary(activeLocale).authAndLegal.terms;


  return (
    <main className="mx-auto max-w-3xl px-4 pt-10 sm:px-8">
      <article>
        <p className="font-medium text-muted">{copy.eyebrow}</p>
        <h1 className="mt-2">{copy.title}</h1>
        <p className="mt-2 text-sm text-muted">{copy.updatedAt}</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-body">
          <section>
            <h2 className="!text-xl">{copy.minAgeTitle}</h2>
            <p className="mt-1 text-body">{copy.minAgeBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.scopeTitle}</h2>
            <p className="mt-1 text-body">{copy.scopeBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.pricingTitle}</h2>
            <p className="mt-1 text-body">{copy.pricingBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.alertsTitle}</h2>
            <p className="mt-1 text-body">{copy.alertsBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.acceptableUseTitle}</h2>
            <p className="mt-1 text-body">{copy.acceptableUseBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.thirdPartyLinksTitle}</h2>
            <p className="mt-1 text-body">{copy.thirdPartyLinksBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.affiliateDisclosureTitle}</h2>
            <p className="mt-1 text-body">{copy.affiliateDisclosureBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.supportTitle}</h2>
            <p className="mt-1 text-body">{copy.supportPrefix}<a href="mailto:support@farely.manhtx.com" className="text-forest hover:underline font-medium">support@farely.manhtx.com</a>{copy.supportPeriod}</p>
          </section>
        </div>
        <Link to="/privacy" className="mt-8 inline-flex min-h-10 items-center rounded-lg border border-line bg-canvas px-4 font-semibold text-sm text-ink hover:bg-line transition">{copy.privacyLink}</Link>
      </article>
    </main>
  );
}
