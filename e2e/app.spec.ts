import { expect, test, type Page } from "@playwright/test";

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

let counter = 0;
const fare = (patch: Record<string, unknown> = {}) => ({
  id: `fare-${++counter}`, origin: "Hà Nội", origin_code: "HAN", destination: "Bangkok", destination_code: "BKK", country: "Thái Lan", region: "asia",
  price: 4_200_000, baseline_price: 6_000_000, discount_percent: 30, historical_days: 20, confidence_percent: 80, deal_score: 85,
  algorithm_version: "observed-v3-timeseries-mad-8d", currency: "VND", airline: "Vietnam Airlines", airline_code: "VN",
  date: day(20), return_date: day(25), duration: "2h 5m", stops: 0, source: "travelpayouts_aviasales", link_kind: "indicative",
  booking_url: "https://www.google.com/travel/flights?q=HAN-BKK", timestamp: new Date().toISOString(), freshness_minutes: 30, ...patch,
});

const FARES = [
  fare(),
  fare({ price: 3_900_000, airline: "Vietjet", airline_code: "VJ", date: day(27), return_date: day(30) }),
  fare({ price: 5_100_000, airline: "Thai Airways", airline_code: "TG", stops: 1, duration: "6h 0m" }),
  fare({ destination: "Đà Nẵng", destination_code: "DAD", country: "Việt Nam", region: "domestic", price: 1_900_000, discount_percent: null }),
  fare({ destination: "Seoul", destination_code: "ICN", country: "Hàn Quốc", price: 9_000_000, freshness_minutes: 9_000 }),
  fare({ destination: "Paris", destination_code: "CDG", country: "Pháp", region: "europe", price: 21_000_000 }),
];

async function serve(page: Page, options: { fares?: ReturnType<typeof fare>[]; status?: number; history?: { observed_at: string; price: number }[] } = {}) {
  const { fares = FARES, status = 200, history = [] } = options;
  await page.route("**/functions/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await page.route("**/functions/v1/observed-fares", async (route) => {
    const body = route.request().postDataJSON() ?? {};
    const found = fares.filter((item) => (!body.origin || item.origin_code === body.origin) && (!body.destination || item.destination_code === body.destination) && (!body.region || item.region === body.region));
    await route.fulfill({
      status, contentType: "application/json",
      body: JSON.stringify({ status: "healthy", fares: found, total: found.length, next_page: null, feed_age_minutes: found.length ? Math.min(...found.map((item) => Number(item.freshness_minutes))) : null }),
    });
  });
  await page.route("**/rest/v1/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route("**/rest/v1/fare_observations**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(history) }));
  await page.route("**/rest/v1/tracked_routes**", (route) =>
    route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify([["HAN", "BKK"], ["HAN", "DAD"], ["BKK", "HAN"], ["SGN", "HAN"]].map(([from, to], id) => ({ id: String(id), origin_code: from, origin_name: from, destination_code: to, destination_name: to, country: "", region: "asia" }))),
    }));
}

const steadyHistory = (price: number, days = 20) => Array.from({ length: days }, (_, index) => ({ observed_at: `${day(-index - 1)}T05:00:00Z`, price }));

test("home shows the biggest savings first and leads to a filtered map", async ({ page }) => {
  await serve(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("giá thật nhẹ");
  await expect(page.getByRole("article").first()).toContainText("Bangkok");
  await page.getByLabel("Ngân sách").selectOption("5000000");
  await page.getByRole("button", { name: "Xem nơi có thể đi" }).click();
  await expect(page).toHaveURL(/\/explore\?from=HAN&budget=5000000/);
  await expect(page.getByText("2 điểm đến")).toBeVisible();
});

test("explore filters, sorts and keeps its state in the address", async ({ page }) => {
  await serve(page);
  await page.goto("/explore?from=HAN");
  await expect(page.getByText("4 điểm đến")).toBeVisible();
  await page.getByRole("button", { name: "Châu Á" }).click();
  await expect(page.getByText("2 điểm đến")).toBeVisible();
  await page.getByLabel("Đến", { exact: true }).fill("bang");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page).toHaveURL(/region=asia&q=bang/);
  await page.reload();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByLabel("Đến", { exact: true }).fill("zzz");
  await expect(page.getByRole("heading", { name: "Chưa có chuyến nào khớp" })).toBeVisible();
});

