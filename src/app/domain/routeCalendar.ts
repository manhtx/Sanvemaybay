import { Deal } from "../data/deals";

export type CalendarPriceTier = "cheapest" | "low" | "typical" | "high" | "empty";

export interface RouteCalendarDayCell {
  date: string; // YYYY-MM-DD
  dayOfMonth: number;
  monthKey: string; // YYYY-MM
  weekdayIndex: number; // 0 = Mon .. 6 = Sun
  minPrice: number | null;
  bestDeal: Deal | null;
  freshnessHours: number | null;
  freshnessLabel: string;
  tier: CalendarPriceTier;
  needsVerification: boolean;
  observationCount: number;
}

export interface RouteCalendarMonthGroup {
  monthKey: string; // YYYY-MM
  monthLabelVi: string;
  leadingEmptySlots: number;
  days: RouteCalendarDayCell[];
}

export interface RouteCalendarSummary {
  origin: string;
  destination: string;
  horizonDays: number;
  observedDayCount: number;
  lowestPrice: number | null;
  lowestDate: string | null;
  medianObservedPrice: number | null;
  staleExcludedCount: number;
  months: RouteCalendarMonthGroup[];
}

export const POPULAR_ROUTE_PAIRS: ReadonlyArray<{
  pair: string;
  origin: string;
  destination: string;
  label: string;
}> = Object.freeze([
  { pair: "HAN-SGN", origin: "HAN", destination: "SGN", label: "Hà Nội → TP.HCM" },
  { pair: "SGN-HAN", origin: "SGN", destination: "HAN", label: "TP.HCM → Hà Nội" },
  { pair: "SGN-DAD", origin: "SGN", destination: "DAD", label: "TP.HCM → Đà Nẵng" },
  { pair: "HAN-DAD", origin: "HAN", destination: "DAD", label: "Hà Nội → Đà Nẵng" },
  { pair: "SGN-PQC", origin: "SGN", destination: "PQC", label: "TP.HCM → Phú Quốc" },
  { pair: "HAN-PQC", origin: "HAN", destination: "PQC", label: "Hà Nội → Phú Quốc" },
  { pair: "SGN-CXR", origin: "SGN", destination: "CXR", label: "TP.HCM → Nha Trang" },
  { pair: "HAN-BKK", origin: "HAN", destination: "BKK", label: "Hà Nội → Bangkok" },
  { pair: "SGN-BKK", origin: "SGN", destination: "BKK", label: "TP.HCM → Bangkok" },
  { pair: "HAN-SIN", origin: "HAN", destination: "SIN", label: "Hà Nội → Singapore" },
  { pair: "SGN-SIN", origin: "SGN", destination: "SIN", label: "TP.HCM → Singapore" },
  { pair: "DAD-HKG", origin: "DAD", destination: "HKG", label: "Đà Nẵng → Hồng Kông" },
]);

export function parseRoutePairSlug(slug?: string): { origin: string; destination: string } | null {
  if (!slug) return null;
  const match = slug.trim().toUpperCase().match(/^([A-Z]{3})-([A-Z]{3})$/);
  if (!match) return null;
  if (match[1] === match[2]) return null;
  return { origin: match[1], destination: match[2] };
}

function toIsoDateUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getMondayZeroWeekday(date: Date): number {
  const utcDay = date.getUTCDay(); // 0 = Sun .. 6 = Sat
  return utcDay === 0 ? 6 : utcDay - 1;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function computeFreshnessHours(deal: Deal, nowMs: number): number | null {
  if (typeof deal.freshnessMinutes === "number" && Number.isFinite(deal.freshnessMinutes)) {
    return Math.max(0, Math.round((deal.freshnessMinutes / 60) * 10) / 10);
  }
  if (deal.observedAt) {
    const obs = Date.parse(deal.observedAt);
    if (Number.isFinite(obs)) {
      return Math.max(0, Math.round(((nowMs - obs) / (1000 * 3600)) * 10) / 10);
    }
  }
  return null;
}

function formatCellFreshnessLabel(hours: number | null): string {
  if (hours === null) return "Đã quan sát";
  if (hours < 1) return "<1h trước";
  return `${Math.round(hours)}h trước`;
}

export function buildRouteCalendar90Days(input: {
  origin: string;
  destination: string;
  fares: Deal[];
  startDate?: string; // YYYY-MM-DD
  horizonDays?: number;
  maxFreshnessHours?: number;
  directOnly?: boolean;
  nowIso?: string;
}): RouteCalendarSummary {
  const origin = input.origin.trim().toUpperCase();
  const destination = input.destination.trim().toUpperCase();
  const horizonDays = Math.max(7, Math.min(120, input.horizonDays ?? 90));
  const maxFreshnessHours = input.maxFreshnessHours ?? 48;
  const nowDate = input.nowIso ? new Date(input.nowIso) : new Date();
  const nowMs = nowDate.getTime();
  const startIso = input.startDate ?? toIsoDateUtc(nowDate);
  const startUtc = new Date(`${startIso}T00:00:00Z`);

  let staleExcludedCount = 0;
  const bucketByDate = new Map<string, Deal[]>();

  for (const fare of input.fares) {
    if (
      fare.fromCode.toUpperCase() !== origin ||
      fare.toCode.toUpperCase() !== destination
    ) {
      continue;
    }
    if (input.directOnly && fare.stops > 0) continue;
    if (!(fare.price > 0) || !fare.departDate) continue;

    const ageHours = computeFreshnessHours(fare, nowMs);
    if (ageHours !== null && ageHours > maxFreshnessHours) {
      staleExcludedCount += 1;
      continue;
    }

    const dateKey = fare.departDate.slice(0, 10);
    const list = bucketByDate.get(dateKey) ?? [];
    list.push(fare);
    bucketByDate.set(dateKey, list);
  }

  // Pick lowest valid observed price per day (preferring non-needsVerification on exact tie)
  const bestByDate = new Map<
    string,
    { best: Deal; count: number; freshnessHours: number | null }
  >();
  const validMinPricesForScale: number[] = [];

  for (const [dateKey, list] of bucketByDate.entries()) {
    const sorted = [...list].sort((a, b) => {
      if (a.price !== b.price) return a.price - b.price;
      const aVerify = a.needsVerification ? 1 : 0;
      const bVerify = b.needsVerification ? 1 : 0;
      return aVerify - bVerify;
    });
    const best = sorted[0];
    const freshnessHours = computeFreshnessHours(best, nowMs);
    bestByDate.set(dateKey, { best, count: list.length, freshnessHours });
  }

  // Build 90-day grid
  const rawCells: Array<{
    date: string;
    dayOfMonth: number;
    monthKey: string;
    weekdayIndex: number;
    entry?: { best: Deal; count: number; freshnessHours: number | null };
  }> = [];

  for (let offset = 0; offset < horizonDays; offset += 1) {
    const d = new Date(startUtc.getTime() + offset * 86_400_000);
    const dateStr = toIsoDateUtc(d);
    const entry = bestByDate.get(dateStr);
    if (entry && !entry.best.needsVerification) {
      validMinPricesForScale.push(entry.best.price);
    } else if (entry) {
      validMinPricesForScale.push(entry.best.price);
    }
    rawCells.push({
      date: dateStr,
      dayOfMonth: d.getUTCDate(),
      monthKey: dateStr.slice(0, 7),
      weekdayIndex: getMondayZeroWeekday(d),
      entry,
    });
  }

  const sortedPrices = [...validMinPricesForScale].sort((a, b) => a - b);
  const lowestPrice = sortedPrices.length > 0 ? sortedPrices[0] : null;
  const p25 = sortedPrices.length > 0 ? quantile(sortedPrices, 0.25) : 0;
  const p50 = sortedPrices.length > 0 ? Math.round(quantile(sortedPrices, 0.5)) : null;
  const p75 = sortedPrices.length > 0 ? quantile(sortedPrices, 0.75) : 0;

  let lowestDate: string | null = null;
  let observedDayCount = 0;
  const monthMap = new Map<string, RouteCalendarDayCell[]>();

  for (const item of rawCells) {
    let tier: CalendarPriceTier = "empty";
    let minPrice: number | null = null;
    let bestDeal: Deal | null = null;
    let freshnessHours: number | null = null;
    let needsVerification = false;
    let observationCount = 0;

    if (item.entry) {
      observedDayCount += 1;
      bestDeal = item.entry.best;
      minPrice = bestDeal.price;
      freshnessHours = item.entry.freshnessHours;
      needsVerification = Boolean(bestDeal.needsVerification);
      observationCount = item.entry.count;

      if (lowestPrice !== null && minPrice === lowestPrice && lowestDate === null) {
        lowestDate = item.date;
      }

      if (lowestPrice !== null && minPrice === lowestPrice) {
        tier = "cheapest";
      } else if (minPrice <= p25) {
        tier = "low";
      } else if (minPrice <= p75) {
        tier = "typical";
      } else {
        tier = "high";
      }
    }

    const cell: RouteCalendarDayCell = {
      date: item.date,
      dayOfMonth: item.dayOfMonth,
      monthKey: item.monthKey,
      weekdayIndex: item.weekdayIndex,
      minPrice,
      bestDeal,
      freshnessHours,
      freshnessLabel: item.entry ? formatCellFreshnessLabel(freshnessHours) : "Chưa có quét",
      tier,
      needsVerification,
      observationCount,
    };

    const group = monthMap.get(item.monthKey) ?? [];
    group.push(cell);
    monthMap.set(item.monthKey, group);
  }

  const months: RouteCalendarMonthGroup[] = [];
  for (const [monthKey, days] of monthMap.entries()) {
    const [yearStr, monthStr] = monthKey.split("-");
    months.push({
      monthKey,
      monthLabelVi: `Tháng ${Number(monthStr)}/${yearStr}`,
      leadingEmptySlots: days[0]?.weekdayIndex ?? 0,
      days,
    });
  }

  return {
    origin,
    destination,
    horizonDays,
    observedDayCount,
    lowestPrice,
    lowestDate,
    medianObservedPrice: p50,
    staleExcludedCount,
    months,
  };
}
