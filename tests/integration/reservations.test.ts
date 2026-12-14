/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Creates its own businesses and removes them afterwards.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getDb } from "../../src/lib/db";
import { getRedis } from "../../src/lib/redis";
import {
  cancelReservation,
  confirmReservation,
  markNoShow,
  rejectUnansweredDeliveries,
  releaseExpiredLocks,
  respondToDelivery,
  startReservation,
} from "../../src/lib/reservations";

const db = () => getDb();
const tag = `it-${Date.now()}`;
const hour = 3_600_000;
const place = { latitude: -16.5, longitude: -68.13 };

let sellerId = "";
let buyers: Awaited<ReturnType<typeof business>>[] = [];

function business(name: string, role: "SELLER" | "BUYER") {
  return db().business.create({
    data: {
      name,
      role,
      type: role === "SELLER" ? "BAKERY" : "DINER",
      email: `${name}-${tag}@test.invalid`,
      passwordHash: "unused",
      verified: true,
      country: "BO",
      currency: "BOB",
      timezone: "America/La_Paz",
      offersDelivery: role === "SELLER",
      deliveryRadiusKm: 5,
      deliveryFee: 10,
      ...place,
    },
  });
}

function newLot() {
  const now = Date.now();
  return db().flashLot.create({
    data: {
      sellerId,
      title: tag,
      category: "BAKERY",
      quantity: 1,
      unit: "KG",
      quantityKg: 1,
      currency: "BOB",
      referencePrice: 100,
      basePrice: 40,
      currentPrice: 40,
      photoPath: "none",
      itemState: "RAW",
      storage: "AMBIENT",
      storageTempC: 20,
      offersDelivery: true,
      preparedAt: new Date(now),
      pickupStart: new Date(now - hour),
      pickupEnd: new Date(now + hour),
      expiresAt: new Date(now + 2 * hour),
    },
  });
}

const status = async (id: string) => (await db().flashLot.findUniqueOrThrow({ where: { id } })).status;
const pickup = () => ({ method: "PICKUP" as const, pickupAt: new Date() });

before(async () => {
  sellerId = (await business("seller", "SELLER")).id;
  buyers = await Promise.all(Array.from({ length: 30 }, (_, i) => business(`buyer${i}`, "BUYER")));
});

after(async () => {
  const lots = { lot: { sellerId } };
  await db().reservation.deleteMany({ where: lots });
  await db().flashLot.deleteMany({ where: { sellerId } });
  await db().business.deleteMany({ where: { email: { endsWith: `-${tag}@test.invalid` } } });
  await db().$disconnect();
  await getRedis().quit();
  // The shared subscriber is never opened here: publishing uses the same client.
});

test("thirty buyers at once: exactly one gets the lot", async () => {
  const lot = await newLot();
  const results = await Promise.all(buyers.map((buyer) => startReservation(buyer, lot.id, 40)));
  const winners = buyers.filter((_, i) => results[i]!.ok);
  assert.equal(winners.length, 1);
  assert.equal(await status(lot.id), "LOCKED");

  // A double click on "confirm" must not create two reservations.
  const confirms = await Promise.all(Array.from({ length: 10 }, () => confirmReservation(winners[0]!, lot.id, pickup())));
  assert.equal(confirms.filter((result) => result.ok).length, 1);
  assert.equal(await db().reservation.count({ where: { lotId: lot.id } }), 1);
  assert.equal(await status(lot.id), "RESERVED");
});

test("the database alone prevents a double sale if Redis forgets the lock", async () => {
  const lot = await newLot();
  const attempts = await Promise.all(
    buyers.map(async (buyer) => {
      const result = startReservation(buyer, lot.id, 40);
      await getRedis().del(`wastenot:lock:${lot.id}`);
      return result;
    }),
  );
  assert.equal(attempts.filter((result) => result.ok).length, 1);
});

test("a stale price is refused and shows the new one", async () => {
  const lot = await newLot();
  assert.deepEqual(await startReservation(buyers[0]!, lot.id, 55), { ok: false, error: "priceChanged", price: 40 });
  assert.equal(await status(lot.id), "AVAILABLE");
});

test("an unconfirmed reservation frees the lot", async () => {
  const lot = await newLot();
  await startReservation(buyers[0]!, lot.id, 40);
  await releaseExpiredLocks(new Date(Date.now() + 181_000));
  assert.equal(await status(lot.id), "AVAILABLE");
  assert.deepEqual(await confirmReservation(buyers[0]!, lot.id, pickup()), { ok: false, error: "lockExpired" });
});

test("a rejected delivery and a cancellation put the lot back on sale", async () => {
  const lot = await newLot();
  await getRedis().del(`wastenot:lock:${lot.id}`);
  await startReservation(buyers[1]!, lot.id, 40);
  const delivery = await confirmReservation(buyers[1]!, lot.id, { method: "DELIVERY" });
  assert.ok(delivery.ok);

  assert.equal(await respondToDelivery(buyers[2]!.id, delivery.reservationId, false), false);
  assert.equal(await respondToDelivery(sellerId, delivery.reservationId, false), true);
  assert.equal(await status(lot.id), "AVAILABLE");

  await startReservation(buyers[2]!, lot.id, 40);
  const second = await confirmReservation(buyers[2]!, lot.id, pickup());
  assert.ok(second.ok);
  assert.equal(await cancelReservation(buyers[3]!.id, second.reservationId), false);
  assert.equal(await cancelReservation(buyers[2]!.id, second.reservationId), true);
  assert.equal(await status(lot.id), "AVAILABLE");
});

test("a delivery the seller never answers is dropped after ten minutes", async () => {
  const lot = await newLot();
  await startReservation(buyers[4]!, lot.id, 40);
  const delivery = await confirmReservation(buyers[4]!, lot.id, { method: "DELIVERY" });
  assert.ok(delivery.ok);
  const reservation = () => db().reservation.findUniqueOrThrow({ where: { id: delivery.reservationId } });

  await rejectUnansweredDeliveries(new Date());
  assert.equal((await reservation()).status, "PENDING_SELLER");

  // Aged in place, so other pending deliveries in this database are left alone.
  await db().reservation.update({ where: { id: delivery.reservationId }, data: { createdAt: new Date(Date.now() - 11 * 60_000) } });
  await rejectUnansweredDeliveries(new Date());
  assert.equal((await reservation()).status, "REJECTED");
  assert.equal(await status(lot.id), "AVAILABLE");
});

test("a no-show can only be reported once the pick-up window closed", async () => {
  const lot = await newLot();
  await startReservation(buyers[5]!, lot.id, 40);
  const confirmed = await confirmReservation(buyers[5]!, lot.id, pickup());
  assert.ok(confirmed.ok);

  assert.equal(await markNoShow(sellerId, confirmed.reservationId), false);
  await db().flashLot.update({
    where: { id: lot.id },
    data: { pickupStart: new Date(Date.now() - 2 * hour), pickupEnd: new Date(Date.now() - 1000) },
  });
  assert.equal(await markNoShow(sellerId, confirmed.reservationId), true);
  assert.equal(await status(lot.id), "EXPIRED");
});