test("the map names Biển Đông, Hoàng Sa and Trường Sa", async ({ page, isMobile }) => {
  await serve(page);
  await page.goto("/explore");
  if (isMobile) await page.getByRole("button", { name: "Xem bản đồ" }).click();
  const map = page.getByRole("region", { name: "Bản đồ giá vé" });
  await expect(map.getByText("BIỂN ĐÔNG")).toBeVisible();
  await expect(map.getByText("Quần đảo Hoàng Sa (Việt Nam)")).toBeVisible();
  await expect(map.getByText("Quần đảo Trường Sa (Việt Nam)")).toBeVisible();
  await expect(map.getByRole("link", { name: /Bangkok, 3\.900\.000/ })).toBeVisible();
  await expect(map.getByText("Hoàng Sa").first()).toBeVisible();
});

test("a saving is claimed only with fresh fares and real history", async ({ page }) => {
  await serve(page, {
    fares: [fare(), fare({ destination_code: "DAD", region: "domestic", algorithm_version: "observed-v2-confidence-gated", discount_percent: 93 }), fare({ destination_code: "ICN", freshness_minutes: 9_000 })],
  });
  await page.goto("/explore");
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(page.getByText(/% thấp hơn thường lệ/)).toHaveCount(1);
  await expect(page.getByText(/Giá cũ, 6 ngày trước/)).toHaveCount(1);
});

for (const [price, title] of [[6_000_000, "Giá đang tốt."], [4_000_000, "Giá bình thường."], [3_000_000, "Giá đang cao."]] as const) {
  test(`route verdict: ${title}`, async ({ page }) => {
    await serve(page, { history: steadyHistory(price) });
    await page.goto("/route/HAN-BKK");
    await expect(page.getByTestId("lowest-fare")).toContainText("3.900.000");
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  });
}

test("route admits when history is too thin", async ({ page }) => {
  await serve(page, { history: steadyHistory(4_000_000, 5) });
  await page.goto("/route/HAN-BKK");
  await expect(page.getByRole("heading", { name: "Chưa đủ dữ liệu." })).toBeVisible();
  await expect(page.getByText(/Mới có 5\/8 ngày/)).toBeVisible();
});

test("choosing a day lists its flights, with honest baggage costs", async ({ page }) => {
  await serve(page, { history: steadyHistory(4_000_000) });
  await page.goto(`/route/HAN-BKK?day=${day(20)}`);
  const flights = page.locator("#flights");
  await expect(flights.getByRole("listitem")).toHaveCount(2);
  await expect(flights.getByRole("listitem").first()).toContainText("4.200.000");
  await flights.getByRole("button", { name: /20kg/ }).click();
  await expect(flights.getByRole("listitem").first()).toContainText("Đã gồm 20kg");
  await page.getByRole("button", { name: /3\.900\.000/ }).click();
  await expect(flights.getByRole("listitem")).toHaveCount(1);
  await expect(flights.getByRole("listitem")).toContainText(/gồm .* hành lý/);
  await expect(flights.getByRole("link", { name: "Kiểm tra và đặt" })).toHaveAttribute("href", /^https:\/\/www\.google\.com\/travel\/flights/);
});

test("tracking a route works without an account and reports when the target is reached", async ({ page }) => {
  await serve(page, { history: steadyHistory(4_000_000) });
  await page.goto("/route/HAN-BKK");
  await page.getByRole("button", { name: "Theo dõi giá này" }).click();
  const dialog = page.getByRole("dialog", { name: "Theo dõi giá" });
  await dialog.getByRole("button", { name: "Bắt đầu theo dõi" }).click();
  await expect(dialog.getByRole("alert")).toContainText("100.000");
  await dialog.getByLabel("Báo tôi khi giá dưới").fill("4000000");
  await dialog.getByRole("button", { name: "Bắt đầu theo dõi" }).click();
  await expect(page.getByRole("heading", { name: "Đã bật theo dõi" })).toBeVisible();
  await page.getByRole("button", { name: "Đóng" }).last().click();
  await page.goto("/watch");
  await expect(page.getByText("Đã chạm giá")).toBeVisible();
  await expect(page.getByText(/đã xuống 3\.900\.000/)).toBeVisible();
  page.on("dialog", (confirm) => void confirm.accept());
  await page.getByRole("button", { name: /^Xoá/ }).click();
  await expect(page.getByRole("heading", { name: "Chưa theo dõi tuyến nào" })).toBeVisible();
});

