import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  buildTravelpayoutsBookingUrl,
  fetchTravelpayoutsRouteObservations,
  isTravelpayoutsEnabled,
  normalizeTravelpayoutsPrices,
  TRAVELPAYOUTS_SOURCE,
} from "./travelpayouts-provider.ts";

const context = {
  route_id: "route-han-bkk",
  scan_run_id: "scan-tp-1",
  origin: "Hà Nội",
  origin_code: "HAN",
  destination: "Bangkok",
  destination_code: "BKK",
  country: "Thái Lan",
  region: "asia",
  observed_at: "2026-12-07T10:00:00Z",
  affiliate_marker: "550123",
};

Deno.test("Travelpayouts adapter stays strictly disabled with zero network calls when TRAVELPAYOUTS_TOKEN is absent", async () => {
  assertEquals(isTravelpayoutsEnabled(""), false);
  assertEquals(isTravelpayoutsEnabled(undefined), false);

  let networkCalled = false;
  const result = await fetchTravelpayoutsRouteObservations(context, {
    token: "",
    fetcher: () => {
      networkCalled = true;
      throw new Error("Must not call network without token");
    },
  });

  assertEquals(networkCalled, false);
  assertEquals(result.enabled, false);
  assertEquals(result.observations, []);
});

Deno.test("Travelpayouts adapter normalizes Aviasales v3 prices_for_dates payload with distinct source and affiliate URL", () => {
  const payload = {
    success: true,
    data: [
      {
        origin: "HAN",
        destination: "BKK",
        departure_at: "2027-01-28T09:15:00+07:00",
        return_at: "2027-02-02T16:30:00+07:00",
        price: 2_890_000,
        airline: "VJ",
        flight_number: "901",
        transfers: 0,
        duration_to: 120,
        duration: 245,
        link: "/search/HAN2801BKK02021?t=VJ1738055700",
      },
      {
        // Invalid zero price -> rejected
        origin: "HAN",
        destination: "BKK",
        departure_at: "2027-01-29T09:15:00+07:00",
        price: 0,
        airline: "VJ",
        duration_to: 120,
      },
    ],
  };

  const rows = normalizeTravelpayoutsPrices(payload, context);
  assertEquals(rows.length, 1);
  assertEquals(rows[0].source, TRAVELPAYOUTS_SOURCE);
  assertEquals(rows[0].price, 2_890_000);
  assertEquals(rows[0].airline, "Vietjet Air");
  assertEquals(rows[0].airline_code, "VJ");
  assertEquals(rows[0].flight_number, "VJ 901");
  assertEquals(rows[0].flight_numbers, ["VJ 901"]);
  assertEquals(rows[0].date, "2027-01-28");
  assertEquals(rows[0].return_date, "2027-02-02");
  assertEquals(rows[0].duration, "2h 0m");
  assertEquals(rows[0].affiliate_network, "travelpayouts");
  assert(String(rows[0].affiliate_url).includes("www.aviasales.com/search/HAN2801BKK02021"));
  assert(String(rows[0].affiliate_url).includes("marker=550123"));
});

Deno.test("buildTravelpayoutsBookingUrl omits affiliate fields when marker is not configured", () => {
  const built = buildTravelpayoutsBookingUrl({
    originCode: "SGN",
    destinationCode: "HAN",
    departDate: "2027-01-30",
    returnDate: "2027-02-05",
  });
  assert(built.bookingUrl.startsWith("https://www.aviasales.com/search/SGN3001HAN05021"));
  assertEquals(built.affiliateUrl, null);
  assertEquals(built.affiliateNetwork, null);
});
