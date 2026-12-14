/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Creates its own businesses, far from the demo data, and removes them.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { sendBuyerAlerts } from "../../src/lib/buyer-alerts";
import { getDb } from "../../src/lib/db";
import { setFavorite } from "../../src/lib/favorites";
import type { MatchParams } from "../../src/lib/notify";
import { getRedis } from "../../src/lib/redis";

const db = () => getDb();
const tag = `ba-${Date.now()}`;
const hour = 3_600_000;

type Business = Awaited<ReturnType<typeof business>>;
let seller: Business;
let neighbour: Business;
let follower: Business;
let stranger: Business;

function business(name: string, role: "SELLER" | "BUYER", latitude: number) {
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
      latitude,
      longitude: 30,
    },
  });
}

const alertsOf = (lotId: string, businessId: string) =>
  db().notification.findMany({ where: { lotId, businessId }, orderBy: { createdAt: "asc" } });

before(async () => {
  seller = await business("seller", "SELLER", 60);
  neighbour = await business("neighbour", "BUYER", 60.005);
  follower = await business("follower", "BUYER", 60.3);
  stranger = await business("stranger", "BUYER", 60.04);
});

after(async () => {
  await db().flashLot.deleteMany({ where: { sellerId: seller.id } });
  await db().business.deleteMany({ where: { email: { endsWith: `-${tag}@test.invalid` } } });
  await db().$disconnect();
  await getRedis().quit();
});

test("each buyer gets its own reason, once; a real price drop is told again", async () => {
  assert.equal(await setFavorite(follower.id, neighbour.id, true), false);
  await setFavorite(follower.id, seller.id, true);
  await setFavorite(follower.id, seller.id, true);

  const now = new Date();
  const lot = await db().flashLot.create({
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
      pickupStart: now,
      pickupEnd: new Date(now.getTime() + 10 * hour),
      expiresAt: new Date(now.getTime() + 12 * hour),
    },
  });

  await Promise.all([sendBuyerAlerts(new Date()), sendBuyerAlerts(new Date())]);
  const near = await alertsOf(lot.id, neighbour.id);
  const followed = await alertsOf(lot.id, follower.id);
  assert.deepEqual(near.map((each) => each.type), ["LOT_MATCH"]);
  assert.deepEqual(followed.map((each) => each.type), ["FAVORITE_LOT"]);
  assert.deepEqual((near[0]!.params as MatchParams).reasons, ["near"]);
  assert.deepEqual((followed[0]!.params as MatchParams).reasons, []);
  assert.equal((await alertsOf(lot.id, stranger.id)).length, 0);

  // A small change is not news; a promotion of a quarter off is.
  await db().priceChange.create({ data: { lotId: lot.id, oldPrice: 40, newPrice: 38, source: "MANUAL" } });
  await sendBuyerAlerts(new Date());
  assert.equal((await alertsOf(lot.id, neighbour.id)).length, 1);

  await db().priceChange.create({ data: { lotId: lot.id, oldPrice: 38, newPrice: 28, source: "PROMO" } });
  await sendBuyerAlerts(new Date());
  await sendBuyerAlerts(new Date());
  const after_ = await alertsOf(lot.id, neighbour.id);
  assert.deepEqual(after_.map((each) => each.type), ["LOT_MATCH", "PRICE_DROP"]);
  assert.equal((after_[1]!.params as MatchParams).price, 28);
});
