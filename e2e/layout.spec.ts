import { expect, test } from "@playwright/test";

const PATHS = ["/", "/explore", "/route/HAN-BKK", "/watch", "/tet-2027", "/auth", "/privacy", "/photos"];

test.beforeEach(async ({ page }) => {
  const soon = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
  const fares = ["SGN", "BKK", "ICN", "CDG"].map((code, index) => ({
    id: `f${index}`, origin: "Hà Nội", origin_code: "HAN", destination: code, destination_code: code, country: "", region: "asia", price: 12_345_678 + index, currency: "VND",
    airline: "Sun PhuQuoc Airways + Vietnam Airlines", airline_code: "9G+VN", date: soon, return_date: soon, duration: "22h 25m", stops: 1, link_kind: "indicative",
    booking_url: "https://www.google.com/travel/flights", freshness_minutes: 5_000, algorithm_version: "observed-v3-timeseries-mad-8d",
  }));
  await page.route("**/rest/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route("**/functions/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "stale_only", fares, total: fares.length, feed_age_minutes: 5_000 }) }));
});

for (const width of [320, 375, 768, 1024, 1280, 1920]) {
  test(`no page scrolls sideways or hides controls at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of PATHS) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      const result = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        clipped: [...document.querySelectorAll<HTMLElement>("main button, main select, main input, main h1, main h2")]
          .filter((element) => element.offsetParent !== null)
          .filter((element) => { const box = element.getBoundingClientRect(); return box.width > 1 && (box.right > window.innerWidth + 1 || box.left < -1); })
          .map((element) => element.outerHTML.slice(0, 90)),
      }));
      expect(result, `${path} at ${width}px`).toEqual({ overflow: expect.any(Number), clipped: [] });
      expect(result.overflow, `${path} at ${width}px`).toBeLessThanOrEqual(1);
    }
  });
}

test("controls have names and photos have text", async ({ page }) => {
  for (const path of PATHS) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const nameless = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("button, a, input, select, img")]
        .filter((element) => {
          if (element instanceof HTMLImageElement) return !element.hasAttribute("alt");
          const labelled = element.getAttribute("aria-label") || element.textContent?.trim() || element.title;
          return !labelled && !(element as HTMLInputElement).labels?.length;
        })
        .map((element) => element.outerHTML.slice(0, 120)),
    );
    expect(nameless, path).toEqual([]);
  }
});
