export interface TravelpayoutsRouteContext {
  route_id?: string;
  scan_run_id?: string;
  origin: string;
  origin_code: string;
  destination: string;
  destination_code: string;
  country: string;
  region: string;
  observed_at: string;
  affiliate_marker?: string;
}

export interface TravelpayoutsPriceItem {
  origin?: string;
  destination?: string;
  departure_at?: string;
  return_at?: string;
  price?: number;
  airline?: string;
  flight_number?: string | number;
  transfers?: number;
  return_transfers?: number;
  duration?: number;
  duration_to?: number;
  duration_back?: number;
  link?: string;
}

export interface TravelpayoutsFetchResult {
  enabled: boolean;
  source: "travelpayouts_aviasales";
  observations: Record<string, unknown>[];
  error?: string;
}

export const TRAVELPAYOUTS_SOURCE = "travelpayouts_aviasales";

const IATA_AIRLINE_NAMES: Record<string, string> = {
  VN: "Vietnam Airlines",
  VJ: "Vietjet Air",
  QH: "Bamboo Airways",
  VU: "Vietravel Airlines",
  "9G": "Sun PhuQuoc Airways",
  AK: "AirAsia",
  FD: "Thai AirAsia",
  TR: "Scoot",
  SQ: "Singapore Airlines",
  CX: "Cathay Pacific",
  UO: "HK Express",
  CZ: "China Southern",
  BR: "EVA Air",
  CI: "China Airlines",
  JX: "Starlux Airlines",
  KE: "Korean Air",
  OZ: "Asiana Airlines",
  "7C": "Jeju Air",
  NH: "ANA",
  JL: "Japan Airlines",
  MH: "Malaysia Airlines",
  OD: "Batik Air",
  TG: "Thai Airways",
  "5J": "Cebu Pacific",
  EK: "Emirates",
  QR: "Qatar Airways",
  TK: "Turkish Airlines",
};

export function isTravelpayoutsEnabled(token: string | undefined | null): boolean {
  return typeof token === "string" && token.trim().length >= 8;
}

export function buildTravelpayoutsBookingUrl(input: {
  originCode: string;
  destinationCode: string;
  departDate: string;
  returnDate?: string;
  linkPath?: string;
  affiliateMarker?: string;
}): { bookingUrl: string; affiliateUrl: string | null; affiliateNetwork: string | null } {
  const marker = input.affiliateMarker?.trim() || "";
  let baseUrl: URL;

  if (input.linkPath && input.linkPath.startsWith("/")) {
    baseUrl = new URL(input.linkPath, "https://www.aviasales.com");
  } else {
    const depDayMonth = `${input.departDate.slice(8, 10)}${input.departDate.slice(5, 7)}`;
    const retDayMonth = input.returnDate ? `${input.returnDate.slice(8, 10)}${input.returnDate.slice(5, 7)}` : "";
    const searchSlug = `${input.originCode.toUpperCase()}${depDayMonth}${input.destinationCode.toUpperCase()}${retDayMonth}1`;
    baseUrl = new URL(`/search/${searchSlug}`, "https://www.aviasales.com");
  }
  baseUrl.searchParams.set("currency", "vnd");

  const bookingUrl = baseUrl.toString();
  if (!marker) {
    return { bookingUrl, affiliateUrl: null, affiliateNetwork: null };
  }

  const affiliate = new URL(bookingUrl);
  affiliate.searchParams.set("marker", marker);
  return {
    bookingUrl,
    affiliateUrl: affiliate.toString(),
    affiliateNetwork: "travelpayouts",
  };
}