test("saving a trip and finding it again", async ({ page }) => {
  await serve(page);
  await page.goto("/explore?q=bangkok");
  await page.getByRole("button", { name: "Lưu: HAN – BKK" }).click();
  await expect(page.getByRole("button", { name: "Đã lưu: HAN – BKK" })).toBeVisible();
  await page.goto("/saved");
  await expect(page).toHaveURL(/\/watch\?tab=saved/);
  await expect(page.getByRole("link", { name: "Hà Nội – Bangkok" })).toBeVisible();
});

test("Tet page compares the periods", async ({ page }) => {
  test.skip(day(0) > "2027-01-25", "Tet window has started");
  await serve(page, {
    fares: [
      fare({ origin_code: "SGN", destination_code: "HAN", region: "domestic", date: "2027-01-26", return_date: "2027-02-10", price: 3_000_000 }),
      fare({ origin_code: "SGN", destination_code: "HAN", region: "domestic", date: "2027-02-02", return_date: "2027-02-10", price: 5_500_000 }),
    ],
  });
  await page.goto("/tet-2027");
  const row = page.getByRole("listitem").filter({ hasText: "TP. Hồ Chí Minh – Hà Nội" });
  await expect(row).toContainText("3.000.000");
  await expect(row).toContainText("5.500.000");
  await expect(row).toContainText("Chưa có giá");
});

test("a failed feed says so and can be retried", async ({ page }) => {
  await serve(page, { status: 503 });
  for (const path of ["/", "/explore", "/route/HAN-BKK", "/tet-2027"]) {
    await page.goto(path);
    await expect(page.getByRole("alert")).toContainText("Chưa tải được giá vé");
    await expect(page.getByRole("button", { name: "Thử lại" })).toBeVisible();
  }
});

test("old links keep working", async ({ page }) => {
  await serve(page);
  for (const [from, to] of [["/deals", /\/explore$/], ["/search?origin=SGN", /\/explore\?origin=SGN/], ["/advisor", /\/explore$/], ["/calendar", /\/route\/HAN-BKK$/], ["/alerts", /\/watch$/], ["/deals/unknown-id", /\/explore$/]] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  }
});

test("switching to English changes the journey", async ({ page }) => {
  await serve(page, { history: steadyHistory(6_000_000) });
  await page.goto("/route/HAN-BKK");
  await page.getByTestId("locale-toggle").click();
  await expect(page.getByRole("heading", { name: "Good time to book." })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("a language switch made while the page is mounting is not lost", async ({ page }) => {
  await serve(page);
  await page.addInitScript(() => {
    new MutationObserver((_records, observer) => {
      const toggle = document.querySelector<HTMLElement>("[data-testid=locale-toggle]");
      if (toggle) { observer.disconnect(); toggle.click(); }
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("/auth");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: "Watchlist" }).first()).toBeAttached();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
});

test("account, legal and alert links", async ({ page }) => {
  await serve(page);
  await page.goto("/auth");
  await page.getByLabel("Email").fill("traveler@example.com");
  await page.getByLabel("Mật khẩu").fill("password123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("alert")).not.toContainText(/Invalid login credentials|already registered/i);
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Chính sách bảo mật Farely" })).toBeVisible();
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Điều khoản sử dụng Farely" })).toBeVisible();
  await page.goto("/alerts/unsubscribe");
  await expect(page.getByRole("heading", { name: "Không thể xử lý" })).toBeVisible();
  await page.goto("/nope");
  await expect(page.getByRole("link", { name: /Trang chủ|trang chủ/ }).last()).toBeVisible();
});

test("wheel over the map zooms the map and never scrolls the page behind it", async ({ page }) => {
  await serve(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/explore?from=HAN");
  const map = page.locator("section[aria-label]").filter({ has: page.locator("img[src='/map-world.svg']") }).first();
  await map.scrollIntoViewIfNeeded();
  const box = await map.boundingBox();
  if (!box) throw new Error("map not visible");
  const mapImg = page.locator("img[src='/map-world.svg']").first();
  const width = () => mapImg.evaluate((element) => parseFloat((element as HTMLElement).style.width));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const scrollBefore = await page.evaluate(() => window.scrollY);
  const widthBefore = await width();
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -120);
  await expect.poll(width).toBeGreaterThan(widthBefore);
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
});
