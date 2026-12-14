/**
 * Every change of a reservation. Each step is a conditional update in Postgres
 * ("only if it is still like this"), so two people can never win the same lot.
 * The Redis lock is a fast first gate, not the guarantee.
 */
import { randomBytes, randomInt } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import type { BusinessType } from "@/generated/prisma/enums";
import { canReceiveDonations, canReserve } from "./access";
import { getDb } from "./db";
import { distanceKm } from "./distance";
import { addToGeoIndex } from "./geo-index";
import { publishEvent } from "./live-feed";
import { activePromo, lotPrice } from "./lot-pricing";
import { notify } from "./notify";
import { getRedis } from "./redis";

export const lockSeconds = 180;
export const deliveryAnswerMinutes = 10;

const lockKey = (lotId: string) => `wastenot:lock:${lotId}`;
/** Statuses in which a reservation can still be undone. */
const open = ["PENDING_SELLER", "CONFIRMED"] as const;

type Buyer = { id: string; name: string; type: BusinessType; role: "SELLER" | "BUYER" | "ADMIN"; verified: boolean; latitude: number; longitude: number };

async function releaseRedisLock(lotId: string, buyerId: string) {
  // Only the owner removes it; the key expires on its own otherwise.
  await getRedis()
    .eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0", 1, lockKey(lotId), buyerId)
    .catch((error: Error) => console.error("[lock]", error.message));
}

export type StartResult =
  | { ok: true }
  | { ok: false; error: "cannotReserve" | "unavailable" | "busy" | "onlyKitchens" }
  | { ok: false; error: "priceChanged"; price: number };

/** Freezes the lot and its price for `lockSeconds` while the buyer confirms. */
export async function startReservation(buyer: Buyer, lotId: string, expectedPrice: number, now = new Date()): Promise<StartResult> {
  if (!canReserve(buyer)) return { ok: false, error: "cannotReserve" };

  const db = getDb();
  const lot = await db.flashLot.findUnique({ where: { id: lotId }, include: activePromo(now) });
  const lockExpired = lot?.status === "LOCKED" && lot.lockedUntil! <= now;
  if (!lot || lot.pickupEnd <= now) return { ok: false, error: "unavailable" };
  if (lot.donatedAt) {
    if (!canReceiveDonations(buyer)) return { ok: false, error: "onlyKitchens" };
    if (lot.expiresAt <= now) return { ok: false, error: "unavailable" };
  }
  // Coming back to one's own unconfirmed reservation.
  if (lot.status === "LOCKED" && !lockExpired) {
    return lot.lockedById === buyer.id ? { ok: true } : { ok: false, error: "busy" };
  }
  if (lot.status !== "AVAILABLE" && !lockExpired) return { ok: false, error: "unavailable" };

  const price = lotPrice(lot, now);
  if (price !== expectedPrice) return { ok: false, error: "priceChanged", price };

  const redis = getRedis();
  if (!(await redis.set(lockKey(lotId), buyer.id, "EX", lockSeconds, "NX"))) {
    if ((await redis.get(lockKey(lotId))) !== buyer.id) return { ok: false, error: "busy" };
  }

  const { count } = await db.flashLot.updateMany({
    where: {
      id: lotId,
      pickupEnd: { gt: now },
      // The seller may have edited the price since it was read.
      basePrice: lot.basePrice,
      minPrice: lot.minPrice,
      priceMode: lot.priceMode,
      // Nor may it have become a donation meanwhile.
      donatedAt: lot.donatedAt,
      OR: [{ status: "AVAILABLE" }, { status: "LOCKED", lockedUntil: { lte: now } }],
    },
    data: {
      status: "LOCKED",
      lockedById: buyer.id,
      lockedUntil: new Date(now.getTime() + lockSeconds * 1000),
      lockedPrice: price,
      currentPrice: price,
    },
  });
  if (!count) {
    await releaseRedisLock(lotId, buyer.id);
    return { ok: false, error: "unavailable" };
  }

  await publishEvent({ type: "LOT_LOCKED", lotId });
  return { ok: true };
}

const unlocked = { lockedById: null, lockedUntil: null, lockedPrice: null } as const;

export async function releaseLock(buyerId: string, lotId: string) {
  const { count } = await getDb().flashLot.updateMany({
    where: { id: lotId, status: "LOCKED", lockedById: buyerId },
    data: { status: "AVAILABLE", ...unlocked },
  });
  await releaseRedisLock(lotId, buyerId);
  if (count) await publishEvent({ type: "LOT_UNLOCKED", lotId });
}

