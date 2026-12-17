import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import {
  DEAL_SCORE_COMMISSION_BIAS_PERCENT,
  PLAN_TIER_MATRIX,
  type PlanCapability,
} from "../domain/planTiers";
import { AuthPage } from "../pages/AuthPage";
import { PrivacyPage } from "../pages/PrivacyPage";
import { WatchPage } from "../pages/WatchPage";
import { DataRightsPanel } from "./DataRightsPanel";
import { PlanTiersSummary } from "./PlanTiersSummary";
import { PreferencesPanel } from "./PreferencesPanel";

function unescapeHtml(html: string): string {
  return html
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function renderStatic(element: ReturnType<typeof createElement>): string {
  return unescapeHtml(renderToStaticMarkup(element));
}

function stubLocaleStorage(locale: Locale) {
  const store = new Map<string, string>();
  const dispatched: Event[] = [];
  const storage: Storage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
  vi.stubGlobal("window", {
    localStorage: storage,
    dispatchEvent: (event: Event) => {
      dispatched.push(event);
      return true;
    },
  });
  persistLocale(locale, storage);
  expect(store.get(LOCALE_STORAGE_KEY)).toBe(locale);
  return { store, dispatched };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PreferencesPanel, DataRightsPanel, and PlanTiersSummary bilingual vi/en localization", () => {
  it("defines symmetric non-empty vi and en dictionary keys for all three panels", () => {
    const sections = ["preferencesPanel", "dataRightsPanel", "planTiersSummary"] as const;
    for (const section of sections) {
      const viDict = LOCALE_DICTIONARIES.vi[section] as Record<string, unknown>;
      const enDict = LOCALE_DICTIONARIES.en[section] as Record<string, unknown>;
      expect(Object.keys(viDict).sort()).toEqual(Object.keys(enDict).sort());

      for (const [key, viValue] of Object.entries(viDict)) {
        const enValue = enDict[key];
        if (typeof viValue === "string") {
          expect(viValue.trim().length, `empty vi.${section}.${key}`).toBeGreaterThan(0);
          expect(String(enValue).trim().length, `empty en.${section}.${key}`).toBeGreaterThan(0);
        } else if (viValue && typeof viValue === "object") {
          const viNested = viValue as Record<string, string>;
          const enNested = enValue as Record<string, string>;
          expect(Object.keys(viNested).sort()).toEqual(Object.keys(enNested).sort());
          for (const nestedKey of Object.keys(viNested)) {
            expect(viNested[nestedKey].trim().length).toBeGreaterThan(0);
            expect(enNested[nestedKey].trim().length).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("localizes PreferencesPanel for vi and en across guest and signed-in states", () => {
    const viDict = LOCALE_DICTIONARIES.vi.preferencesPanel;
    const enDict = LOCALE_DICTIONARIES.en.preferencesPanel;

    const viGuestHtml = renderStatic(createElement(PreferencesPanel, { signedIn: false }));
    expect(viGuestHtml).toContain(viDict.title);
    expect(viGuestHtml).toContain(viDict.subtitleGuest);
    expect(viGuestHtml).toContain(viDict.homeAirportLabel);
    expect(viGuestHtml).toContain(viDict.homeAirports.HAN);
    expect(viGuestHtml).toContain(viDict.budgetLabel);
    expect(viGuestHtml).toContain(viDict.maxStopsLabel);
    expect(viGuestHtml).toContain(viDict.maxStopsOptions["0"]);
    expect(viGuestHtml).toContain(viDict.favoriteRegionsLabel);
    expect(viGuestHtml).toContain(viDict.regions.asia);
    expect(viGuestHtml).toContain(viDict.allowSelfTransferTitle);
    expect(viGuestHtml).toContain(viDict.saveButton);
    expect(viGuestHtml).not.toContain(enDict.title);

    const { dispatched } = stubLocaleStorage("en");
    expect(dispatched.some((event) => event.type === LOCALE_CHANGE_EVENT)).toBe(true);

    const enGuestHtml = renderStatic(createElement(PreferencesPanel, { signedIn: false }));
    expect(enGuestHtml).toContain(enDict.title);
    expect(enGuestHtml).toContain(enDict.subtitleGuest);
    expect(enGuestHtml).toContain(enDict.homeAirportLabel);
    expect(enGuestHtml).toContain(enDict.homeAirports.HAN);
    expect(enGuestHtml).toContain(enDict.budgetLabel);
    expect(enGuestHtml).toContain(enDict.maxStopsLabel);
    expect(enGuestHtml).toContain(enDict.maxStopsOptions["0"]);
    expect(enGuestHtml).toContain(enDict.favoriteRegionsLabel);
    expect(enGuestHtml).toContain(enDict.regions.asia);
    expect(enGuestHtml).toContain(enDict.allowSelfTransferTitle);
    expect(enGuestHtml).toContain(enDict.saveButton);
    expect(enGuestHtml).not.toContain(viDict.title);

    const enSignedInHtml = renderStatic(createElement(PreferencesPanel, { signedIn: true }));
    expect(enSignedInHtml).toContain(enDict.subtitleSignedIn);
  });

  it("localizes DataRightsPanel and preserves DELETE_MY_ACCOUNT confirmation in vi and en", () => {
    const viDict = LOCALE_DICTIONARIES.vi.dataRightsPanel;
    const enDict = LOCALE_DICTIONARIES.en.dataRightsPanel;

    const viGuestHtml = renderStatic(createElement(DataRightsPanel, { signedIn: false }));
    expect(viGuestHtml).toContain(viDict.title);
    expect(viGuestHtml).toContain(viDict.signInPrompt);
    expect(viGuestHtml).not.toContain(enDict.title);

    const viSignedInHtml = renderStatic(createElement(DataRightsPanel, { signedIn: true }));
    expect(viSignedInHtml).toContain(viDict.exportButton);
    expect(viSignedInHtml).toContain("DELETE_MY_ACCOUNT");
    expect(viSignedInHtml).toContain(viDict.deleteConfirmationAriaLabel);
    expect(viSignedInHtml).toContain(viDict.deleteButton);

    stubLocaleStorage("en");

    const enGuestHtml = renderStatic(createElement(DataRightsPanel, { signedIn: false }));
    expect(enGuestHtml).toContain(enDict.title);
    expect(enGuestHtml).toContain(enDict.signInPrompt);
    expect(enGuestHtml).not.toContain(viDict.title);

    const enSignedInHtml = renderStatic(createElement(DataRightsPanel, { signedIn: true }));
    expect(enSignedInHtml).toContain(enDict.exportButton);
    expect(enSignedInHtml).toContain(enDict.deleteWarningPrefix);
    expect(enSignedInHtml).toContain("DELETE_MY_ACCOUNT");
    expect(enSignedInHtml).toContain(enDict.deleteWarningSuffix);
    expect(enSignedInHtml).toContain(enDict.deleteConfirmationAriaLabel);
    expect(enSignedInHtml).toContain(enDict.deleteButton);
    expect(enSignedInHtml).not.toContain(viDict.deleteButton);
  });

  it("localizes PlanTiersSummary in vi and en while preserving 0% commission-bias invariant", () => {
    const viDict = LOCALE_DICTIONARIES.vi.planTiersSummary;
    const enDict = LOCALE_DICTIONARIES.en.planTiersSummary;

    const viHtml = renderStatic(createElement(PlanTiersSummary, { activeWatchCount: 2 }));
    expect(viHtml).toContain(viDict.title);
    expect(viHtml).toContain(viDict.tierDescriptions.free);
    expect(viHtml).toContain(viDict.tierDescriptions.premium);
    expect(viHtml).toContain(`${DEAL_SCORE_COMMISSION_BIAS_PERCENT}%`);
    expect(viHtml).toContain(viDict.commissionBiasSuffix);
    expect(viHtml).toContain(`(${viDict.activeWatchCountPrefix} 2/5)`);
    expect(viHtml).not.toContain(enDict.title);

    stubLocaleStorage("en");

    const enHtml = renderStatic(createElement(PlanTiersSummary, { activeWatchCount: 2 }));
    expect(enHtml).toContain(enDict.title);
    expect(enHtml).toContain(enDict.tierDescriptions.free);
    expect(enHtml).toContain(enDict.tierDescriptions.premium);
    expect(enHtml).toContain(`${DEAL_SCORE_COMMISSION_BIAS_PERCENT}%`);
    expect(enHtml).toContain(enDict.commissionBiasPrefix);
    expect(enHtml).toContain(enDict.commissionBiasSuffix);
    expect(enHtml).toContain(`(${enDict.activeWatchCountPrefix} 2/5)`);
    expect(enHtml).toContain(enDict.unlimitedWatchAlerts);
    expect(enHtml).toContain(enDict.capabilityColumn);
    expect(enHtml).not.toContain(viDict.title);

    for (const capability of Object.keys(PLAN_TIER_MATRIX.free.capabilities) as PlanCapability[]) {
      expect(enHtml).toContain(enDict.capabilities[capability]);
    }

    const lowerEn = enHtml.toLowerCase();
    expect(lowerEn).not.toContain("checkout");
    expect(lowerEn).not.toContain("billing");
    expect(lowerEn).not.toContain("subscribe");
    expect(lowerEn).not.toContain("upgrade");
  });

  it("propagates stored EN locale to panels rendered inside AuthPage, PrivacyPage, and WatchPage", () => {
    stubLocaleStorage("en");

    const authHtml = renderStatic(
      createElement(MemoryRouter, { initialEntries: ["/auth"] }, createElement(AuthPage)),
    );
    expect(authHtml).toContain(LOCALE_DICTIONARIES.en.preferencesPanel.title);
    expect(authHtml).toContain(LOCALE_DICTIONARIES.en.preferencesPanel.saveButton);

    const privacyHtml = renderStatic(
      createElement(MemoryRouter, { initialEntries: ["/privacy"] }, createElement(PrivacyPage)),
    );
    expect(privacyHtml).toContain(LOCALE_DICTIONARIES.en.dataRightsPanel.title);
    expect(privacyHtml).toContain(LOCALE_DICTIONARIES.en.dataRightsPanel.signInPrompt);

    const watchHtml = renderStatic(
      createElement(MemoryRouter, { initialEntries: ["/watch"] }, createElement(WatchPage)),
    );
    expect(watchHtml).toContain(LOCALE_DICTIONARIES.en.planTiersSummary.title);
    expect(watchHtml).toContain(LOCALE_DICTIONARIES.en.planTiersSummary.commissionBiasSuffix);
  });
});
