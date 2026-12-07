import { expect, test } from "@playwright/test";

// Production reads the published snapshot first and only falls back to the
// deals table. Keep E2E fixtures deterministic by explicitly exercising that
// fallback unless a test opts into a feed-snapshot response.
test.beforeEach(async ({ page }) => {
  await page.route("**/functions/v1/feed-snapshot", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ deals: [] }),
    });
  });
  await page.route("**/functions/v1/observed-fares", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "healthy_empty", fares: [], total: 0, next_page: null, generated_at: "2026-08-19T00:00:00Z" }) });
  });
});

test("homepage renders the opportunity-first experience", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Biết.*giá/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Xem.*cơ hội hôm nay/i })).toHaveAttribute("href", "/deals");
  await expect(page.getByText(/3 nguyên tắc đánh giá giá vé/i)).toBeVisible();
});

test("deals page handles degraded feed gracefully without crashing", async ({ page }) => {
  await page.route("**/functions/v1/feed-snapshot", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        deals: [],
        status: "degraded_schema",
        source: "schema_check",
        generated_at: "2026-08-19T00:00:00Z",
        retryable: true,
        message: "Hệ thống dữ liệu đang được đồng bộ phiên bản.",
      }),
    });
  });
  await page.goto("/deals");
  await expect(page.getByRole("heading", { name: /Cơ hội giá vé đã ghi nhận/i })).toBeVisible();
});

test("deals page explains a healthy feed with no qualified live deals", async ({ page }) => {
  await page.route("**/functions/v1/feed-snapshot", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        deals: [], status: "healthy_empty", source: "live",
        generated_at: "2026-08-19T00:00:00Z", retryable: false,
        message: "Hiện chưa có deal live đạt tiêu chuẩn.",
      }),
    });
  });
  await page.goto("/deals");
  await expect(page.getByRole("heading", { name: /Cơ hội giá vé đã ghi nhận/i })).toBeVisible();
  await expect(page.getByText("Tất cả các tuyến bay đang theo dõi hiện giữ mức giá thông thường.")).toBeVisible();
});

test("homepage renders validated feed sections when deals exist", async ({ page }) => {
  await page.route("**/functions/v1/feed-snapshot", async (route) => {
    const deal = {
      id: "feed-fixture", from: "Hà Nội", from_code: "HAN", to: "Bangkok", to_code: "BKK", country: "Thái Lan", region: "asia",
      price: 2000000, normal_price: 3000000, discount: 33, currency: "VND", airline: "Fixture Air", airline_code: "FA",
      depart_date: "2099-10-01", return_date: "2099-10-05", duration: "2h 30m", stops: 0, stop_city: null, seats_left: 0,
      expires_in: "Kiểm tra lại", image: "", flight_number: "FA1", ai_insight: { reason: "fixture", tags: [], risk: "low", riskDetails: "", recommendation: "wait", recommendationNote: "", savingScore: 80 },
      hidden_costs: [], advertised_total: 2000000, real_total: 2000000, is_trending: true, is_flash_deal: false, trip_type: "international", confidence: 0.8, deal_score: 80,
      observed_at: "2099-01-01T00:00:00Z", valid_until: "2099-01-02T00:00:00Z", link_kind: "live_source", booking_url: "https://www.google.com/travel/flights?q=HAN-BKK",
    };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        deals: [deal], status: "healthy", source: "snapshot",
        generated_at: "2099-01-01T00:00:00Z", retryable: false,
        message: "Deal live đã được xác minh.",
      }),
    });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Biết.*giá/i })).toBeVisible();
  await expect(page.getByText("HAN → BKK")).toBeVisible();
});

test("observed fares render the largest discount first with color-coded percentages", async ({ page }) => {
  const fare = (id: string, price: number, discount: number, score: number) => ({ id, origin: "Hà Nội", origin_code: "HAN", destination: "TP.HCM", destination_code: "SGN", country: "Việt Nam", region: "domestic", price, baseline_price: 4_000_000, discount_percent: discount, currency: "VND", airline: "Fixture Air", airline_code: "FA", date: "2099-10-01", return_date: "2099-10-05", duration: "2h", stops: 0, booking_url: "https://www.google.com/travel/flights?q=HAN-SGN", source: "fast_flights_google", link_kind: "indicative", timestamp: "2099-01-01T00:00:00Z", sample_size: 12, historical_days: 12, confidence_percent: 100, confidence_level: "high", percentile: 90, deal_score: score, deal_label: score >= 90 ? "Deal cực nóng" : "Giá đáng chú ý", freshness_minutes: 20 });
  await page.route("**/functions/v1/observed-fares", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "healthy", fares: [fare("red", 2_000_000, 35, 92), fare("yellow", 3_000_000, 20, 75), fare("green", 3_600_000, 10, 62)], total: 3, next_page: null, generated_at: "2099-01-01T00:00:00Z" }) });
  });
  await page.goto("/deals");
  await expect(page.getByRole("heading", { name: /Cơ hội giá vé đã ghi nhận/i })).toBeVisible();
  const badges = page.locator("text=/↓ (35|20|10)\\.0%/");
  await expect(badges).toHaveCount(3);
  await expect(page.getByText("↓ 35.0%")).toHaveClass(/bg-rose-700/);
  await expect(page.getByText("↓ 20.0%")).toHaveClass(/bg-amber-400/);
  await expect(page.getByText("↓ 10.0%")).toHaveClass(/bg-emerald-700/);
  await expect(page.getByText("Tin cậy: Cao").first()).toBeVisible();
  await expect(page.getByText("Khứ hồi · 1 người lớn").first()).toBeVisible();
  await expect(page.getByText(/Khách yêu thích/)).toHaveCount(0);
  const cards = page.locator("[data-testid='deal-card']");
  await expect(cards.first()).toContainText("2.000.000");
});

