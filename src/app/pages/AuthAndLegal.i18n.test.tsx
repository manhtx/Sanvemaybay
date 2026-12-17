import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MINIMUM_USER_AGE,
  PRIVACY_POLICY_PATH,
  TERMS_OF_SERVICE_PATH,
} from "../domain/consentPolicy";
import {
  LOCALE_CHANGE_EVENT,
  LOCALE_DICTIONARIES,
  LOCALE_STORAGE_KEY,
  persistLocale,
  type Locale,
} from "../domain/i18n";
import { AuthPage, type AuthPageProps } from "./AuthPage";
import { PrivacyPage, type PrivacyPageProps } from "./PrivacyPage";
import { TermsPage, type TermsPageProps } from "./TermsPage";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function renderWithRouter(
  element: ReturnType<typeof createElement>,
  initialEntry: string,
): string {
  return renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [initialEntry] }, element),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AuthPage, PrivacyPage, and TermsPage bilingual vi/en rendering", () => {
  it("defines symmetrical vi and en authAndLegal dictionary keys", () => {
    expect(LOCALE_DICTIONARIES.vi.authAndLegal).toBeDefined();
    expect(LOCALE_DICTIONARIES.en.authAndLegal).toBeDefined();

    expect(Object.keys(LOCALE_DICTIONARIES.vi.authAndLegal.auth).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.authAndLegal.auth).sort(),
    );
    expect(Object.keys(LOCALE_DICTIONARIES.vi.authAndLegal.privacy).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.authAndLegal.privacy).sort(),
    );
    expect(
      Object.keys(LOCALE_DICTIONARIES.vi.authAndLegal.privacy.subProcessors).sort(),
    ).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.authAndLegal.privacy.subProcessors).sort(),
    );
    expect(
      Object.keys(LOCALE_DICTIONARIES.vi.authAndLegal.privacy.retentionWindows).sort(),
    ).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.authAndLegal.privacy.retentionWindows).sort(),
    );
    expect(Object.keys(LOCALE_DICTIONARIES.vi.authAndLegal.terms).sort()).toEqual(
      Object.keys(LOCALE_DICTIONARIES.en.authAndLegal.terms).sort(),
    );
  });

  it("renders AuthPage sign-in and sign-up explicit consent notices in both vi and en", () => {
    const viSignIn = renderWithRouter(
      createElement<AuthPageProps>(AuthPage, {}),
      "/auth",
    );
    expect(viSignIn).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.auth.title);
    expect(viSignIn).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.auth.submitSignIn);
    expect(viSignIn).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.auth.forgotPasswordLink);
    expect(viSignIn).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.auth.switchToSignUp);

    const enSignIn = renderWithRouter(
      createElement<AuthPageProps>(AuthPage, { locale: "en" }),
      "/auth",
    );
    expect(enSignIn).toContain(LOCALE_DICTIONARIES.en.authAndLegal.auth.title);
    expect(enSignIn).toContain(LOCALE_DICTIONARIES.en.authAndLegal.auth.submitSignIn);
    expect(enSignIn).toContain(LOCALE_DICTIONARIES.en.authAndLegal.auth.forgotPasswordLink);
    expect(enSignIn).toContain(LOCALE_DICTIONARIES.en.authAndLegal.auth.switchToSignUp);

    const viSignUp = renderWithRouter(
      createElement<AuthPageProps>(AuthPage, { locale: "vi", initialMode: "sign-up" }),
      "/auth",
    );
    expect(viSignUp).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.auth.submitSignUp);
    expect(viSignUp).toContain(String(MINIMUM_USER_AGE));
    expect(viSignUp).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.auth.privacyPolicyLink);
    expect(viSignUp).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.auth.termsOfServiceLink);
    expect(viSignUp).toContain(`href="${PRIVACY_POLICY_PATH}"`);
    expect(viSignUp).toContain(`href="${TERMS_OF_SERVICE_PATH}"`);

    const enSignUp = renderWithRouter(
      createElement<AuthPageProps>(AuthPage, { locale: "en", initialMode: "sign-up" }),
      "/auth",
    );
    expect(enSignUp).toContain(LOCALE_DICTIONARIES.en.authAndLegal.auth.submitSignUp);
    expect(enSignUp).toContain(String(MINIMUM_USER_AGE));
    expect(enSignUp).toContain(LOCALE_DICTIONARIES.en.authAndLegal.auth.privacyPolicyLink);
    expect(enSignUp).toContain(LOCALE_DICTIONARIES.en.authAndLegal.auth.termsOfServiceLink);
    expect(enSignUp).toContain(`href="${PRIVACY_POLICY_PATH}"`);
    expect(enSignUp).toContain(`href="${TERMS_OF_SERVICE_PATH}"`);
  });

  it("renders PrivacyPage sub-processors, retention windows, cross-border notice, and AI disclaimer in vi and en", () => {
    const viHtml = renderWithRouter(
      createElement<PrivacyPageProps>(PrivacyPage, {}),
      "/privacy",
    );
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.privacy.title);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.privacy.subProcessorsTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.privacy.crossBorderTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.privacy.retentionTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.privacy.aiDisclaimerTitle);
    expect(viHtml).toContain("run_retention_cleanup");

    const enHtml = renderWithRouter(
      createElement<PrivacyPageProps>(PrivacyPage, { locale: "en" }),
      "/privacy",
    );
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.privacy.title);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.privacy.subProcessorsTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.privacy.crossBorderTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.privacy.retentionTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.privacy.aiDisclaimerTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.privacy.aiDisclaimerBody);
    expect(enHtml).toContain("run_retention_cleanup");

    for (const processor of ["Supabase", "Cloudflare Turnstile", "Resend", "Telegram", "GitHub"]) {
      expect(enHtml).toContain(processor);
    }
    for (const windowLabel of ["2 days:", "7 days:", "30 days:", "90 days:", "180 days:"]) {
      expect(enHtml).toContain(windowLabel);
    }
  });

  it("renders TermsPage minimum-age terms and service disclosures in vi and en, and reads stored locale", () => {
    const viHtml = renderWithRouter(
      createElement<TermsPageProps>(TermsPage, {}),
      "/terms",
    );
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.terms.title);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.terms.minAgeTitle);
    expect(viHtml).toContain(LOCALE_DICTIONARIES.vi.authAndLegal.terms.minAgeBody);
    expect(viHtml).toContain("16+");

    const storage = createMemoryStorage();
    const dispatchEvent = vi.fn();
    vi.stubGlobal("document", { documentElement: { lang: "vi" } });
    vi.stubGlobal("window", {
      localStorage: storage,
      dispatchEvent,
    });

    persistLocale("en", storage);
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    const dispatchedEvent = dispatchEvent.mock.calls[0]?.[0] as CustomEvent<{ locale: Locale }>;
    expect(dispatchedEvent.type).toBe(LOCALE_CHANGE_EVENT);
    expect(dispatchedEvent.detail).toEqual({ locale: "en" });

    const enHtml = renderWithRouter(
      createElement<TermsPageProps>(TermsPage, {}),
      "/terms",
    );
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.terms.title);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.terms.minAgeTitle);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.terms.minAgeBody);
    expect(enHtml).toContain(LOCALE_DICTIONARIES.en.authAndLegal.terms.privacyLink);
    expect(enHtml).toContain("16+");
  });
});
