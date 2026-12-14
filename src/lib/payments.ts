/**
 * The system never moves money: the buyer pays outside it and uploads the
 * proof, and the seller checks their own bank before confirming.
 */
import type { PaymentStatus } from "@/generated/prisma/client";
import { getDb } from "./db";
import { publishEvent } from "./live-feed";
import { notify } from "./notify";
import { deleteProof, saveProof } from "./uploads";

export const maxReasonLength = 200;

/** Nothing leaves the seller unpaid, unless there is nothing to pay. */
export function isPaid(status: PaymentStatus) {
  return status === "CONFIRMED" || status === "NOT_REQUIRED";
}

/** Whether the buyer has to send a proof now. A delivery waits for the seller's yes. */
export function awaitsProof(reservation: { status: string; paymentStatus: PaymentStatus }) {
  return reservation.status === "CONFIRMED" && ["PENDING", "REJECTED"].includes(reservation.paymentStatus);
}

async function announce(lotId: string, parties: string[]) {
  await publishEvent({ type: "RESERVATION_CHANGED", lotId, to: parties });
}

export type SubmitResult = { ok: true } | { ok: false; error: "invalidFile" | "notAllowed" };

export async function submitProof(buyerId: string, reservationId: string, file: File): Promise<SubmitResult> {
  const db = getDb();
  const waiting = {
    id: reservationId,
    buyerId,
    status: "CONFIRMED" as const,
    paymentStatus: { in: ["PENDING", "REJECTED"] satisfies PaymentStatus[] },
  };
  const found = await db.reservation.findFirst({ where: waiting, include: { lot: true, buyer: true } });
  if (!found) return { ok: false, error: "notAllowed" };

  const saved = await saveProof(file);
  if (!saved) return { ok: false, error: "invalidFile" };

  const stored = await db.$transaction(async (tx) => {
    const { count } = await tx.reservation.updateMany({ where: waiting, data: { paymentStatus: "IN_REVIEW" } });
    if (!count) return false;
    await tx.paymentProof.create({ data: { reservationId, filePath: saved.name, mimeType: saved.type } });
    return true;
  });
  if (!stored) {
    await deleteProof(saved.name);
    return { ok: false, error: "notAllowed" };
  }

  const { lot, buyer } = found;
  await announce(lot.id, [lot.sellerId, buyerId]);
  await notify(lot.sellerId, "PAYMENT_SENT", lot.id, { title: lot.title, name: buyer.name, reservationId });
  return { ok: true };
}

export type Review = { accept: true } | { accept: false; reason: string };

export async function reviewProof(sellerId: string, reservationId: string, review: Review, now = new Date()) {
  const db = getDb();
  const reason = review.accept ? null : review.reason.trim().slice(0, maxReasonLength);
  // A rejection without a reason leaves the buyer guessing.
  if (reason === "") return false;

  const inReview = {
    id: reservationId,
    status: "CONFIRMED" as const,
    paymentStatus: "IN_REVIEW" as const,
    lot: { sellerId },
  };
  const found = await db.reservation.findFirst({ where: inReview, include: { lot: { include: { seller: true } } } });
  if (!found) return false;

  const status = review.accept ? "CONFIRMED" : "REJECTED";
  const done = await db.$transaction(async (tx) => {
    const { count } = await tx.reservation.updateMany({ where: inReview, data: { paymentStatus: status } });
    if (!count) return false;
    await tx.paymentProof.updateMany({
      where: { reservationId, status: "IN_REVIEW" },
      data: { status, rejectionReason: reason, reviewedAt: now },
    });
    return true;
  });
  if (!done) return false;

  const { lot, buyerId } = found;
  await announce(lot.id, [sellerId, buyerId]);
  await notify(buyerId, review.accept ? "PAYMENT_CONFIRMED" : "PAYMENT_REJECTED", lot.id, {
    title: lot.title,
    name: lot.seller.name,
    reservationId,
  });
  return true;
}
