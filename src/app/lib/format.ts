import type { Locale } from "../domain/i18n";
import { formatCurrencyDisplay } from "../domain/currencyDisplay";
import { usePreferredCurrency } from "./preferences";

const vnd = new Intl.NumberFormat("vi-VN");

/** 7.290.000 ₫ */
export function formatPrice(value: number): string {
  return `${vnd.format(Math.round(value))}\u00a0₫`;
}

/** 7,29 tr (vi) or 7.29m (en), for calendar cells and map pins. */
export function formatPriceShort(value: number, locale: Locale): string {
  const millions = value / 1_000_000;
  const digits = millions >= 100 ? 0 : millions >= 10 ? 1 : 2;
  const text = millions.toLocaleString(locale === "vi" ? "vi-VN" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return locale === "vi" ? `${text}\u00a0tr` : `${text}m`;
}

/** Reference conversion for visitors who picked another currency, else null. */
export function useApproxPrice(): (value: number) => string | null {
  const currency = usePreferredCurrency();
  return (value) => formatCurrencyDisplay(value, currency).reference?.formatted ?? null;
}

function utc(date: string): Date {
  return new Date(`${date.slice(0, 10)}T00:00:00Z`);
}

const tag = (locale: Locale) => (locale === "vi" ? "vi-VN" : "en-GB");

/** 19/01 (vi) or 19 Jan (en) */
function shortDate(date: string, locale: Locale): string {
  if (locale === "vi") return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(utc(date));
}

/** thứ Ba 19/01 (vi) or Tuesday 19 Jan (en) */
export function formatDay(date: string, locale: Locale): string {
  const weekday = new Intl.DateTimeFormat(tag(locale), { timeZone: "UTC", weekday: "long" }).format(utc(date));
  return `${locale === "vi" ? weekday.replace(/^Thứ/, "thứ") : weekday} ${shortDate(date, locale)}`;
}

/** 19/01 – 24/01 */
export function formatTrip(depart: string, back: string | undefined, locale: Locale): string {
  return back ? `${shortDate(depart, locale)} – ${shortDate(back, locale)}` : shortDate(depart, locale);
}

export function formatMonth(month: string, locale: Locale): string {
  if (locale === "vi") return `Tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" }).format(utc(`${month}-01`));
}

export function nightsBetween(depart: string, back?: string): number | null {
  if (!back) return null;
  const nights = Math.round((utc(back).getTime() - utc(depart).getTime()) / 86_400_000);
  return nights > 0 ? nights : null;
}

/** "3 giờ trước", "2 ngày trước" */
export function formatAge(minutes: number | null | undefined, locale: Locale): string | null {
  if (minutes == null || !Number.isFinite(minutes)) return null;
  const vi = locale === "vi";
  if (minutes < 60) return vi ? "dưới 1 giờ trước" : "under an hour ago";
  const hours = Math.round(minutes / 60);
  if (hours < 48) return vi ? `${hours} giờ trước` : `${hours} h ago`;
  const days = Math.round(hours / 24);
  return vi ? `${days} ngày trước` : `${days} days ago`;
}

/** 2h 55m → 2 giờ 55 phút */
export function formatDuration(duration: string, locale: Locale): string {
  const match = duration?.match(/^(\d+)h\s*(\d+)?m?$/);
  if (!match) return duration ?? "";
  const minutes = Number(match[2] ?? 0);
  if (locale === "vi") return minutes ? `${match[1]} giờ ${minutes} phút` : `${match[1]} giờ`;
  return minutes ? `${match[1]}h ${minutes}m` : `${match[1]}h`;
}

export function durationMinutes(duration: string): number {
  const match = duration?.match(/^(\d+)h\s*(\d+)?m?$/);
  return match ? Number(match[1]) * 60 + Number(match[2] ?? 0) : Number.POSITIVE_INFINITY;
}
