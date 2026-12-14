/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Creates its own businesses and removes them afterwards. The place is far from
 * the demo data, so only the kitchens made here hear about these lots.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getDb } from "../../src/lib/db";
import { donate, donateUnsold, donationMoment } from "../../src/lib/donations";
import { getRedis } from "../../src/lib/redis";
import { confirmReservation, startReservation } from "../../src/lib/reservations";
import { saveSchedule } from "../../src/lib/schedule";

const db = () => getDb();
const tag = `dn-${Date.now()}`;
const hour = 3_600_000;
const place = { latitude: 60, longitude: 20 };

type Business = Awaited<ReturnType<typeof business>>;
let seller: Business;
let kitchen: Business;
let farKitchen: Business;
let diner: Business;

function business(name: string, role: "SELLER" | "BUYER", type: "BAKERY" | "DINER" | "COMMUNITY_KITCHEN", extra = {}) {
  return db().business.create({
    data: {
      name,
      role,
      type,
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
      ...extra,
    },
  });
}

/** Published `age` hours ago, with a ten hour window. */
function newLot({ age = 1, donationAllowed = false, expiresIn = 12 } = {}) {
  const published = Date.now() - age * hour;
  return db().flashLot.create({
    data: {
      sellerId: seller.id,
      title: tag,
      category: "BAKERY",
      quantity: 2,
      unit: "KG",
      quantityKg: 2,
      currency: "BOB",
      referencePrice: 100,
      basePrice: 40,
      currentPrice: 40,
      photoPath: "none",
      itemState: "RAW",
      storage: "AMBIENT",
      storageTempC: 20,
      offersDelivery: true,
      donationAllowed,
      preparedAt: new Date(published),
      publishedAt: new Date(published),
      pickupStart: new Date(published),
      pickupEnd: new Date(published + 10 * hour),
      expiresAt: new Date(published + expiresIn * hour),
    },
  });
}

const find = (id: string) => db().flashLot.findUniqueOrThrow({ where: { id } });
const told = (lotId: string, businessId: string) => db().notification.count({ where: { lotId, businessId } });

before(async () => {
  seller = await business("seller", "SELLER", "BAKERY");
  kitchen = await business("kitchen", "BUYER", "COMMUNITY_KITCHEN");
  farKitchen = await business("far", "BUYER", "COMMUNITY_KITCHEN", { latitude: 61 });
  diner = await business("diner", "BUYER", "DINER");
});

after(async () => {
  await db().reservation.deleteMany({ where: { lot: { sellerId: seller.id } } });
  await db().flashLot.deleteMany({ where: { sellerId: seller.id } });
  await db().business.deleteMany({ where: { email: { endsWith: `-${tag}@test.invalid` } } });
  await db().$disconnect();
  await getRedis().quit();
});

test("only its seller can donate a lot, once, and the nearby kitchens hear of it", async () => {
  const lot = await newLot();
  assert.equal(await donate(diner.id, lot.id), false);
  const results = await Promise.all([donate(seller.id, lot.id), donate(seller.id, lot.id)]);
  assert.deepEqual(results.sort(), [false, true]);

  const saved = await find(lot.id);
  assert.ok(saved.donatedAt);
  assert.equal(saved.currentPrice.toNumber(), 0);
  assert.equal(await told(lot.id, kitchen.id), 1);
  assert.equal(await told(lot.id, farKitchen.id), 0);
  assert.equal(await told(lot.id, diner.id), 0);
  assert.equal(await told(lot.id, seller.id), 0);

  const scheduled = await saveSchedule(seller.id, lot.id, {
    kind: "CHANGE",
    price: 10,
    startsAt: new Date(Date.now() + hour),
    endsAt: null,
  });
  assert.equal(scheduled.ok, false);
});

test("expired food cannot be given away", async () => {
  const lot = await newLot({ age: 3, expiresIn: 2 });
  assert.equal(await donate(seller.id, lot.id), false);
});

test("only a community kitchen reserves it, and nothing is paid, delivery included", async () => {
  const lot = await newLot();
  await donate(seller.id, lot.id);

  assert.deepEqual(await startReservation(diner, lot.id, 0), { ok: false, error: "onlyKitchens" });
  assert.deepEqual(await startReservation(kitchen, lot.id, 0), { ok: true });
  const result = await confirmReservation(kitchen, lot.id, { method: "DELIVERY" });
  assert.ok(result.ok);

  const reservation = await db().reservation.findUniqueOrThrow({ where: { id: result.reservationId } });
  assert.equal(reservation.isDonation, true);
  assert.equal(reservation.agreedPrice.toNumber(), 0);
  assert.equal(reservation.deliveryFee.toNumber(), 0);
  assert.equal(reservation.paymentStatus, "NOT_REQUIRED");
});

test("unsold lots that allow it are donated near the end of the window", async () => {
  assert.equal(donationMoment(new Date(0), new Date(10 * hour)).getTime(), 8 * hour);
  const early = await newLot({ age: 7, donationAllowed: true });
  const due = await newLot({ age: 9, donationAllowed: true });
  const refused = await newLot({ age: 9 });

  await donateUnsold(new Date());

  assert.equal((await find(early.id)).donatedAt, null);
  assert.ok((await find(due.id)).donatedAt);
  assert.equal((await find(refused.id)).donatedAt, null);
  assert.equal(await told(due.id, seller.id), 1);
});
