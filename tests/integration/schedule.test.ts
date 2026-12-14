/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Creates its own businesses and removes them afterwards. The worker's job is
 * called here with a made-up clock.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { applyPrices } from "../../src/lib/apply-prices";
import { getDb } from "../../src/lib/db";
import { getRedis } from "../../src/lib/redis";
import { confirmReservation, startReservation } from "../../src/lib/reservations";
import { cancelSchedule, saveSchedule } from "../../src/lib/schedule";

const db = () => getDb();
const tag = `sc-${Date.now()}`;
const hour = 3_600_000;
const now = new Date();
const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

let seller: Awaited<ReturnType<typeof business>>;
let buyer: Awaited<ReturnType<typeof business>>;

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
      latitude: -16.5,
      longitude: -68.13,
    },
  });
}

function newLot() {
  return db().flashLot.create({
    data: {
      sellerId: seller.id,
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
      preparedAt: now,
      pickupStart: new Date(now.getTime() - hour),
      pickupEnd: at(240),
      expiresAt: at(300),
    },
  });
}

const lotOf = (id: string) => db().flashLot.findUniqueOrThrow({ where: { id } });
const priceOf = async (id: string) => (await lotOf(id)).currentPrice.toNumber();
const scheduleOf = (lotId: string) => db().scheduledPrice.findMany({ where: { lotId }, orderBy: { startsAt: "asc" } });
const promo = (price: number, from: number, to: number) => ({ kind: "PROMO" as const, price, startsAt: at(from), endsAt: at(to) });
const change = (price: number, from: number) => ({ kind: "CHANGE" as const, price, startsAt: at(from), endsAt: null });

before(async () => {
  seller = await business("seller", "SELLER");
  buyer = await business("buyer", "BUYER");
});

after(async () => {
  await db().reservation.deleteMany({ where: { lot: { sellerId: seller.id } } });
  await db().flashLot.deleteMany({ where: { sellerId: seller.id } });
  await db().business.deleteMany({ where: { email: { endsWith: `-${tag}@test.invalid` } } });
  await db().$disconnect();
  await getRedis().quit();
});

test("a change and a promotion apply on their own, and the promotion reverts", async () => {
  const lot = await newLot();
  assert.deepEqual(await saveSchedule(seller.id, lot.id, promo(30, 30, 60), null, now), { ok: true });
  assert.deepEqual(await saveSchedule(seller.id, lot.id, change(50, 90), null, now), { ok: true });

  await applyPrices(at(29));
  assert.equal(await priceOf(lot.id), 40);
  await applyPrices(at(30));
  assert.equal(await priceOf(lot.id), 30);
  await applyPrices(at(60));
  assert.equal(await priceOf(lot.id), 40);
  await applyPrices(at(90));
  assert.equal(await priceOf(lot.id), 50);
  assert.equal((await lotOf(lot.id)).basePrice.toNumber(), 50);
  assert.deepEqual((await scheduleOf(lot.id)).map((item) => item.status), ["DONE", "DONE"]);

  const history = await db().priceChange.findMany({ where: { lotId: lot.id }, orderBy: { createdAt: "asc" } });
  assert.deepEqual(
    history.map((entry) => [entry.newPrice.toNumber(), entry.source]),
    [[30, "PROMO"], [40, "PROMO"], [50, "SCHEDULED"]],
  );
});

test("a buyer pays the promotion that is running, even before the worker notices", async () => {
  const lot = await newLot();
  await saveSchedule(seller.id, lot.id, promo(25, 30, 60), null, now);
  assert.deepEqual(await startReservation(buyer, lot.id, 40, at(31)), { ok: false, error: "priceChanged", price: 25 });
  assert.deepEqual(await startReservation(buyer, lot.id, 25, at(31)), { ok: true });

  const result = await confirmReservation(buyer, lot.id, { method: "PICKUP", pickupAt: at(40) }, at(31));
  assert.ok(result.ok);
  // Sold: nothing programmed survives.
  assert.deepEqual((await scheduleOf(lot.id)).map((item) => item.status), ["CANCELLED"]);
});

test("cancelling a running promotion brings the price back, and only its owner can", async () => {
  const lot = await newLot();
  await saveSchedule(seller.id, lot.id, promo(20, 0, 60), null, now);
  assert.equal(await priceOf(lot.id), 20);
  const [item] = await scheduleOf(lot.id);
  assert.equal(await cancelSchedule(buyer.id, item!.id, now), false);
  assert.equal(await cancelSchedule(seller.id, item!.id, now), true);
  assert.equal(await priceOf(lot.id), 40);
});

test("editing, overlapping and someone else's lot", async () => {
  const lot = await newLot();
  await saveSchedule(seller.id, lot.id, promo(30, 30, 60), null, now);
  const [item] = await scheduleOf(lot.id);
  // Its own slot does not count as an overlap while being edited.
  assert.deepEqual(await saveSchedule(seller.id, lot.id, promo(28, 40, 70), item!.id, now), { ok: true });
  assert.deepEqual(await saveSchedule(seller.id, lot.id, promo(28, 50, 80), null, now), {
    ok: false,
    errors: { form: "promoOverlap" },
  });
  const twice = await Promise.all([1, 2].map(() => saveSchedule(seller.id, lot.id, promo(28, 100, 120), null, now)));
  assert.equal(twice.filter((result) => result.ok).length, 1);
  assert.deepEqual(await saveSchedule(buyer.id, lot.id, change(35, 30), null, now), {
    ok: false,
    errors: { form: "notEditable" },
  });
});

test("what is programmed is cancelled when the lot expires", async () => {
  const lot = await newLot();
  await saveSchedule(seller.id, lot.id, change(35, 200), null, now);
  await db().flashLot.update({ where: { id: lot.id }, data: { status: "WITHDRAWN" } });
  await applyPrices(at(1));
  assert.deepEqual((await scheduleOf(lot.id)).map((item) => item.status), ["CANCELLED"]);
});
