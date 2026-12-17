import { Deal } from "../data/deals";
import { getDestinationVisual } from "../data/destinations";
import { DEFAULT_ORIGIN_HUBS, mergeOriginOptions, OriginOption } from "../data/origins";
import { compareTrueCostWithVietnamAirlines } from "./costEpistemic";
import { GLOBAL_HUBS } from "./globalHubs";
import { REGIONAL_ORIGIN_HUBS } from "./regionalHubs";

export type ConfidenceTier = "high" | "medium" | "low";

export interface VietnameseHolidayWindow {
  id: string;
  nameVi: string;
  shortLabelVi: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  descriptionVi: string;
}

export const VIETNAMESE_HOLIDAY_WINDOWS: ReadonlyArray<VietnameseHolidayWindow> = Object.freeze([
  {
    id: "giang-sinh-2026",
    nameVi: "Giáng Sinh & Cuối năm 2026",
    shortLabelVi: "Giáng Sinh 2026",
    startDate: "2026-12-23",
    endDate: "2026-12-27",
    descriptionVi: "Kỳ nghỉ cuối tuần Giáng Sinh 2026.",
  },
  {
    id: "tet-duong-lich-2027",
    nameVi: "Tết Dương Lịch 2027",
    shortLabelVi: "Tết Dương 2027",
    startDate: "2026-12-31",
    endDate: "2027-01-04",
    descriptionVi: "Kỳ nghỉ lễ đầu năm mới 2027.",
  },
  {
    id: "tet-nguyen-dan-2027",
    nameVi: "Tết Nguyên Đán Đinh Mùi 2027",
    shortLabelVi: "Tết Đinh Mùi 2027",
    startDate: "2027-01-25",
    endDate: "2027-02-20",
    descriptionVi: "Cao điểm Tết Âm lịch Đinh Mùi (Mùng 1 Tết: 06/02/2027).",
  },
  {
    id: "gio-to-hung-vuong-2027",
    nameVi: "Giỗ Tổ Hùng Vương 2027",
    shortLabelVi: "Giỗ Tổ 10/3",
    startDate: "2027-04-15",
    endDate: "2027-04-19",
    descriptionVi: "Kỳ nghỉ Giỗ Tổ Hùng Vương (10/3 Âm lịch).",
  },
  {
    id: "thong-nhat-lao-dong-2027",
    nameVi: "Lễ 30/4 – 01/05/2027",
    shortLabelVi: "Lễ 30/4 – 1/5",
    startDate: "2027-04-29",
    endDate: "2027-05-04",
    descriptionVi: "Kỳ nghỉ Ngày Giải phóng miền Nam & Quốc tế Lao động.",
  },
  {
    id: "he-2027",
    nameVi: "Cao điểm Du lịch Hè 2027",
    shortLabelVi: "Hè 2027",
    startDate: "2027-06-01",
    endDate: "2027-08-15",
    descriptionVi: "Mùa du lịch hè gia đình và nghỉ phép dài ngày.",
  },
  {
    id: "quoc-khanh-2027",
    nameVi: "Lễ Quốc Khánh 02/09/2027",
    shortLabelVi: "Quốc Khánh 2/9",
    startDate: "2027-09-01",
    endDate: "2027-09-05",
    descriptionVi: "Kỳ nghỉ lễ Quốc Khánh 02/09.",
  },
]);

/**
 * Combined default, Asia-Pacific regional, and global long-haul origin hubs
 * surfaced in the Travel Calendar departure selector (deduplicated by code).
 */
export const TRAVEL_CALENDAR_ORIGIN_HUBS: ReadonlyArray<OriginOption> = Object.freeze(
  mergeOriginOptions(null, [
    ...DEFAULT_ORIGIN_HUBS,
    ...REGIONAL_ORIGIN_HUBS.map((hub) => ({ code: hub.code, name: hub.name })),
    ...GLOBAL_HUBS.map((hub) => ({ code: hub.code, name: hub.name })),
  ]),
);