test("honest UI hides strikethrough/discount on CXR-BKK low-confidence fare, renders airport+flag card when no WebP, and switches search to filter on 503", async ({ page }) => {
  await page.route("**/functions/v1/flight-search", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "Search data provider is not configured." }),
    });
  });
  await page.route("**/functions/v1/observed-fares", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        status: "healthy",
        fares: [
          {
            id: "cxr-bkk-real",
            origin: "Nha Trang",
            origin_code: "CXR",
            destination: "Bangkok",
            destination_code: "BKK",
            country: "Thái Lan",
            region: "asia",
            price: 6_159_955,
            baseline_price: null,
            discount_percent: null,
            currency: "VND",
            airline: "Sun PhuQuoc Airways",
            airline_code: "9G",
            date: "2027-01-08",
            return_date: "2027-01-12",
            duration: "3h 15m",
            stops: 1,
            booking_url: "https://www.google.com/travel/flights?q=CXR-BKK",
            source: "fast_flights_google",
            link_kind: "indicative",
            timestamp: "2026-12-07T10:00:00Z",
            sample_size: 3,
            historical_days: 1,
            confidence_percent: 15,
            confidence_level: "low",
            deal_score: 24,
            deal_label: "Chưa đủ lịch sử giá",
            freshness_minutes: 120,
          },
          {
            id: "han-cdg-no-webp",
            origin: "Hà Nội",
            origin_code: "HAN",
            destination: "Paris",
            destination_code: "CDG",
            country: "Pháp",
            region: "europe",
            price: 18_500_000,
            baseline_price: 22_000_000,
            discount_percent: 15.9,
            currency: "VND",
            airline: "Vietnam Airlines",
            airline_code: "VN",
            date: "2027-03-10",
            return_date: "2027-03-20",
            duration: "12h 35m",
            stops: 0,
            booking_url: "https://www.google.com/travel/flights?q=HAN-CDG",
            source: "fast_flights_google",
            link_kind: "indicative",
            timestamp: "2026-12-07T11:00:00Z",
            sample_size: 4,
            historical_days: 4,
            confidence_percent: 30,
            confidence_level: "low",
            deal_score: 35,
            deal_label: "Giá quan sát",
            freshness_minutes: 60,
          },
        ],
        total: 2,
        next_page: null,
        generated_at: "2026-12-07T12:00:00Z",
      }),
    });
  });

  await page.goto("/");
  // When 0 qualified deals exist, HomePage shows "Giá thấp nhất đang theo dõi" + alert CTA
  await expect(page.getByRole("heading", { name: "Giá thấp nhất đang theo dõi" })).toBeVisible();
  await expect(page.getByText("Tin cậy: Thấp").first()).toBeVisible();
  await expect(page.getByText("Cập nhật 2 giờ trước")).toBeVisible();
  // Neither low-confidence/null-discount card may render strikethrough price
  await expect(page.locator("[data-testid='deal-card-strikethrough']")).toHaveCount(0);
  // CDG has no WebP -> renders illustrated airport + flag fallback instead of generic beach photo
  await expect(page.locator("[data-testid='deal-card-airport-illustration']")).toContainText("HAN → CDG");

  // Search page with 503 hides direct-live-search button and renders observed-data filter badge
  await page.goto("/search");
  await expect(page.getByText(/Bộ lọc trên dữ liệu giá đã quan sát/i)).toBeVisible();
  await expect(page.locator("[data-testid='direct-live-search-button']")).toHaveCount(0);
});

test("auth page returns a safe generic login error", async ({ page }) => {
  await page.goto("/auth");
  await page.getByLabel("Email").fill("traveler@example.com");
  await page.getByLabel("Mật khẩu").fill("password123");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page.getByRole("alert")).toContainText(/Đăng nhập chưa khả dụng|Không thể đăng nhập/);
  await expect(page.getByRole("alert")).not.toContainText(/Invalid login credentials|already registered/i);
});

