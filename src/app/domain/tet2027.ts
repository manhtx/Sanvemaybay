import { Deal } from "../data/deals";
import { compareTrueCostWithVietnamAirlines } from "./costEpistemic";

export type TetDirection = "outbound_home" | "return_work";

export const TET_2027_WINDOW = Object.freeze({
  fullStart: "2027-01-25",
  fullEnd: "2027-02-20",
  outboundHomeStart: "2027-01-25", // 18 tháng Chạp Bính Ngọ
  outboundHomeEnd: "2027-02-06",   // Mùng 1 Tết Đinh Mùi = 06/02/2027
  returnWorkStart: "2027-02-08",   // Mùng 3 Tết Đinh Mùi
  returnWorkEnd: "2027-02-20",     // Rằm tháng Giêng
  lunarNewYearDay: "2027-02-06",
});

export interface TetRouteDefinition {
  pair: string;
  origin: string;
  originName: string;
  destination: string;
  destinationName: string;
  direction: TetDirection;
  suggestedAlertPriceVnd: number;
}

export const TET_2027_PRIORITY_ROUTES: ReadonlyArray<TetRouteDefinition> = Object.freeze([
  // Chiều về quê (trước Tết: từ TP.HCM ra Bắc / miền Trung)
  { pair: "SGN-HAN", origin: "SGN", originName: "TP. Hồ Chí Minh", destination: "HAN", destinationName: "Hà Nội", direction: "outbound_home", suggestedAlertPriceVnd: 3_200_000 },
  { pair: "SGN-DAD", origin: "SGN", originName: "TP. Hồ Chí Minh", destination: "DAD", destinationName: "Đà Nẵng", direction: "outbound_home", suggestedAlertPriceVnd: 2_300_000 },
  { pair: "SGN-HUI", origin: "SGN", originName: "TP. Hồ Chí Minh", destination: "HUI", destinationName: "Huế", direction: "outbound_home", suggestedAlertPriceVnd: 2_400_000 },
  { pair: "SGN-HPH", origin: "SGN", originName: "TP. Hồ Chí Minh", destination: "HPH", destinationName: "Hải Phòng", direction: "outbound_home", suggestedAlertPriceVnd: 3_100_000 },
  { pair: "SGN-CXR", origin: "SGN", originName: "TP. Hồ Chí Minh", destination: "CXR", destinationName: "Nha Trang", direction: "outbound_home", suggestedAlertPriceVnd: 1_800_000 },
  { pair: "HAN-DAD", origin: "HAN", originName: "Hà Nội", destination: "DAD", destinationName: "Đà Nẵng", direction: "outbound_home", suggestedAlertPriceVnd: 2_000_000 },
  // Chiều ra lại / quay lại làm việc (sau Tết: từ Bắc / miền Trung vào TP.HCM)
  { pair: "HAN-SGN", origin: "HAN", originName: "Hà Nội", destination: "SGN", destinationName: "TP. Hồ Chí Minh", direction: "return_work", suggestedAlertPriceVnd: 3_200_000 },
  { pair: "DAD-SGN", origin: "DAD", originName: "Đà Nẵng", destination: "SGN", destinationName: "TP. Hồ Chí Minh", direction: "return_work", suggestedAlertPriceVnd: 2_300_000 },
  { pair: "HUI-SGN", origin: "HUI", originName: "Huế", destination: "SGN", destinationName: "TP. Hồ Chí Minh", direction: "return_work", suggestedAlertPriceVnd: 2_400_000 },
  { pair: "HPH-SGN", origin: "HPH", originName: "Hải Phòng", destination: "SGN", destinationName: "TP. Hồ Chí Minh", direction: "return_work", suggestedAlertPriceVnd: 3_100_000 },
  { pair: "CXR-SGN", origin: "CXR", originName: "Nha Trang", destination: "SGN", destinationName: "TP. Hồ Chí Minh", direction: "return_work", suggestedAlertPriceVnd: 1_800_000 },
  { pair: "DAD-HAN", origin: "DAD", originName: "Đà Nẵng", destination: "HAN", destinationName: "Hà Nội", direction: "return_work", suggestedAlertPriceVnd: 2_000_000 },
]);

