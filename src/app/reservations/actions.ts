"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness, requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isUuid } from "@/lib/ids";
import { reviewProof, submitProof } from "@/lib/payments";
import {
  cancelReservation,
  confirmReservation,
  markNoShow,
  releaseLock,
  respondToDelivery,
  startReservation,
  type StartResult,
} from "@/lib/reservations";
import { fromZonedInput } from "@/lib/time";

export async function reserveLot(lotId: string, expectedPrice: number): Promise<StartResult> {
  const buyer = await requireRole("BUYER");
  if (!isUuid(lotId)) return { ok: false, error: "unavailable" };

  const result = await startReservation(buyer, lotId, Number(expectedPrice));
  if (result.ok) redirect(`/buyer/lots/${lotId}/reserve`);
  return result;
}

export async function abandonReservation(lotId: string) {
  const buyer = await requireRole("BUYER");
  if (isUuid(lotId)) await releaseLock(buyer.id, lotId);
  redirect("/buyer");
}

export type ConfirmState = { error?: "lockExpired" | "noDelivery" | "invalidPickupTime" };

export async function confirmLot(lotId: string, _: ConfirmState, formData: FormData): Promise<ConfirmState> {
  const buyer = await requireRole("BUYER");
  if (!isUuid(lotId)) return { error: "lockExpired" };

  // The pickup time is typed in the time zone where the food is.
  const lot = await getDb().flashLot.findUnique({ where: { id: lotId }, select: { seller: { select: { timezone: true } } } });
  if (!lot) return { error: "lockExpired" };

  const result = await confirmReservation(
    buyer,
    lotId,
    formData.get("method") === "DELIVERY"
      ? { method: "DELIVERY" }
      : { method: "PICKUP", pickupAt: fromZonedInput(String(formData.get("pickupAt") ?? ""), lot.seller.timezone) },
  );
  if (!result.ok) return { error: result.error };
  redirect(`/reservations/${result.reservationId}`);
}

export async function answerDelivery(reservationId: string, accept: boolean) {
  const seller = await requireRole("SELLER");
  if (isUuid(reservationId)) await respondToDelivery(seller.id, reservationId, accept === true);
  revalidatePath("/reservations", "layout");
}

export async function cancel(reservationId: string) {
  const business = await requireBusiness();
  if (isUuid(reservationId)) await cancelReservation(business.id, reservationId);
  revalidatePath("/reservations", "layout");
}

export async function reportNoShow(reservationId: string) {
  const seller = await requireRole("SELLER");
  if (isUuid(reservationId)) await markNoShow(seller.id, reservationId);
  revalidatePath("/reservations", "layout");
}

export type ProofState = { error?: "invalidFile" | "notAllowed" };

export async function sendProof(reservationId: string, _: ProofState, formData: FormData): Promise<ProofState> {
  const buyer = await requireRole("BUYER");
  const file = formData.get("proof");
  if (!isUuid(reservationId) || !(file instanceof File)) return { error: "invalidFile" };

  const result = await submitProof(buyer.id, reservationId, file);
  revalidatePath("/reservations", "layout");
  return result.ok ? {} : { error: result.error };
}

export async function reviewPayment(reservationId: string, accept: boolean, reason: string) {
  const seller = await requireRole("SELLER");
  if (isUuid(reservationId)) {
    await reviewProof(seller.id, reservationId, accept === true ? { accept: true } : { accept: false, reason: String(reason) });
  }
  revalidatePath("/reservations", "layout");
}
