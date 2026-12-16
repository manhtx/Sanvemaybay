import { Deal } from "../data/deals";
import { matchPromotions, type Promotion } from "./promotionMatching";

export const USER_ENTERED_PROMOTION_EPISTEMIC = "user_entered" as const;

export const USER_ENTERED_PROMOTION_DISCLOSURE_VI =
  "Ưu đãi do bạn tự nhập (user_entered), không phải ưu đãi xác thực từ danh mục đối tác; giá vé quan sát gốc được giữ nguyên.";

export type UserPromotionKind = "fixed" | "percent";

export interface UserPromotionInput {
  /** Optional user-provided bank card or airline voucher label. */
  label?: string;
  /** Discount rule type: fixed VND amount or percentage of fare. */
  kind: UserPromotionKind;
  /** Positive finite VND amount (for fixed) or percentage 1..100 (for percent). */
  amount: number;
  /** Optional positive finite VND cap on discount (typically for percent rules). */
  maxDiscount?: number | null;
  /** Optional non-negative finite VND minimum fare required to apply the rule. */
  minimumFare?: number | null;
}

export interface UserPromotionDraft {
  label: string;
  kind: UserPromotionKind;
  amountText: string;
  maxDiscountText: string;
  minimumFareText: string;
}

export interface UserPromotionValidationResult {
  valid: boolean;
  errors: string[];
  promotion: Promotion | null;
}

export interface UserPromotionEvaluation {
  epistemic: typeof USER_ENTERED_PROMOTION_EPISTEMIC;
  disclosureVi: string;
  hasInput: boolean;
  observedBaseFareVnd: number;
  trueCostBaseVnd: number;
  validation: UserPromotionValidationResult;
  matched: boolean;
  estimatedSavingVnd: number;
  postPromotionFareVnd: number;
  adjustedTrueCostVnd: number;
  reasonVi: string;
}

export interface EvaluateUserPromotionOptions {
  now?: Date;
  baseTrueCostVnd?: number;
}

function parseOptionalPositiveNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return parsed;
}

/**
 * Converts string form draft fields into a `UserPromotionInput`, or `null` when
 * no discount amount has been entered yet.
 */
export function parseUserPromotionDraft(draft: UserPromotionDraft): UserPromotionInput | null {
  const amountTrimmed = draft.amountText.trim();
  if (!amountTrimmed) return null;

  return {
    label: draft.label.trim() || undefined,
    kind: draft.kind,
    amount: Number(amountTrimmed),
    maxDiscount: parseOptionalPositiveNumber(draft.maxDiscountText),
    minimumFare: parseOptionalPositiveNumber(draft.minimumFareText),
  };
}

/**
 * Validates user-entered promotion inputs and normalizes them into a `Promotion`
 * compatible with `matchPromotions` without fabricating catalog metadata.
 */
export function validateUserPromotionInput(
  input: UserPromotionInput,
  now = new Date(),
): UserPromotionValidationResult {
  const errors: string[] = [];

  if (input.kind !== "fixed" && input.kind !== "percent") {
    errors.push("Loại ưu đãi phải là giảm cố định (VND) hoặc giảm theo phần trăm (%).");
  }

  if (typeof input.amount !== "number" || !Number.isFinite(input.amount) || input.amount <= 0) {
    errors.push("Mức giảm phải là số dương hợp lệ.");
  } else if (input.kind === "percent" && input.amount > 100) {
    errors.push("Mức giảm theo phần trăm không được vượt quá 100%.");
  }

  if (input.maxDiscount != null) {
    if (
      typeof input.maxDiscount !== "number" ||
      !Number.isFinite(input.maxDiscount) ||
      input.maxDiscount <= 0
    ) {
      errors.push("Mức giảm tối đa (trần) phải là số dương hợp lệ.");
    }
  }

  if (input.minimumFare != null) {
    if (
      typeof input.minimumFare !== "number" ||
      !Number.isFinite(input.minimumFare) ||
      input.minimumFare < 0
    ) {
      errors.push("Giá vé tối thiểu phải là số không âm hợp lệ.");
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, promotion: null };
  }

  const nowMs = Number.isFinite(now.getTime()) ? now.getTime() : Date.now();
  const validFrom = new Date(nowMs - 86_400_000).toISOString();
  const validUntil = new Date(nowMs + 86_400_000).toISOString();
  const label = typeof input.label === "string" ? input.label.trim() : "";

  const promotion: Promotion = {
    id: "user-entered-promotion",
    provider: label || "Ưu đãi thẻ / voucher bạn tự nhập",
    validFrom,
    validUntil,
    kind: input.kind,
    amount: input.amount,
    maxDiscount: input.maxDiscount != null ? input.maxDiscount : undefined,
    minimumFare:
      input.minimumFare != null && input.minimumFare > 0 ? input.minimumFare : undefined,
    conditions: [USER_ENTERED_PROMOTION_DISCLOSURE_VI],
  };

  return { valid: true, errors: [], promotion };
}

