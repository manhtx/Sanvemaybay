import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = ["/", "/explore", "/route/HAN-BKK", "/watch", "/tet-2027", "/auth", "/privacy", "/terms", "/photos"];

test.beforeEach(async ({ page }) => {
  const soon = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);
  const fares = ["SGN", "BKK", "ICN", "CDG"].map((code, index) => ({
    id: `f${index}`, origin: "Hà Nội", origin_code: "HAN", destination: code, destination_code: code, country: "", region: "asia", price: 4_000_000 + index * 100_000, currency: "VND",
    airline: "Vietnam Airlines", airline_code: "VN", date: soon, return_date: soon, duration: "2h 5m", stops: 0, link_kind: "indicative",
    booking_url: "https://www.google.com/travel/flights", freshness_minutes: 30, algorithm_version: "observed-v3-timeseries-mad-8d",
  }));
  await page.route("**/rest/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route("**/functions/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "healthy", fares, total: fares.length, feed_age_minutes: 30 }) }));
});

for (const path of PAGES) {
  test(`no serious or critical accessibility violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} node(s) e.g. ${v.nodes[0]?.html.slice(0, 80)}`), path).toEqual([]);
  });
}
