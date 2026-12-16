import { describe, expect, it } from "vitest";
import {
  USER_ENTERED_PROMOTION_DISCLOSURE_VI,
  USER_ENTERED_PROMOTION_EPISTEMIC,
  evaluateUserPromotion,
  parseUserPromotionDraft,
  validateUserPromotionInput,
} from "./userPromotionInput";

const baseDeal = Object.freeze({
  fromCode: "SGN",
  toCode: "NRT",
  airlineCode: "VN",
  departDate: "2026-10-10",
  price: 5_000_000,
  realTotal: 5_750_000,
});

const fixedNow = new Date("2026-09-01T00:00:00Z");

describe("userPromotionInput", () => {
  it("evaluates a valid fixed VND user promotion without mutating the observed base fare", () => {
    const result = evaluateUserPromotion(
      baseDeal,
      {
        label: "Thẻ VIB Premier",
        kind: "fixed",
        amount: 500_000,
        minimumFare: 3_000_000,
      },
      { now: fixedNow, baseTrueCostVnd: 5_800_000 },
    );

    expect(result.epistemic).toBe(USER_ENTERED_PROMOTION_EPISTEMIC);
    expect(result.disclosureVi).toBe(USER_ENTERED_PROMOTION_DISCLOSURE_VI);
    expect(result.hasInput).toBe(true);
    expect(result.validation.valid).toBe(true);
    expect(result.matched).toBe(true);
    expect(result.observedBaseFareVnd).toBe(5_000_000);
    expect(result.trueCostBaseVnd).toBe(5_800_000);
    expect(result.estimatedSavingVnd).toBe(500_000);
    expect(result.postPromotionFareVnd).toBe(4_500_000);
    expect(result.adjustedTrueCostVnd).toBe(5_300_000);
    expect(baseDeal.price).toBe(5_000_000);
  });

  it("evaluates a capped percent user promotion via matchPromotions", () => {
    const result = evaluateUserPromotion(
      baseDeal,
      {
        label: "Voucher hãng 20%",
        kind: "percent",
        amount: 20,
        maxDiscount: 600_000,
      },
      { now: fixedNow },
    );

    expect(result.validation.valid).toBe(true);
    expect(result.matched).toBe(true);
    // 20% of 5,000,000 is 1,000,000, capped at 600,000
    expect(result.estimatedSavingVnd).toBe(600_000);
    expect(result.postPromotionFareVnd).toBe(4_400_000);
    expect(result.adjustedTrueCostVnd).toBe(5_150_000);
  });

  it("does not apply discount when observed fare is below minimumFare", () => {
    const result = evaluateUserPromotion(
      baseDeal,
      {
        label: "Thẻ Techcombank",
        kind: "fixed",
        amount: 400_000,
        minimumFare: 6_000_000,
      },
      { now: fixedNow },
    );

    expect(result.validation.valid).toBe(true);
    expect(result.matched).toBe(false);
    expect(result.estimatedSavingVnd).toBe(0);
    expect(result.postPromotionFareVnd).toBe(5_000_000);
    expect(result.adjustedTrueCostVnd).toBe(5_750_000);
    expect(result.reasonVi).toContain("tối thiểu");
  });

  it("rejects non-positive, non-finite, and out-of-range promotion inputs", () => {
    expect(
      validateUserPromotionInput({ kind: "fixed", amount: 0 }, fixedNow).valid,
    ).toBe(false);
    expect(
      validateUserPromotionInput({ kind: "fixed", amount: -100_000 }, fixedNow).valid,
    ).toBe(false);
    expect(
      validateUserPromotionInput({ kind: "fixed", amount: Number.NaN }, fixedNow).valid,
    ).toBe(false);
    expect(
      validateUserPromotionInput({ kind: "fixed", amount: Number.POSITIVE_INFINITY }, fixedNow)
        .valid,
    ).toBe(false);

    const overPercent = validateUserPromotionInput(
      { kind: "percent", amount: 120 },
      fixedNow,
    );
    expect(overPercent.valid).toBe(false);
    expect(overPercent.errors.some((e) => e.includes("100%"))).toBe(true);

    const invalidCap = validateUserPromotionInput(
      { kind: "percent", amount: 10, maxDiscount: -50_000 },
      fixedNow,
    );
    expect(invalidCap.valid).toBe(false);

    const invalidMinFare = validateUserPromotionInput(
      { kind: "fixed", amount: 100_000, minimumFare: -1 },
      fixedNow,
    );
    expect(invalidMinFare.valid).toBe(false);
  });

  it("returns zero saving and user_entered epistemic metadata when no input is provided", () => {
    const draft = parseUserPromotionDraft({
      label: "",
      kind: "fixed",
      amountText: "   ",
      maxDiscountText: "",
      minimumFareText: "",
    });
    expect(draft).toBeNull();

    const result = evaluateUserPromotion(baseDeal, draft, { now: fixedNow });
    expect(result.epistemic).toBe("user_entered");
    expect(result.hasInput).toBe(false);
    expect(result.matched).toBe(false);
    expect(result.estimatedSavingVnd).toBe(0);
    expect(result.postPromotionFareVnd).toBe(5_000_000);
    expect(result.adjustedTrueCostVnd).toBe(5_750_000);
  });

  it("parses non-empty draft strings and clamps fixed discount at observed base fare", () => {
    const parsed = parseUserPromotionDraft({
      label: "Voucher đặc biệt",
      kind: "fixed",
      amountText: "9000000",
      maxDiscountText: "",
      minimumFareText: "0",
    });
    expect(parsed).not.toBeNull();

    const result = evaluateUserPromotion(baseDeal, parsed, {
      now: fixedNow,
      baseTrueCostVnd: 5_000_000,
    });
    expect(result.matched).toBe(true);
    expect(result.estimatedSavingVnd).toBe(5_000_000);
    expect(result.postPromotionFareVnd).toBe(0);
    expect(result.adjustedTrueCostVnd).toBe(0);
  });
});
