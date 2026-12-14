/**
 * Forms use wall-clock time of the business (`YYYY-MM-DDTHH:mm`, as in
 * `<input type="datetime-local">`); the database stores UTC.
 */
const wallClock = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function wallTimeAsUtc(instant: number, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(instant)
      .map((part) => [part.type, part.value]),
  );
  return Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!);
}

export function toZonedInput(date: Date, timeZone: string) {
  return new Date(wallTimeAsUtc(date.getTime(), timeZone)).toISOString().slice(0, 16);
}

export function fromZonedInput(value: string, timeZone: string) {
  if (!wallClock.test(value)) return null;
  const asUtc = Date.parse(`${value}:00Z`);
  // Rejects dates such as February 31st, which would silently roll over.
  if (Number.isNaN(asUtc) || new Date(asUtc).toISOString().slice(0, 16) !== value) return null;

  const offset = (instant: number) => wallTimeAsUtc(instant, timeZone) - instant;
  // The second pass corrects the offset around daylight saving changes.
  const firstGuess = asUtc - offset(asUtc);
  return new Date(asUtc - offset(firstGuess));
}
