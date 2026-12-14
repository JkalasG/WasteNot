/**
 * A reception with a problem stays open until the administrator writes how it
 * was settled. No money moves here: it records the outcome for both parties.
 */
import { getDb } from "./db";
import { isUuid } from "./ids";
import { notify } from "./notify";

export const maxResolutionLength = 500;

const problem = { OR: [{ weightOk: false }, { conditionOk: false }] };

export function listDisputes() {
  return getDb().receptionCheck.findMany({
    where: problem,
    include: {
      reservation: {
        select: { lot: { select: { title: true, seller: { select: { name: true } } } }, buyer: { select: { name: true } } },
      },
    },
    // Open ones first.
    orderBy: [{ resolvedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    take: 50,
  });
}

export async function resolveDispute(reservationId: string, resolution: string, now = new Date()) {
  const text = resolution.trim().slice(0, maxResolutionLength);
  if (!isUuid(reservationId) || !text) return false;
  const db = getDb();
  const { count } = await db.receptionCheck.updateMany({
    where: { reservationId, resolvedAt: null, ...problem },
    data: { resolution: text, resolvedAt: now },
  });
  if (!count) return false;

  const reservation = await db.reservation.findUniqueOrThrow({
    where: { id: reservationId },
    select: { buyerId: true, lotId: true, lot: { select: { title: true, sellerId: true } } },
  });
  const about = { title: reservation.lot.title, name: "WasteNot", reservationId };
  for (const party of [reservation.buyerId, reservation.lot.sellerId]) {
    await notify(party, "DISPUTE_RESOLVED", reservation.lotId, about);
  }
  return true;
}
