import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { DataRightsPanel } from "../components/DataRightsPanel";

export interface PrivacyPageProps {
  locale?: Locale;
}

export function PrivacyPage({ locale: controlledLocale }: PrivacyPageProps = {}) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const copy = getDictionary(activeLocale).authAndLegal.privacy;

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
    <main className="mx-auto max-w-3xl px-4 pt-10 sm:px-8">
      <article>
        <p className="font-medium text-muted">{copy.eyebrow}</p>
        <h1 className="mt-2">{copy.title}</h1>
        <p className="mt-2 text-sm text-muted">{copy.updatedAt}</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-body">
          <section>
            <h2 className="!text-xl">{copy.fareDataTitle}</h2>
            <p className="mt-1 text-body">{copy.fareDataBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.userDataTitle}</h2>
            <p className="mt-1 text-body">{copy.userDataBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.usageAnalyticsTitle}</h2>
            <p className="mt-1 text-body">{copy.usageAnalyticsBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.purposeSharingTitle}</h2>
            <p className="mt-1 text-body">{copy.purposeSharingBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.subProcessorsTitle}</h2>
            <p className="mt-1 text-body">{copy.subProcessorsIntro}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-body">
              <li><strong className="text-ink">Supabase:</strong> {copy.subProcessors.supabase}</li>
              <li><strong className="text-ink">Cloudflare Turnstile:</strong> {copy.subProcessors.turnstile}</li>
              <li><strong className="text-ink">Resend:</strong> {copy.subProcessors.resend}</li>
              <li><strong className="text-ink">Telegram:</strong> {copy.subProcessors.telegram}</li>
              <li><strong className="text-ink">GitHub:</strong> {copy.subProcessors.github}</li>
            </ul>
          </section>
          <section>
            <h2 className="!text-xl">{copy.crossBorderTitle}</h2>
            <p className="mt-1 text-body">{copy.crossBorderBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.retentionTitle}</h2>
            <p className="mt-1 text-body">{copy.retentionIntroPrefix}<code className="font-mono text-[11px]">run_retention_cleanup</code>{copy.retentionIntroSuffix}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-body">
              <li><strong className="text-ink">{copy.retentionWindows.rateLimitsWindow}</strong> {copy.retentionWindows.rateLimitsBefore}<code className="font-mono text-[11px]">request_rate_limits</code>{copy.retentionWindows.rateLimitsAfter}</li>
              <li><strong className="text-ink">{copy.retentionWindows.flightsWindow}</strong> {copy.retentionWindows.flightsBefore}<code className="font-mono text-[11px]">flights</code>{copy.retentionWindows.flightsAfter}</li>
              <li><strong className="text-ink">{copy.retentionWindows.alertsWindow}</strong> {copy.retentionWindows.alertsBefore}<code className="font-mono text-[11px]">user_alerts</code>{copy.retentionWindows.alertsAfter}</li>
              <li><strong className="text-ink">{copy.retentionWindows.eventsWindow}</strong> {copy.retentionWindows.eventsBefore}<code className="font-mono text-[11px]">product_events</code>{copy.retentionWindows.eventsMiddle}<code className="font-mono text-[11px]">scan_runs</code>{copy.retentionWindows.eventsAfter}</li>
              <li><strong className="text-ink">{copy.retentionWindows.deliveriesWindow}</strong> {copy.retentionWindows.deliveriesBefore}<code className="font-mono text-[11px]">notification_deliveries</code>{copy.retentionWindows.deliveriesMiddle}<code className="font-mono text-[11px]">account_deletion_requests</code>{copy.retentionWindows.deliveriesAfter}</li>
            </ul>
          </section>
          <section>
            <h2 className="!text-xl">{copy.aiDisclaimerTitle}</h2>
            <p className="mt-1 text-body">{copy.aiDisclaimerBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.dataRightsTitle}</h2>
            <p className="mt-1 text-body">{copy.dataRightsBody}</p>
          </section>
          <section>
            <h2 className="!text-xl">{copy.contactTitle}</h2>
            <p className="mt-1 text-body">{copy.contactPrefix}<a href="mailto:support@farely.manhtx.com" className="text-forest hover:underline font-medium">support@farely.manhtx.com</a>{copy.contactPeriod}</p>
          </section>
        </div>
        <DataRightsPanel />
        <Link to="/terms" className="mt-8 inline-flex min-h-10 items-center rounded-lg border border-line bg-canvas px-4 font-semibold text-sm text-ink hover:bg-line transition">{copy.termsLink}</Link>
      </article>
    </main>
  );
}
