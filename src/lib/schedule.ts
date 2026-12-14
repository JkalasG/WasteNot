/** Price changes and promotions the seller leaves programmed. */
import type { ScheduledPriceKind } from "@/generated/prisma/enums";
import { applyPrices } from "./apply-prices";
import { getDb } from "./db";
import { publishEvent } from "./live-feed";
import { regularPrice } from "./pricing";
import { validateSchedule, type ScheduleErrors, type ScheduleInput } from "./schedule-rules";

export type ScheduleResult = { ok: true } | { ok: false; errors: ScheduleErrors };

const waiting = { in: ["PENDING", "ACTIVE"] as ("PENDING" | "ACTIVE")[] };

/** Creates, or with `editId` rewrites, something not yet applied. */
export async function saveSchedule(
  sellerId: string,
  lotId: string,
  input: ScheduleInput,
  editId: string | null = null,
  now = new Date(),
): Promise<ScheduleResult> {
  const db = getDb();
  const editable = { id: lotId, sellerId, status: "AVAILABLE" as const, donatedAt: null, pickupEnd: { gt: now } };
  const notEditable = { ok: false, errors: { form: "notEditable" } } as const;

  const result = await db.$transaction(async (tx): Promise<ScheduleResult> => {
    // Locks the lot row, so two forms sent at once cannot both pass the overlap check.
    const { count } = await tx.flashLot.updateMany({ where: editable, data: { status: "AVAILABLE" } });
    if (!count) return notEditable;
    const lot = await tx.flashLot.findUniqueOrThrow({ where: { id: lotId } });
    const others = await tx.scheduledPrice.findMany({
      where: { lotId, status: waiting, ...(editId ? { id: { not: editId } } : {}) },
      select: { kind: true, startsAt: true, endsAt: true },
    });

    const regular = regularPrice(
      {
        mode: lot.priceMode,
        basePrice: lot.basePrice.toNumber(),
        minPrice: lot.minPrice?.toNumber() ?? null,
        publishedAt: lot.publishedAt,
        pickupEnd: lot.pickupEnd,
        currency: lot.currency,
      },
      now,
    );
    const errors = validateSchedule(
      input,
      { referencePrice: lot.referencePrice.toNumber(), price: regular, pickupEnd: lot.pickupEnd },
      others,
      now,
    );
    if (Object.keys(errors).length > 0) return { ok: false, errors };

    const data = {
      kind: input.kind,
      price: input.price!,
      startsAt: input.startsAt!,
      endsAt: input.kind === "PROMO" ? input.endsAt : null,
    };
    if (!editId) {
      await tx.scheduledPrice.create({ data: { lotId, ...data } });
    } else {
      const changed = await tx.scheduledPrice.updateMany({ where: { id: editId, lotId, status: "PENDING" }, data });
      if (!changed.count) return notEditable;
    }
    return { ok: true };
  });

  // Something that starts right away should not wait for the next tick.
  if (result.ok && input.startsAt! <= now) await applyPrices(now);
  return result;
}

export async function cancelSchedule(sellerId: string, scheduleId: string, now = new Date()) {
  const db = getDb();
  const mine = { id: scheduleId, status: waiting, lot: { sellerId } };
  const found = await db.scheduledPrice.findFirst({ where: mine });
  if (!found) return false;
  const { count } = await db.scheduledPrice.updateMany({ where: mine, data: { status: "CANCELLED" } });
  if (!count) return false;

  // Ending a running promotion brings the price back at once.
  if (found.kind === ("PROMO" satisfies ScheduledPriceKind) && found.startsAt <= now) {
    await applyPrices(now);
    await publishEvent({ type: "PRICE_UPDATED", lotId: found.lotId });
  }
  return true;
}
