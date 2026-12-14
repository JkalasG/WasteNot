/** `type` and `params` are translated when read, in the reader's language. */
import { getDb } from "./db";
import { publishEvent } from "./live-feed";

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
  | "DONATION_MADE";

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

export async function notify(to: string, type: NotificationType, lotId: string, params: NotificationParams) {
  await getDb().notification.create({ data: { businessId: to, type, lotId, params } });
  await publishEvent({ type: "NOTIFICATION", lotId, to: [to] });
}
