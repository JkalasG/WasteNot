/**
 * Everything about prices that depends on the clock: automatic steps, scheduled
 * changes and promotions. It saves them so history and lists stay current;
 * whoever charges must still call `lotPrice`, because this runs every few seconds.
 */
import { getDb } from "./db";
import { publishEvent } from "./live-feed";
import { activePromo, lotPrice } from "./lot-pricing";

const unapplied = { in: ["PENDING", "ACTIVE"] as ("PENDING" | "ACTIVE")[] };

export async function applyPrices(now: Date) {
  await finishPromos(now);
  await cancelForClosedLots(now);
  await applyDueChanges(now);
  await startPromos(now);
  await savePrices(now);
}

async function finishPromos(now: Date) {
  await getDb().scheduledPrice.updateMany({
    where: { kind: "PROMO", status: unapplied, endsAt: { lte: now } },
    data: { status: "DONE" },
  });
}

/** A reserved, withdrawn or expired lot has no price left to change. */
async function cancelForClosedLots(now: Date) {
  await getDb().scheduledPrice.updateMany({
    where: {
      status: unapplied,
      lot: {
        OR: [{ status: { notIn: ["AVAILABLE", "LOCKED"] } }, { pickupEnd: { lte: now } }, { donatedAt: { not: null } }],
      },
    },
    data: { status: "CANCELLED" },
  });
}

async function applyDueChanges(now: Date) {
  const db = getDb();
  // A held lot keeps its change waiting: it applies if the buyer lets go.
  const due = await db.scheduledPrice.findMany({
    where: { kind: "CHANGE", status: "PENDING", startsAt: { lte: now }, lot: { status: "AVAILABLE", donatedAt: null } },
    orderBy: { startsAt: "asc" },
    select: { id: true, lotId: true },
  });

  for (const { id, lotId } of due) {
    const applied = await db
      .$transaction(async (tx) => {
        const change = await tx.scheduledPrice.update({ where: { id, status: "PENDING" }, data: { status: "DONE" } });
        const lot = await tx.flashLot.findFirst({
          where: { id: lotId, status: "AVAILABLE", pickupEnd: { gt: now } },
          include: activePromo(now),
        });
        if (!lot) throw new Error("The lot is no longer available");

        const fixed = { ...lot, priceMode: "MANUAL" as const, basePrice: change.price, minPrice: null };
        const price = lotPrice(fixed, now);
        const { count } = await tx.flashLot.updateMany({
          where: { id: lotId, status: "AVAILABLE" },
          data: { priceMode: "MANUAL", basePrice: change.price, minPrice: null, currentPrice: price },
        });
        if (!count) throw new Error("The lot is no longer available");
        await tx.priceChange.create({
          data: { lotId, oldPrice: lot.currentPrice, newPrice: price, source: "SCHEDULED" },
        });
        return true;
      })
      // Cancelled by the seller or taken by a buyer meanwhile: nothing was written.
      .catch(() => false);
    if (applied) await publishEvent({ type: "PRICE_UPDATED", lotId });
  }
}

async function startPromos(now: Date) {
  const db = getDb();
  const due = await db.scheduledPrice.findMany({
    where: {
      kind: "PROMO",
      status: "PENDING",
      startsAt: { lte: now },
      endsAt: { gt: now },
      lot: { status: { in: ["AVAILABLE", "LOCKED"] } },
    },
    select: { id: true, lotId: true },
  });

  for (const { id, lotId } of due) {
    const { count } = await db.scheduledPrice.updateMany({ where: { id, status: "PENDING" }, data: { status: "ACTIVE" } });
    // Also when the price stays the same: the screens must show the label.
    if (count) await publishEvent({ type: "PRICE_UPDATED", lotId });
  }
}

/** Writes down the price of every lot that the clock can move. */
async function savePrices(now: Date) {
  const db = getDb();
  const lots = await db.flashLot.findMany({
    where: {
      status: "AVAILABLE",
      donatedAt: null,
      pickupEnd: { gt: now },
      OR: [{ priceMode: "AUTO" }, { scheduledPrices: { some: { kind: "PROMO" } } }],
    },
    include: activePromo(now),
  });

  for (const lot of lots) {
    const price = lotPrice(lot, now);
    if (price === lot.currentPrice.toNumber()) continue;

    // Automatic prices only go down: a rise can only be a promotion ending.
    const promo = lot.scheduledPrices.length > 0 || lot.priceMode !== "AUTO" || price > lot.currentPrice.toNumber();
    const changed = await db.$transaction(async (tx) => {
      // Skipped if the seller edited the lot or someone started reserving it meanwhile.
      const { count } = await tx.flashLot.updateMany({
        where: { id: lot.id, status: "AVAILABLE", currentPrice: lot.currentPrice, basePrice: lot.basePrice },
        data: { currentPrice: price },
      });
      if (count) {
        await tx.priceChange.create({
          data: { lotId: lot.id, oldPrice: lot.currentPrice, newPrice: price, source: promo ? "PROMO" : "AUTO" },
        });
      }
      return count > 0;
    });
    if (changed) await publishEvent({ type: "PRICE_UPDATED", lotId: lot.id });
  }
}
