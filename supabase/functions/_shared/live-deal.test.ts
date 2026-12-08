import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  approvedBookingHosts,
  isActiveLiveDeal,
  isApprovedHttpsUrl,
  resolveDealRedirectTarget,
} from "./live-deal.ts";

const hosts = approvedBookingHosts("provider.example, aviasales.com");
const base = {
  link_kind: "live_source",
  depart_date: "2026-09-01",
  valid_until: "2026-08-12T00:00:00Z",
  price: 2_000_000,
  duration: "2h",
  booking_url: "https://offers.provider.example/1",
};

Deno.test("validates approved HTTPS booking hosts including subdomains", () => {
  assertEquals(isApprovedHttpsUrl("https://offers.provider.example/1", hosts), true);
  assertEquals(isApprovedHttpsUrl("http://provider.example/1", hosts), false);
  assertEquals(isApprovedHttpsUrl("https://provider.example.evil.test/1", hosts), false);
});

Deno.test("active live deals fail closed for legacy, stale and unapproved rows", () => {
  const now = new Date("2026-08-11T00:00:00Z");
  assertEquals(isActiveLiveDeal(base, hosts, now), true);
  assertEquals(isActiveLiveDeal({ ...base, link_kind: undefined }, hosts, now), false);
  assertEquals(isActiveLiveDeal({ ...base, valid_until: "2026-08-10T00:00:00Z" }, hosts, now), false);
  assertEquals(isActiveLiveDeal({ ...base, booking_url: "https://evil.test/1" }, hosts, now), false);
});

Deno.test("affiliate deals require network and approved affiliate URL", () => {
  const now = new Date("2026-08-11T00:00:00Z");
  assertEquals(isActiveLiveDeal({ ...base, link_kind: "live_affiliate", affiliate_network: "network", affiliate_url: "https://aviasales.com/offer" }, hosts, now), true);
  assertEquals(isActiveLiveDeal({ ...base, link_kind: "live_affiliate" }, hosts, now), false);
});

Deno.test("Phase 4.6: resolveDealRedirectTarget attaches Travelpayouts marker on approved aviasales host and fails closed on unapproved hosts", () => {
  const resolved = resolveDealRedirectTarget(
    {
      link_kind: "live_affiliate",
      affiliate_network: "travelpayouts",
      affiliate_url: "https://www.aviasales.com/search/HANSGN1?currency=vnd",
    },
    hosts,
    { travelpayoutsMarker: "554433" },
  );
  assertEquals(resolved, {
    target: "https://www.aviasales.com/search/HANSGN1?currency=vnd&marker=554433",
    isAffiliate: true,
    affiliateNetwork: "travelpayouts",
  });

  // Builds approved Travelpayouts link from route metadata when source is travelpayouts_aviasales
  const fromObserved = resolveDealRedirectTarget(
    {
      source: "travelpayouts_aviasales",
      origin_code: "CXR",
      destination_code: "BKK",
      depart_date: "2027-01-08",
      return_date: "2027-01-12",
      price: 6_159_955,
    },
    hosts,
    { travelpayoutsMarker: "554433" },
  );
  assertEquals(fromObserved?.isAffiliate, true);
  assertEquals(fromObserved?.affiliateNetwork, "travelpayouts");
  assertEquals(
    fromObserved?.target,
    "https://www.aviasales.com/search/CXR0801BKK12011?currency=vnd&marker=554433",
  );

  // Fails closed if aviasales.com is NOT in APPROVED_BOOKING_HOSTS
  const strictHosts = approvedBookingHosts("provider.example");
  assertEquals(
    resolveDealRedirectTarget(
      {
        link_kind: "live_affiliate",
        affiliate_network: "travelpayouts",
        affiliate_url: "https://www.aviasales.com/search/HANSGN1",
      },
      strictHosts,
      { travelpayoutsMarker: "554433" },
    ),
    null,
  );
});