test("saved deals page has a stable empty state without live deals", async ({ page }) => {
  await page.goto("/saved");
  await expect(page.getByRole("heading", { name: "Cơ hội đã lưu" })).toBeVisible();
  await expect(page.getByText(/Chưa có cơ hội nào được lưu/i)).toBeVisible();
  await expect(page.getByRole("link", { name: /Khám phá cơ hội/i })).toHaveAttribute("href", "/deals");
});

test("privacy and accessibility foundations are reachable", async ({ page }) => {
  await page.goto("/deals");
  const skip = page.getByRole("link", { name: "Bỏ qua điều hướng" });
  await expect(skip).toHaveAttribute("href", "#main-content");
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Chính sách bảo mật Farely" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Xuất hoặc xóa dữ liệu tài khoản" })).toBeVisible();
  await expect(page.getByText("Đăng nhập tại trang Tài khoản để xuất dữ liệu hoặc yêu cầu xóa tài khoản.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Xem điều khoản sử dụng" })).toHaveAttribute("href", "/terms");
  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Điều khoản sử dụng Farely" })).toBeVisible();
});

test("alerts route redirects to watch management surface", async ({ page }) => {
  await page.goto("/alerts");
  await expect(page).toHaveURL(/\/watch$/);
  await expect(page.getByRole("heading", { name: /Tuyến bay bạn đang quan sát/i })).toBeVisible();
  await expect(page.getByText(/Tổng số tuyến/i)).toBeVisible();
});

test("alert confirmation shows success after the Edge Function accepts the token", async ({ page }) => {
  await page.route("**/functions/v1/manage-alert", async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, status: "active" }) });
  });
  await page.goto("/alerts/confirm?token=valid-token-value-123456789012345678901234567890");
  await expect(page.getByRole("heading", { name: "Hoàn tất" })).toBeVisible();
  await expect(page.getByText("Cảnh báo đã được xác nhận và bắt đầu hoạt động.")).toBeVisible();
});

test("alert unsubscribe rejects a link without signed parameters", async ({ page }) => {
  await page.goto("/alerts/unsubscribe");
  await expect(page.getByRole("heading", { name: "Không thể xử lý" })).toBeVisible();
  await expect(page.getByText("Liên kết không có mã xác thực.")).toBeVisible();
});

test("search applies and persists stop and inclusive date preferences", async ({ page }) => {
  await page.route("**/rest/v1/deals**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "direct-fixture", from: "Hà Nội", from_code: "HAN", to: "Bangkok", to_code: "BKK", country: "Thái Lan", region: "asia",
          price: 2000000, normal_price: 3000000, discount: 33, currency: "VND", airline: "Fixture Air", airline_code: "FA",
          depart_date: "2099-10-01", return_date: "2099-10-05", duration: "2h 30m", stops: 0, stop_city: null, seats_left: 0,
          expires_in: "Kiểm tra lại", image: "", flight_number: "FA1", ai_insight: { reason: "fixture", tags: [], risk: "low", riskDetails: "", recommendation: "wait", recommendationNote: "", savingScore: 80 },
          hidden_costs: [], advertised_total: 2000000, real_total: 2000000, is_trending: false, is_flash_deal: false, trip_type: "international", confidence: 0.8, deal_score: 80,
          valid_until: "2099-01-02T00:00:00Z", link_kind: "live_source", booking_url: "https://www.google.com/travel/flights?q=HAN-BKK",
        },
        {
          id: "one-stop-fixture", from: "Hà Nội", from_code: "HAN", to: "Bangkok", to_code: "BKK", country: "Thái Lan", region: "asia",
          price: 1500000, normal_price: 3000000, discount: 50, currency: "VND", airline: "Fixture Air", airline_code: "FA",
          depart_date: "2099-10-01", return_date: "2099-10-05", duration: "5h 30m", stops: 1, stop_city: "SGN", seats_left: 0,
          expires_in: "Kiểm tra lại", image: "", flight_number: "FA2", ai_insight: { reason: "fixture", tags: [], risk: "low", riskDetails: "", recommendation: "wait", recommendationNote: "", savingScore: 75 },
          hidden_costs: [], advertised_total: 1500000, real_total: 1500000, is_trending: false, is_flash_deal: false, trip_type: "international", confidence: 0.8, deal_score: 75,
          valid_until: "2099-01-02T00:00:00Z", link_kind: "live_source", booking_url: "https://www.google.com/travel/flights?q=HAN-BKK",
        },
      ]),
    });
  });
  await page.goto("/search");
  const stops = page.getByLabel("Số điểm dừng tối đa");
  await expect(page.getByText("2 Deal Khớp")).toBeVisible();
  await stops.selectOption("0");
  await expect(page.getByText("1 Deal Khớp")).toBeVisible();
  await page.getByLabel("Thời lượng bay tối đa").selectOption("180");
  await expect(page.getByText("1 Deal Khớp")).toBeVisible();
  await page.getByLabel("Điểm đến (tuỳ chọn)").fill("BKK");
  await expect(page.getByText("1 Deal Khớp")).toBeVisible();
  await page.getByLabel("Ngày khởi hành từ").fill("2099-10-01");
  await page.getByLabel("Ngày khởi hành đến").fill("2099-10-01");
  await expect(page.getByText("1 Deal Khớp")).toBeVisible();
  await page.reload();
  await expect(stops).toHaveValue("0");
  await expect(page.getByLabel("Thời lượng bay tối đa")).toHaveValue("180");
  await expect(page.getByLabel("Ngày khởi hành từ")).toHaveValue("2099-10-01");
  await expect(page.getByLabel("Ngày khởi hành đến")).toHaveValue("2099-10-01");
});

