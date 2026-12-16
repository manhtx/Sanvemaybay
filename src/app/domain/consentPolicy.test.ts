import { describe, expect, it } from "vitest";
import {
  isExplicitConsentAccepted,
  MINIMUM_USER_AGE,
  PRIVACY_POLICY_PATH,
  TERMS_OF_SERVICE_PATH,
  validateExplicitConsent,
} from "./consentPolicy";

describe("Consent Policy & 16+ Age Boundary (R2)", () => {
  it("defines the 16+ minimum age and legal policy routes", () => {
    expect(MINIMUM_USER_AGE).toBe(16);
    expect(PRIVACY_POLICY_PATH).toBe("/privacy");
    expect(TERMS_OF_SERVICE_PATH).toBe("/terms");
  });

  it("strictly accepts only boolean true for explicit opt-in", () => {
    expect(isExplicitConsentAccepted(true)).toBe(true);
    expect(isExplicitConsentAccepted(false)).toBe(false);
    expect(isExplicitConsentAccepted(undefined)).toBe(false);
    expect(isExplicitConsentAccepted(null)).toBe(false);
    expect(isExplicitConsentAccepted("true")).toBe(false);
    expect(isExplicitConsentAccepted(1)).toBe(false);
  });

  it("rejects unchecked submissions across sign-up, alert, and watch contexts", () => {
    const signUpError = validateExplicitConsent(false, "sign-up");
    const alertError = validateExplicitConsent(false, "alert");
    const watchError = validateExplicitConsent(false, "watch");

    expect(signUpError).toBeTruthy();
    expect(signUpError).toContain("16");
    expect(alertError).toBeTruthy();
    expect(alertError).toContain("16");
    expect(watchError).toBeTruthy();
    expect(watchError).toContain("16");
  });

  it("rejects non-boolean truthy values to prevent implicit consent bypass", () => {
    expect(validateExplicitConsent("yes", "sign-up")).toBeTruthy();
    expect(validateExplicitConsent(1, "alert")).toBeTruthy();
    expect(validateExplicitConsent(undefined, "watch")).toBeTruthy();
    expect(validateExplicitConsent(null, "sign-up")).toBeTruthy();
  });

  it("accepts explicit opt-in (true) across all contexts", () => {
    expect(validateExplicitConsent(true, "sign-up")).toBeUndefined();
    expect(validateExplicitConsent(true, "alert")).toBeUndefined();
    expect(validateExplicitConsent(true, "watch")).toBeUndefined();
    expect(validateExplicitConsent(true)).toBeUndefined();
  });
});
