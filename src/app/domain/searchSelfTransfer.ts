import type { Deal } from "../data/deals";
import {
  assessRoute,
  combineSelfTransferOptions,
  type OptimizedRoute,
  type RouteOption,
} from "./routeOptimization";
import { evaluateVisaRequirements } from "./visaRequirements";

export const MIN_SELF_TRANSFER_BUFFER_MINUTES = 120;
export const SEPARATE_TICKET_WARNING =
  "Tách vé: hãng bay có thể không bảo vệ chặng tiếp theo.";

export type SelfTransferRiskLevel = OptimizedRoute["riskLevel"];

export interface SelfTransferSearchFilter {
  origin?: string;
  destination?: string;
  maxBudget?: number;
  minimumBufferMinutes?: number;
  excludeHighRisk?: boolean;
}

export interface SelfTransferItinerary {
  id: string;
  origin: string;
  hub: string;
  destination: string;
  connectionMinutes: number;
  totalCost: number;
  totalDurationMinutes: number;
  riskLevel: SelfTransferRiskLevel;
  riskReasons: string[];
  requiresUserConfirmation: boolean;
  separateTicketWarning: string;
  requiresVisaTransit: boolean;
  airportChange: boolean;
  terminalChange: boolean;
  overnightTransit: boolean;
  dataFresh: boolean;
  option: RouteOption;
  assessed: OptimizedRoute;
}

const RISK_RANK: Record<SelfTransferRiskLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

function normalizeAirportCode(code?: string): string | undefined {
  const trimmed = code?.trim().toUpperCase();
  return trimmed ? trimmed : undefined;
}

function extractIsoDateAndOffset(
  value: string,
): { date: string; offset: string } | null {
  const match = value
    .trim()
    .match(
      /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/i,
    );
  if (!match) {
    return null;
  }
  return {
    date: match[1],
    offset: (match[2] ?? "Z").toUpperCase(),
  };
}

function isOvernightLayover(arrivalAt: string, departureAt: string): boolean {
  const arrivalMs = Date.parse(arrivalAt);
  const departureMs = Date.parse(departureAt);
  if (
    !Number.isFinite(arrivalMs) ||
    !Number.isFinite(departureMs) ||
    departureMs <= arrivalMs
  ) {
    return false;
  }
  if (departureMs - arrivalMs >= 24 * 60 * 60_000) {
    return true;
  }

  const arrivalInfo = extractIsoDateAndOffset(arrivalAt);
  const departureInfo = extractIsoDateAndOffset(departureAt);
  if (arrivalInfo && departureInfo && arrivalInfo.offset === departureInfo.offset) {
    return arrivalInfo.date !== departureInfo.date;
  }

  return (
    new Date(arrivalMs).toISOString().slice(0, 10) !==
    new Date(departureMs).toISOString().slice(0, 10)
  );
}

function buildItineraryId(option: RouteOption): string {
  const firstLeg = option.legs[0];
  const lastLeg = option.legs[option.legs.length - 1];
  const legChain = option.legs
    .map((leg) => `${leg.origin}-${leg.destination}@${leg.departureAt}`)
    .join("|");
  return `${firstLeg.origin}->${lastLeg.destination}:${legChain}`;
}

function compareItineraries(
  a: SelfTransferItinerary,
  b: SelfTransferItinerary,
): number {
  if (a.totalCost !== b.totalCost) {
    return a.totalCost - b.totalCost;
  }
  const riskDiff = RISK_RANK[a.riskLevel] - RISK_RANK[b.riskLevel];
  if (riskDiff !== 0) {
    return riskDiff;
  }
  if (a.totalDurationMinutes !== b.totalDurationMinutes) {
    return a.totalDurationMinutes - b.totalDurationMinutes;
  }
  if (a.connectionMinutes !== b.connectionMinutes) {
    return a.connectionMinutes - b.connectionMinutes;
  }
  return a.id.localeCompare(b.id);
}

