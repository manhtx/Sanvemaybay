import type { Deal } from "../data/deals";

export const routePath = (from: string, to: string) => `/route/${from}-${to}`;

/** Route page opened on this exact fare. */
export function farePath(fare: Pick<Deal, "fromCode" | "toCode" | "departDate">): string {
  return `${routePath(fare.fromCode, fare.toCode)}?day=${fare.departDate.slice(0, 10)}`;
}
