/** Rules of what can be programmed. Error values are keys of `errors.*`. */
import type { ScheduledPriceKind } from "@/generated/prisma/enums";

export const maxSchedules = 10;
/** The form has minute precision and takes a moment to fill in. */
const graceMs = 2 * 60_000;

export type ScheduleInput = {
  kind: ScheduledPriceKind;
  price: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
};

export type ScheduleErrors = Partial<Record<"price" | "startsAt" | "endsAt" | "form", string>>;

type Lot = { referencePrice: number; price: number; pickupEnd: Date };
type Existing = { kind: ScheduledPriceKind; startsAt: Date; endsAt: Date | null };

export function validateSchedule(input: ScheduleInput, lot: Lot, others: Existing[], now: Date): ScheduleErrors {
  const errors: ScheduleErrors = {};
  const { kind, price, startsAt, endsAt } = input;

  if (price === null || !(price > 0)) errors.price = "invalidPrice";
  else if (price >= lot.referencePrice) errors.price = "priceNotBelowReference";
  else if (kind === "PROMO" && price >= lot.price) errors.price = "promoNotLower";

  if (!startsAt) errors.startsAt = "invalidTime";
  else if (startsAt.getTime() < now.getTime() - graceMs) errors.startsAt = "timeInPast";
  else if (startsAt >= lot.pickupEnd) errors.startsAt = "timeAfterPickup";

  if (kind === "PROMO") {
    if (!endsAt) errors.endsAt = "invalidTime";
    else if (startsAt && endsAt <= startsAt) errors.endsAt = "endBeforeStart";
    else if (endsAt <= now) errors.endsAt = "timeInPast";
    else if (endsAt > lot.pickupEnd) errors.endsAt = "timeAfterPickup";
    else if (
      startsAt &&
      others.some((other) => other.kind === "PROMO" && startsAt < other.endsAt! && endsAt > other.startsAt)
    ) {
      errors.form = "promoOverlap";
    }
  } else if (startsAt && others.some((other) => other.kind === "CHANGE" && other.startsAt.getTime() === startsAt.getTime())) {
    errors.form = "changeSameTime";
  }

  if (others.length >= maxSchedules) errors.form = "tooManySchedules";
  return errors;
}
