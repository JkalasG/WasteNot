/**
 * The handover: the seller validates the buyer's voucher (QR or short code),
 * once, and only for a paid reservation of their own lot.
 */
import { randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import type { StorageType } from "@/generated/prisma/enums";
import { getDb } from "./db";
import { impactOf } from "./impact";
import { publishEvent } from "./live-feed";
import { temperatureRanges } from "./lot-rules";
import { notify } from "./notify";
import { isPaid } from "./payments";
import { allowAttempt } from "./rate-limit";
import { buildSnapshot } from "./receipt";
import { deleteProof, saveReceptionPhoto } from "./uploads";

export const maxNoteLength = 500;

/** Cold food is measured again when it changes hands. */
export function needsTemperature(storage: StorageType) {
  return storage !== "AMBIENT";
}

async function announce(lotId: string, parties: string[]) {
  await publishEvent({ type: "RESERVATION_CHANGED", lotId, to: parties });
}

export async function startDelivery(sellerId: string, reservationId: string) {
  const db = getDb();
  const ready = {
    id: reservationId,
    method: "DELIVERY" as const,
    status: "CONFIRMED" as const,
    paymentStatus: { in: ["CONFIRMED" as const, "NOT_REQUIRED" as const] },
    lot: { sellerId },
  };
  const found = await db.reservation.findFirst({ where: ready, include: { lot: { include: { seller: true } } } });
  if (!found) return false;
  const { count } = await db.reservation.updateMany({ where: ready, data: { status: "IN_TRANSIT" } });
  if (!count) return false;

  const { lot, buyerId } = found;
  await announce(lot.id, [sellerId, buyerId]);
  await notify(buyerId, "DELIVERY_ON_WAY", lot.id, { title: lot.title, name: lot.seller.name, reservationId });
  return true;
}

/** What the seller read: the QR, or the code the buyer says aloud. */
export type HandoverTarget = { token: string } | { reservationId: string; code: string };

export type HandoverError =
  | "notFound"
  | "wrongCode"
  | "alreadyDone"
  | "closed"
  | "notPaid"
  | "notOnWay"
  | "temperatureRequired"
  | "unsafeTemperature";

export type HandoverResult = { ok: true; reservationId: string } | { ok: false; error: HandoverError };

export async function verifyHandover(
  sellerId: string,
  target: HandoverTarget,
  temperatureC: number | null,
  now = new Date(),
): Promise<HandoverResult> {
  const db = getDb();
  const found = await db.reservation.findFirst({
    where: {
      ...("token" in target ? { qrToken: target.token } : { id: target.reservationId }),
      lot: { sellerId },
    },
    include: { lot: { include: { seller: true } }, buyer: true },
  });
  const fail = (error: HandoverError) => ({ ok: false, error }) as const;
  if (!found) return fail("notFound");
  if ("code" in target) {
    // The code is short: guessing it must not be possible by trying.
    if (!(await allowAttempt(`handover:${found.id}`, 10, 600))) return fail("wrongCode");
    if (target.code.trim().toUpperCase() !== found.shortCode) return fail("wrongCode");
  }

  const { lot, buyer, status, method, paymentStatus } = found;
  if (status === "COMPLETED") return fail("alreadyDone");
  if (status !== "CONFIRMED" && status !== "IN_TRANSIT") return fail("closed");
  if (!isPaid(paymentStatus)) return fail("notPaid");
  if (method === "DELIVERY" && status !== "IN_TRANSIT") return fail("notOnWay");

  let temperature: number | null = null;
  if (needsTemperature(lot.storage)) {
    if (temperatureC === null || !Number.isFinite(temperatureC)) return fail("temperatureRequired");
    const { min, max } = temperatureRanges[lot.storage];
    if (temperatureC < min || temperatureC > max) return fail("unsafeTemperature");
    temperature = temperatureC;
  }

  // The handover, its impact and its purchase note are recorded together or not at all.
  const done = await db.$transaction(async (tx) => {
    const { count } = await tx.reservation.updateMany({
      where: { id: found.id, status, paymentStatus },
      data: { status: "COMPLETED", pickedUpAt: now, handoverTempC: temperature },
    });
    if (!count) return false;
    await tx.flashLot.update({ where: { id: lot.id }, data: { status: "COMPLETED" } });
    await tx.impactLog.create({
      data: {
        reservationId: found.id,
        currency: found.currency,
        donated: found.isDonation,
        ...impactOf({
          category: lot.category,
          quantityKg: lot.quantityKg.toNumber(),
          referencePrice: lot.referencePrice.toNumber(),
          agreedPrice: found.agreedPrice.toNumber(),
        }),
      },
    });
    await tx.receipt.create({
      data: {
        reservationId: found.id,
        verificationToken: randomBytes(18).toString("base64url"),
        snapshot: buildSnapshot(found, now, temperature),
      },
    });
    return true;
  });
  if (!done) return fail("alreadyDone");

  await announce(lot.id, [sellerId, buyer.id]);
  await publishEvent({ type: "IMPACT_UPDATED", lotId: lot.id });
  await notify(buyer.id, "HANDOVER_DONE", lot.id, { title: lot.title, name: lot.seller.name, reservationId: found.id });
  return { ok: true, reservationId: found.id };
}

export type Reception = { weightOk: boolean; conditionOk: boolean; note: string; photo: File | null };

export type ReceptionResult = { ok: true } | { ok: false; error: "notAllowed" | "noteRequired" | "invalidFile" };

/** The buyer says once whether what arrived matches what was offered. */
export async function submitReception(buyerId: string, reservationId: string, reception: Reception): Promise<ReceptionResult> {
  const db = getDb();
  const found = await db.reservation.findFirst({
    where: { id: reservationId, buyerId, status: "COMPLETED", receptionCheck: null },
    include: { lot: true, buyer: true },
  });
  if (!found) return { ok: false, error: "notAllowed" };

  const { weightOk, conditionOk } = reception;
  const problem = !weightOk || !conditionOk;
  const note = reception.note.trim().slice(0, maxNoteLength);
  if (problem && !note) return { ok: false, error: "noteRequired" };

  let photoPath: string | null = null;
  if (problem && reception.photo) {
    photoPath = (await saveReceptionPhoto(reception.photo))?.name ?? null;
    if (!photoPath) return { ok: false, error: "invalidFile" };
  }

  try {
    await db.receptionCheck.create({ data: { reservationId, weightOk, conditionOk, note: note || null, photoPath } });
  } catch (error) {
    if (photoPath) await deleteProof(photoPath);
    // Sent twice at once: the first one counts.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, error: "notAllowed" };
    }
    throw error;
  }

  const { lot, buyer } = found;
  await announce(lot.id, [lot.sellerId, buyerId]);
  await notify(lot.sellerId, problem ? "RECEPTION_ISSUE" : "RECEPTION_OK", lot.id, {
    title: lot.title,
    name: buyer.name,
    reservationId,
  });
  return { ok: true };
}
