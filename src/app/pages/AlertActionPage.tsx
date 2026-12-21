import { useEffect, useState } from "react";
import { CheckCircle, LoaderCircle, XCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { manageAlert } from "../data/api";
import {
  getDictionary,
  normalizeLocale,
  type Locale,
} from "../domain/i18n";
import { useLocale } from "../lib/useLocale";

export interface AlertActionPageProps {
  action: "confirm" | "unsubscribe";
  locale?: Locale;
}

function usePageLocale(controlledLocale?: Locale): Locale {
  const locale = useLocale();
  return controlledLocale ? normalizeLocale(controlledLocale) : locale;
}

export function AlertActionPage({ action, locale: controlledLocale }: AlertActionPageProps) {
  const activeLocale = usePageLocale(controlledLocale);
  const dict = getDictionary(activeLocale).alertAction;
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const token = searchParams.get("token") ?? undefined;
    const alertId = searchParams.get("id") ?? undefined;
    const signature = searchParams.get("signature") ?? undefined;
    if ((action === "confirm" && !token) || (action === "unsubscribe" && (!alertId || !signature))) {
      setState("error");
      setMessage(dict.missingTokenError);
      return;
    }
    manageAlert(action, { token, alert_id: alertId, signature })
      .then(() => {
        setState("success");
        setMessage(action === "confirm" ? dict.confirmSuccess : dict.unsubscribeSuccess);
      })
      .catch((error) => {
        setState("error");
        setMessage(error instanceof Error ? error.message : dict.genericError);
      });
  }, [action, dict, searchParams]);

  return (
    <main className="min-h-[75vh] pt-20 px-4 flex justify-center text-ink">
      <section className="h-fit w-full max-w-lg rounded-xl border border-line bg-white p-6 text-center sm:p-8 shadow-sm">
        {state === "loading" && <LoaderCircle className="mx-auto mb-5 h-10 w-10 animate-spin text-forest" />}
        {state === "success" && <CheckCircle className="w-10 h-10 text-forest mx-auto mb-5" />}
        {state === "error" && <XCircle className="w-10 h-10 text-red-600 mx-auto mb-5" />}
        <h1 className="mb-3 mt-3 !text-4xl">
          {state === "loading"
            ? dict.loadingTitle
            : state === "success"
              ? dict.successTitle
              : dict.errorTitle}
        </h1>
        <p className="text-body mb-6">{message || dict.loadingMessage}</p>
        {state !== "loading" && (
          <Link
            to="/"
            className="btn btn-primary mt-6"
          >
            {dict.backHomeCta}
          </Link>
        )}
      </section>
    </main>
  );
}
