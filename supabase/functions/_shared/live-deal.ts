const LIVE_LINK_KINDS = new Set(["live_source", "live_affiliate"]);

function buildAviasalesAffiliateUrl(input: {
  originCode: string;
  destinationCode: string;
  departDate: string;
  returnDate?: string;
  marker: string;
}): string {
  const depDayMonth = `${input.departDate.slice(8, 10)}${input.departDate.slice(5, 7)}`;
  const retDayMonth = input.returnDate ? `${input.returnDate.slice(8, 10)}${input.returnDate.slice(5, 7)}` : "";
  const searchSlug = `${input.originCode.toUpperCase()}${depDayMonth}${input.destinationCode.toUpperCase()}${retDayMonth}1`;
  const url = new URL(`/search/${searchSlug}`, "https://www.aviasales.com");
  url.searchParams.set("currency", "vnd");
  url.searchParams.set("marker", input.marker);
  return url.toString();
}

export function approvedBookingHosts(value: string | undefined): Set<string> {
  return new Set((value ?? "").split(",").map((host) => host.trim().toLowerCase()).filter(Boolean));
}

export function isApprovedHttpsUrl(value: unknown, approvedHosts: Set<string>): value is string {
  if (typeof value !== "string" || approvedHosts.size === 0) return false;
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:" && [...approvedHosts].some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

export function isActiveLiveDeal(
  deal: Record<string, unknown>,
  approvedHosts: Set<string>,
  now = new Date(),
): boolean {
  if (!LIVE_LINK_KINDS.has(String(deal.link_kind ?? ""))) return false;
  const departDate = new Date(`${String(deal.depart_date ?? "")}T00:00:00Z`);
  const validUntil = new Date(String(deal.valid_until ?? ""));
  if (!(departDate > now) || !(validUntil > now)) return false;
  if (!(Number(deal.price) > 0) || !String(deal.duration ?? "").trim()) return false;
  if (deal.link_kind === "live_affiliate") {
    return Boolean(String(deal.affiliate_network ?? "").trim()) &&
      isApprovedHttpsUrl(deal.affiliate_url, approvedHosts);
  }
  return isApprovedHttpsUrl(deal.booking_url, approvedHosts);
}

export interface ResolvedRedirectTarget {
  target: string;
  isAffiliate: boolean;
  affiliateNetwork: string | null;
}

/**
 * Resolves a fail-closed HTTPS redirect target for `deal-redirect`.
 * Supports Travelpayouts affiliate attribution when an approved `affiliate_url` exists
 * or when `travelpayoutsMarker` is configured and `aviasales.com` is an approved host.
 */
export function resolveDealRedirectTarget(
  deal: Record<string, unknown>,
  approvedHosts: Set<string>,
  options?: { travelpayoutsMarker?: string },
): ResolvedRedirectTarget | null {
  const marker = options?.travelpayoutsMarker?.trim() || "";
  const network = typeof deal.affiliate_network === "string" ? deal.affiliate_network.trim() : "";

  // 1. Explicit live_affiliate with approved affiliate_url
  if (
    deal.link_kind === "live_affiliate" &&
    network &&
    isApprovedHttpsUrl(deal.affiliate_url, approvedHosts)
  ) {
    let target = String(deal.affiliate_url);
    if (network.toLowerCase() === "travelpayouts" && marker) {
      const u = new URL(target);
      if (!u.searchParams.get("marker")) {
        u.searchParams.set("marker", marker);
        target = u.toString();
      }
    }
    if (isApprovedHttpsUrl(target, approvedHosts)) {
      return { target, isAffiliate: true, affiliateNetwork: network };
    }
  }

  // 2. Travelpayouts marker promotion for routes/observations when aviasales.com is approved
  const originCode = String(deal.from_code ?? deal.origin_code ?? "").trim().toUpperCase();
  const destinationCode = String(deal.to_code ?? deal.destination_code ?? "").trim().toUpperCase();
  const departDate = String(deal.depart_date ?? "").trim().slice(0, 10);
  const returnDate = String(deal.return_date ?? "").trim().slice(0, 10);

  if (
    marker &&
    (network.toLowerCase() === "travelpayouts" || deal.source === "travelpayouts_aviasales")
  ) {
    if (isApprovedHttpsUrl(deal.affiliate_url, approvedHosts)) {
      const u = new URL(String(deal.affiliate_url));
      if (!u.searchParams.get("marker")) u.searchParams.set("marker", marker);
      const candidate = u.toString();
      if (isApprovedHttpsUrl(candidate, approvedHosts)) {
        return { target: candidate, isAffiliate: true, affiliateNetwork: "travelpayouts" };
      }
    }
    if (originCode.length === 3 && destinationCode.length === 3 && /^\d{4}-\d{2}-\d{2}$/.test(departDate)) {
      const affiliateUrl = buildAviasalesAffiliateUrl({
        originCode,
        destinationCode,
        departDate,
        returnDate: /^\d{4}-\d{2}-\d{2}$/.test(returnDate) ? returnDate : undefined,
        marker,
      });
      if (isApprovedHttpsUrl(affiliateUrl, approvedHosts)) {
        return {
          target: affiliateUrl,
          isAffiliate: true,
          affiliateNetwork: "travelpayouts",
        };
      }
    }
  }

  // 3. Standard live_source non-affiliate booking link
  if (deal.link_kind === "live_source" && isApprovedHttpsUrl(deal.booking_url, approvedHosts)) {
    return {
      target: String(deal.booking_url),
      isAffiliate: false,
      affiliateNetwork: null,
    };
  }

  return null;
}
