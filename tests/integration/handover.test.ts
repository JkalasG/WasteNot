/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Creates its own businesses and removes them, and its files, afterwards.
 */
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { impactSummary, rescueIndicators } from "../../src/lib/dashboard";
import { getDb } from "../../src/lib/db";
import { startDelivery, submitReception, verifyHandover } from "../../src/lib/handover";
import { listExchanges } from "../../src/lib/impact-export";
import { reviewProof, submitProof } from "../../src/lib/payments";
import type { ReceiptSnapshot } from "../../src/lib/receipt";
import { findReceipt } from "../../src/lib/receipts";
import { getRedis } from "../../src/lib/redis";
import { cancelReservation, confirmReservation, startReservation } from "../../src/lib/reservations";

const db = () => getDb();
const tag = `ho-${Date.now()}`;
const hour = 3_600_000;

let folder = "";
let seller: Awaited<ReturnType<typeof business>>;
let otherSeller: Awaited<ReturnType<typeof business>>;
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
      offersDelivery: role === "SELLER",
      deliveryRadiusKm: 5,
      deliveryFee: 10,
      latitude: -16.5,
      longitude: -68.13,
    },
  });
}

async function reserve(method: "PICKUP" | "DELIVERY") {
  const now = Date.now();
  const lot = await db().flashLot.create({
    data: {
      sellerId: seller.id,
      title: tag,
      category: "DAIRY",
      quantity: 2,
      unit: "KG",
      quantityKg: 2,
      currency: "BOB",
      referencePrice: 100,
      basePrice: 40,
      currentPrice: 40,
      photoPath: "none",
      itemState: "RAW",
      storage: "REFRIGERATED",
      storageTempC: 4,
      offersDelivery: true,
      preparedAt: new Date(now),
      pickupStart: new Date(now - hour),
      pickupEnd: new Date(now + hour),
      expiresAt: new Date(now + 2 * hour),
    },
  });
  await startReservation(buyer, lot.id, 40);
  const result = await confirmReservation(
    buyer,
    lot.id,
    method === "PICKUP" ? { method, pickupAt: new Date() } : { method },
  );
  assert.ok(result.ok);
  return db().reservation.findUniqueOrThrow({ where: { id: result.reservationId } });
}

async function pay(id: string) {
  await submitProof(buyer.id, id, new File(["%PDF-1.4 test"], "proof.pdf"));
  assert.equal(await reviewProof(seller.id, id, { accept: true }), true);
}

const reservationOf = (id: string) => db().reservation.findUniqueOrThrow({ where: { id }, include: { lot: true } });

before(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "wastenot-"));
  process.env.UPLOADS_DIR = folder;
  seller = await business("seller", "SELLER");
  otherSeller = await business("other", "SELLER");
  buyer = await business("buyer", "BUYER");
});

after(async () => {
  const mine = { reservation: { lot: { sellerId: seller.id } } };
  await db().receipt.deleteMany({ where: mine });
  await db().impactLog.deleteMany({ where: mine });
  await db().reservation.deleteMany({ where: { lot: { sellerId: seller.id } } });
  await db().flashLot.deleteMany({ where: { sellerId: seller.id } });
  await db().business.deleteMany({ where: { email: { endsWith: `-${tag}@test.invalid` } } });
  await db().$disconnect();
  await getRedis().quit();
  await rm(folder, { recursive: true, force: true });
});

