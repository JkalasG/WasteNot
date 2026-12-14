/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Creates its own businesses and removes them afterwards.
 */
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { canPublish } from "../../src/lib/access";
import { getDb } from "../../src/lib/db";
import { listDisputes, resolveDispute } from "../../src/lib/disputes";
import { verifyPassword } from "../../src/lib/password";
import { rateExchange, reputationOf } from "../../src/lib/ratings";
import { approve, register } from "../../src/lib/registration";
import { parseRegistration } from "../../src/lib/registration-schema";
import { getRedis } from "../../src/lib/redis";

const db = () => getDb();
const tag = `tr-${Date.now()}`;

const form = (name: string, extra: Record<string, string> = {}) => ({
  name,
  role: "SELLER",
  type: "BAKERY",
  email: `${name}-${tag}@test.invalid`,
  password: "a-long-password",
  country: "PE",
  sanitaryLicense: "LIC-123",
  taxId: "TAX-123",
  address: "Av. Siempre Viva 1",
  phone: "",
  latitude: "-12.05",
  longitude: "-77.04",
  ...extra,
});

after(async () => {
  const mine = { email: { endsWith: `-${tag}@test.invalid` } };
  await db().reservation.deleteMany({ where: { buyer: mine } });
  await db().flashLot.deleteMany({ where: { seller: mine } });
  await db().business.deleteMany({ where: mine });
  await db().$disconnect();
  await getRedis().quit();
});

test("registration asks for the papers and keeps kitchens as buyers", () => {
  assert.equal(parseRegistration(form("ok-seller")).errors, null);
  assert.deepEqual(parseRegistration(form("bad", { sanitaryLicense: "", password: "short", latitude: "" })).errors, {
    sanitaryLicense: "required",
    password: "shortPassword",
    latitude: "invalidLocation",
  });
  assert.deepEqual(parseRegistration(form("bad", { type: "COMMUNITY_KITCHEN" })).errors, { type: "kitchenBuys" });
});

test("a new business cannot operate until approved, and its email is used once", async () => {
  const { data } = parseRegistration(form("newcomer"));
  const created = await register(data!);
  assert.ok(created);
  assert.equal(await register(data!), null);

  const saved = await db().business.findUniqueOrThrow({ where: { id: created.id } });
  assert.equal(saved.verified, false);
  assert.equal(saved.isDemo, false);
  assert.equal(saved.currency, "PEN");
  assert.equal(saved.timezone, "America/Lima");
  assert.ok(await verifyPassword("a-long-password", saved.passwordHash));
  assert.equal(canPublish(saved), false);

  assert.equal(await approve(saved.id), true);
  assert.equal(await approve(saved.id), false);
  assert.equal(canPublish(await db().business.findUniqueOrThrow({ where: { id: saved.id } })), true);
});

test("each party rates once, after the handover, and reputation follows", async () => {
  const seller = (await register(parseRegistration(form("rated")).data!))!;
  const buyer = (await register(parseRegistration(form("rater", { role: "BUYER", type: "DINER" })).data!))!;
  const now = new Date();
  const lot = await db().flashLot.create({
    data: {
      sellerId: seller.id,
      title: tag,
      category: "BAKERY",
      quantity: 1,
      unit: "KG",
      quantityKg: 1,
      currency: "PEN",
      referencePrice: 100,
      basePrice: 40,
      currentPrice: 40,
      photoPath: "none",
      itemState: "RAW",
      storage: "AMBIENT",
      storageTempC: 20,
      preparedAt: now,
      pickupStart: now,
      pickupEnd: new Date(now.getTime() + 3_600_000),
      expiresAt: new Date(now.getTime() + 7_200_000),
      status: "RESERVED",
    },
  });
  const reservation = await db().reservation.create({
    data: {
      lotId: lot.id,
      buyerId: buyer.id,
      method: "PICKUP",
      currency: "PEN",
      agreedPrice: 40,
      qrToken: tag,
      shortCode: "ABCDEF",
    },
  });
  const all = { weightAccuracy: 5, sanitaryState: 4, punctuality: 3 };

  assert.equal(await rateExchange(buyer.id, reservation.id, all), false);
  await db().reservation.update({ where: { id: reservation.id }, data: { status: "COMPLETED" } });
  assert.equal(await rateExchange(buyer.id, reservation.id, { ...all, weightAccuracy: 6 }), false);
  assert.equal(await rateExchange(buyer.id, reservation.id, { ...all, sanitaryState: null }), false);
  assert.equal(await rateExchange(buyer.id, reservation.id, all), true);
  assert.equal(await rateExchange(buyer.id, reservation.id, all), false);
  assert.equal(await rateExchange(seller.id, reservation.id, { ...all, punctuality: 2 }), true);

  const reputation = await reputationOf([seller.id, buyer.id]);
  assert.deepEqual(reputation.get(seller.id), { average: 4, count: 1 });
  assert.deepEqual(reputation.get(buyer.id), { average: 2, count: 1 });
});

test("a reception problem stays open until the administrator settles it, once", async () => {
  const reservation = await db().reservation.findFirstOrThrow({ where: { qrToken: tag } });
  assert.equal(await resolveDispute(reservation.id, "nada que resolver"), false);
  await db().receptionCheck.create({ data: { reservationId: reservation.id, weightOk: false, conditionOk: true, note: "Faltaba" } });
  assert.equal((await listDisputes()).some((each) => each.reservationId === reservation.id), true);

  assert.equal(await resolveDispute(reservation.id, "   "), false);
  assert.equal(await resolveDispute(reservation.id, "Se devolvió la diferencia"), true);
  assert.equal(await resolveDispute(reservation.id, "otra"), false);
  const saved = await db().receptionCheck.findUniqueOrThrow({ where: { reservationId: reservation.id } });
  assert.equal(saved.resolution, "Se devolvió la diferencia");
  assert.equal(await db().notification.count({ where: { type: "DISPUTE_RESOLVED", lotId: reservation.lotId } }), 2);
});
