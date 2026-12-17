import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  MINIMUM_USER_AGE,
  PRIVACY_POLICY_PATH,
  TERMS_OF_SERVICE_PATH,
  validateExplicitConsent,
} from "../domain/consentPolicy";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import { WatchModal } from "./WatchModal";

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

describe("WatchModal explicit Decree 13 consent and minimum-age gate", () => {
  it("renders an unchecked consent checkbox linking to /privacy and /terms with the minimum-age notice in vi locale", () => {
    const viDict = LOCALE_DICTIONARIES.vi.watchModal;
    const html = renderStatic(
      createElement(WatchModal, {
        isOpen: true,
        onClose: () => {},
        initialOrigin: "HAN",
        initialDestination: "SGN",
        currentPrice: 2_500_000,
        locale: "vi",
      }),
    );

    const checkboxMatch = html.match(/<input[^>]*id="watch-modal-consent"[^>]*>/);
    expect(checkboxMatch).not.toBeNull();
    expect(checkboxMatch?.[0]).toContain('type="checkbox"');
    expect(checkboxMatch?.[0]).not.toMatch(/\bchecked\b/);

    expect(html).toContain(`href="${PRIVACY_POLICY_PATH}"`);
    expect(html).toContain(`href="${TERMS_OF_SERVICE_PATH}"`);
    expect(html).toContain(String(MINIMUM_USER_AGE));
    expect(html).toContain(viDict.consentPrefix);
    expect(html).toContain(viDict.privacyPolicyLink);
    expect(html).toContain(viDict.consentAnd);
    expect(html).toContain(viDict.termsOfServiceLink);
  });

  it("renders an unchecked consent checkbox linking to /privacy and /terms with the minimum-age notice in en locale", () => {
    const enDict = LOCALE_DICTIONARIES.en.watchModal;
    const html = renderStatic(
      createElement(WatchModal, {
        isOpen: true,
        onClose: () => {},
        initialOrigin: "HAN",
        initialDestination: "SGN",
        currentPrice: 2_500_000,
        locale: "en",
      }),
    );

    const checkboxMatch = html.match(/<input[^>]*id="watch-modal-consent"[^>]*>/);
    expect(checkboxMatch).not.toBeNull();
    expect(checkboxMatch?.[0]).toContain('type="checkbox"');
    expect(checkboxMatch?.[0]).not.toMatch(/\bchecked\b/);

    expect(html).toContain(`href="${PRIVACY_POLICY_PATH}"`);
    expect(html).toContain(`href="${TERMS_OF_SERVICE_PATH}"`);
    expect(html).toContain(String(MINIMUM_USER_AGE));
    expect(html).toContain(enDict.consentPrefix);
    expect(html).toContain(enDict.privacyPolicyLink);
    expect(html).toContain(enDict.consentAnd);
    expect(html).toContain(enDict.termsOfServiceLink);
  });

  it("blocks alert submission via validateExplicitConsent when unchecked and allows only explicit boolean true", () => {
    expect(PRIVACY_POLICY_PATH).toBe("/privacy");
    expect(TERMS_OF_SERVICE_PATH).toBe("/terms");
    expect(MINIMUM_USER_AGE).toBe(16);

    const errorWhenUnchecked = validateExplicitConsent(false, "alert");
    expect(errorWhenUnchecked).toBeTruthy();
    expect(errorWhenUnchecked).toContain(String(MINIMUM_USER_AGE));

    expect(validateExplicitConsent(undefined, "alert")).toBeTruthy();
    expect(validateExplicitConsent("true", "alert")).toBeTruthy();
    expect(validateExplicitConsent(true, "alert")).toBeUndefined();
  });
});
