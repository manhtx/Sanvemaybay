import { useEffect, useState } from "react";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export interface DataRightsPanelProps {
  signedIn?: boolean;
  locale?: Locale;
}

type DataRightsStatusKey =
  | "exportError"
  | "exportSuccess"
  | "deleteError"
  | "deleteSuccess";

export function DataRightsPanel({
  signedIn: initialSignedIn = false,
  locale: controlledLocale,
}: DataRightsPanelProps) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      setInternalLocale(normalizeLocale(detail?.locale ?? readStoredLocale()));
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const copy = getDictionary(activeLocale).dataRightsPanel;

  const [signedIn, setSignedIn] = useState(initialSignedIn);
  const [confirmation, setConfirmation] = useState("");
  const [statusKey, setStatusKey] = useState<DataRightsStatusKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSignedIn(initialSignedIn);
  }, [initialSignedIn]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  async function exportData() {
    setBusy(true);
    setStatusKey(null);
    const { data, error } = await supabase.functions.invoke("manage-user-data", { body: { action: "export" } });
    if (error || !data?.export) {
      setStatusKey("exportError");
    } else {
      const blob = new Blob([JSON.stringify(data.export, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `farely-data-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setStatusKey("exportSuccess");
    }
    setBusy(false);
  }

  async function deleteAccount() {
    if (confirmation !== "DELETE_MY_ACCOUNT") return;
    setBusy(true);
    setStatusKey(null);
    const { data, error } = await supabase.functions.invoke("manage-user-data", {
      body: { action: "delete", confirmation },
    });
    if (error || data?.deleted !== true) {
      setStatusKey("deleteError");
    } else {
      await supabase.auth.signOut();
      setSignedIn(false);
      setConfirmation("");
      setStatusKey("deleteSuccess");
    }
    setBusy(false);
  }

  const status = statusKey ? copy[statusKey] : "";

  return (
    <section className="mt-8 rounded-[14px] border border-[#dddddd] bg-[#f7f7f7] p-5" aria-labelledby="data-rights-heading">
      <h2 id="data-rights-heading" className="text-base font-bold text-[#222222]">{copy.title}</h2>
      {!signedIn ? (
        <p className="mt-2 text-sm text-[#6a6a6a]">{copy.signInPrompt}</p>
      ) : (
        <div className="mt-4 space-y-5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void exportData()}
            className="min-h-11 rounded-lg border border-[#0084e6] bg-[#0084e6]/10 px-4 font-semibold text-xs text-[#0084e6] hover:bg-[#0084e6]/20 disabled:opacity-50 transition cursor-pointer"
          >
            {copy.exportButton}
          </button>
          <div className="border-t border-[#dddddd] pt-5">
            <p className="text-xs text-[#6a6a6a]">
              {copy.deleteWarningPrefix}{" "}
              <code className="text-red-700 font-mono font-bold">DELETE_MY_ACCOUNT</code>{" "}
              {copy.deleteWarningSuffix}
            </p>
            <input
              aria-label={copy.deleteConfirmationAriaLabel}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              className="mt-3 w-full rounded-lg border border-[#dddddd] bg-white px-3 py-2 text-xs text-[#222222] focus:border-red-600 focus:outline-none"
            />
            <button
              type="button"
              disabled={busy || confirmation !== "DELETE_MY_ACCOUNT"}
              onClick={() => void deleteAccount()}
              className="mt-3 min-h-11 rounded-lg border border-red-300 bg-red-50 px-4 font-semibold text-xs text-red-700 hover:bg-red-100 disabled:opacity-40 transition cursor-pointer"
            >
              {copy.deleteButton}
            </button>
          </div>
        </div>
      )}
      {status && <p role="status" className="mt-4 text-xs text-[#222222]">{status}</p>}
    </section>
  );
}
