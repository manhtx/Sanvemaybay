import { describe, expect, it } from "vitest";
import {
  assertFreeTierRetainsCoreDiscovery,
  assertZeroCommissionBias,
  CORE_DISCOVERY_CAPABILITIES,
  DEAL_SCORE_COMMISSION_BIAS_PERCENT,
  type DealScoreRankingInputs,
  findCommissionInputKeys,
  getEnabledCapabilities,
  getPlanTierDefinition,
  hasTierCapability,
  isCommissionInputKey,
  PLAN_TIER_MATRIX,
  PLAN_TIERS,
  sanitizeDealScoreRankingInputs,
  verifyDealScoreCommissionInvariance,
} from "./planTiers";

describe("Plan Tiers & Sustainable Monetization Architecture (Milestone 8)", () => {
  describe("Free vs Premium tier capability matrix", () => {
    it("exports deterministic free and premium tier definitions without billing or pricing catalogs", () => {
      expect(PLAN_TIERS).toEqual(["free", "premium"]);

      const free = getPlanTierDefinition("free");
      const premium = getPlanTierDefinition("premium");

      expect(free.tier).toBe("free");
      expect(free.retainsCoreDiscovery).toBe(true);
      expect(free.maxActiveWatchAlerts).toBe(5);

      expect(premium.tier).toBe("premium");
      expect(premium.retainsCoreDiscovery).toBe(true);
      expect(premium.maxActiveWatchAlerts).toBeNull();

      // Ensure no pricing/currency/billing fields are encoded in tier definitions
      expect("price" in free).toBe(false);
      expect("price" in premium).toBe(false);
      expect("billingCycle" in free).toBe(false);
      expect("billingCycle" in premium).toBe(false);
    });

    it("retains core deal feed, price history, and risk warnings in the free tier", () => {
      expect(CORE_DISCOVERY_CAPABILITIES).toEqual([
        "core_deal_feed",
        "price_history",
        "risk_warnings",
      ]);

      for (const capability of CORE_DISCOVERY_CAPABILITIES) {
        expect(hasTierCapability("free", capability)).toBe(true);
        expect(hasTierCapability("premium", capability)).toBe(true);
      }

      expect(() => assertFreeTierRetainsCoreDiscovery()).not.toThrow();
    });

    it("gates advanced intelligence capabilities to premium while preserving deterministic capability lists", () => {
      expect(hasTierCapability("free", "true_cost_breakdown")).toBe(true);
      expect(hasTierCapability("free", "deal_comparison")).toBe(true);
      expect(hasTierCapability("free", "basic_watch_alerts")).toBe(true);

      expect(hasTierCapability("free", "unlimited_watch_alerts")).toBe(false);
      expect(hasTierCapability("free", "multi_region_matrix")).toBe(false);
      expect(hasTierCapability("free", "advanced_trip_budget_optimizer")).toBe(
        false,
      );
      expect(hasTierCapability("free", "priority_price_forecasts")).toBe(false);
      expect(hasTierCapability("free", "intelligence_exports")).toBe(false);

      expect(hasTierCapability("premium", "unlimited_watch_alerts")).toBe(true);
      expect(hasTierCapability("premium", "multi_region_matrix")).toBe(true);
      expect(
        hasTierCapability("premium", "advanced_trip_budget_optimizer"),
      ).toBe(true);
      expect(hasTierCapability("premium", "priority_price_forecasts")).toBe(
        true,
      );
      expect(hasTierCapability("premium", "intelligence_exports")).toBe(true);

      const freeEnabled = getEnabledCapabilities("free");
      const premiumEnabled = getEnabledCapabilities("premium");
      expect(freeEnabled).toEqual([
        "core_deal_feed",
        "price_history",
        "risk_warnings",
        "true_cost_breakdown",
        "deal_comparison",
        "basic_watch_alerts",
      ]);
      expect(premiumEnabled.length).toBeGreaterThan(freeEnabled.length);
    });

    it("throws when a tampered matrix removes core discovery from the free tier", () => {
      const tampered = {
        ...PLAN_TIER_MATRIX,
        free: {
          ...PLAN_TIER_MATRIX.free,
          capabilities: {
            ...PLAN_TIER_MATRIX.free.capabilities,
            risk_warnings: false,
          },
        },
      };

      expect(() => assertFreeTierRetainsCoreDiscovery(tampered)).toThrow(
        /risk_warnings/,
      );
    });
  });

  describe("0% Deal Score commission-bias invariant", () => {
    it("declares a 0% commission-bias constant", () => {
      expect(DEAL_SCORE_COMMISSION_BIAS_PERCENT).toBe(0);
    });

    it("identifies commission and affiliate-payout keys while allowing legitimate ranking inputs", () => {
      expect(isCommissionInputKey("commissionRate")).toBe(true);
      expect(isCommissionInputKey("commission_rate")).toBe(true);
      expect(isCommissionInputKey("affiliateCommission")).toBe(true);
      expect(isCommissionInputKey("affiliate_payout")).toBe(true);
      expect(isCommissionInputKey("revenueShare")).toBe(true);
      expect(isCommissionInputKey("cpc")).toBe(true);
      expect(isCommissionInputKey("cpa")).toBe(true);
      expect(isCommissionInputKey("kickback")).toBe(true);

      expect(isCommissionInputKey("price")).toBe(false);
      expect(isCommissionInputKey("historicalMedianPrice")).toBe(false);
      expect(isCommissionInputKey("confidenceScore")).toBe(false);
      expect(isCommissionInputKey("sampleSize")).toBe(false);
      expect(isCommissionInputKey("stops")).toBe(false);
      expect(isCommissionInputKey("durationMinutes")).toBe(false);
      expect(isCommissionInputKey("isSelfTransfer")).toBe(false);
      expect(isCommissionInputKey("freshnessMinutes")).toBe(false);
    });

    it("accepts clean Deal Score ranking inputs and rejects any commission rate fields", () => {
      const cleanInputs: DealScoreRankingInputs = {
        price: 3_200_000,
        historicalMedianPrice: 5_000_000,
        confidenceScore: 0.9,
        sampleSize: 18,
        stops: 0,
        durationMinutes: 130,
        isSelfTransfer: false,
        freshnessMinutes: 25,
      };

      expect(
        findCommissionInputKeys(
          cleanInputs as unknown as Record<string, unknown>,
        ),
      ).toEqual([]);
      expect(() =>
        assertZeroCommissionBias(
          cleanInputs as unknown as Record<string, unknown>,
        ),
      ).not.toThrow();

      // Even a 0% commission field must be excluded from Deal Score ranking inputs
      expect(() =>
        assertZeroCommissionBias({
          ...cleanInputs,
          commissionRate: 0,
        }),
      ).toThrow(/commissionRate/);

      // Nested affiliate payout fields are also caught deterministically
      expect(() =>
        assertZeroCommissionBias({
          ...cleanInputs,
          partner: {
            affiliate_commission_rate: 0.08,
            payoutRate: 12,
          },
        }),
      ).toThrow(/partner\.affiliate_commission_rate, partner\.payoutRate/);
    });

    it("sanitizes commission fields purely without mutating frozen inputs", () => {
      const frozenInput = Object.freeze({
        price: 4_000_000,
        historicalMedianPrice: 6_000_000,
        commissionRate: 0.12,
        metadata: Object.freeze({
          source: "live_affiliate",
          affiliatePayout: 250_000,
        }),
      });

      const sanitized = sanitizeDealScoreRankingInputs(frozenInput);

      expect(sanitized).toEqual({
        price: 4_000_000,
        historicalMedianPrice: 6_000_000,
        metadata: {
          source: "live_affiliate",
        },
      });
      expect("commissionRate" in sanitized).toBe(false);
    });

    it("verifies Deal Score invariance across differing affiliate commission variants", () => {
      const computeDiscountScore = (inputs: DealScoreRankingInputs): number => {
        const discountRatio =
          (inputs.historicalMedianPrice - inputs.price) /
          inputs.historicalMedianPrice;
        return Math.round(Math.max(0, Math.min(100, discountRatio * 100)));
      };

      const baseInputs: DealScoreRankingInputs = {
        price: 3_500_000,
        historicalMedianPrice: 5_000_000,
        sampleSize: 20,
      };

      const isInvariant = verifyDealScoreCommissionInvariance(
        computeDiscountScore,
        baseInputs,
        [
          { commissionRate: 0 },
          { commissionRate: 0.05, cpa: 10 },
          { affiliate_commission: 0.2, revenueShare: 0.15 },
        ],
      );

      expect(isInvariant).toBe(true);
    });
  });
});