export async function releaseExpiredLocks(now: Date) {
  const db = getDb();
  const due = await db.flashLot.findMany({ where: { status: "LOCKED", lockedUntil: { lte: now } }, select: { id: true } });

  for (const { id } of due) {
    const { count } = await db.flashLot.updateMany({
      where: { id, status: "LOCKED", lockedUntil: { lte: now } },
      data: { status: "AVAILABLE", ...unlocked },
    });
    if (count) await publishEvent({ type: "LOT_UNLOCKED", lotId: id });
  }
}

function shortCode() {
  // Without 0/O and 1/I, which are easy to confuse when read aloud.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
}

export type ConfirmResult =
  | { ok: true; reservationId: string }
  | { ok: false; error: "lockExpired" | "noDelivery" | "invalidPickupTime" };

export async function confirmReservation(
  buyer: Buyer,
  lotId: string,
  choice: { method: "PICKUP" } & { pickupAt: Date | null } | { method: "DELIVERY" },
  now = new Date(),
): Promise<ConfirmResult> {
  const db = getDb();
  const mine = { id: lotId, status: "LOCKED", lockedById: buyer.id, lockedUntil: { gt: now } } as const;
  const lot = await db.flashLot.findFirst({ where: mine, include: { seller: true } });
  if (!lot) return { ok: false, error: "lockExpired" };

  const { seller } = lot;
  let deliveryFee = 0;
  let pickupAt: Date | null = null;

  if (choice.method === "DELIVERY") {
    const reaches = distanceKm(buyer, seller) <= (seller.deliveryRadiusKm ?? 0);
    if (!lot.offersDelivery || !seller.offersDelivery || !reaches) return { ok: false, error: "noDelivery" };
    // A donation has nothing to pay, delivery included: the seller may still decline it.
    deliveryFee = lot.donatedAt ? 0 : (seller.deliveryFee?.toNumber() ?? 0);
  } else {
    pickupAt = choice.pickupAt;
    // A few minutes of margin: the form takes time to fill in.
    const earliest = Math.max(lot.pickupStart.getTime(), now.getTime() - 5 * 60_000);
    if (!pickupAt || pickupAt.getTime() < earliest || pickupAt > lot.pickupEnd) {
      return { ok: false, error: "invalidPickupTime" };
    }
  }

  const delivery = choice.method === "DELIVERY";
  const reservation = await db.$transaction(async (tx) => {
    const { count } = await tx.flashLot.updateMany({ where: mine, data: { status: "RESERVED", ...unlocked } });
    if (!count) return null;
    // Sold: whatever was programmed for it no longer applies.
    await tx.scheduledPrice.updateMany({
      where: { lotId, status: { in: ["PENDING", "ACTIVE"] } },
      data: { status: "CANCELLED" },
    });
    return tx.reservation.create({
      data: {
        lotId,
        buyerId: buyer.id,
        method: choice.method,
        currency: lot.currency,
        agreedPrice: lot.lockedPrice!,
        deliveryFee,
        isDonation: lot.donatedAt !== null,
        paymentStatus: lot.lockedPrice!.toNumber() + deliveryFee > 0 ? "PENDING" : "NOT_REQUIRED",
        status: delivery ? "PENDING_SELLER" : "CONFIRMED",
        confirmedAt: delivery ? null : now,
        pickupAt,
        qrToken: randomBytes(24).toString("base64url"),
        shortCode: shortCode(),
      },
    });
  });
  if (!reservation) return { ok: false, error: "lockExpired" };

  await releaseRedisLock(lotId, buyer.id);
  await publishEvent({ type: "LOT_REMOVED", lotId });
  const about = { title: lot.title, reservationId: reservation.id };
  await notify(seller.id, delivery ? "DELIVERY_REQUEST" : "RESERVATION_NEW", lotId, { ...about, name: buyer.name });
  if (!delivery) await notify(buyer.id, "RESERVATION_CONFIRMED", lotId, { ...about, name: seller.name });

  return { ok: true, reservationId: reservation.id };
}

/** An undone reservation puts the lot back on sale if there is still time. */
async function returnLot(tx: Prisma.TransactionClient, lotId: string, now: Date) {
  const back = await tx.flashLot.updateMany({
    where: { id: lotId, status: "RESERVED", pickupEnd: { gt: now } },
    data: { status: "AVAILABLE" },
  });
  if (!back.count) await tx.flashLot.updateMany({ where: { id: lotId, status: "RESERVED" }, data: { status: "EXPIRED" } });
}

