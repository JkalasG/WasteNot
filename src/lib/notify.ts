/** `type` and `params` are translated when read, in the reader's language. */
import { getDb } from "./db";
import { publishEvent } from "./live-feed";
import type { MatchReason } from "./matching";
import { pushNotification } from "./push";

export type NotificationType =
  | "RESERVATION_NEW"
  | "DELIVERY_REQUEST"
  | "RESERVATION_CONFIRMED"
  | "DELIVERY_ACCEPTED"
  | "DELIVERY_REJECTED"
  | "RESERVATION_CANCELLED"
  | "NO_SHOW"
  | "PAYMENT_SENT"
  | "PAYMENT_CONFIRMED"
  | "PAYMENT_REJECTED"
  | "DELIVERY_ON_WAY"
  | "HANDOVER_DONE"
  | "RECEPTION_OK"
  | "RECEPTION_ISSUE"
  | "DONATION_AVAILABLE"
  | "DONATION_MADE"
  | "LOT_MATCH"
  | "FAVORITE_LOT"
  | "PRICE_DROP"
  | "DISPUTE_RESOLVED";

/** Alerts about a lot, such as a donation, have no reservation yet. */
export type NotificationParams = { title: string; name: string; reservationId?: string };

/** "No sales yet". Numbers stay raw: they are written in the reader's language. */
export type NoSaleParams = {
  title: string;
  percent: number;
  waitingMs: number;
  currency: string;
  price: number | null;
  handled?: "applied" | "ignored" | "outdated" | "donated";
};

/** A lot offered to a buyer, with why it was chosen for them. */
export type MatchParams = {
  title: string;
  name: string;
  distanceKm: number;
  reasons: MatchReason[];
  price: number;
  currency: string;
};

/** Sends once per key, however often it is asked. */
export async function notifyOnce(to: string, type: NotificationType, lotId: string, params: MatchParams, dedupeKey: string) {
  const { count } = await getDb().notification.createMany({
    data: [{ businessId: to, type, lotId, params, dedupeKey }],
    skipDuplicates: true,
  });
  if (!count) return;
  await publishEvent({ type: "NOTIFICATION", lotId, to: [to] });
  await pushNotification(to, { type, params, lotId });
}

export async function notify(to: string, type: NotificationType, lotId: string, params: NotificationParams) {
  await getDb().notification.create({ data: { businessId: to, type, lotId, params } });
  await publishEvent({ type: "NOTIFICATION", lotId, to: [to] });
  await pushNotification(to, { type, params, lotId });
}
