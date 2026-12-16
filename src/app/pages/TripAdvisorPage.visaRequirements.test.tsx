import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Deal, formatVND } from "../data/deals";
import * as visaRequirements from "../domain/visaRequirements";
import { saveUserPreferences } from "../lib/preferences";
import { TripAdvisorPage } from "./TripAdvisorPage";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function createSampleDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "deal-visa-test-1",
    from: "Hà Nội",
    fromCode: "HAN",
    to: "Bangkok",
    toCode: "BKK",
    country: "Thái Lan",
    region: "asia",
    price: 3_200_000,
    normalPrice: 5_200_000,
    discount: 38,
    currency: "VND",
    airline: "Vietnam Airlines",
    airlineCode: "VN",
    departDate: "2026-10-10",
    returnDate: "2026-10-14",
    duration: "2h 05m",
    stops: 0,
    stopCity: null,
    seatsLeft: 4,
    expiresIn: "2 ngày",
    image: "/images/bkk.jpg",
    flightNumber: "VN611",
    aiInsight: {
      reason: "Giá tốt hơn trung vị 30 ngày",
      tags: ["Bay thẳng"],
      risk: "low",
      riskDetails: "Chuyến bay thẳng ổn định.",
      recommendation: "buy_now",
      recommendationNote: "Nên đặt sớm.",
      savingScore: 88,
    },
    hiddenCosts: [],
    advertisedTotal: 3_200_000,
    realTotal: 3_200_000,
    tripType: "international",
    freshnessMinutes: 15,
    ...overrides,
  };
}

function renderTripAdvisorPage(initialDeals: Deal[]): string {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/advisor"] },
      createElement(TripAdvisorPage, { initialDeals }),
    ),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("TripAdvisorPage visa requirements integration", () => {
  it("calls evaluateVisaRequirements for each recommended TripAdvice item and renders status, stay/fee summary, and disclaimer without mutating observed fares", () => {
    const storage = createMemoryStorage();
    saveUserPreferences(
      { homeAirport: "HAN", budget: 50_000_000, preferredCurrency: "VND" },
      storage,
    );
    vi.stubGlobal("window", { localStorage: storage });

    const spy = vi.spyOn(visaRequirements, "evaluateVisaRequirements");

    const bkkDirect = createSampleDeal({
      id: "deal-bkk-direct",
      to: "Bangkok",
      toCode: "BKK",
      country: "Thái Lan",
      price: 3_200_000,
      realTotal: 3_200_000,
      stops: 0,
      stopCity: null,
    });
    const icnSelfTransfer = createSampleDeal({
      id: "deal-icn-self-transfer",
      to: "Seoul Incheon",
      toCode: "ICN",
      country: "Hàn Quốc",
      price: 5_400_000,
      realTotal: 5_400_000,
      stops: 1,
      stopCity: "SIN",
      aiInsight: {
        reason: "Giá rẻ hơn 35%",
        tags: ["Tự nối chuyến"],
        risk: "high",
        riskDetails: "Hành trình tự nối chuyến tại Singapore (SIN).",
        recommendation: "wait",
        recommendationNote: "Kiểm tra kỹ thủ tục nối chuyến.",
        savingScore: 76,
      },
    });

    const html = renderTripAdvisorPage([bkkDirect, icnSelfTransfer]);

    expect(spy).toHaveBeenCalledTimes(2);
    expect(bkkDirect.price).toBe(3_200_000);
    expect(bkkDirect.realTotal).toBe(3_200_000);
    expect(icnSelfTransfer.price).toBe(5_400_000);
    expect(icnSelfTransfer.realTotal).toBe(5_400_000);

    // Observed flight totals remain unmutated in rendered output
    expect(html).toContain(formatVND(3_200_000));
    expect(html).toContain(formatVND(5_400_000));

    // Visa status labels & stay/fee summaries
    expect(html).toContain('data-testid="trip-advisor-visa-section"');
    expect(html).toContain("Miễn thị thực");
    expect(html).toContain("Tối đa 60 ngày");
    expect(html).toContain("Cần xin visa");
    expect(html).toContain("1.100.000");
    expect(html).toContain("Tối đa 30 ngày");

    // Transit-visa warning for self-transfer itinerary
    expect(html).toContain('data-testid="trip-advisor-transit-warning"');
    expect(html).toContain("Cảnh báo visa quá cảnh (tự nối chuyến / tách vé)");

    // Official verification disclaimer
    expect(html).toContain('data-testid="trip-advisor-visa-disclaimer"');
    expect(html).toContain("IATA Timatic");
  });

  it("omits transit-visa warning for direct flights and keeps unknown destination fees as Chưa rõ", () => {
    const storage = createMemoryStorage();
    saveUserPreferences(
      { homeAirport: "HAN", budget: 50_000_000, preferredCurrency: "VND" },
      storage,
    );
    vi.stubGlobal("window", { localStorage: storage });

    const unknownDirect = createSampleDeal({
      id: "deal-unknown-direct",
      to: "Reykjavik",
      toCode: "KEF",
      country: "Iceland",
      region: "europe",
      price: 18_500_000,
      realTotal: 18_500_000,
      stops: 0,
      stopCity: null,
    });

    const html = renderTripAdvisorPage([unknownDirect]);

    expect(html).toContain('data-testid="trip-advisor-visa-section"');
    expect(html).toContain("Chưa rõ");
    expect(html).toContain("Chưa rõ lệ phí");
    expect(html).not.toContain('data-testid="trip-advisor-transit-warning"');
    expect(html).toContain(formatVND(18_500_000));
  });
});
