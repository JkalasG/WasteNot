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