export interface TravelCalendarFilterState {
  originCode: string;
  maxBudget: number;
  include20kg: boolean;
  onlyConfident: boolean;
}

function parseTravelCalendarOriginParam(raw: string | null): string {
  const normalized = (raw ?? "").trim().toUpperCase();
  if (!normalized || normalized === "ALL") {
    return "ALL";
  }
  return /^[A-Z]{3}$/.test(normalized) ? normalized : "ALL";
}

function parseTravelCalendarMaxBudgetParam(raw: string | null): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseTravelCalendarBooleanParam(raw: string | null): boolean {
  if (!raw) return false;
  const normalized = raw.trim().toLowerCase();
  return normalized === "1" || normalized === "true";
}

/**
 * Parses Travel Calendar filter state (`origin`, `maxBudget`, `include20kg`,
 * `onlyConfident`) from URLSearchParams with safe fallbacks for invalid values.
 */
export function parseTravelCalendarSearchParams(
  searchParams: URLSearchParams,
): TravelCalendarFilterState {
  return {
    originCode: parseTravelCalendarOriginParam(searchParams.get("origin")),
    maxBudget: parseTravelCalendarMaxBudgetParam(searchParams.get("maxBudget")),
    include20kg: parseTravelCalendarBooleanParam(searchParams.get("include20kg")),
    onlyConfident: parseTravelCalendarBooleanParam(searchParams.get("onlyConfident")),
  };
}

/**
 * Serializes Travel Calendar filter state into URLSearchParams, omitting default
 * values so default discovery URLs remain clean while preserving unrelated params.
 */
export function buildTravelCalendarSearchParams(
  filters: TravelCalendarFilterState,
  baseParams?: URLSearchParams,
): URLSearchParams {
  const next = new URLSearchParams(baseParams ? baseParams.toString() : undefined);
  const origin = parseTravelCalendarOriginParam(filters.originCode);
  if (origin !== "ALL") {
    next.set("origin", origin);
  } else {
    next.delete("origin");
  }

  if (Number.isFinite(filters.maxBudget) && filters.maxBudget > 0) {
    next.set("maxBudget", String(filters.maxBudget));
  } else {
    next.delete("maxBudget");
  }

  if (filters.include20kg) {
    next.set("include20kg", "true");
  } else {
    next.delete("include20kg");
  }

  if (filters.onlyConfident) {
    next.set("onlyConfident", "true");
  } else {
    next.delete("onlyConfident");
  }

  return next;
}

export interface TravelCalendarOptions {
  originCode?: string; // "ALL" or IATA code e.g. "HAN"
  maxBudgetVnd?: number | null;
  include20kgBaggage?: boolean;
  maxFreshnessHours?: number;
  minConfidence?: number; // 0..100
  nowIso?: string;
  holidayWindows?: ReadonlyArray<VietnameseHolidayWindow>;
}

export interface TravelCalendarDestinationSummary {
  originCode: string;
  originName: string;
  destinationCode: string;
  destinationName: string;
  country: string;
  flag: string;
  routePair: string;
  lowestBasePrice: number;
  lowestEffectivePrice: number;
  baggage20kgAddedVnd: number;
  bestDeal: Deal;
  fareCount: number;
  hasDirectFlight: boolean;
  freshnessHours: number | null;
  confidenceTier: ConfidenceTier;
  confidenceScore: number;
  dealStrengthScore: number;
}

export interface TravelCalendarMonthGroup {
  monthKey: string; // YYYY-MM
  monthLabelVi: string;
  fareCount: number;
  routeCount: number;
  destinationCount: number;
  lowestBasePrice: number;
  lowestEffectivePrice: number;
  medianEffectivePrice: number;
  bestDeal: Deal;
  bestDestination: TravelCalendarDestinationSummary;
  destinations: TravelCalendarDestinationSummary[];
  holidayWindowsInMonth: string[];
  confidenceTier: ConfidenceTier;
  confidenceScore: number;
  dealStrengthScore: number;
  freshnessHours: number | null;
}