/**
 * Evaluates a user-entered bank card or airline voucher rule against a deal via
 * `matchPromotions`, computing post-promotion fare and adjusted true-cost without
 * mutating the observed base fare.
 */
export function evaluateUserPromotion(
  deal: Pick<Deal, "fromCode" | "toCode" | "airlineCode" | "departDate" | "price"> & {
    realTotal?: number;
  },
  input: UserPromotionInput | null | undefined,
  options: EvaluateUserPromotionOptions = {},
): UserPromotionEvaluation {
  const now = options.now ?? new Date();
  const observedBaseFareVnd =
    typeof deal.price === "number" && Number.isFinite(deal.price) && deal.price > 0
      ? deal.price
      : 0;

  const trueCostBaseVnd =
    typeof options.baseTrueCostVnd === "number" &&
    Number.isFinite(options.baseTrueCostVnd) &&
    options.baseTrueCostVnd >= 0
      ? options.baseTrueCostVnd
      : typeof deal.realTotal === "number" &&
          Number.isFinite(deal.realTotal) &&
          deal.realTotal >= 0
        ? deal.realTotal
        : observedBaseFareVnd;

  if (!input) {
    return {
      epistemic: USER_ENTERED_PROMOTION_EPISTEMIC,
      disclosureVi: USER_ENTERED_PROMOTION_DISCLOSURE_VI,
      hasInput: false,
      observedBaseFareVnd,
      trueCostBaseVnd,
      validation: { valid: false, errors: [], promotion: null },
      matched: false,
      estimatedSavingVnd: 0,
      postPromotionFareVnd: observedBaseFareVnd,
      adjustedTrueCostVnd: trueCostBaseVnd,
      reasonVi: "Chưa nhập ưu đãi thẻ ngân hàng hoặc mã giảm giá.",
    };
  }

  const validation = validateUserPromotionInput(input, now);
  if (!validation.valid || !validation.promotion) {
    return {
      epistemic: USER_ENTERED_PROMOTION_EPISTEMIC,
      disclosureVi: USER_ENTERED_PROMOTION_DISCLOSURE_VI,
      hasInput: true,
      observedBaseFareVnd,
      trueCostBaseVnd,
      validation,
      matched: false,
      estimatedSavingVnd: 0,
      postPromotionFareVnd: observedBaseFareVnd,
      adjustedTrueCostVnd: trueCostBaseVnd,
      reasonVi: validation.errors[0] ?? "Thông tin ưu đãi chưa hợp lệ.",
    };
  }

  const matches = matchPromotions(deal, [validation.promotion], now);
  if (matches.length === 0) {
    const minFare = validation.promotion.minimumFare;
    const reasonVi =
      minFare != null && observedBaseFareVnd < minFare
        ? "Giá vé quan sát chưa đạt mức tối thiểu của ưu đãi bạn nhập."
        : "Ưu đãi bạn nhập chưa áp dụng được cho chặng bay hoặc mức giá này.";

    return {
      epistemic: USER_ENTERED_PROMOTION_EPISTEMIC,
      disclosureVi: USER_ENTERED_PROMOTION_DISCLOSURE_VI,
      hasInput: true,
      observedBaseFareVnd,
      trueCostBaseVnd,
      validation,
      matched: false,
      estimatedSavingVnd: 0,
      postPromotionFareVnd: observedBaseFareVnd,
      adjustedTrueCostVnd: trueCostBaseVnd,
      reasonVi,
    };
  }

  const estimatedSavingVnd = matches[0].estimatedSaving;
  const postPromotionFareVnd = Math.max(0, observedBaseFareVnd - estimatedSavingVnd);
  const adjustedTrueCostVnd = Math.max(0, trueCostBaseVnd - estimatedSavingVnd);

  return {
    epistemic: USER_ENTERED_PROMOTION_EPISTEMIC,
    disclosureVi: USER_ENTERED_PROMOTION_DISCLOSURE_VI,
    hasInput: true,
    observedBaseFareVnd,
    trueCostBaseVnd,
    validation,
    matched: true,
    estimatedSavingVnd,
    postPromotionFareVnd,
    adjustedTrueCostVnd,
    reasonVi: `Áp dụng quy tắc bạn tự nhập (${validation.promotion.provider}).`,
  };
}