export function normalizeTravelpayoutsPrices(
  payload: unknown,
  context: TravelpayoutsRouteContext,
): Record<string, unknown>[] {
  if (!payload || typeof payload !== "object") return [];
  const rawObj = payload as { success?: boolean; data?: unknown };
  if (rawObj.success === false || !Array.isArray(rawObj.data)) return [];

  const unique = new Map<string, Record<string, unknown>>();
  const originCode = context.origin_code.trim().toUpperCase();
  const destinationCode = context.destination_code.trim().toUpperCase();

  for (const entry of rawObj.data as TravelpayoutsPriceItem[]) {
    if (!entry || typeof entry !== "object") continue;
    const price = Number(entry.price);
    if (!Number.isFinite(price) || price <= 0) continue;

    const depIso = typeof entry.departure_at === "string" ? entry.departure_at : "";
    const departDate = depIso.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(departDate)) continue;

    const retIso = typeof entry.return_at === "string" ? entry.return_at : "";
    const returnDate = /^\d{4}-\d{2}-\d{2}/.test(retIso) ? retIso.slice(0, 10) : "";

    const durationMinutes = Number(entry.duration_to ?? entry.duration ?? 0);
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) continue;

    const airlineCode = String(entry.airline ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{2,3}$/.test(airlineCode)) continue;

    const airlineName = IATA_AIRLINE_NAMES[airlineCode] ?? airlineCode;
    const rawFlightNum = entry.flight_number != null ? String(entry.flight_number).trim() : "";
    const fullFlightNumber = rawFlightNum
      ? (rawFlightNum.toUpperCase().startsWith(airlineCode) ? rawFlightNum.toUpperCase() : `${airlineCode} ${rawFlightNum}`)
      : null;

    const stops = Math.max(0, Math.floor(Number(entry.transfers ?? 0) || 0));
    const links = buildTravelpayoutsBookingUrl({
      originCode,
      destinationCode,
      departDate,
      returnDate: returnDate || undefined,
      linkPath: typeof entry.link === "string" ? entry.link : undefined,
      affiliateMarker: context.affiliate_marker,
    });

    const itineraryKey = [
      originCode,
      destinationCode,
      departDate,
      returnDate,
      fullFlightNumber ?? airlineCode,
      stops,
      "tp",
    ].join(":");

    const existing = unique.get(itineraryKey);
    if (existing && Number(existing.price) <= Math.round(price)) continue;

    unique.set(itineraryKey, {
      route_id: context.route_id,
      scan_run_id: context.scan_run_id,
      origin: context.origin,
      origin_code: originCode,
      destination: context.destination,
      destination_code: destinationCode,
      country: context.country,
      region: context.region,
      price: Math.round(price),
      currency: "VND",
      date: departDate,
      return_date: returnDate || null,
      airline: airlineName,
      airline_code: airlineCode,
      flight_number: fullFlightNumber,
      flight_numbers: fullFlightNumber ? [fullFlightNumber] : [],
      stops,
      duration: `${Math.floor(durationMinutes / 60)}h ${Math.round(durationMinutes % 60)}m`,
      booking_url: links.bookingUrl,
      source: TRAVELPAYOUTS_SOURCE,
      // Aviasales Data API is cached market data; keep link_kind indicative while attaching affiliate_url when marker is configured
      link_kind: "indicative",
      affiliate_network: links.affiliateNetwork,
      affiliate_url: links.affiliateUrl,
      itinerary_key: itineraryKey,
      timestamp: context.observed_at,
    });
  }

  return [...unique.values()];
}

export async function fetchTravelpayoutsRouteObservations(
  context: TravelpayoutsRouteContext & { departure_months?: string[] },
  options?: {
    token?: string;
    fetcher?: typeof fetch;
  },
): Promise<TravelpayoutsFetchResult> {
  const token = options?.token ?? "";
  if (!isTravelpayoutsEnabled(token)) {
    return {
      enabled: false,
      source: TRAVELPAYOUTS_SOURCE,
      observations: [],
    };
  }

  const fetcher = options?.fetcher ?? fetch;
  const months = context.departure_months && context.departure_months.length > 0
    ? context.departure_months.slice(0, 3)
    : [context.observed_at.slice(0, 7)];

  const collected: Record<string, unknown>[] = [];
  for (const month of months) {
    const query = new URLSearchParams({
      origin: context.origin_code.toUpperCase(),
      destination: context.destination_code.toUpperCase(),
      departure_at: month,
      currency: "vnd",
      sorting: "price",
      direct: "false",
      limit: "30",
      one_way: "false",
    });

    try {
      const response = await fetcher(
        `https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${query.toString()}`,
        {
          headers: {
            "X-Access-Token": token.trim(),
            "Accept": "application/json",
          },
          signal: AbortSignal.timeout(12_000),
        },
      );
      if (!response.ok) {
        return {
          enabled: true,
          source: TRAVELPAYOUTS_SOURCE,
          observations: collected,
          error: `HTTP_${response.status}`,
        };
      }
      const payload = await response.json();
      collected.push(...normalizeTravelpayoutsPrices(payload, context));
    } catch (err) {
      return {
        enabled: true,
        source: TRAVELPAYOUTS_SOURCE,
        observations: collected,
        error: err instanceof Error ? err.name : "NETWORK_ERROR",
      };
    }
  }

  return {
    enabled: true,
    source: TRAVELPAYOUTS_SOURCE,
    observations: collected,
  };
}
