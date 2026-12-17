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
    <main className="min-h-screen px-4 pb-20 pt-24 text-[#222222] sm:px-6 bg-white">
      <article className="mx-auto max-w-3xl rounded-[14px] border border-[#dddddd] bg-white p-6 sm:p-10 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-[#0084e6] font-mono">{copy.eyebrow}</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-[#222222]">{copy.title}</h1>
        <p className="mt-2 text-xs text-[#6a6a6a]">{copy.updatedAt}</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#3f3f3f]">
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.fareDataTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.fareDataBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.userDataTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.userDataBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.usageAnalyticsTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.usageAnalyticsBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.purposeSharingTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.purposeSharingBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.subProcessorsTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.subProcessorsIntro}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs sm:text-sm text-[#6a6a6a]">
              <li><strong className="text-[#222222]">Supabase:</strong> {copy.subProcessors.supabase}</li>
              <li><strong className="text-[#222222]">Cloudflare Turnstile:</strong> {copy.subProcessors.turnstile}</li>
              <li><strong className="text-[#222222]">Resend:</strong> {copy.subProcessors.resend}</li>
              <li><strong className="text-[#222222]">Telegram:</strong> {copy.subProcessors.telegram}</li>
              <li><strong className="text-[#222222]">GitHub:</strong> {copy.subProcessors.github}</li>
            </ul>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.crossBorderTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.crossBorderBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.retentionTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.retentionIntroPrefix}<code className="font-mono text-[11px]">run_retention_cleanup</code>{copy.retentionIntroSuffix}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs sm:text-sm text-[#6a6a6a]">
              <li><strong className="text-[#222222]">{copy.retentionWindows.rateLimitsWindow}</strong> {copy.retentionWindows.rateLimitsBefore}<code className="font-mono text-[11px]">request_rate_limits</code>{copy.retentionWindows.rateLimitsAfter}</li>
              <li><strong className="text-[#222222]">{copy.retentionWindows.flightsWindow}</strong> {copy.retentionWindows.flightsBefore}<code className="font-mono text-[11px]">flights</code>{copy.retentionWindows.flightsAfter}</li>
              <li><strong className="text-[#222222]">{copy.retentionWindows.alertsWindow}</strong> {copy.retentionWindows.alertsBefore}<code className="font-mono text-[11px]">user_alerts</code>{copy.retentionWindows.alertsAfter}</li>
              <li><strong className="text-[#222222]">{copy.retentionWindows.eventsWindow}</strong> {copy.retentionWindows.eventsBefore}<code className="font-mono text-[11px]">product_events</code>{copy.retentionWindows.eventsMiddle}<code className="font-mono text-[11px]">scan_runs</code>{copy.retentionWindows.eventsAfter}</li>
              <li><strong className="text-[#222222]">{copy.retentionWindows.deliveriesWindow}</strong> {copy.retentionWindows.deliveriesBefore}<code className="font-mono text-[11px]">notification_deliveries</code>{copy.retentionWindows.deliveriesMiddle}<code className="font-mono text-[11px]">account_deletion_requests</code>{copy.retentionWindows.deliveriesAfter}</li>
            </ul>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.aiDisclaimerTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.aiDisclaimerBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.dataRightsTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.dataRightsBody}</p>
          </section>
          <section>
            <h2 className="text-base font-bold text-[#222222]">{copy.contactTitle}</h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6a6a6a]">{copy.contactPrefix}<a href="mailto:support@farely.manhtx.com" className="text-[#0084e6] hover:underline font-medium">support@farely.manhtx.com</a>{copy.contactPeriod}</p>
          </section>
        </div>
        <DataRightsPanel />
        <Link to="/terms" className="mt-8 inline-flex min-h-10 items-center rounded-lg border border-[#dddddd] bg-[#f7f7f7] px-4 font-semibold text-xs text-[#222222] hover:bg-[#ebebeb] transition">{copy.termsLink}</Link>
      </article>
    </main>
  );
}
