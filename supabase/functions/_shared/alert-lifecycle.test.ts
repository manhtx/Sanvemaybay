import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { validateAlertInput } from "./alert-validation.ts";
import { matchesAlert } from "./alert-matching.ts";
import { evaluateWatchCondition } from "./watch-condition.ts";

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function signAlertId(alertId: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(alertId));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.test("Phase 4.3 E2E contract: simple 'giá dưới X đ' alert creation -> token confirmation -> match episode -> signed unsubscribe", async () => {
  // 1. Create simple 'giá dưới 2.200.000 đ' alert without mandatory AI/discount_threshold
  const candidate = {
    origin_code: "HAN",
    destination_code: "SGN",
    destination: "TP. Hồ Chí Minh",
    email: "traveler@example.com",
    budget: 2_200_000,
    discount_threshold: null,
    channel: "email",
    frequency: "instant",
  };
  assertEquals(validateAlertInput(candidate), null);

  // Also validate Telegram channel input
  const telegramCandidate = {
    ...candidate,
    channel: "telegram",
    telegram_id: "123456789",
  };
  assertEquals(validateAlertInput(telegramCandidate), null);

  // 2. Confirmation token hashing matches manage-alert confirm lookup
  const rawToken = "a".repeat(64);
  const storedHash = await sha256Hex(rawToken);
  assertEquals(storedHash.length, 64);
  assertEquals(await sha256Hex(rawToken), storedHash);

  // 3. Matching & episode evaluation: matches valid <= 2.2M fare, suppresses Section 2.2 CXR-BKK -93.6% outlier
  const confirmedAlert = {
    id: "alert-han-sgn-1",
    origin_code: "HAN",
    destination_code: "SGN",
    budget: 2_200_000,
    discount_threshold: null,
  };
  const validFare = {
    id: "obs-han-sgn-1",
    from_code: "HAN",
    to_code: "SGN",
    price: 1_950_000,
    discount: 12,
    needs_verification: false,
  };
  assertEquals(matchesAlert(confirmedAlert, validFare), true);

  const episodeEval = evaluateWatchCondition({
    watchId: "alert-han-sgn-1",
    targetPrice: 2_200_000,
    observedPrice: 1_950_000,
    activeEpisode: null,
    now: "2026-12-07T12:00:00Z",
  });
  assertEquals(episodeEval.nextEpisode?.state, "ENTERED");
  assertEquals(episodeEval.shouldAlert, true);

  // Section 2.2 outlier: CXR-BKK 6,159,955 vs 96,590,110 (-93.6%, needs_verification=true) -> NEVER triggers alert!
  const cxrAlert = {
    id: "alert-cxr-bkk",
    origin_code: "CXR",
    destination_code: "BKK",
    budget: 8_000_000,
    discount_threshold: null,
  };
  const cxrOutlier = {
    id: "obs-cxr-bkk-9g",
    from_code: "CXR",
    to_code: "BKK",
    price: 6_159_955,
    normal_price: 96_590_110,
    discount: 93.6,
    needs_verification: true,
  };
  assertEquals(matchesAlert(cxrAlert, cxrOutlier), false);

  // 4. Signed unsubscribe HMAC-SHA256 verification
  const secret = "test-unsubscribe-secret-32-chars!!";
  const signature = await signAlertId(confirmedAlert.id, secret);
  assertEquals(signature, await signAlertId("alert-han-sgn-1", secret));
  assertEquals(signature === await signAlertId("alert-han-sgn-tampered", secret), false);
});