export interface TravelCalendarHolidayGroup {
  window: VietnameseHolidayWindow;
  hasObservedFares: boolean;
  fareCount: number;
  routeCount: number;
  destinationCount: number;
  lowestBasePrice: number | null;
  lowestEffectivePrice: number | null;
  medianEffectivePrice: number | null;
  bestDeal: Deal | null;
  destinations: TravelCalendarDestinationSummary[];
  confidenceTier: ConfidenceTier;
  confidenceScore: number;
  dealStrengthScore: number;
  freshnessHours: number | null;
}

export interface TravelCalendarRankedWindow {
  kind: "month" | "holiday";
  key: string;
  labelVi: string;
  dateRangeLabel: string;
  lowestBasePrice: number;
  lowestEffectivePrice: number;
  bestDeal: Deal;
  routePair: string;
  dealStrengthScore: number;
  confidenceTier: ConfidenceTier;
  confidenceScore: number;
  confidenceGated: boolean;
  valueRank: number;
  fareCount: number;
  freshnessHours: number | null;
}

export interface TravelCalendarSummary {
  totalInputFares: number;
  includedFares: number;
  staleExcludedCount: number;
  invalidExcludedCount: number;
  budgetExcludedCount: number;
  lowConfidenceExcludedCount: number;
  monthCount: number;
  activeHolidayWindowCount: number;
  bestWindowKey: string | null;
}

export interface TravelCalendarResult {
  months: TravelCalendarMonthGroup[];
  holidayWindows: TravelCalendarHolidayGroup[];
  bestValueWindows: TravelCalendarRankedWindow[];
  origins: OriginOption[];
  summary: TravelCalendarSummary;
}

