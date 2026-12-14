/**
 * Display formats. Data is stored in UTC, metric units and the seller's currency;
 * the language only changes how it is written, never the value.
 */
import type { Locale } from "@/i18n/config";

export type UnitSystem = "METRIC" | "IMPERIAL";

const poundsPerKg = 2.2046226218;
const milesPerKm = 0.6213711922;

/** The business country picks the local symbol (es-BO writes "Bs"). */
export function formatMoney(amount: number, currency: string, locale: Locale, country: string) {
  return new Intl.NumberFormat(`${locale}-${country}`, { style: "currency", currency }).format(amount);
}

/** Times are shown where the business is, not where the server or visitor is. */
export function formatDateTime(date: Date, timeZone: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone }).format(date);
}

function formatUnit(value: number, unit: string, locale: Locale) {
  return new Intl.NumberFormat(locale, { style: "unit", unit, maximumFractionDigits: 1 }).format(value);
}

export function formatWeight(kg: number, system: UnitSystem, locale: Locale) {
  return system === "IMPERIAL"
    ? formatUnit(kg * poundsPerKg, "pound", locale)
    : formatUnit(kg, "kilogram", locale);
}

export function formatDistance(km: number, system: UnitSystem, locale: Locale) {
  return system === "IMPERIAL"
    ? formatUnit(km * milesPerKm, "mile", locale)
    : formatUnit(km, "kilometer", locale);
}
