/** Imperial businesses type pounds and °F; the database keeps kg and °C. */
export const poundsPerKg = 2.2046226218;

const round = (value: number, decimals: number) => Number(value.toFixed(decimals));

export const poundsToKg = (pounds: number) => round(pounds / poundsPerKg, 3);
export const kgToPounds = (kg: number) => round(kg * poundsPerKg, 1);
export const fahrenheitToCelsius = (f: number) => round(((f - 32) * 5) / 9, 1);
export const celsiusToFahrenheit = (c: number) => round((c * 9) / 5 + 32, 1);