export interface TetRouteBoardRow {
  definition: TetRouteDefinition;
  lowestBaseFare: number | null;
  lowestWith20kgTetLuggage: number | null;
  bestDeal: Deal | null;
  observedDatesCount: number;
  freshnessHours: number | null;
}

function computeAgeHours(deal: Deal, nowMs: number): number | null {
  if (typeof deal.freshnessMinutes === "number" && Number.isFinite(deal.freshnessMinutes)) {
    return Math.max(0, Math.round((deal.freshnessMinutes / 60) * 10) / 10);
  }
  if (deal.observedAt) {
    const t = Date.parse(deal.observedAt);
    if (Number.isFinite(t)) {
      return Math.max(0, Math.round(((nowMs - t) / 3_600_000) * 10) / 10);
    }
  }
  return null;
}

export function buildTet2027RouteBoards(input: {
  fares: Deal[];
  maxFreshnessHours?: number;
  nowIso?: string;
}): {
  outboundHome: TetRouteBoardRow[];
  returnWork: TetRouteBoardRow[];
} {
  const maxFreshnessHours = input.maxFreshnessHours ?? 48;
  const nowMs = input.nowIso ? Date.parse(input.nowIso) : Date.now();

  function evaluateRoute(def: TetRouteDefinition): TetRouteBoardRow {
    const windowStart =
      def.direction === "outbound_home"
        ? TET_2027_WINDOW.outboundHomeStart
        : TET_2027_WINDOW.returnWorkStart;
    const windowEnd =
      def.direction === "outbound_home"
        ? TET_2027_WINDOW.outboundHomeEnd
        : TET_2027_WINDOW.returnWorkEnd;

    const matching: Array<{ deal: Deal; with20kg: number; ageHours: number | null }> = [];
    const seenDates = new Set<string>();

    for (const fare of input.fares) {
      if (
        fare.fromCode.toUpperCase() !== def.origin ||
        fare.toCode.toUpperCase() !== def.destination
      ) {
        continue;
      }
      if (!(fare.price > 0) || !fare.departDate) continue;
      const dep = fare.departDate.slice(0, 10);
      // Accept exact direction window, or fallback within full Tet 2027 window if direction window has none
      if (dep < windowStart || dep > windowEnd) continue;

      const ageHours = computeAgeHours(fare, nowMs);
      if (ageHours !== null && ageHours > maxFreshnessHours) continue;

      seenDates.add(dep);
      const comp = compareTrueCostWithVietnamAirlines({
        basePrice: fare.price,
        airlineCode: fare.airlineCode,
        airline: fare.airline,
        isInternational: false,
        tripLegs: fare.returnDate ? 2 : 1,
      });
      matching.push({
        deal: fare,
        with20kg: comp.candidateAllInWith20kgVnd,
        ageHours,
      });
    }

    if (matching.length === 0) {
      return {
        definition: def,
        lowestBaseFare: null,
        lowestWith20kgTetLuggage: null,
        bestDeal: null,
        observedDatesCount: 0,
        freshnessHours: null,
      };
    }

    matching.sort((a, b) => a.with20kg - b.with20kg);
    const best = matching[0];
    return {
      definition: def,
      lowestBaseFare: best.deal.price,
      lowestWith20kgTetLuggage: best.with20kg,
      bestDeal: best.deal,
      observedDatesCount: seenDates.size,
      freshnessHours: best.ageHours,
    };
  }

  const outboundHome = TET_2027_PRIORITY_ROUTES.filter(
    (r) => r.direction === "outbound_home",
  ).map(evaluateRoute);
  const returnWork = TET_2027_PRIORITY_ROUTES.filter(
    (r) => r.direction === "return_work",
  ).map(evaluateRoute);

  return { outboundHome, returnWork };
}
