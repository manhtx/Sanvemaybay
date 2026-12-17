import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router";
import { supabase, isSupabaseConfigured } from "../lib/supabase";
import { PASSWORD_MAX_LENGTH, safeAuthError, SIGN_UP_PASSWORD_MIN_LENGTH, validateAuthCredentials } from "../domain/authPolicy";
import { MINIMUM_USER_AGE, PRIVACY_POLICY_PATH, TERMS_OF_SERVICE_PATH, validateExplicitConsent } from "../domain/consentPolicy";
import {
  getDictionary,
  LOCALE_CHANGE_EVENT,
  normalizeLocale,
  readStoredLocale,
  type Locale,
} from "../domain/i18n";
import { DataRightsPanel } from "../components/DataRightsPanel";
import { PreferencesPanel } from "../components/PreferencesPanel";

export type AuthMode = "sign-in" | "sign-up" | "forgot-password" | "reset-password";

export interface AuthPageProps {
  locale?: Locale;
  initialMode?: AuthMode;
}

export function AuthPage({
  locale: controlledLocale,
  initialMode = "sign-in",
}: AuthPageProps = {}) {
  const [internalLocale, setInternalLocale] = useState<Locale>(() => readStoredLocale());
  const activeLocale = controlledLocale ? normalizeLocale(controlledLocale) : internalLocale;
  const copy = getDictionary(activeLocale).authAndLegal.auth;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    const handleLocaleEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ locale?: Locale }>).detail;
      const next = normalizeLocale(detail?.locale ?? readStoredLocale());
      setInternalLocale(next);
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
    return () => window.removeEventListener(LOCALE_CHANGE_EVENT, handleLocaleEvent);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => {
      setSignedIn(Boolean(data.session));
      setUserEmail(data.session?.user?.email ?? null);
    });

    // Check for password recovery hash
    const hash = window.location.hash;
    if (hash.includes("type=recovery")) {
      setMode("reset-password");
    }
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!isSupabaseConfigured) {
      setError(copy.supabaseNotConfiguredError);
      return;
    }

    if (mode === "forgot-password") {
      if (!email.trim() || !email.includes("@")) {
        setError(copy.invalidEmailError);
        return;
      }
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth#type=recovery`,
      });
      if (resetError) {
        setError(copy.resetEmailSendError);
      } else {
        setMessage(copy.resetEmailSentMessage);
      }
      return;
    }

    if (mode === "reset-password") {
      if (!newPassword || newPassword.length < SIGN_UP_PASSWORD_MIN_LENGTH) {
        setError(`${copy.newPasswordTooShortPrefix} ${SIGN_UP_PASSWORD_MIN_LENGTH} ${copy.newPasswordTooShortSuffix}`);
        return;
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) {
        setError(copy.passwordUpdateError);
      } else {
        setMessage(copy.passwordUpdatedMessage);
        setMode("sign-in");
        setPassword("");
        setNewPassword("");
      }
      return;
    }

    const validationError = validateAuthCredentials(email, password, mode);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (mode === "sign-up") {
      const consentError = validateExplicitConsent(consentAccepted, "sign-up");
      if (consentError) {
        setError(consentError);
        return;
      }
    }

    const result = mode === "sign-in"
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({ email: email.trim(), password });

    if (result.error) {
      setError(safeAuthError(mode));
      return;
    }

    if (mode === "sign-up" && !result.data.session) {
      setMessage(copy.signUpConfirmEmailMessage);
    } else {
      setSignedIn(true);
      setUserEmail(result.data.session?.user?.email ?? email.trim());
      setMessage(copy.signInSuccessMessage);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setSignedIn(false);
    setUserEmail(null);
    setMessage(copy.signedOutMessage);
  }

  return (
    <main className="min-h-screen bg-white pt-28 pb-20 px-4 text-[#222222]">
      <div className="mx-auto max-w-md rounded-[14px] border border-[#dddddd] bg-white p-6 sm:p-8 shadow-sm">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#222222] mb-2 tracking-tight">{copy.title}</h1>
        <p className="text-[#6a6a6a] text-xs sm:text-sm mb-6 leading-relaxed">
          {copy.subtitle}
        </p>

        {signedIn ? (
          <div className="space-y-5">
            <div className="rounded-[14px] border border-emerald-200 bg-emerald-50/70 p-4">
              <span className="text-xs text-[#6a6a6a] block mb-1">{copy.signedInEmailLabel}</span>
              <p className="text-emerald-800 font-bold text-sm" role="status">
                {userEmail || copy.fallbackUserLabel}
              </p>
            </div>

            <div className="flex gap-2">
              <Link
                to="/watch"
                className="flex-1 text-center rounded-lg bg-[#f7f7f7] hover:bg-[#ebebeb] py-2.5 text-xs font-bold text-[#222222] transition border border-[#dddddd]"
              >
                {copy.manageWatchLink}
              </Link>
              <Link
                to="/saved"
                className="flex-1 text-center rounded-lg bg-[#f7f7f7] hover:bg-[#ebebeb] py-2.5 text-xs font-bold text-[#222222] transition border border-[#dddddd]"
              >
                {copy.savedDealsLink}
              </Link>
            </div>

            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full rounded-lg bg-[#f7f7f7] hover:bg-[#ebebeb] py-2.5 text-xs font-bold text-[#222222] transition border border-[#dddddd] cursor-pointer"
            >
              {copy.signOutButton}
            </button>

            {/* Account Deletion and Data Export */}
            <DataRightsPanel />
          </div>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="space-y-4">
            {mode === "reset-password" ? (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a] mb-1.5">
                  {copy.newPasswordLabel}
                </label>
                <input
                  aria-label={copy.newPasswordLabel}
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={SIGN_UP_PASSWORD_MIN_LENGTH}
                  maxLength={PASSWORD_MAX_LENGTH}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={`${copy.newPasswordPlaceholderPrefix} ${SIGN_UP_PASSWORD_MIN_LENGTH} ${copy.newPasswordPlaceholderSuffix}`}
                  className="w-full bg-white border border-[#dddddd] rounded-lg px-3 py-2 text-sm text-[#222222] focus:outline-none focus:border-[#0084e6] focus:ring-1 focus:ring-[#0084e6]"
                />
              </div>
            ) : mode === "forgot-password" ? (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a] mb-1.5">
                  {copy.accountEmailLabel}
                </label>
                <input
                  aria-label={copy.emailAriaLabel}
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your-email@example.com"
                  className="w-full bg-white border border-[#dddddd] rounded-lg px-3 py-2 text-sm text-[#222222] focus:outline-none focus:border-[#0084e6] focus:ring-1 focus:ring-[#0084e6]"
                />
                <p className="text-xs text-[#6a6a6a] mt-2">
                  {copy.forgotPasswordHint}
                </p>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="auth-email-input" className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a] mb-1.5">
                    {copy.emailLabel}
                  </label>
                  <input
                    id="auth-email-input"
                    aria-label={copy.emailAriaLabel}
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your-email@example.com"
                    className="w-full bg-white border border-[#dddddd] rounded-lg px-3 py-2 text-sm text-[#222222] focus:outline-none focus:border-[#0084e6] focus:ring-1 focus:ring-[#0084e6]"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label htmlFor="auth-password-input" className="block text-xs font-bold uppercase tracking-wider text-[#6a6a6a]">
                      {copy.passwordLabel}
                    </label>
                    {mode === "sign-in" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot-password");
                          setError("");
                          setMessage("");
                        }}
                        className="text-xs text-[#0084e6] hover:underline font-medium"
                      >
                        {copy.forgotPasswordLink}
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password-input"
                    aria-label={copy.passwordAriaLabel}
                    type="password"
                    autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                    required
                    minLength={mode === "sign-up" ? SIGN_UP_PASSWORD_MIN_LENGTH : 1}
                    maxLength={PASSWORD_MAX_LENGTH}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-white border border-[#dddddd] rounded-lg px-3 py-2 text-sm text-[#222222] focus:outline-none focus:border-[#0084e6] focus:ring-1 focus:ring-[#0084e6]"
                  />
                </div>

                {mode === "sign-up" && (
                  <>
                    <p className="text-xs text-[#6a6a6a]">
                      {copy.passwordMinLengthPrefix} {SIGN_UP_PASSWORD_MIN_LENGTH} {copy.passwordMinLengthSuffix}
                    </p>
                    <div className="rounded-lg border border-[#dddddd] bg-[#f7f7f7] p-3">
                      <label htmlFor="auth-signup-consent" className="flex items-start gap-2.5 cursor-pointer text-xs text-[#3f3f3f] leading-relaxed">
                        <input
                          id="auth-signup-consent"
                          type="checkbox"
                          checked={consentAccepted}
                          onChange={(e) => setConsentAccepted(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-[#cccccc] text-[#0084e6] focus:ring-[#0084e6] shrink-0"
                        />
                        <span>
                          {copy.consentPrefix}
                          {MINIMUM_USER_AGE}
                          {copy.consentAgeSuffix}
                          <Link to={PRIVACY_POLICY_PATH} className="text-[#0084e6] hover:underline font-medium">
                            {copy.privacyPolicyLink}
                          </Link>
                          {copy.consentAnd}
                          <Link to={TERMS_OF_SERVICE_PATH} className="text-[#0084e6] hover:underline font-medium">
                            {copy.termsOfServiceLink}
                          </Link>
                          {copy.consentPeriod}
                        </span>
                      </label>
                    </div>
                  </>
                )}
              </>
            )}

            {error && (
              <p role="alert" className="text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg text-xs font-medium">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="text-emerald-800 bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg text-xs font-medium">
                {message}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-lg bg-[#0084e6] hover:bg-[#006ec4] active:bg-[#005ba3] py-2.5 text-xs sm:text-sm font-bold text-white transition-colors cursor-pointer shadow-sm"
            >
              {mode === "sign-in"
                ? copy.submitSignIn
                : mode === "sign-up"
                ? copy.submitSignUp
                : mode === "forgot-password"
                ? copy.submitForgotPassword
                : copy.submitResetPassword}
            </button>

            <div className="pt-2 text-center space-y-2">
              {mode === "sign-in" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("sign-up");
                    setConsentAccepted(false);
                    setError("");
                    setMessage("");
                  }}
                  className="text-xs text-[#0084e6] hover:underline font-medium"
                >
                  {copy.switchToSignUp}
                </button>
              )}

              {mode === "sign-up" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("sign-in");
                    setConsentAccepted(false);
                    setError("");
                    setMessage("");
                  }}
                  className="text-xs text-[#0084e6] hover:underline font-medium"
                >
                  {copy.switchToSignIn}
                </button>
              )}

              {mode === "forgot-password" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("sign-in");
                    setConsentAccepted(false);
                    setError("");
                    setMessage("");
                  }}
                  className="text-xs text-[#6a6a6a] hover:text-[#222222]"
                >
                  {copy.backToSignIn}
                </button>
              )}
            </div>
          </form>
        )}

        <PreferencesPanel signedIn={signedIn} />

        <Link
          to="/deals"
          className="block text-center text-[#6a6a6a] text-xs mt-6 hover:text-[#222222]"
        >
          {copy.continueWithoutAuth}
        </Link>
      </div>
    </main>
  );
}
