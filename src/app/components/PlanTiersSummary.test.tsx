import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import {
  CORE_DISCOVERY_CAPABILITIES,
  DEAL_SCORE_COMMISSION_BIAS_PERCENT,
  PLAN_TIER_MATRIX,
  PLAN_TIERS,
  PlanCapability,
  hasTierCapability,
} from "../domain/planTiers";
import { WatchPage } from "../pages/WatchPage";
import { PlanTiersSummary } from "./PlanTiersSummary";

function renderSummary(activeWatchCount?: number): string {
  return renderToStaticMarkup(
    createElement(PlanTiersSummary, { activeWatchCount }),
  );
}

describe("PlanTiersSummary", () => {
  it("renders Free and Premium tier cards and all capability rows from PLAN_TIER_MATRIX", () => {
    const html = renderSummary();

    for (const tierKey of PLAN_TIERS) {
      const tier = PLAN_TIER_MATRIX[tierKey];
      expect(html).toContain(`data-testid="plan-tier-card-${tier.tier}"`);
      expect(html).toContain(tier.label);
      expect(html).toContain(tier.description);
    }

    const capabilities = Object.keys(
      PLAN_TIER_MATRIX.free.capabilities,
    ) as PlanCapability[];

    for (const capability of capabilities) {
      expect(html).toContain(`data-capability="${capability}"`);
      const freeLabel = hasTierCapability("free", capability)
        ? "Free: Có"
        : "Free: Không";
      const premiumLabel = hasTierCapability("premium", capability)
        ? "Premium: Có"
        : "Premium: Không";
      expect(html).toContain(freeLabel);
      expect(html).toContain(premiumLabel);
    }

    for (const coreCapability of CORE_DISCOVERY_CAPABILITIES) {
      expect(html).toContain(`data-capability="${coreCapability}"`);
    }
  });

  it("displays the Free-tier alert limit (5 alerts) and optional activeWatchCount", () => {
    const html = renderSummary(2);
    const freeLimit = PLAN_TIER_MATRIX.free.maxActiveWatchAlerts;
    expect(freeLimit).toBe(5);
    expect(html).toContain(`${freeLimit} cảnh báo theo dõi`);
    expect(html).toContain(`(đang dùng 2/${freeLimit})`);
  });

  it("displays DEAL_SCORE_COMMISSION_BIAS_PERCENT (0%) guarantee", () => {
    const html = renderSummary();
    expect(html).toContain('data-testid="commission-bias-guarantee"');
    expect(html).toContain(`${DEAL_SCORE_COMMISSION_BIAS_PERCENT}%`);
  });

  it("renders zero payment, billing, subscription, or checkout controls", () => {
    const html = renderSummary();
    const lower = html.toLowerCase();

    expect(lower).not.toContain("<form");
    expect(lower).not.toContain("<button");
    expect(lower).not.toContain("<input");
    expect(lower).not.toContain("checkout");
    expect(lower).not.toContain("stripe");
    expect(lower).not.toContain("paypal");
    expect(lower).not.toContain("billing");
    expect(lower).not.toContain("subscribe");
    expect(lower).not.toContain("upgrade");
  });

  it("renders PlanTiersSummary inside WatchPage", () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ["/watch"] },
        createElement(WatchPage),
      ),
    );

    expect(html).toContain('data-testid="plan-tiers-summary"');
    expect(html).toContain('data-testid="commission-bias-guarantee"');
    expect(html).toContain(`${DEAL_SCORE_COMMISSION_BIAS_PERCENT}%`);
  });
});
