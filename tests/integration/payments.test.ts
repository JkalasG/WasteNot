/**
 * Needs PostgreSQL and Redis running (`docker compose up -d db redis`).
 * Creates its own businesses and removes them, and its files, afterwards.
 */
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { getDb } from "../../src/lib/db";
import { reviewProof, submitProof } from "../../src/lib/payments";
import { getRedis } from "../../src/lib/redis";
import { confirmReservation, startReservation } from "../../src/lib/reservations";

const db = () => getDb();
const tag = `pay-${Date.now()}`;
const hour = 3_600_000;

let folder = "";
let seller: Awaited<ReturnType<typeof business>>;
let buyer: Awaited<ReturnType<typeof business>>;
let stranger: Awaited<ReturnType<typeof business>>;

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

async function reserve(price: number) {
  const now = Date.now();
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
      basePrice: price,
      currentPrice: price,
      photoPath: "none",
      itemState: "RAW",
      storage: "AMBIENT",
      storageTempC: 20,
      preparedAt: new Date(now),
      pickupStart: new Date(now - hour),
      pickupEnd: new Date(now + hour),
      expiresAt: new Date(now + 2 * hour),
    },
  });
  await startReservation(buyer, lot.id, price);
  const result = await confirmReservation(buyer, lot.id, { method: "PICKUP", pickupAt: new Date() });
  assert.ok(result.ok);
  return result.reservationId;
}

const pdf = () => new File(["%PDF-1.4 test"], "proof.pdf");
const paymentStatus = async (id: string) => (await db().reservation.findUniqueOrThrow({ where: { id } })).paymentStatus;
const files = () => readdir(path.join(folder, "proofs"));

before(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "wastenot-"));
  process.env.UPLOADS_DIR = folder;
  [seller, buyer, stranger] = [
    await business("seller", "SELLER"),
    await business("buyer", "BUYER"),
    await business("stranger", "BUYER"),
  ];
});

after(async () => {
  const lots = { lot: { sellerId: seller.id } };
  await db().reservation.deleteMany({ where: lots });
  await db().flashLot.deleteMany({ where: { sellerId: seller.id } });
  await db().business.deleteMany({ where: { email: { endsWith: `-${tag}@test.invalid` } } });
  await db().$disconnect();
  await getRedis().quit();
  await rm(folder, { recursive: true, force: true });
});

test("proof, rejection with a reason, new proof, confirmation", async () => {
  const id = await reserve(40);
  assert.equal(await paymentStatus(id), "PENDING");

  assert.deepEqual(await submitProof(stranger.id, id, pdf()), { ok: false, error: "notAllowed" });
  assert.deepEqual(await submitProof(buyer.id, id, new File(["<svg/>"], "a.pdf")), { ok: false, error: "invalidFile" });
  assert.deepEqual(await submitProof(buyer.id, id, pdf()), { ok: true });
  assert.equal(await paymentStatus(id), "IN_REVIEW");
  // While the seller looks at it, it cannot be swapped.
  assert.deepEqual(await submitProof(buyer.id, id, pdf()), { ok: false, error: "notAllowed" });

  assert.equal(await reviewProof(buyer.id, id, { accept: true }), false);
  assert.equal(await reviewProof(seller.id, id, { accept: false, reason: "  " }), false);
  assert.equal(await reviewProof(seller.id, id, { accept: false, reason: "Otro monto" }), true);
  assert.equal(await paymentStatus(id), "REJECTED");

  assert.deepEqual(await submitProof(buyer.id, id, pdf()), { ok: true });
  assert.equal(await reviewProof(seller.id, id, { accept: true }), true);
  assert.equal(await paymentStatus(id), "CONFIRMED");
  assert.deepEqual(await submitProof(buyer.id, id, pdf()), { ok: false, error: "notAllowed" });

  const proofs = await db().paymentProof.findMany({ where: { reservationId: id }, orderBy: { uploadedAt: "asc" } });
  assert.deepEqual(
    proofs.map((proof) => [proof.status, proof.rejectionReason]),
    [["REJECTED", "Otro monto"], ["CONFIRMED", null]],
  );
});

test("two uploads at once keep a single proof and file", async () => {
  const id = await reserve(40);
  const before = (await files()).length;
  const results = await Promise.all([submitProof(buyer.id, id, pdf()), submitProof(buyer.id, id, pdf())]);
  assert.equal(results.filter((result) => result.ok).length, 1);
  assert.equal(await db().paymentProof.count({ where: { reservationId: id } }), 1);
  assert.equal((await files()).length, before + 1);
});
