export type ProviderFlightOption = {
  price?: number;
  total_duration?: number;
  flights?: Array<{ flight_number?: string; airline?: string }>;
  layovers?: unknown[];
};

export type FlightRouteContext = {
  route_id: string;
  scan_run_id: string;
  origin: string;
  origin_code: string;
  destination: string;
  destination_code: string;
  country: string;
  region: string;
  outbound_date: string;
  return_date: string;
  observed_at: string;
  provider_source?: string;
};

export function buildGoogleFlightsSourceUrl(input: {
  originCode: string;
  destinationCode: string;
  outboundDate: string;
  returnDate?: string;
}): string {
  const query = input.returnDate
    ? `Flights to ${input.destinationCode} from ${input.originCode} on ${input.outboundDate} through ${input.returnDate}`
    : `Flights to ${input.destinationCode} from ${input.originCode} on ${input.outboundDate}`;
  return `https://www.google.com/travel/flights?${new URLSearchParams({ q: query, hl: "vi", curr: "VND" }).toString()}`;
}

export function normalizeProviderOptions(options: ProviderFlightOption[], context: FlightRouteContext): Record<string, unknown>[] {
  const unique = new Map<string, Record<string, unknown>>();
  const providerSource = context.provider_source ?? "fast_flights_google";
  const linkKind = providerSource.includes("archive") ? "historical" : "indicative";
  for (const option of options) {
    const legs = (option.flights ?? []).filter(
      (leg): leg is { flight_number: string; airline: string } =>
        Boolean(leg && typeof leg.flight_number === "string" && leg.flight_number.trim() && typeof leg.airline === "string" && leg.airline.trim()),
    );
    const firstLeg = legs[0];
    const price = option.price;
    const totalDuration = option.total_duration;
    if (!firstLeg || price == null || totalDuration == null || !Number.isFinite(price) || !Number.isFinite(totalDuration)) continue;
    if (price <= 0 || totalDuration <= 0) continue;

    const flightNumbers: string[] = [];
    const airlineNames: string[] = [];
    const airlineCodes: string[] = [];

    for (const leg of legs) {
      const fn = leg.flight_number.trim().replace(/\s+/g, " ");
      if (fn && !flightNumbers.includes(fn)) flightNumbers.push(fn);

      const carrierName = leg.airline.trim();
      if (carrierName && carrierName.toUpperCase() !== "MULTI" && !airlineNames.includes(carrierName)) {
        airlineNames.push(carrierName);
      }

      const codePrefix = fn.split(/\s+/)[0]?.replace(/\d+$/, "") || fn.split(/\s+/)[0];
      if (codePrefix && codePrefix.toUpperCase() !== "MULTI" && !airlineCodes.includes(codePrefix.toUpperCase())) {
        airlineCodes.push(codePrefix.toUpperCase());
      }
    }

    const airlineDisplay = airlineNames.length > 0 ? airlineNames.join(" + ") : firstLeg.airline.trim();
    const airlineCodeDisplay = airlineCodes.length > 1
      ? airlineCodes.slice(0, 3).join("+")
      : (airlineCodes[0] ?? firstLeg.flight_number.trim().split(/\s+/)[0].toUpperCase());

    const stops = option.layovers?.length ?? Math.max(0, legs.length - 1);
    const itineraryKey = [
      context.origin_code,
      context.destination_code,
      context.outbound_date,
      context.return_date,
      flightNumbers.join("+"),
      stops,
    ].join(":");

    unique.set(itineraryKey, {
      route_id: context.route_id,
      scan_run_id: context.scan_run_id,
      origin: context.origin,
      origin_code: context.origin_code,
      destination: context.destination,
      destination_code: context.destination_code,
      country: context.country,
      region: context.region,
      price,
      currency: "VND",
      date: context.outbound_date,
      return_date: context.return_date,
      airline: airlineDisplay,
      airline_code: airlineCodeDisplay,
      flight_number: flightNumbers.join(", "),
      flight_numbers: flightNumbers,
      stops,
      duration: `${Math.floor(totalDuration / 60)}h ${totalDuration % 60}m`,
      source: providerSource,
      link_kind: linkKind,
      booking_url: buildGoogleFlightsSourceUrl({
        originCode: context.origin_code,
        destinationCode: context.destination_code,
        outboundDate: context.outbound_date,
        returnDate: context.return_date,
      }),
      itinerary_key: itineraryKey,
      timestamp: context.observed_at,
    });
  }
  return [...unique.values()];
}
