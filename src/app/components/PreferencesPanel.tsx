import { FormEvent, useEffect, useState } from "react";
import {
  CURRENCY_OPTIONS,
  REFERENCE_RATE_AS_OF,
  convertFromVnd,
  normalizeCurrency,
  type SupportedCurrency,
} from "../domain/currency";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import {
  getPreferredCurrency,
  getUserPreferences,
  loadRemoteUserPreferences,
  normalizePreferences,
  saveRemoteUserPreferences,
  saveUserPreferences,
  type UserPreferences,
} from "../lib/preferences";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

export const PREFERRED_CURRENCY_OPTIONS = CURRENCY_OPTIONS;

export const HOME_AIRPORT_OPTIONS = [
  { code: "HAN", label: "HAN — Hà Nội" },
  { code: "SGN", label: "SGN — TP. Hồ Chí Minh" },
  { code: "DAD", label: "DAD — Đà Nẵng" },
  { code: "HPH", label: "HPH — Hải Phòng" },
] as const;

export const MAX_STOPS_OPTIONS = [
  { value: 0, label: "Bay thẳng (0 điểm dừng)" },
  { value: 1, label: "Tối đa 1 điểm dừng" },
  { value: 2, label: "Tối đa 2 điểm dừng" },
] as const;

export const FAVORITE_REGION_OPTIONS = [
  { id: "domestic", label: "Nội địa" },
  { id: "asia", label: "Châu Á" },
  { id: "europe", label: "Châu Âu" },
  { id: "oceania", label: "Châu Đại Dương" },
  { id: "americas", label: "Châu Mỹ" },
  { id: "middle_east", label: "Trung Đông" },
  { id: "africa", label: "Châu Phi" },
] as const;

export interface SavePreferencesDeps {
  saveLocal?: typeof saveUserPreferences;
  saveRemote?: typeof saveRemoteUserPreferences;
  storage?: Storage;
}

export interface SavePreferencesResult {
  preferences: UserPreferences;
  remoteSaved: boolean;
}

/**
 * Normalizes and persists user travel preferences locally and, when authenticated, remotely.
 */
export async function persistUserPreferences(
  draft: Partial<UserPreferences>,
  isAuthenticated: boolean,
  deps: SavePreferencesDeps = {},
): Promise<SavePreferencesResult> {
  const saveLocal = deps.saveLocal ?? saveUserPreferences;
  const saveRemote = deps.saveRemote ?? saveRemoteUserPreferences;

  const saved = saveLocal(draft, deps.storage);
  const normalized = normalizePreferences(saved);

  if (!isAuthenticated) {
    return { preferences: normalized, remoteSaved: false };
  }

  const remoteSaved = await saveRemote(normalized);
  return { preferences: normalized, remoteSaved };
}

/**
 * Toggles a region identifier in a favorite-regions selection list.
 */
export function toggleFavoriteRegion(current: string[], region: string): string[] {
  if (current.includes(region)) {
    return current.filter((item) => item !== region);
  }
  return [...current, region];
}

interface PreferencesPanelProps {
  signedIn?: boolean;
  locale?: Locale;
}

type PreferencesStatusKey =
  | "statusSavedSynced"
  | "statusSavedLocalSyncFailed"
  | "statusSavedGuest";