test("advisor route redirects to search surface", async ({ page }) => {
  await page.goto("/advisor");
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.getByRole("heading", { name: /Tìm kiếm cơ hội/i })).toBeVisible();
});

test("deal detail displays comparison and cost for a populated deal fixture", async ({ page }) => {
  await page.route("**/rest/v1/deals**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "deal-fixture-1", from: "Hà Nội", from_code: "HAN", to: "Bangkok", to_code: "BKK", country: "Thái Lan", region: "asia",
        price: 2000000, normal_price: 3000000, discount: 33, currency: "VND", airline: "Fixture Air", airline_code: "FA",
        depart_date: "2099-10-01", return_date: "2099-10-05", duration: "2h 30m", stops: 0, stop_city: null, seats_left: 0,
        expires_in: "Kiểm tra lại", image: "", flight_number: "FA1", ai_insight: { reason: "fixture", tags: [], risk: "low", riskDetails: "", recommendation: "wait", recommendationNote: "", savingScore: 80 },
        hidden_costs: [{ label: "Thuế", amount: 500000, note: "" }], advertised_total: 2000000, real_total: 2500000,
        is_trending: false, is_flash_deal: false, trip_type: "international", confidence: 0.8, deal_score: 80, observed_at: "2099-01-01T00:00:00Z", valid_until: "2099-01-02T00:00:00Z", link_kind: "live_source", booking_url: "https://www.google.com/travel/flights?q=HAN-BKK",
      }),
    });
  });
  await page.goto("/deals/deal-fixture-1");
  await expect(page.getByRole("heading", { name: "HAN → BKK" })).toBeVisible();
  await expect(page.getByText(/2\.000\.000/).first()).toBeVisible();
});

test("deal detail exposes evidence, cost and booking action", async ({ page }) => {
  await page.route("**/rest/v1/deals**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "detail-fixture-1", from: "Hà Nội", from_code: "HAN", to: "Bangkok", to_code: "BKK", country: "Thái Lan", region: "asia",
        price: 2000000, normal_price: 3000000, discount: 33, currency: "VND", airline: "Fixture Air", airline_code: "FA",
        depart_date: "2099-10-01", return_date: "2099-10-05", duration: "2h 30m", stops: 0, stop_city: null, seats_left: 0,
        expires_in: "Kiểm tra lại", image: "", flight_number: "FA1", ai_insight: { reason: "Giá thấp hơn lịch sử", tags: ["Dữ liệu lịch sử"], risk: "low", riskDetails: "Kiểm tra lại trước khi đặt", recommendation: "buy_now", recommendationNote: "Mức giảm tốt", savingScore: 80 },
        hidden_costs: [{ label: "Thuế", amount: 500000, note: "" }], advertised_total: 2000000, real_total: 2500000,
        is_trending: false, is_flash_deal: false, trip_type: "international", confidence: 0.8, deal_score: 80, ai_reasoning: "Giá thấp hơn mức tham chiếu từ dữ liệu lịch sử.", observed_at: "2099-01-01T00:00:00Z", valid_until: "2099-01-02T00:00:00Z",
        booking_url: "https://www.google.com/travel/flights?q=HAN-BKK", link_kind: "live_source",
      }),
    });
  });
  await page.route("**/rest/v1/price_history**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        { date: "2099-09-28", price: 3200000 },
        { date: "2099-09-29", price: 2800000 },
        { date: "2099-09-30", price: 2000000 },
      ]),
    });
  });
  await page.goto("/deals/detail-fixture-1");
  await expect(page.getByRole("heading", { name: "HAN → BKK" })).toBeVisible();
  await expect(page.getByText("Căn cứ đánh dấu cơ hội")).toBeVisible();
  await expect(page.getByText(/2\.000\.000/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Kiểm tra giá/i }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Theo dõi/i }).first()).toBeVisible();
});