test("only the owner, with the payment confirmed and a safe temperature, and only once", async () => {
  const reservation = await reserve("PICKUP");
  const voucher = { token: reservation.qrToken };
  const code = (value: string) => ({ reservationId: reservation.id, code: value });

  assert.deepEqual(await verifyHandover(seller.id, voucher, 4), { ok: false, error: "notPaid" });
  await pay(reservation.id);

  assert.deepEqual(await verifyHandover(otherSeller.id, voucher, 4), { ok: false, error: "notFound" });
  assert.deepEqual(await verifyHandover(seller.id, code("000000"), 4), { ok: false, error: "wrongCode" });
  assert.deepEqual(await verifyHandover(seller.id, voucher, null), { ok: false, error: "temperatureRequired" });
  assert.deepEqual(await verifyHandover(seller.id, voucher, 12), { ok: false, error: "unsafeTemperature" });

  const results = await Promise.all(
    Array.from({ length: 5 }, () => verifyHandover(seller.id, code(reservation.shortCode.toLowerCase()), 4)),
  );
  assert.equal(results.filter((result) => result.ok).length, 1);

  const done = await reservationOf(reservation.id);
  assert.equal(done.status, "COMPLETED");
  assert.equal(done.lot.status, "COMPLETED");
  assert.equal(done.handoverTempC?.toNumber(), 4);

  const impact = await db().impactLog.findMany({ where: { reservationId: reservation.id } });
  assert.equal(impact.length, 1);
  assert.equal(impact[0]!.foodSavedKg.toNumber(), 2);
  assert.equal(impact[0]!.co2AvoidedKg.toNumber(), 6.3);
  assert.equal(impact[0]!.sellerRecovered.toNumber(), 40);
  assert.equal(impact[0]!.buyerSaved.toNumber(), 60);

  // The note is a copy: renaming the lot afterwards does not touch it.
  await db().flashLot.update({ where: { id: done.lotId }, data: { title: "renamed" } });
  const receipt = await db().receipt.findUniqueOrThrow({ where: { reservationId: reservation.id } });
  const snapshot = receipt.snapshot as ReceiptSnapshot;
  assert.equal(snapshot.lot.title, tag);
  assert.equal(snapshot.price, 40);
  assert.equal(snapshot.handoverTempC, 4);
  assert.equal(JSON.stringify(snapshot).includes("passwordHash"), false);
  assert.equal(await findReceipt(receipt.id, otherSeller.id), null);
  assert.equal((await findReceipt(receipt.id, buyer.id))?.number, receipt.number);
});

test("a delivery leaves only once paid, and only the seller can cancel it on the way", async () => {
  const reservation = await reserve("DELIVERY");
  // The seller accepts.
  await db().reservation.update({ where: { id: reservation.id }, data: { status: "CONFIRMED" } });

  assert.equal(await startDelivery(seller.id, reservation.id), false);
  await pay(reservation.id);
  assert.deepEqual(await verifyHandover(seller.id, { token: reservation.qrToken }, 4), { ok: false, error: "notOnWay" });
  assert.equal(await startDelivery(otherSeller.id, reservation.id), false);
  assert.equal(await startDelivery(seller.id, reservation.id), true);

  assert.equal(await cancelReservation(buyer.id, reservation.id), false);
  assert.equal(await cancelReservation(seller.id, reservation.id), true);
  assert.equal((await reservationOf(reservation.id)).status, "CANCELLED");
});

test("the reception check is sent once, after the handover, and a problem needs a description", async () => {
  const reservation = await reserve("PICKUP");
  const fine = { weightOk: true, conditionOk: true, note: "", photo: null };
  assert.deepEqual(await submitReception(buyer.id, reservation.id, fine), { ok: false, error: "notAllowed" });

  await pay(reservation.id);
  assert.ok((await verifyHandover(seller.id, { token: reservation.qrToken }, 3)).ok);

  const bad = { weightOk: false, conditionOk: true, note: " ", photo: null };
  assert.deepEqual(await submitReception(buyer.id, reservation.id, bad), { ok: false, error: "noteRequired" });
  assert.deepEqual(await submitReception(seller.id, reservation.id, fine), { ok: false, error: "notAllowed" });
  assert.deepEqual(await submitReception(buyer.id, reservation.id, { ...bad, note: "Faltaban 200 g" }), { ok: true });
  assert.deepEqual(await submitReception(buyer.id, reservation.id, fine), { ok: false, error: "notAllowed" });
});

test("the dashboard totals match the handovers, per side", async () => {
  // Two handovers so far; the cancelled delivery does not count.
  const sales = await impactSummary({ sellerId: seller.id });
  assert.equal(sales.soldKg, 4);
  assert.equal(sales.donatedKg, 0);
  assert.equal(sales.exchanges, 2);
  assert.deepEqual(sales.money, [{ currency: "BOB", sellerRecovered: 80, buyerSaved: 120 }]);
  assert.deepEqual(await impactSummary({ buyerId: buyer.id }), sales);
  assert.equal((await impactSummary({ sellerId: otherSeller.id })).exchanges, 0);

  const range = { from: new Date(Date.now() - hour), to: new Date(Date.now() + hour) };
  assert.equal((await listExchanges({ sellerId: seller.id }, range)).length, 2);
  assert.equal((await listExchanges({ buyerId: otherSeller.id }, range)).length, 0);

  const indicators = await rescueIndicators({ sellerId: seller.id });
  assert.equal(indicators.rescueRate, 1);
  assert.ok(indicators.msToReservation !== null && indicators.msToReservation >= 0);
});