export function PreferencesPanel({ signedIn, locale: controlledLocale }: PreferencesPanelProps) {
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
  const copy = getDictionary(activeLocale).preferencesPanel;

  const initial = getUserPreferences();
  const [homeAirport, setHomeAirport] = useState(initial.homeAirport);
  const [budgetInput, setBudgetInput] = useState(String(initial.budget));
  const [maxStops, setMaxStops] = useState(initial.maxStops);
  const [favoriteRegions, setFavoriteRegions] = useState<string[]>(initial.favoriteRegions);
  const [allowSelfTransfer, setAllowSelfTransfer] = useState(initial.allowSelfTransfer);
  const [preferredCurrency, setPreferredCurrency] = useState<SupportedCurrency>(() =>
    getPreferredCurrency(initial),
  );
  const [sessionAuthenticated, setSessionAuthenticated] = useState(Boolean(signedIn));
  const [saving, setSaving] = useState(false);
  const [statusKey, setStatusKey] = useState<PreferencesStatusKey | null>(null);

  useEffect(() => {
    if (typeof signedIn === "boolean") {
      setSessionAuthenticated(signedIn);
    } else if (isSupabaseConfigured) {
      void supabase.auth.getSession().then(({ data }) => {
        setSessionAuthenticated(Boolean(data.session));
      });
    }
  }, [signedIn]);

  useEffect(() => {
    if (!sessionAuthenticated) return;
    let active = true;
    void loadRemoteUserPreferences().then((remote) => {
      if (!active || !remote) return;
      const synced = saveUserPreferences({
        ...remote,
        preferredCurrency: remote.preferredCurrency ?? getPreferredCurrency(getUserPreferences()),
      });
      setHomeAirport(synced.homeAirport);
      setBudgetInput(String(synced.budget));
      setMaxStops(synced.maxStops);
      setFavoriteRegions(synced.favoriteRegions);
      setAllowSelfTransfer(synced.allowSelfTransfer);
      setPreferredCurrency(getPreferredCurrency(synced));
    });
    return () => {
      active = false;
    };
  }, [sessionAuthenticated]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setStatusKey(null);

    const parsedBudget = Number(budgetInput);
    const { preferences, remoteSaved } = await persistUserPreferences(
      {
        homeAirport,
        budget: parsedBudget,
        maxStops,
        favoriteRegions,
        allowSelfTransfer,
        preferredCurrency,
      },
      sessionAuthenticated,
    );

    setHomeAirport(preferences.homeAirport);
    setBudgetInput(String(preferences.budget));
    setMaxStops(preferences.maxStops);
    setFavoriteRegions(preferences.favoriteRegions);
    setAllowSelfTransfer(preferences.allowSelfTransfer);
    setPreferredCurrency(getPreferredCurrency(preferences));

    if (sessionAuthenticated) {
      setStatusKey(remoteSaved ? "statusSavedSynced" : "statusSavedLocalSyncFailed");
    } else {
      setStatusKey("statusSavedGuest");
    }

    setSaving(false);
  }

  const airportOptions = HOME_AIRPORT_OPTIONS.some((opt) => opt.code === homeAirport)
    ? HOME_AIRPORT_OPTIONS
    : [...HOME_AIRPORT_OPTIONS, { code: homeAirport, label: homeAirport }];
  const status = statusKey ? copy[statusKey] : "";

  return (
    <section
      className="mt-6 rounded-[14px] border border-[#dddddd] bg-[#f7f7f7] p-5"
      aria-labelledby="preferences-heading"
    >
      <div className="mb-4">
        <h2 id="preferences-heading" className="text-base font-bold text-[#222222]">
          {copy.title}
        </h2>
        <p className="mt-1 text-xs text-[#6a6a6a]">
          {sessionAuthenticated ? copy.subtitleSignedIn : copy.subtitleGuest}
        </p>
      </div>

      <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
        <div>
          <label
            htmlFor="pref-home-airport"
            className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a] mb-1.5"
          >
            {copy.homeAirportLabel}
          </label>
          <select
            id="pref-home-airport"
            aria-label={copy.homeAirportLabel}
            value={homeAirport}
            onChange={(event) => setHomeAirport(event.target.value)}
            className="w-full rounded-lg border border-[#dddddd] bg-white px-3 py-2 text-sm text-[#222222] focus:border-[#0084e6] focus:outline-none focus:ring-1 focus:ring-[#0084e6]"
          >
            {airportOptions.map((option) => (
              <option key={option.code} value={option.code}>
                {copy.homeAirports[option.code as keyof typeof copy.homeAirports] ?? option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="pref-budget"
            className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a] mb-1.5"
          >
            {copy.budgetLabel}
          </label>
          <input
            id="pref-budget"
            aria-label={copy.budgetLabel}
            type="number"
            min={500000}
            step={500000}
            value={budgetInput}
            onChange={(event) => setBudgetInput(event.target.value)}
            className="w-full rounded-lg border border-[#dddddd] bg-white px-3 py-2 text-sm text-[#222222] focus:border-[#0084e6] focus:outline-none focus:ring-1 focus:ring-[#0084e6]"
          />
          {Number.isFinite(Number(budgetInput)) && Number(budgetInput) > 0 && (
            <p className="mt-1 text-xs text-[#6a6a6a]">
              {copy.budgetCapPrefix}{" "}
              {Number(budgetInput).toLocaleString(activeLocale === "en" ? "en-US" : "vi-VN")} đ
              {preferredCurrency !== "VND" && (
                <span>
                  {" "}
                  (≈ {convertFromVnd(Number(budgetInput), preferredCurrency).formatted}{" "}
                  {copy.budgetReferenceSuffix})
                </span>
              )}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="pref-currency"
            className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a] mb-1.5"
          >
            {copy.currencyLabel}
          </label>
          <select
            id="pref-currency"
            aria-label={copy.currencyLabel}
            value={preferredCurrency}
            onChange={(event) => setPreferredCurrency(normalizeCurrency(event.target.value))}
            className="w-full rounded-lg border border-[#dddddd] bg-white px-3 py-2 text-sm text-[#222222] focus:border-[#0084e6] focus:outline-none focus:ring-1 focus:ring-[#0084e6]"
          >
            {PREFERRED_CURRENCY_OPTIONS.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-[#6a6a6a]">
            {copy.currencyNotePrefix} ({REFERENCE_RATE_AS_OF.slice(0, 10)}).
          </p>
        </div>

        <div>
          <label
            htmlFor="pref-max-stops"
            className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a] mb-1.5"
          >
            {copy.maxStopsLabel}
          </label>
          <select
            id="pref-max-stops"
            aria-label={copy.maxStopsLabel}
            value={maxStops}
            onChange={(event) => setMaxStops(Number(event.target.value))}
            className="w-full rounded-lg border border-[#dddddd] bg-white px-3 py-2 text-sm text-[#222222] focus:border-[#0084e6] focus:outline-none focus:ring-1 focus:ring-[#0084e6]"
          >
            {MAX_STOPS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {copy.maxStopsOptions[String(option.value) as keyof typeof copy.maxStopsOptions] ??
                  option.label}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a] mb-2">
            {copy.favoriteRegionsLabel}
          </legend>
          <div className="flex flex-wrap gap-2">
            {FAVORITE_REGION_OPTIONS.map((region) => {
              const checked = favoriteRegions.includes(region.id);
              return (
                <label
                  key={region.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition ${
                    checked
                      ? "border-[#0084e6] bg-[#0084e6]/10 text-[#0084e6]"
                      : "border-[#dddddd] bg-white text-[#222222] hover:bg-[#ebebeb]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => setFavoriteRegions((prev) => toggleFavoriteRegion(prev, region.id))}
                    className="accent-[#0084e6]"
                  />
                  <span>{copy.regions[region.id as keyof typeof copy.regions] ?? region.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="rounded-lg border border-[#dddddd] bg-white p-3">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              id="pref-allow-self-transfer"
              type="checkbox"
              checked={allowSelfTransfer}
              onChange={(event) => setAllowSelfTransfer(event.target.checked)}
              className="mt-0.5 accent-[#0084e6]"
            />
            <span>
              <span className="block text-xs font-bold text-[#222222]">
                {copy.allowSelfTransferTitle}
              </span>
              <span className="block text-xs text-[#6a6a6a] mt-0.5">
                {copy.allowSelfTransferDescription}
              </span>
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-[#0084e6] hover:bg-[#006ec4] active:bg-[#005ba3] disabled:opacity-50 py-2.5 text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer shadow-sm"
        >
          {saving ? copy.savingButton : copy.saveButton}
        </button>

        {status && (
          <p role="status" className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg">
            {status}
          </p>
        )}
      </form>
    </section>
  );
}