async function findReservation(where: Prisma.ReservationWhereInput) {
  return getDb().reservation.findFirst({ where, include: { lot: { include: { seller: true } }, buyer: true } });
}

/** Moves a reservation to its final state only if it is still in `from`. */
async function close(
  id: string,
  lotId: string,
  from: readonly ("PENDING_SELLER" | "CONFIRMED" | "IN_TRANSIT")[],
  status: "REJECTED" | "CANCELLED" | "NO_SHOW",
  now: Date,
) {
  return getDb().$transaction(async (tx) => {
    const { count } = await tx.reservation.updateMany({ where: { id, status: { in: [...from] } }, data: { status } });
    if (count) await returnLot(tx, lotId, now);
    return count > 0;
  });
}

async function announce(lotId: string, parties: string[]) {
  const lot = await getDb().flashLot.findFirst({ where: { id: lotId, status: "AVAILABLE" }, include: { seller: true } });
  if (lot) await addToGeoIndex(lotId, lot.seller);
  await publishEvent({ type: "RESERVATION_CHANGED", lotId, to: parties });
  // The lot may be back on the market.
  await publishEvent({ type: "LOT_UNLOCKED", lotId });
}

export async function respondToDelivery(sellerId: string, reservationId: string, accept: boolean, now = new Date()) {
  const found = await findReservation({ id: reservationId, status: "PENDING_SELLER", lot: { sellerId } });
  if (!found) return false;

  const { lot, buyer } = found;
  const done = accept
    ? (
        await getDb().reservation.updateMany({
          where: { id: reservationId, status: "PENDING_SELLER" },
          data: { status: "CONFIRMED", confirmedAt: now },
        })
      ).count > 0
    : await close(found.id, lot.id, ["PENDING_SELLER"], "REJECTED", now);
  if (!done) return false;

  await announce(lot.id, [sellerId, buyer.id]);
  await notify(buyer.id, accept ? "DELIVERY_ACCEPTED" : "DELIVERY_REJECTED", lot.id, {
    title: lot.title,
    name: lot.seller.name,
    reservationId,
  });
  return true;
}

/** Either side may cancel before the handover; once on the way, only the seller. */
export async function cancelReservation(businessId: string, reservationId: string, now = new Date()) {
  const found = await findReservation({
    id: reservationId,
    OR: [
      { buyerId: businessId, status: { in: [...open] } },
      { lot: { sellerId: businessId }, status: { in: [...open, "IN_TRANSIT"] } },
    ],
  });
  // The status is checked again when writing: the parcel may leave in between.
  const from = found && businessId === found.lot.sellerId ? ([...open, "IN_TRANSIT"] as const) : open;
  if (!found || !(await close(found.id, found.lot.id, from, "CANCELLED", now))) return false;

  const { lot, buyer } = found;
  const byBuyer = businessId === buyer.id;
  await announce(lot.id, [lot.sellerId, buyer.id]);
  await notify(byBuyer ? lot.sellerId : buyer.id, "RESERVATION_CANCELLED", lot.id, {
    title: lot.title,
    name: byBuyer ? buyer.name : lot.seller.name,
    reservationId,
  });
  return true;
}

/** The seller reports a pick-up that never happened, once its window closed. */
export async function markNoShow(sellerId: string, reservationId: string, now = new Date()) {
  const found = await findReservation({
    id: reservationId,
    status: "CONFIRMED",
    method: "PICKUP",
    lot: { sellerId, pickupEnd: { lte: now } },
  });
  if (!found || !(await close(found.id, found.lot.id, ["CONFIRMED"], "NO_SHOW", now))) return false;

  const { lot, buyer } = found;
  await announce(lot.id, [sellerId, buyer.id]);
  await notify(buyer.id, "NO_SHOW", lot.id, { title: lot.title, name: lot.seller.name, reservationId });
  return true;
}

/** A delivery the seller never answered is rejected, freeing the lot. */
export async function rejectUnansweredDeliveries(now: Date) {
  const limit = new Date(now.getTime() - deliveryAnswerMinutes * 60_000);
  const due = await getDb().reservation.findMany({
    where: { status: "PENDING_SELLER", createdAt: { lte: limit } },
    select: { id: true, lot: { select: { sellerId: true } } },
  });
  for (const { id, lot } of due) await respondToDelivery(lot.sellerId, id, false, now);
}
