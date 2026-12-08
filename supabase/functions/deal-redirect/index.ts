import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { approvedBookingHosts, resolveDealRedirectTarget } from "../_shared/live-deal.ts";

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers });
  const dealId = new URL(request.url).searchParams.get("deal_id") ?? "";
  if (!dealId) return json({ error: "deal_id is required" }, 400);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const bookingHosts = approvedBookingHosts(Deno.env.get("APPROVED_BOOKING_HOSTS"));
  const travelpayoutsMarker = Deno.env.get("TRAVELPAYOUTS_MARKER") ?? "";

  if (dealId.startsWith("observed-")) {
    const snapshotId = dealId.slice("observed-".length);
    const { data: snap, error: snapErr } = await supabase
      .from("observed_fare_snapshots")
      .select("origin_code,destination_code,depart_date,return_date,booking_url,affiliate_url,affiliate_network,link_kind,source,observed_at")
      .eq("id", snapshotId)
      .maybeSingle();
    if (snapErr) return json({ error: "Deal redirect unavailable" }, 503);
    if (!snap || !snap.observed_at || Date.now() - Date.parse(snap.observed_at) > 48 * 3_600_000) {
      return json({ error: "Observed fare has expired" }, 410);
    }
    const resolvedSnap = resolveDealRedirectTarget(snap, bookingHosts, { travelpayoutsMarker });
    if (!resolvedSnap) return json({ error: "No verified booking link" }, 404);
    return new Response(null, {
      status: 302,
      headers: {
        Location: resolvedSnap.target,
        "Cache-Control": "no-store",
        "X-Affiliate-Disclosure": resolvedSnap.isAffiliate ? "partner-link" : "direct-source",
      },
    });
  }

  const { data: deal, error } = await supabase
    .from("deals")
    .select("from_code,to_code,depart_date,return_date,booking_url,affiliate_url,affiliate_network,link_kind,source,valid_until")
    .eq("id", dealId)
    .maybeSingle();
  if (error) return json({ error: "Deal redirect unavailable" }, 503);
  if (!deal || !deal.valid_until || Date.parse(deal.valid_until) <= Date.now()) {
    return json({ error: "Deal has expired" }, 410);
  }

  const resolved = resolveDealRedirectTarget(deal, bookingHosts, { travelpayoutsMarker });
  if (!resolved) return json({ error: "No verified booking link" }, 404);

  return new Response(null, {
    status: 302,
    headers: {
      Location: resolved.target,
      "Cache-Control": "no-store",
      "X-Affiliate-Disclosure": resolved.isAffiliate ? "partner-link" : "direct-source",
    },
  });
});
