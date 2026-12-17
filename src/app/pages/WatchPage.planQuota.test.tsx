import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { LOCALE_DICTIONARIES } from "../domain/i18n";
import {
  canCreateWatchForTier,
  countActiveWatches,
  evaluateWatchQuota,
  isWatchActiveForQuota,
  PLAN_TIER_MATRIX,
} from "../domain/planTiers";
import type { WatchIntent, WatchStatus } from "../domain/watch";
import { WatchPage, type WatchPageProps } from "./WatchPage";

function makeWatch(
  id: string,
  status: WatchStatus = "monitoring",
): WatchIntent {
  return {
    id,
    originCode: "HAN",
    originName: "Hà Nội",
    destinationCode: "BKK",
    destinationName: "Bangkok",
    dateFrom: "2026-10-01",
    dateTo: "2026-10-15",
    targetPrice: 3_500_000,
    latestPrice: 3_200_000,
    maxStops: 1,
    status,
    frequency: "daily",
    email: "traveler@example.com",
    channel: "email",
    lastCheckedAt: "2026-10-01T00:00:00Z",
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
  };
}

function renderWatchPage(props: WatchPageProps = {}): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/watch"] },
      createElement<WatchPageProps>(WatchPage, props),
    ),
  )
    .replaceAll("&amp;", "&")
    .replaceAll("&#x27;", "'");
}

