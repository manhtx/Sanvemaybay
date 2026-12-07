import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 568, name: "iPhone SE 1st gen" },
  { width: 360, height: 800, name: "Android compact" },
  { width: 390, height: 844, name: "iPhone 12/13/14" },
  { width: 430, height: 932, name: "iPhone 14/15 Pro Max" },
  { width: 768, height: 1024, name: "iPad portrait" },
  { width: 1024, height: 768, name: "iPad landscape / small laptop" },
  { width: 1207, height: 861, name: "User incident viewport (1207x861)" },
  { width: 1280, height: 800, name: "Standard 720p / 13-inch laptop" },
  { width: 1366, height: 768, name: "Common laptop" },
  { width: 1440, height: 900, name: "MacBook Air/Pro default" },
  { width: 1920, height: 1080, name: "Full HD 1080p desktop" },
];

test.describe("Responsive viewport & overflow verification", () => {
  for (const vp of VIEWPORTS) {
    test(`deals page renders cleanly without horizontal overflow at ${vp.width}x${vp.height} (${vp.name})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      const fare = (id: string, price: number, discount: number, score: number) => ({
        id,
        origin: "Hà Nội",
        origin_code: "HAN",
        destination: "TP.HCM",
        destination_code: "SGN",
        country: "Việt Nam",
        region: "domestic",
        price,
        baseline_price: 4_000_000,
        discount_percent: discount,
        currency: "VND",
        airline: "Vietjet Air",
        airline_code: "VJ",
        date: "2099-10-01",
        return_date: "2099-10-05",
        duration: "2h 10m",
        stops: 0,
        booking_url: "https://www.google.com/travel/flights?q=HAN-SGN",
        source: "fast_flights_google",
        link_kind: "indicative",
        timestamp: "2099-01-01T00:00:00Z",
        sample_size: 15,
        confidence_percent: 95,
        confidence_level: "high",
        percentile: 90,
        deal_score: score,
        deal_label: score >= 90 ? "Deal cực nóng" : "Giá đáng chú ý",
        freshness_minutes: 25,
      });

      await page.route("**/functions/v1/observed-fares", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            status: "healthy",
            fares: [
              fare("f1", 1_850_000, 38, 93),
              fare("f2", 2_200_000, 26, 82),
              fare("f3", 2_800_000, 15, 68),
            ],
            total: 3,
            next_page: null,
            generated_at: "2099-01-01T00:00:00Z",
          }),
        });
      });

      await page.goto("/deals");

      // Verify page loaded
      await expect(page.getByRole("heading", { name: /Cơ hội giá vé đã ghi nhận/i })).toBeVisible();

      // Verify no horizontal overflow
      const overflow = await page.evaluate(() => {
        return {
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          innerWidth: window.innerWidth,
          hasOverflow: document.documentElement.scrollWidth > window.innerWidth + 1, // allow 1px subpixel tolerance
        };
      });

      expect(overflow.hasOverflow).toBeFalsy();

      // Check header branding
      await expect(page.locator("header")).toBeVisible();
      await expect(page.locator("header").getByRole("link", { name: /Farely/ })).toBeVisible();

      // If desktop, verify desktop nav is present; if mobile, verify mobile menu button
      if (vp.width >= 1024) {
        await expect(page.locator("header").getByRole("link", { name: /Cơ hội/ })).toBeVisible();
      } else {
        await expect(page.locator("header").getByRole("button", { name: /Mở menu/ })).toBeVisible();
      }
    });
  }

  for (const width of [375, 768, 1280]) {
    test(`Phase 3.5: homepage screenshot, price-row non-overlap, and zero right-column clipping at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });

      const fare = (id: string, toCode: string, toCity: string, price: number, baseline: number, discount: number) => ({
        id,
        origin: "TP. Hồ Chí Minh",
        origin_code: "SGN",
        destination: toCity,
        destination_code: toCode,
        country: "Quốc tế",
        region: "asia",
        price,
        baseline_price: baseline,
        discount_percent: discount,
        currency: "VND",
        airline: "Vietnam Airlines + Thai AirAsia",
        airline_code: "VN+FD",
        date: "2099-02-01",
        return_date: "2099-02-06",
        duration: "2h 15m",
        stops: 0,
        booking_url: `https://www.google.com/travel/flights?q=SGN-${toCode}`,
        source: "fast_flights_google",
        link_kind: "indicative",
        timestamp: "2099-01-01T00:00:00Z",
        sample_size: 14,
        historical_days: 14,
        confidence_percent: 82,
        confidence_level: "high",
        percentile: 88,
        deal_score: 86,
        deal_label: "Deal rất ngon",
        freshness_minutes: 45,
      });

      await page.route("**/functions/v1/observed-fares", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            status: "healthy",
            fares: [
              fare("h1", "BKK", "Bangkok", 3_159_955, 4_850_000, 34.8),
              fare("h2", "NRT", "Tokyo", 11_450_000, 15_900_000, 28.0),
              fare("h3", "ICN", "Seoul", 8_250_000, 10_900_000, 24.3),
              fare("h4", "CDG", "Paris", 19_850_000, 24_900_000, 20.3),
            ],
            total: 4,
            next_page: null,
            generated_at: "2099-01-01T00:00:00Z",
          }),
        });
      });

      await page.goto("/");
      await expect(page.locator("[data-testid='deal-card']")).toHaveCount(4);

      const layoutAudit = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll("[data-testid='deal-card']"));
        const cardBounds = cards.map((el) => {
          const rect = el.getBoundingClientRect();
          return { left: rect.left, right: rect.right, width: rect.width };
        });
        const clippedRight = cardBounds.some((r) => r.right > window.innerWidth + 1 || r.left < -1);
        const hasHorizontalOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;

        let hasPriceTextOverlap = false;
        for (const card of cards) {
          const strike = card.querySelector("[data-testid='deal-card-strikethrough']");
          const mainPrice = strike?.previousElementSibling;
          if (strike && mainPrice) {
            const r1 = mainPrice.getBoundingClientRect();
            const r2 = strike.getBoundingClientRect();
            const horizontalOverlap = Math.min(r1.right, r2.right) - Math.max(r1.left, r2.left);
            const verticalOverlap = Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top);
            if (horizontalOverlap > 1 && verticalOverlap > 1) {
              hasPriceTextOverlap = true;
            }
          }
        }
        return { clippedRight, hasHorizontalOverflow, hasPriceTextOverlap };
      });

      expect(layoutAudit.hasHorizontalOverflow).toBe(false);
      expect(layoutAudit.clippedRight).toBe(false);
      expect(layoutAudit.hasPriceTextOverlap).toBe(false);

      const screenshotBuffer = await page.screenshot({
        path: testInfo.outputPath(`homepage-${width}px.png`),
        fullPage: false,
      });
      expect(screenshotBuffer.byteLength).toBeGreaterThan(5_000);
    });
  }
});
