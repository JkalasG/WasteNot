/** Countries and currencies offered in the profile. Add a code here to support more. */
export const countries = [
  "AR", "BO", "BR", "CA", "CL", "CO", "CR", "DO", "EC", "ES", "GB",
  "GT", "HN", "MX", "NI", "PA", "PE", "PR", "PY", "SV", "US", "UY", "VE",
] as const;

export const currencies = [
  "ARS", "BOB", "BRL", "CAD", "CLP", "COP", "CRC", "DOP", "EUR", "GBP",
  "GTQ", "HNL", "MXN", "NIO", "PAB", "PEN", "PYG", "USD", "UYU", "VES",
] as const;

export function isTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value.length > 0;
  } catch {
    return false;
  }
}

export const kmPerMile = 1.609344;

/** What a new business starts with; all of it can be changed in the profile. */
const byCountry: Record<(typeof countries)[number], [currency: (typeof currencies)[number], timezone: string]> = {
  AR: ["ARS", "America/Argentina/Buenos_Aires"],
  BO: ["BOB", "America/La_Paz"],
  BR: ["BRL", "America/Sao_Paulo"],
  CA: ["CAD", "America/Toronto"],
  CL: ["CLP", "America/Santiago"],
  CO: ["COP", "America/Bogota"],
  CR: ["CRC", "America/Costa_Rica"],
  DO: ["DOP", "America/Santo_Domingo"],
  EC: ["USD", "America/Guayaquil"],
  ES: ["EUR", "Europe/Madrid"],
  GB: ["GBP", "Europe/London"],
  GT: ["GTQ", "America/Guatemala"],
  HN: ["HNL", "America/Tegucigalpa"],
  MX: ["MXN", "America/Mexico_City"],
  NI: ["NIO", "America/Managua"],
  PA: ["PAB", "America/Panama"],
  PE: ["PEN", "America/Lima"],
  PR: ["USD", "America/Puerto_Rico"],
  PY: ["PYG", "America/Asuncion"],
  SV: ["USD", "America/El_Salvador"],
  US: ["USD", "America/Chicago"],
  UY: ["UYU", "America/Montevideo"],
  VE: ["VES", "America/Caracas"],
};

const englishSpeaking = ["CA", "GB", "US"];

export function countryDefaults(country: (typeof countries)[number]) {
  const [currency, timezone] = byCountry[country];
  return {
    currency,
    timezone,
    language: englishSpeaking.includes(country) ? ("en" as const) : ("es" as const),
    unitSystem: country === "US" || country === "PR" ? ("IMPERIAL" as const) : ("METRIC" as const),
  };
}
