export const locales = ["es", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";
export const localeCookie = "wn_locale";

export function isLocale(value: unknown): value is Locale {
  return locales.includes(value as Locale);
}

/**
 * The saved choice, otherwise English. The browser's language is not read on purpose:
 * the app opens in English for everyone, and the ES / EN switch is one tap away.
 */
export function pickLocale(saved: string | undefined): Locale {
  return isLocale(saved) ? saved : defaultLocale;
}