/**
 * Parse a human-readable duration string (e.g. "2h 30m", "5h", "45m") into
 * positive minutes, returning null when missing or invalid.
 */
export function parseDurationMinutes(duration: string): number | null {
  if (typeof duration !== "string" || !duration.trim()) {
    return null;
  }
  const hoursMatch = duration.match(/(\d+)\s*h/i);
  const minutesMatch = duration.match(/(\d+)\s*m/i);
  if (!hoursMatch && !minutesMatch) {
    return null;
  }
  const hours = hoursMatch ? Number(hoursMatch[1]) : 0;
  const minutes = minutesMatch ? Number(minutesMatch[1]) : 0;
  const total = hours * 60 + minutes;
  return Number.isFinite(total) && total > 0 ? total : null;
}

/**
 * Convert observed Deal records into RouteOption inputs without fabricating
 * missing schedules or durations.
 */
export function dealsToRouteOptions(deals: Deal[]): RouteOption[] {
  const options: RouteOption[] = [];

  for (const deal of deals) {
    const origin = normalizeAirportCode(deal.fromCode);
    const destination = normalizeAirportCode(deal.toCode);
    if (!origin || !destination) {
      continue;
    }
    if (!Number.isFinite(deal.price) || deal.price <= 0) {
      continue;
    }
    const durationMinutes = parseDurationMinutes(deal.duration);
    if (durationMinutes == null) {
      continue;
    }
    const departureMs = Date.parse(deal.departDate);
    if (!Number.isFinite(departureMs)) {
      continue;
    }

    const departureAt = new Date(departureMs).toISOString();
    const arrivalAt = new Date(
      departureMs + durationMinutes * 60_000,
    ).toISOString();

    const extraCost = Array.isArray(deal.hiddenCosts)
      ? deal.hiddenCosts.reduce((sum, item) => {
          if (item && Number.isFinite(item.amount) && item.amount >= 0) {
            return sum + item.amount;
          }
          return sum;
        }, 0)
      : 0;

    const hasUnincludedBaggage = Array.isArray(deal.hiddenCosts)
      ? deal.hiddenCosts.some(
          (item) =>
            item &&
            typeof item.label === "string" &&
            /hành lý|baggage/i.test(item.label) &&
            Number.isFinite(item.amount) &&
            item.amount > 0,
        )
      : false;

    const dataFresh =
      deal.linkKind !== "stale" &&
      deal.linkKind !== "historical" &&
      (deal.freshnessMinutes == null || deal.freshnessMinutes <= 180);

    options.push({
      type: deal.stops > 0 ? "MULTI_LEG" : "DIRECT",
      dataFresh,
      legs: [
        {
          origin,
          destination,
          price: deal.price,
          extraCost,
          durationMinutes,
          departureAt,
          arrivalAt,
          baggageIncluded: !hasUnincludedBaggage,
        },
      ],
    });
  }

  return options;
}

/**
 * Pure domain adapter wrapping combineSelfTransferOptions and assessRoute.
 * Enforces a >= 120-minute connection buffer, propagates separate-ticket,
 * airport-change, and transit-visa risks, and returns deterministically sorted
 * itineraries.
 */
