import { useEffect, useId, useState, type ReactNode } from "react";
import { COPY } from "../copy";
import { cityName } from "../data/airports";
import { getTrackedRoutes, type TrackedRoute } from "../data/routeApi";
import { formatMonth, formatPrice } from "../lib/format";
import { useLocale } from "../lib/useLocale";

const DEFAULT_ORIGINS = ["HAN", "SGN", "DAD", "HPH", "CXR", "PQC", "VCA"];
const BUDGETS = [2, 3, 5, 8, 10, 15, 20, 30].map((millions) => millions * 1_000_000);

let routesRequest: Promise<TrackedRoute[]> | null = null;

/** Routes the scanner covers; loaded once per visit. */
export function useTrackedRoutes(): TrackedRoute[] {
  const [routes, setRoutes] = useState<TrackedRoute[]>([]);
  useEffect(() => {
    let active = true;
    routesRequest ??= getTrackedRoutes();
    routesRequest
      .then((found) => {
        if (found.length === 0) routesRequest = null;
        if (active) setRoutes(found);
      })
      .catch(() => {
        routesRequest = null;
      });
    return () => {
      active = false;
    };
  }, []);
  return routes;
}

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

export function OriginField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const locale = useLocale();
  const routes = useTrackedRoutes();
  const codes = [...new Set([...DEFAULT_ORIGINS, ...routes.map((route) => route.originCode), value])];
  return (
    <Field label={COPY[locale].common.from}>
      {(id) => (
        <select id={id} className="field" value={value} onChange={(event) => onChange(event.target.value)}>
          {codes.map((code) => (
            <option key={code} value={code}>
              {cityName(code, locale)} ({code})
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function nextMonths(count: number, now = new Date()): string[] {
  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + index, 1)).toISOString().slice(0, 7),
  );
}

export function MonthField({ value, onChange }: { value: string; onChange: (month: string) => void }) {
  const locale = useLocale();
  const copy = COPY[locale].common;
  return (
    <Field label={copy.when}>
      {(id) => (
        <select id={id} className="field" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{copy.anytime}</option>
          {nextMonths(6).map((month) => (
            <option key={month} value={month}>
              {formatMonth(month, locale)}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function BudgetField({ value, onChange }: { value: number | null; onChange: (budget: number | null) => void }) {
  const copy = COPY[useLocale()].common;
  const options = value && !BUDGETS.includes(value) ? [...BUDGETS, value].sort((a, b) => a - b) : BUDGETS;
  return (
    <Field label={copy.budget}>
      {(id) => (
        <select id={id} className="field" value={value ?? ""} onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}>
          <option value="">{copy.anyBudget}</option>
          {options.map((amount) => (
            <option key={amount} value={amount}>
              {copy.upTo} {formatPrice(amount)}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