describe("Free-tier active watch quota helpers and WatchPage enforcement", () => {
  describe("planTiers active watch quota helpers", () => {
    it("counts active watches excluding paused and expired statuses", () => {
      const activeStatuses: WatchStatus[] = [
        "monitoring",
        "matched",
        "degraded",
        "sync_failed",
        "needs_attention",
      ];
      for (const status of activeStatuses) {
        expect(isWatchActiveForQuota({ status })).toBe(true);
      }
      expect(isWatchActiveForQuota({ status: "paused" })).toBe(false);
      expect(isWatchActiveForQuota({ status: "expired" })).toBe(false);

      const watches = [
        makeWatch("w1", "monitoring"),
        makeWatch("w2", "matched"),
        makeWatch("w3", "degraded"),
        makeWatch("w4", "paused"),
        makeWatch("w5", "expired"),
        makeWatch("w6", "needs_attention"),
      ];

      expect(countActiveWatches(watches)).toBe(4);
    });

    it("evaluates whether a new watch can be created under PLAN_TIER_MATRIX.free.maxActiveWatchAlerts (5)", () => {
      expect(PLAN_TIER_MATRIX.free.maxActiveWatchAlerts).toBe(5);

      const fourActivePlusInactive = [
        makeWatch("w1", "monitoring"),
        makeWatch("w2", "matched"),
        makeWatch("w3", "degraded"),
        makeWatch("w4", "sync_failed"),
        makeWatch("w5", "paused"),
        makeWatch("w6", "expired"),
      ];

      const underLimit = evaluateWatchQuota(fourActivePlusInactive, "free");
      expect(underLimit).toEqual({
        tier: "free",
        activeCount: 4,
        maxActiveWatchAlerts: 5,
        remainingSlots: 1,
        isAtLimit: false,
        canCreateWatch: true,
      });
      expect(canCreateWatchForTier(fourActivePlusInactive, "free")).toBe(true);

      const fiveActive = [
        makeWatch("w1", "monitoring"),
        makeWatch("w2", "matched"),
        makeWatch("w3", "degraded"),
        makeWatch("w4", "sync_failed"),
        makeWatch("w5", "needs_attention"),
        makeWatch("w6", "paused"),
      ];

      const atLimit = evaluateWatchQuota(fiveActive, "free");
      expect(atLimit).toEqual({
        tier: "free",
        activeCount: 5,
        maxActiveWatchAlerts: 5,
        remainingSlots: 0,
        isAtLimit: true,
        canCreateWatch: false,
      });
      expect(canCreateWatchForTier(fiveActive, "free")).toBe(false);

      expect(evaluateWatchQuota(6, "free")).toEqual({
        tier: "free",
        activeCount: 6,
        maxActiveWatchAlerts: 5,
        remainingSlots: 0,
        isAtLimit: true,
        canCreateWatch: false,
      });

      expect(evaluateWatchQuota(-2, "free").activeCount).toBe(0);
      expect(evaluateWatchQuota(Number.NaN, "free").activeCount).toBe(0);

      expect(evaluateWatchQuota(fiveActive, "premium")).toEqual({
        tier: "premium",
        activeCount: 5,
        maxActiveWatchAlerts: null,
        remainingSlots: null,
        isAtLimit: false,
        canCreateWatch: true,
      });
      expect(canCreateWatchForTier(fiveActive, "premium")).toBe(true);
    });
  });

  describe("WatchPage quota UI and create-watch blocking", () => {
    it("allows opening create watch when paused/expired watches keep active count below 5", () => {
      const watches = [
        makeWatch("w1", "monitoring"),
        makeWatch("w2", "matched"),
        makeWatch("w3", "monitoring"),
        makeWatch("w4", "monitoring"),
        makeWatch("w5", "paused"),
        makeWatch("w6", "expired"),
      ];

      const html = renderWatchPage({ locale: "en", initialWatches: watches });

      expect(html).toContain('data-testid="watch-quota-status"');
      expect(html).toContain(`${LOCALE_DICTIONARIES.en.watchPage.quotaStatusPrefix} 4/5`);
      expect(html).not.toContain('data-testid="watch-quota-notice"');

      const createButtonMatch = html.match(
        /<button[^>]*data-testid="create-watch-button"[^>]*>/,
      );
      expect(createButtonMatch).not.toBeNull();
      expect(createButtonMatch![0]).not.toMatch(/\sdisabled(?:=|\s|>)/);
      expect(createButtonMatch![0]).toContain('aria-disabled="false"');
    });

    it("blocks create-watch modal with accessible bilingual quota notice at 5 active watches while keeping pause, resume, and delete actions enabled", () => {
      const watches = [
        makeWatch("w1", "monitoring"),
        makeWatch("w2", "matched"),
        makeWatch("w3", "monitoring"),
        makeWatch("w4", "degraded"),
        makeWatch("w5", "needs_attention"),
        makeWatch("w6", "paused"),
      ];

      for (const locale of ["vi", "en"] as const) {
        const html = renderWatchPage({ locale, initialWatches: watches });
        const dict = LOCALE_DICTIONARIES[locale].watchPage;

        expect(html).toContain(`${dict.quotaStatusPrefix} 5/5`);
        expect(html).toContain('data-testid="watch-quota-notice"');
        expect(html).toContain('role="alert"');
        expect(html).toContain(dict.quotaLimitNoticeTitle);
        expect(html).toContain(dict.quotaLimitNoticeBody);

        const createButtonMatch = html.match(
          /<button[^>]*data-testid="create-watch-button"[^>]*>/,
        );
        expect(createButtonMatch).not.toBeNull();
        expect(createButtonMatch![0]).toContain("disabled");
        expect(createButtonMatch![0]).toContain('aria-disabled="true"');
        expect(createButtonMatch![0]).toContain('aria-describedby="watch-quota-notice"');

        // Existing watches still allow pause, resume, and delete
        expect(html).toContain(dict.pauseLabel);
        expect(html).toContain(dict.resumeLabel);
        expect(html).toContain(dict.deleteLabel);

        const pauseResumeButtons =
          html.match(
            new RegExp(`<button[^>]*title="(?:${dict.pauseTitle}|${dict.resumeTitle})"[^>]*>`, "g"),
          ) ?? [];
        expect(pauseResumeButtons).toHaveLength(6);
        for (const buttonHtml of pauseResumeButtons) {
          expect(buttonHtml).not.toContain("disabled");
        }

        const deleteButtons =
          html.match(
            new RegExp(`<button[^>]*aria-label="${dict.deleteLabel}"[^>]*>`, "g"),
          ) ?? [];
        expect(deleteButtons).toHaveLength(6);
        for (const buttonHtml of deleteButtons) {
          expect(buttonHtml).not.toContain("disabled");
        }
      }
    });
  });
});
