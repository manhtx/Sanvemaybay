import { Deal } from "../data/deals";
import { CheapDestinationItem, rankCheapDestinations } from "./cheapDestinations";

export interface ExploreMonthOption {
  value: string; // "ALL" or "YYYY-MM"
  label: string;
}

export interface ExploreOriginOption {
  code: string;
  label: string;
}

export interface OriginMonthCheapestCell {
  originCode: string;
  month: string; // "YYYY-MM"
  cheapest: CheapDestinationItem | null;
}

export interface OriginMonthMatrixRow {
  originCode: string;
  originLabel: string;
  cells: OriginMonthCheapestCell[];
}

export interface OriginMonthCheapestMatrix {
  months: ExploreMonthOption[];
  rows: OriginMonthMatrixRow[];
}

function parseStartYearMonth(now: Date | string): { year: number; monthIndex: number } {
  if (typeof now === "string") {
    const match = /^(\d{4})-(\d{2})/.exec(now.trim());
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      if (Number.isFinite(year) && month >= 1 && month <= 12) {
        return { year, monthIndex: month - 1 };
      }
    }
    const parsed = new Date(now);
    if (!Number.isNaN(parsed.getTime())) {
      return { year: parsed.getUTCFullYear(), monthIndex: parsed.getUTCMonth() };
    }
  } else if (now instanceof Date && !Number.isNaN(now.getTime())) {
    return { year: now.getUTCFullYear(), monthIndex: now.getUTCMonth() };
  }

  const fallback = new Date();
  return { year: fallback.getUTCFullYear(), monthIndex: fallback.getUTCMonth() };
}

/**
 * Generates the ExplorePage departure month options dynamically starting from
 * the given date's month (default: current date), prepending the "ALL" option.
 */
export function buildRollingMonthOptions(
  now: Date | string = new Date(),
  monthCount = 4,
): ExploreMonthOption[] {
  const options: ExploreMonthOption[] = [
    { value: "ALL", label: "90 ngày tới (mọi tháng)" },
  ];

  const count = Math.max(0, Math.floor(monthCount));
  if (count === 0) return options;

  const { year: startYear, monthIndex: startMonthIndex } = parseStartYearMonth(now);
  const baseTotalMonths = startYear * 12 + startMonthIndex;

  for (let offset = 0; offset < count; offset += 1) {
    const totalMonths = baseTotalMonths + offset;
    const year = Math.floor(totalMonths / 12);
    const month = (totalMonths % 12) + 1;
    const mm = String(month).padStart(2, "0");
    options.push({
      value: `${year}-${mm}`,
      label: `Tháng ${mm}/${year}`,
    });
  }

  return options;
}

/**
 * Aggregates the cheapest destination for each (origin, YYYY-MM month) pair
 * using the same freshness, baggage, and budget rules as rankCheapDestinations.
 */
export function buildOriginMonthCheapestMatrix(
  fares: Deal[],
  options: {
    origins: ReadonlyArray<ExploreOriginOption>;
    months: ReadonlyArray<ExploreMonthOption>;
    include20kgBaggage?: boolean;
    maxBudgetVnd?: number | null;
    maxFreshnessHours?: number;
    nowIso?: string;
  },
): OriginMonthCheapestMatrix {
  const monthCols = options.months.filter(
    (m) => m.value.trim().toUpperCase() !== "ALL",
  );
  const originRows = options.origins.filter(
    (o) => o.code.trim().toUpperCase() !== "ALL",
  );

  const rows: OriginMonthMatrixRow[] = originRows.map((origin) => {
    const originCode = origin.code.trim().toUpperCase();
    const cells: OriginMonthCheapestCell[] = monthCols.map((month) => {
      const ranked = rankCheapDestinations(fares, {
        originCode,
        departMonth: month.value,
        include20kgBaggage: options.include20kgBaggage,
        maxBudgetVnd: options.maxBudgetVnd,
        maxFreshnessHours: options.maxFreshnessHours,
        nowIso: options.nowIso,
      });
      return {
        originCode,
        month: month.value,
        cheapest: ranked[0] ?? null,
      };
    });

    return {
      originCode,
      originLabel: origin.label,
      cells,
    };
  });

  return {
    months: monthCols,
    rows,
  };
}