interface EvaluatedFare {
  deal: Deal;
  originCode: string;
  destinationCode: string;
  departDate: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  effectivePrice: number;
  baggage20kgVnd: number;
  ageHours: number | null;
  confidenceScore: number;
  dealStrengthScore: number;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/;

function parseValidIsoDate(raw: unknown): { date: string; monthKey: string } | null {
  if (typeof raw !== "string") return null;
  const match = ISO_DATE_RE.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return {
    date: `${year}-${mm}-${dd}`,
    monthKey: `${year}-${mm}`,
  };
}

function computeFreshnessHours(deal: Deal, nowMs: number): number | null {
  if (typeof deal.freshnessMinutes === "number" && Number.isFinite(deal.freshnessMinutes)) {
    return Math.max(0, deal.freshnessMinutes / 60);
  }
  if (deal.observedAt) {
    const parsed = Date.parse(deal.observedAt);
    if (Number.isFinite(parsed)) {
      return Math.max(0, (nowMs - parsed) / 3_600_000);
    }
  }
  return null;
}

function computeFareConfidenceScore(deal: Deal, ageHours: number | null): number {
  let score: number;
  if (typeof deal.confidence === "number" && Number.isFinite(deal.confidence)) {
    score = deal.confidence <= 1 ? deal.confidence * 100 : deal.confidence;
  } else {
    const histDays = typeof deal.historicalDays === "number" && Number.isFinite(deal.historicalDays)
      ? Math.max(0, deal.historicalDays)
      : 0;
    score = histDays >= 14 ? 82 : histDays >= 7 ? 70 : histDays >= 3 ? 55 : 38;
  }

  if (deal.needsVerification) {
    score = Math.min(score, 44);
  }
  if (ageHours === null) {
    score = Math.min(score, 58);
  } else if (ageHours > 24) {
    score = Math.min(score, 68);
  }
  if (deal.linkKind === "historical" || deal.linkKind === "indicative") {
    score = Math.min(score, 55);
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

function computeDealStrengthScore(deal: Deal, effectivePrice: number): number {
  if (typeof deal.dealScore === "number" && Number.isFinite(deal.dealScore)) {
    return Math.max(0, Math.min(100, Math.round(deal.dealScore)));
  }
  const baseline =
    typeof deal.baselinePrice === "number" && Number.isFinite(deal.baselinePrice) && deal.baselinePrice > 0
      ? deal.baselinePrice
      : typeof deal.normalPrice === "number" && Number.isFinite(deal.normalPrice) && deal.normalPrice > 0
        ? deal.normalPrice
        : null;
  if (baseline && baseline > effectivePrice) {
    const pct = ((baseline - effectivePrice) / baseline) * 100;
    return Math.max(10, Math.min(98, Math.round(pct * 1.8)));
  }
  if (typeof deal.discount === "number" && Number.isFinite(deal.discount) && deal.discount > 0) {
    return Math.max(10, Math.min(95, Math.round(deal.discount * 1.6)));
  }
  return 25;
}

function deriveGroupConfidenceTier(params: {
  avgConfidence: number;
  sampleCount: number;
  verifiedCount: number;
  bestAgeHours: number | null;
}): ConfidenceTier {
  const { avgConfidence, sampleCount, verifiedCount, bestAgeHours } = params;
  if (
    avgConfidence >= 75 &&
    sampleCount >= 2 &&
    verifiedCount >= 1 &&
    bestAgeHours !== null &&
    bestAgeHours <= 24
  ) {
    return "high";
  }
  if (avgConfidence >= 45 && sampleCount >= 1) {
    return "medium";
  }
  return "low";
}

function medianNumber(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

function formatMonthLabelVi(monthKey: string): string {
  const [year, month] = monthKey.split("-");
  return `Tháng ${month}/${year}`;
}

function compareEvaluatedFares(a: EvaluatedFare, b: EvaluatedFare): number {
  if (a.effectivePrice !== b.effectivePrice) return a.effectivePrice - b.effectivePrice;
  if (a.confidenceScore !== b.confidenceScore) return b.confidenceScore - a.confidenceScore;
  if (a.deal.stops !== b.deal.stops) return a.deal.stops - b.deal.stops;
  return a.deal.id.localeCompare(b.deal.id);
}

function aggregateDestinations(items: EvaluatedFare[]): TravelCalendarDestinationSummary[] {
  const byRoute = new Map<string, EvaluatedFare[]>();
  for (const item of items) {
    const key = `${item.originCode}-${item.destinationCode}`;
    const list = byRoute.get(key) ?? [];
    list.push(item);
    byRoute.set(key, list);
  }

  const summaries: TravelCalendarDestinationSummary[] = [];
  for (const [routePair, group] of byRoute.entries()) {
    const sorted = [...group].sort(compareEvaluatedFares);
    const best = sorted[0];
    const avgConfidence = Math.round(
      sorted.reduce((sum, x) => sum + x.confidenceScore, 0) / sorted.length,
    );
    const verifiedCount = sorted.filter((x) => !x.deal.needsVerification).length;
    const confidenceTier = deriveGroupConfidenceTier({
      avgConfidence,
      sampleCount: sorted.length,
      verifiedCount,
      bestAgeHours: best.ageHours,
    });
    const visual = getDestinationVisual(
      best.destinationCode,
      best.deal.to,
      best.deal.country,
    );

    summaries.push({
      originCode: best.originCode,
      originName: best.deal.from,
      destinationCode: best.destinationCode,
      destinationName: best.deal.to,
      country: best.deal.country,
      flag: visual.flag,
      routePair,
      lowestBasePrice: best.deal.price,
      lowestEffectivePrice: best.effectivePrice,
      baggage20kgAddedVnd: best.baggage20kgVnd,
      bestDeal: best.deal,
      fareCount: sorted.length,
      hasDirectFlight: sorted.some((x) => x.deal.stops === 0),
      freshnessHours: best.ageHours,
      confidenceTier,
      confidenceScore: avgConfidence,
      dealStrengthScore: best.dealStrengthScore,
    });
  }

  return summaries.sort((a, b) => {
    if (a.lowestEffectivePrice !== b.lowestEffectivePrice) {
      return a.lowestEffectivePrice - b.lowestEffectivePrice;
    }
    return a.routePair.localeCompare(b.routePair);
  });
}

function confidenceTierRank(tier: ConfidenceTier): number {
  if (tier === "high") return 2;
  if (tier === "medium") return 1;
  return 0;
}

/**
 * Deterministically aggregates observed fares across origins, destinations,
 * departure months, and Vietnamese holiday windows with freshness and confidence gating.
 * Never mutates input arrays or Deal objects.
 */
export function buildTravelCalendar(
  fares: ReadonlyArray<Deal>,
  options: TravelCalendarOptions = {},
): TravelCalendarResult {
  const originFilter = (options.originCode ?? "ALL").trim().toUpperCase();
  const maxBudget =
    options.maxBudgetVnd != null && Number.isFinite(options.maxBudgetVnd) && options.maxBudgetVnd > 0
      ? options.maxBudgetVnd
      : null;
  const include20kg = Boolean(options.include20kgBaggage);
  const maxFreshnessHours =
    options.maxFreshnessHours != null && Number.isFinite(options.maxFreshnessHours)
      ? Math.max(1, options.maxFreshnessHours)
      : 48;
  const minConfidence =
    options.minConfidence != null && Number.isFinite(options.minConfidence)
      ? Math.max(0, Math.min(100, options.minConfidence))
      : 0;
  const parsedNow = options.nowIso ? Date.parse(options.nowIso) : Date.now();
  const nowMs = Number.isFinite(parsedNow) ? parsedNow : Date.now();
  const holidayDefs = options.holidayWindows ?? VIETNAMESE_HOLIDAY_WINDOWS;

  let staleExcludedCount = 0;
  let invalidExcludedCount = 0;
  let budgetExcludedCount = 0;
  let lowConfidenceExcludedCount = 0;

  const validOriginRoutes: Array<{ originCode: string; originName: string }> = [];
  const evaluated: EvaluatedFare[] = [];

  for (const deal of fares) {
    if (!deal || typeof deal !== "object") {
      invalidExcludedCount += 1;
      continue;
    }

    const fromCode = typeof deal.fromCode === "string" ? deal.fromCode.trim().toUpperCase() : "";
    const toCode = typeof deal.toCode === "string" ? deal.toCode.trim().toUpperCase() : "";
    const parsedDate = parseValidIsoDate(deal.departDate);
    const hasValidPrice = typeof deal.price === "number" && Number.isFinite(deal.price) && deal.price > 0;

    if (!fromCode || !toCode || !parsedDate || !hasValidPrice) {
      invalidExcludedCount += 1;
      continue;
    }

    const ageHours = computeFreshnessHours(deal, nowMs);
    if (deal.linkKind === "stale" || (ageHours !== null && ageHours > maxFreshnessHours)) {
      staleExcludedCount += 1;
      continue;
    }

    validOriginRoutes.push({ originCode: fromCode, originName: deal.from || fromCode });

    if (originFilter !== "ALL" && fromCode !== originFilter) {
      continue;
    }

    const isInternational =
      deal.tripType === "international" ||
      (deal.region !== "domestic" && deal.country !== "Việt Nam");
    const legs: 1 | 2 = deal.returnDate ? 2 : 1;
    const comp = compareTrueCostWithVietnamAirlines({
      basePrice: deal.price,
      airlineCode: deal.airlineCode,
      airline: deal.airline,
      isInternational,
      tripLegs: legs,
    });
    const baggage20kgVnd = include20kg ? comp.candidateBaggage20kgVnd : 0;
    const effectivePrice = deal.price + baggage20kgVnd;

    if (maxBudget !== null && effectivePrice > maxBudget) {
      budgetExcludedCount += 1;
      continue;
    }

    const confidenceScore = computeFareConfidenceScore(deal, ageHours);
    if (confidenceScore < minConfidence) {
      lowConfidenceExcludedCount += 1;
      continue;
    }

    evaluated.push({
      deal,
      originCode: fromCode,
      destinationCode: toCode,
      departDate: parsedDate.date,
      monthKey: parsedDate.monthKey,
      effectivePrice,
      baggage20kgVnd,
      ageHours,
      confidenceScore,
      dealStrengthScore: computeDealStrengthScore(deal, effectivePrice),
    });
  }

  // Group by month
  const byMonth = new Map<string, EvaluatedFare[]>();
  for (const item of evaluated) {
    const list = byMonth.get(item.monthKey) ?? [];
    list.push(item);
    byMonth.set(item.monthKey, list);
  }

  const months: TravelCalendarMonthGroup[] = [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, items]) => {
      const sorted = [...items].sort(compareEvaluatedFares);
      const best = sorted[0];
      const destinations = aggregateDestinations(sorted);
      const avgConfidence = Math.round(
        sorted.reduce((sum, x) => sum + x.confidenceScore, 0) / sorted.length,
      );
      const verifiedCount = sorted.filter((x) => !x.deal.needsVerification).length;
      const confidenceTier = deriveGroupConfidenceTier({
        avgConfidence,
        sampleCount: sorted.length,
        verifiedCount,
        bestAgeHours: best.ageHours,
      });
      const holidayWindowsInMonth = holidayDefs
        .filter((w) => w.startDate.slice(0, 7) <= monthKey && w.endDate.slice(0, 7) >= monthKey)
        .map((w) => w.id);

      return {
        monthKey,
        monthLabelVi: formatMonthLabelVi(monthKey),
        fareCount: sorted.length,
        routeCount: destinations.length,
        destinationCount: new Set(destinations.map((d) => d.destinationCode)).size,
        lowestBasePrice: best.deal.price,
        lowestEffectivePrice: best.effectivePrice,
        medianEffectivePrice: medianNumber(sorted.map((x) => x.effectivePrice)),
        bestDeal: best.deal,
        bestDestination: destinations[0],
        destinations,
        holidayWindowsInMonth,
        confidenceTier,
        confidenceScore: avgConfidence,
        dealStrengthScore: best.dealStrengthScore,
        freshnessHours: best.ageHours,
      };
    });

  // Group by Vietnamese holiday windows
  const holidayWindows: TravelCalendarHolidayGroup[] = [...holidayDefs]
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((win) => {
      const matching = evaluated.filter(
        (item) => item.departDate >= win.startDate && item.departDate <= win.endDate,
      );
      if (matching.length === 0) {
        return {
          window: win,
          hasObservedFares: false,
          fareCount: 0,
          routeCount: 0,
          destinationCount: 0,
          lowestBasePrice: null,
          lowestEffectivePrice: null,
          medianEffectivePrice: null,
          bestDeal: null,
          destinations: [],
          confidenceTier: "low" as ConfidenceTier,
          confidenceScore: 0,
          dealStrengthScore: 0,
          freshnessHours: null,
        };
      }

      const sorted = [...matching].sort(compareEvaluatedFares);
      const best = sorted[0];
      const destinations = aggregateDestinations(sorted);
      const avgConfidence = Math.round(
        sorted.reduce((sum, x) => sum + x.confidenceScore, 0) / sorted.length,
      );
      const verifiedCount = sorted.filter((x) => !x.deal.needsVerification).length;
      const confidenceTier = deriveGroupConfidenceTier({
        avgConfidence,
        sampleCount: sorted.length,
        verifiedCount,
        bestAgeHours: best.ageHours,
      });

      return {
        window: win,
        hasObservedFares: true,
        fareCount: sorted.length,
        routeCount: destinations.length,
        destinationCount: new Set(destinations.map((d) => d.destinationCode)).size,
        lowestBasePrice: best.deal.price,
        lowestEffectivePrice: best.effectivePrice,
        medianEffectivePrice: medianNumber(sorted.map((x) => x.effectivePrice)),
        bestDeal: best.deal,
        destinations,
        confidenceTier,
        confidenceScore: avgConfidence,
        dealStrengthScore: best.dealStrengthScore,
        freshnessHours: best.ageHours,
      };
    });

  // Rank best-value windows across months & active holiday windows with confidence gating
  const rawWindows: Array<Omit<TravelCalendarRankedWindow, "valueRank">> = [];

  for (const m of months) {
    rawWindows.push({
      kind: "month",
      key: m.monthKey,
      labelVi: m.monthLabelVi,
      dateRangeLabel: m.monthKey,
      lowestBasePrice: m.lowestBasePrice,
      lowestEffectivePrice: m.lowestEffectivePrice,
      bestDeal: m.bestDeal,
      routePair: `${m.bestDeal.fromCode.toUpperCase()}-${m.bestDeal.toCode.toUpperCase()}`,
      dealStrengthScore: m.dealStrengthScore,
      confidenceTier: m.confidenceTier,
      confidenceScore: m.confidenceScore,
      confidenceGated: m.confidenceTier !== "low",
      fareCount: m.fareCount,
      freshnessHours: m.freshnessHours,
    });
  }

  for (const h of holidayWindows) {
    if (!h.hasObservedFares || !h.bestDeal || h.lowestEffectivePrice === null || h.lowestBasePrice === null) {
      continue;
    }
    rawWindows.push({
      kind: "holiday",
      key: h.window.id,
      labelVi: h.window.nameVi,
      dateRangeLabel: `${h.window.startDate} → ${h.window.endDate}`,
      lowestBasePrice: h.lowestBasePrice,
      lowestEffectivePrice: h.lowestEffectivePrice,
      bestDeal: h.bestDeal,
      routePair: `${h.bestDeal.fromCode.toUpperCase()}-${h.bestDeal.toCode.toUpperCase()}`,
      dealStrengthScore: h.dealStrengthScore,
      confidenceTier: h.confidenceTier,
      confidenceScore: h.confidenceScore,
      confidenceGated: h.confidenceTier !== "low",
      fareCount: h.fareCount,
      freshnessHours: h.freshnessHours,
    });
  }

  rawWindows.sort((a, b) => {
    // Confidence gating: sufficient-confidence ("high"/"medium") windows always rank ahead of "low" confidence outliers
    if (a.confidenceGated !== b.confidenceGated) {
      return a.confidenceGated ? -1 : 1;
    }
    // Within gated tier, rank by deal strength desc, then lowest effective price asc, then confidence tier desc
    if (a.dealStrengthScore !== b.dealStrengthScore) {
      return b.dealStrengthScore - a.dealStrengthScore;
    }
    if (a.lowestEffectivePrice !== b.lowestEffectivePrice) {
      return a.lowestEffectivePrice - b.lowestEffectivePrice;
    }
    const tierDiff = confidenceTierRank(b.confidenceTier) - confidenceTierRank(a.confidenceTier);
    if (tierDiff !== 0) return tierDiff;
    return a.key.localeCompare(b.key);
  });

  const bestValueWindows: TravelCalendarRankedWindow[] = rawWindows.map((w, index) => ({
    ...w,
    valueRank: index + 1,
  }));

  const origins = mergeOriginOptions(validOriginRoutes, TRAVEL_CALENDAR_ORIGIN_HUBS);

  return {
    months,
    holidayWindows,
    bestValueWindows,
    origins,
    summary: {
      totalInputFares: fares.length,
      includedFares: evaluated.length,
      staleExcludedCount,
      invalidExcludedCount,
      budgetExcludedCount,
      lowConfidenceExcludedCount,
      monthCount: months.length,
      activeHolidayWindowCount: holidayWindows.filter((h) => h.hasObservedFares).length,
      bestWindowKey: bestValueWindows[0]?.key ?? null,
    },
  };
}
