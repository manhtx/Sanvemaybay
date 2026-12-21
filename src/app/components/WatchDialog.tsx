import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { Check, X } from "lucide-react";
import { COPY, fill } from "../copy";
import { cityName } from "../data/airports";
import { createWatch } from "../data/watchApi";
import { PRIVACY_POLICY_PATH, TERMS_OF_SERVICE_PATH } from "../domain/consentPolicy";
import { trackProductEvent } from "../lib/analytics";
import { formatPrice, formatPriceShort } from "../lib/format";
import { loadFares } from "../lib/useFares";
import { useLocale } from "../lib/useLocale";
import { useSession } from "../lib/useSession";
import { useTrackedRoutes } from "./Filters";
import { TurnstileWidget } from "./TurnstileWidget";

export interface WatchRequest {
  from: string;
  to: string;
  day?: string;
}

interface WatchDialogProps {
  request: WatchRequest;
  onClose: () => void;
  onCreated?: () => void;
}

/** Turn on (VITE_ALERT_EMAILS=on) once the mail provider is configured on the server. */
const EMAIL_ALERTS = import.meta.env.VITE_ALERT_EMAILS === "on";
const TURNSTILE_KEY: string = EMAIL_ALERTS ? (import.meta.env.VITE_TURNSTILE_SITE_KEY ?? "") : "";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const round = (value: number) => Math.round(value / 50_000) * 50_000;
const shift = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Mounted only while open. */
export function WatchDialog({ request, onClose, onCreated }: WatchDialogProps) {
  const locale = useLocale();
  const { dialog: copy, common } = COPY[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const today = new Date().toISOString().slice(0, 10);
  const { email: accountEmail, ready } = useSession();
  const routes = useTrackedRoutes();
  const [from, setFrom] = useState(request.from);
  const [to, setTo] = useState(request.to);
  const [dateFrom, setDateFrom] = useState(() => (request.day ? [shift(request.day, -3), today].sort()[1] : ""));
  const [dateTo, setDateTo] = useState(() => (request.day ? shift(request.day, 3) : ""));
  const [target, setTarget] = useState("");
  const [email, setEmail] = useState("");
  const [direct, setDirect] = useState(false);
  const [consent, setConsent] = useState(false);
  const [captcha, setCaptcha] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [lowest, setLowest] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [state, setState] = useState<"form" | "saving" | "done">("form");

  const address = accountEmail ?? email.trim();
  /** Guests can still track on this device; email needs an account or a captcha. */
  const guestEmail = !accountEmail && Boolean(TURNSTILE_KEY);
  const onDevice = !accountEmail && !guestEmail;

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let active = true;
    setLowest(null);
    void loadFares({ origin: from, destination: to }).then(({ fares }) => {
      if (active) setLowest(fares.length ? Math.min(...fares.map((fare) => fare.price)) : null);
    });
    return () => {
      active = false;
    };
  }, [from, to]);

  const origins = useMemo(() => [...new Set([request.from, ...routes.map((route) => route.originCode)])], [routes, request.from]);
  const targets = useMemo(() => {
    const list = routes.filter((route) => route.originCode === from).map((route) => route.destinationCode);
    return [...new Set(from === request.from ? [request.to, ...list] : list)];
  }, [routes, from, request]);

  const amount = Number(target.replace(/\D/g, ""));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem =
      from === to ? copy.errors.route
      : !(amount >= 100_000) ? copy.errors.target
      : dateFrom && dateTo && dateTo < dateFrom ? copy.errors.dates
      : guestEmail && !EMAIL.test(address) ? copy.errors.email
      : guestEmail && !consent ? copy.errors.consent
      : guestEmail && !captcha ? copy.errors.captcha
      : "";
    setError(problem);
    if (problem) return;

    setState("saving");
    const result = await createWatch({
      originCode: from,
      originName: cityName(from, "vi"),
      destinationCode: to,
      destinationName: cityName(to, "vi"),
      targetPrice: amount,
      currentPrice: lowest ?? undefined,
      maxStops: direct ? 0 : undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      email: address,
      turnstileToken: guestEmail ? captcha : undefined,
      onDevice,
    }).catch(() => ({ success: false, watchId: "" }));
    if (!result.success) {
      setState("form");
      setCaptchaReset((value) => value + 1);
      setError(copy.errors.failed);
      return;
    }
    void trackProductEvent({ eventType: "watch_created", entityId: result.watchId, metadata: { route: `${from}-${to}`, target_price: amount, channel: onDevice || !EMAIL_ALERTS ? "app" : "email" } });
    setState("done");
    onCreated?.();
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
      aria-labelledby="watch-dialog-title"
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-md overflow-y-auto bg-white p-0 text-ink backdrop:bg-forest-dark/60"
    >
      <div className="flex min-h-full flex-col p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 id="watch-dialog-title">{state === "done" ? copy.done : copy.title}</h2>
          <button type="button" className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-canvas" aria-label={common.close} onClick={() => dialog.current?.close()}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {state === "done" ? (
          <div role="status" className="space-y-4">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-lime text-forest">
              <Check className="h-7 w-7" aria-hidden="true" />
            </span>
            <p>
              {fill(EMAIL_ALERTS && !onDevice ? copy.doneBody : copy.doneInApp, {
                to: address,
                route: `${cityName(from, locale)} – ${cityName(to, locale)}`,
                price: formatPrice(amount),
              })}
            </p>
            {guestEmail && <p className="rounded-xl bg-sand p-4">{copy.confirmEmail}</p>}
            <button type="button" className="btn btn-primary w-full" onClick={() => dialog.current?.close()}>
              {common.close}
            </button>
          </div>
        ) : (
          <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-1 flex-col gap-5">
            <fieldset className="grid grid-cols-2 gap-3">
              <legend className="sr-only">{copy.route}</legend>
              <div>
                <label htmlFor="watch-from" className="mb-1.5 block">{common.from}</label>
                <select
                  id="watch-from"
                  className="field"
                  value={from}
                  onChange={(event) => {
                    const next = event.target.value;
                    setFrom(next);
                    setTo(routes.find((route) => route.originCode === next)?.destinationCode ?? to);
                  }}
                >
                  {origins.map((code) => <option key={code} value={code}>{cityName(code, locale)}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="watch-to" className="mb-1.5 block">{common.to}</label>
                <select id="watch-to" className="field" value={to} onChange={(event) => setTo(event.target.value)}>
                  {targets.map((code) => <option key={code} value={code}>{cityName(code, locale)}</option>)}
                </select>
              </div>
            </fieldset>

            <div>
              <label htmlFor="watch-target" className="mb-1.5 block">{copy.target}</label>
              <div className="relative">
                <input
                  id="watch-target"
                  inputMode="numeric"
                  autoComplete="off"
                  className="field !pr-10 !text-xl font-semibold tabular-nums"
                  value={amount ? amount.toLocaleString("vi-VN") : ""}
                  onChange={(event) => setTarget(event.target.value)}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">₫</span>
              </div>
              {lowest != null && (
                <>
                  <p className="mt-2 text-sm text-muted">{fill(copy.current, { price: formatPrice(lowest) })}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label={copy.suggest}>
                    {[0.95, 0.9, 0.8].map((share) => {
                      const value = round(lowest * share);
                      return (
                        <button key={share} type="button" className="chip" aria-pressed={amount === value} onClick={() => setTarget(String(value))}>
                          {formatPriceShort(value, locale)}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">{copy.dates}</legend>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="watch-date-from" className="mb-1 block !font-normal text-muted">{copy.datesFrom}</label>
                  <input id="watch-date-from" type="date" className="field" min={today} value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
                </div>
                <div>
                  <label htmlFor="watch-date-to" className="mb-1 block !font-normal text-muted">{copy.datesTo}</label>
                  <input id="watch-date-to" type="date" className="field" min={dateFrom || today} value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
                </div>
              </div>
            </fieldset>

            {guestEmail ? (
              <div>
                <label htmlFor="watch-email" className="mb-1.5 block">{copy.email}</label>
                <input id="watch-email" type="email" autoComplete="email" className="field" value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
            ) : (
              <p className="rounded-xl bg-lime-soft p-4 text-sm">
                {accountEmail ? (EMAIL_ALERTS ? fill(copy.toAccount, { email: accountEmail }) : copy.inApp) : copy.inAppDevice}{" "}
                {ready && !accountEmail && <Link to="/auth" className="font-semibold underline">{copy.syncSignIn}</Link>}
              </p>
            )}

            {!guestEmail && (
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" className="h-5 w-5 accent-forest" checked={direct} onChange={(event) => setDirect(event.target.checked)} />
                {copy.stops}
              </label>
            )}
            {guestEmail && (
              <label className="flex items-start gap-3 !font-normal">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-forest" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                <span>
                  {copy.consent.split(/(\{privacy\}|\{terms\})/).map((part, index) =>
                    part === "{privacy}" ? <Link key={index} to={PRIVACY_POLICY_PATH} className="font-medium underline">{copy.privacy}</Link>
                    : part === "{terms}" ? <Link key={index} to={TERMS_OF_SERVICE_PATH} className="font-medium underline">{copy.terms}</Link>
                    : part,
                  )}
                </span>
              </label>
            )}
            {guestEmail && <TurnstileWidget siteKey={TURNSTILE_KEY} onToken={setCaptcha} resetSignal={captchaReset} />}

            {error && <p role="alert" className="rounded-xl bg-[#fbeae8] px-4 py-3 text-sm font-medium text-danger">{error}</p>}
            {ready && (
              <button type="submit" className="btn btn-primary mt-auto w-full" disabled={state === "saving"}>
                {state === "saving" ? copy.sending : copy.submit}
              </button>
            )}
          </form>
        )}
      </div>
    </dialog>
  );
}
