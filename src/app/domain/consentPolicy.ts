export type ConsentContext = "sign-up" | "alert" | "watch";

export const MINIMUM_USER_AGE = 16;
export const PRIVACY_POLICY_PATH = "/privacy";
export const TERMS_OF_SERVICE_PATH = "/terms";

const CONSENT_ERROR_MESSAGES: Record<ConsentContext, string> = {
  "sign-up": `Vui lòng xác nhận bạn từ ${MINIMUM_USER_AGE} tuổi trở lên và đồng ý với Chính sách quyền riêng tư cùng Điều khoản sử dụng trước khi tạo tài khoản.`,
  alert: `Vui lòng xác nhận bạn từ ${MINIMUM_USER_AGE} tuổi trở lên và đồng ý với Chính sách quyền riêng tư cùng Điều khoản sử dụng trước khi đăng ký nhận cảnh báo.`,
  watch: `Vui lòng xác nhận bạn từ ${MINIMUM_USER_AGE} tuổi trở lên và đồng ý với Chính sách quyền riêng tư cùng Điều khoản sử dụng trước khi tạo theo dõi.`,
};

/**
 * Strictly checks that explicit opt-in consent was granted (boolean true only).
 */
export function isExplicitConsentAccepted(accepted: unknown): boolean {
  return accepted === true;
}

/**
 * Validates that the user has explicitly checked the unbundled consent control
 * before submitting personal data or creating a monitoring subscription.
 * Returns undefined when valid, or a localized error message when rejected.
 */
export function validateExplicitConsent(
  accepted: unknown,
  context: ConsentContext = "sign-up",
): string | undefined {
  if (isExplicitConsentAccepted(accepted)) {
    return undefined;
  }
  return CONSENT_ERROR_MESSAGES[context];
}