export function buildSelfTransferItineraries(
  options: RouteOption[],
  filter: SelfTransferSearchFilter = {},
): SelfTransferItinerary[] {
  if (
    filter.minimumBufferMinutes != null &&
    (!Number.isFinite(filter.minimumBufferMinutes) ||
      filter.minimumBufferMinutes < 0)
  ) {
    return [];
  }

  const effectiveMinBuffer = Math.max(
    MIN_SELF_TRANSFER_BUFFER_MINUTES,
    filter.minimumBufferMinutes ?? MIN_SELF_TRANSFER_BUFFER_MINUTES,
  );

  const originFilter = normalizeAirportCode(filter.origin);
  const destinationFilter = normalizeAirportCode(filter.destination);
  const hasBudgetFilter =
    filter.maxBudget != null &&
    Number.isFinite(filter.maxBudget) &&
    filter.maxBudget > 0;

  const combined = combineSelfTransferOptions(options, effectiveMinBuffer);
  const overnightOptionLegs = new Set(
    options.flatMap((option) => (option.overnightTransit ? option.legs : [])),
  );
  const itineraries: SelfTransferItinerary[] = [];

  for (const candidate of combined) {
    const firstLeg = candidate.legs[0];
    const lastLeg = candidate.legs[candidate.legs.length - 1];
    if (!firstLeg || !lastLeg) {
      continue;
    }

    if (
      originFilter &&
      normalizeAirportCode(firstLeg.origin) !== originFilter
    ) {
      continue;
    }
    if (
      destinationFilter &&
      normalizeAirportCode(lastLeg.destination) !== destinationFilter
    ) {
      continue;
    }

    const hub = firstLeg.destination;
    const airportChange = Boolean(candidate.airportChange);
    const visaAssessment = evaluateVisaRequirements({
      destinationCode: lastLeg.destination,
      stops: 1,
      transitAirportCode: hub,
      connectionType: "SELF_TRANSFER",
      isSelfTransfer: true,
      isSeparateTicket: true,
      airportChange,
    });
    const hubEntryStatus =
      visaAssessment.transit.transitHubEntryStatus ?? "UNKNOWN";
    const hubRequiresVisaTransit =
      hubEntryStatus === "VISA_REQUIRED" ||
      hubEntryStatus === "EVISA_OR_CONDITIONAL" ||
      hubEntryStatus === "UNKNOWN" ||
      airportChange;
    const requiresVisaTransit = Boolean(
      candidate.requiresVisaTransit || hubRequiresVisaTransit,
    );
    const hasOvernightLayover = candidate.legs.some(
      (leg, index) =>
        index > 0 &&
        isOvernightLayover(candidate.legs[index - 1].arrivalAt, leg.departureAt),
    );
    const overnightTransit = Boolean(
      candidate.overnightTransit ||
        candidate.legs.some((leg) => overnightOptionLegs.has(leg)) ||
        hasOvernightLayover,
    );

    let assessed: OptimizedRoute;
    try {
      assessed = assessRoute({
        ...candidate,
        requiresVisaTransit,
        overnightTransit,
      });
    } catch {
      continue;
    }

    const connectionMinutes = assessed.option.connectionMinutes ?? 0;
    if (connectionMinutes < effectiveMinBuffer) {
      continue;
    }
    if (hasBudgetFilter && assessed.totalCost > filter.maxBudget!) {
      continue;
    }
    if (filter.excludeHighRisk && assessed.riskLevel === "high") {
      continue;
    }

    const separateTicketWarning =
      assessed.riskReasons.find((reason) => reason.includes("Tách vé")) ??
      SEPARATE_TICKET_WARNING;

    itineraries.push({
      id: buildItineraryId(assessed.option),
      origin: firstLeg.origin,
      hub: firstLeg.destination,
      destination: lastLeg.destination,
      connectionMinutes,
      totalCost: assessed.totalCost,
      totalDurationMinutes: assessed.totalDurationMinutes,
      riskLevel: assessed.riskLevel,
      riskReasons: assessed.riskReasons,
      requiresUserConfirmation: assessed.requiresUserConfirmation,
      separateTicketWarning,
      requiresVisaTransit: Boolean(assessed.option.requiresVisaTransit),
      airportChange: Boolean(assessed.option.airportChange),
      terminalChange: Boolean(assessed.option.terminalChange),
      overnightTransit: Boolean(assessed.option.overnightTransit),
      dataFresh: assessed.option.dataFresh !== false,
      option: assessed.option,
      assessed,
    });
  }

  return itineraries.sort(compareItineraries);
}
