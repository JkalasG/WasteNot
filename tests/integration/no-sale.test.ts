/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Creates its own businesses and removes them afterwards. The lots are placed
 * in the future, so a worker running on the same database stays quiet.
 */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { getDb } from "../../src/lib/db";
import { applySuggestion, dismissAlert, dueAlert, sendNoSaleAlerts } from "../../src/lib/no-sale";
import type { NoSaleParams } from "../../src/lib/notify";
import { getRedis } from "../../src/lib/redis";

const db = () => getDb();
const tag = `ns-${Date.now()}`;
const hour = 3_600_000;
const start = Date.now() + hour;
const after_ = (percent: number) => new Date(start + (percent / 100) * 10 * hour);

let sellerId = "";

async function newLot() {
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
      basePrice: 60,
      currentPrice: 60,
      photoPath: "none",
      itemState: "RAW",
      storage: "AMBIENT",
      storageTempC: 20,
      preparedAt: new Date(start),
      publishedAt: new Date(start),
      pickupStart: new Date(start),
      pickupEnd: new Date(start + 10 * hour),
      expiresAt: new Date(start + 12 * hour),
    },
  });
}

const alerts = (lotId: string) => db().notification.findMany({ where: { lotId, type: "NO_SALE" }, orderBy: { createdAt: "asc" } });
const paramsOf = (alert: { params: unknown }) => alert.params as NoSaleParams;

before(async () => {
  const seller = await db().business.create({
    data: {
      name: "seller",
      role: "SELLER",
      type: "BAKERY",
      email: `seller-${tag}@test.invalid`,
      passwordHash: "unused",
      verified: true,
      country: "BO",
      currency: "BOB",
      timezone: "America/La_Paz",
      latitude: -16.5,
      longitude: -68.13,
    },
  });
  sellerId = seller.id;
});

after(async () => {
  await db().flashLot.deleteMany({ where: { sellerId } });
  await db().business.deleteMany({ where: { id: sellerId } });
  await db().$disconnect();
  await getRedis().quit();
});

test("only the latest moment reached counts", () => {
  const from = new Date(start);
  const to = new Date(start + 10 * hour);
  assert.equal(dueAlert([50, 80], from, to, after_(49)), null);
  assert.equal(dueAlert([50, 80], from, to, after_(50)), 50);
  assert.equal(dueAlert([50, 80], from, to, after_(95)), 80);
  assert.equal(dueAlert([], from, to, after_(95)), null);
});

test("one alert per moment, and applying it lowers the price once", async () => {
  const lot = await newLot();
  await sendNoSaleAlerts(after_(30));
  assert.equal((await alerts(lot.id)).length, 0);

  await Promise.all([sendNoSaleAlerts(after_(55)), sendNoSaleAlerts(after_(55))]);
  await sendNoSaleAlerts(after_(60));
  const [first, ...rest] = await alerts(lot.id);
  assert.equal(rest.length, 0);
  const suggested = paramsOf(first!).price!;
  assert.ok(suggested > 0 && suggested < 60);

  assert.equal(await applySuggestion("00000000-0000-0000-0000-000000000000", first!.id, after_(56)), false);
  assert.equal(await applySuggestion(sellerId, first!.id, after_(56)), true);
  assert.equal(await applySuggestion(sellerId, first!.id, after_(56)), false);
  const saved = await db().flashLot.findUniqueOrThrow({ where: { id: lot.id } });
  assert.equal(saved.basePrice.toNumber(), suggested);
  assert.equal(await db().priceChange.count({ where: { lotId: lot.id, source: "SUGGESTION" } }), 1);

  await sendNoSaleAlerts(after_(85));
  assert.equal((await alerts(lot.id)).length, 2);
});

test("a stale suggestion never raises the price, and an ignored one stays ignored", async () => {
  const lot = await newLot();
  await sendNoSaleAlerts(after_(55));
  const [first] = await alerts(lot.id);
  await db().flashLot.update({ where: { id: lot.id }, data: { basePrice: 5, currentPrice: 5 } });
  assert.equal(await applySuggestion(sellerId, first!.id, after_(56)), false);
  assert.equal((await db().flashLot.findUniqueOrThrow({ where: { id: lot.id } })).basePrice.toNumber(), 5);

  await sendNoSaleAlerts(after_(85));
  const second = (await alerts(lot.id))[1]!;
  assert.equal(await dismissAlert(sellerId, second.id), true);
  assert.equal(paramsOf((await alerts(lot.id))[1]!).handled, "ignored");
});

test("switched off means silence", async () => {
  await db().business.update({ where: { id: sellerId }, data: { noSaleAlertsEnabled: false } });
  const lot = await newLot();
  await sendNoSaleAlerts(after_(90));
  assert.equal((await alerts(lot.id)).length, 0);
});
