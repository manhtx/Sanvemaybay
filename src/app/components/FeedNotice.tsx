import { RefreshCw } from "lucide-react";
import { COPY, fill } from "../copy";
import { FRESH_FARE_MINUTES } from "../domain/priceVerdict";
import { formatAge } from "../lib/format";
import { useLocale } from "../lib/useLocale";

/** Says plainly when the whole feed is old. Silent when it is fresh. */
export function StaleNotice({ ageMinutes, className = "" }: { ageMinutes: number | null; className?: string }) {
  const locale = useLocale();
  if (ageMinutes == null || ageMinutes <= FRESH_FARE_MINUTES) return null;
  return (
    <p role="status" className={`rounded-xl bg-sand px-4 py-3 text-sm text-ink ${className}`}>
      {fill(COPY[locale].common.stale, { age: formatAge(ageMinutes, locale) ?? "" })}
    </p>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const copy = COPY[useLocale()].common;
  return (
    <div role="alert" className="card flex flex-col items-start gap-3 p-6">
      <h3>{copy.failedTitle}</h3>
      <p className="text-body">{copy.failedBody}</p>
      <button type="button" className="btn btn-quiet" onClick={onRetry}>
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {copy.retry}
      </button>
    </div>
  );
}
