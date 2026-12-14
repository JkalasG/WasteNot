/**
 * "No sales yet": at chosen moments of the publication → pickup end window, an
 * unreserved lot gets its seller an alert with a lower price to apply in one tap.
 */
import { Prisma } from "@/generated/prisma/client";
import type { LotCategory } from "@/generated/prisma/enums";
import { getDb } from "./db";
import { donate } from "./donations";
import { publishEvent } from "./live-feed";
import { activePromo, lotPrice } from "./lot-pricing";
import type { NoSaleParams } from "./notify";
import { salesHistory } from "./price-history";
import { recommendPrice, roundMoney, type SalesHistory } from "./pricing";
import { pushNotification } from "./push";

/** The latest moment already reached: if the worker was off, only one alert goes out. */
export function dueAlert(percents: number[], publishedAt: Date, pickupEnd: Date, now: Date) {
  const elapsed = ((now.getTime() - publishedAt.getTime()) / (pickupEnd.getTime() - publishedAt.getTime())) * 100;
  const due = percents.filter((percent) => elapsed >= percent);
  return due.length ? Math.max(...due) : null;
}

/** Always lower than today's price, or nothing. */
export function lowerPrice(input: {
  current: number;
  referencePrice: number;
  category: LotCategory;
  currency: string;
  pickupEnd: Date;
  now: Date;
  history?: SalesHistory;
}) {
  const { current, currency } = input;
  const price = Math.min(recommendPrice(input).price, roundMoney(current * 0.85, currency));
  return price > 0 && price < current ? price : null;
}

export async function sendNoSaleAlerts(now: Date) {
  const db = getDb();
  const lots = await db.flashLot.findMany({
    where: { status: "AVAILABLE", donatedAt: null, pickupEnd: { gt: now }, seller: { noSaleAlertsEnabled: true } },
    include: { seller: { select: { noSaleAlertPercents: true } }, ...activePromo(now) },
  });
  const histories = new Map<string, SalesHistory>();

  for (const lot of lots) {
    const percent = dueAlert(lot.seller.noSaleAlertPercents, lot.publishedAt, lot.pickupEnd, now);
    if (percent === null) continue;

    // One per lot and moment; a later moment already sent covers this one.
    const sent = await db.notification.findMany({
      where: { lotId: lot.id, type: "NO_SALE" },
      select: { params: true },
    });
    if (sent.some((alert) => (alert.params as NoSaleParams).percent >= percent)) continue;

    if (!histories.has(lot.currency)) histories.set(lot.currency, await salesHistory(lot.currency));
    const current = lotPrice(lot, now);
    const params: NoSaleParams = {
      title: lot.title,
      percent,
      waitingMs: now.getTime() - lot.publishedAt.getTime(),
      currency: lot.currency,
      price: lowerPrice({
        current,
        referencePrice: lot.referencePrice.toNumber(),
        category: lot.category,
        currency: lot.currency,
        pickupEnd: lot.pickupEnd,
        now,
        history: histories.get(lot.currency),
      }),
    };

    try {
      await db.notification.create({
        data: { businessId: lot.sellerId, type: "NO_SALE", lotId: lot.id, params, dedupeKey: `nosale:${lot.id}:${percent}` },
      });
    } catch (error) {
      // Already sent by another run.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
      throw error;
    }
    await publishEvent({ type: "NOTIFICATION", lotId: lot.id, to: [lot.sellerId] });
    await pushNotification(lot.sellerId, { type: "NO_SALE", params, lotId: lot.id });
  }
}

async function findOpenAlert(sellerId: string, notificationId: string) {
  const alert = await getDb().notification.findFirst({
    where: { id: notificationId, businessId: sellerId, type: "NO_SALE" },
  });
  const params = alert?.params as NoSaleParams | undefined;
  return alert && params && !params.handled ? { alert, params } : null;
}

async function markHandled(id: string, params: NoSaleParams, handled: NonNullable<NoSaleParams["handled"]>, now: Date) {
  await getDb().notification.update({ where: { id }, data: { params: { ...params, handled }, readAt: now } });
}

export async function dismissAlert(sellerId: string, notificationId: string, now = new Date()) {
  const found = await findOpenAlert(sellerId, notificationId);
  if (!found) return false;
  await markHandled(found.alert.id, found.params, "ignored", now);
  return true;
}

/** Gives the lot away instead. */
export async function donateFromAlert(sellerId: string, notificationId: string, now = new Date()) {
  const found = await findOpenAlert(sellerId, notificationId);
  if (!found?.alert.lotId) return false;
  const done = await donate(sellerId, found.alert.lotId, now);
  await markHandled(found.alert.id, found.params, done ? "donated" : "outdated", now);
  return done;
}

/** Applies the suggested price. It never raises it: the lot may have moved on. */
export async function applySuggestion(sellerId: string, notificationId: string, now = new Date()) {
  const db = getDb();
  const found = await findOpenAlert(sellerId, notificationId);
  if (!found || found.params.price === null || !found.alert.lotId) return false;

  const { alert, params } = found;
  const price = found.params.price;
  const lotId = found.alert.lotId;
  const lot = await db.flashLot.findFirst({
    where: { id: lotId, sellerId, status: "AVAILABLE", donatedAt: null, pickupEnd: { gt: now } },
    include: activePromo(now),
  });
  if (!lot || price >= lotPrice(lot, now)) {
    await markHandled(alert.id, params, "outdated", now);
    return false;
  }

  const fixed = { ...lot, priceMode: "MANUAL" as const, basePrice: new Prisma.Decimal(price), minPrice: null };
  const charged = lotPrice(fixed, now);
  const applied = await db.$transaction(async (tx) => {
    const { count } = await tx.flashLot.updateMany({
      where: { id: lotId, status: "AVAILABLE", donatedAt: null },
      data: { priceMode: "MANUAL", basePrice: price, minPrice: null, currentPrice: charged },
    });
    if (count) {
      await tx.priceChange.create({
        data: { lotId, oldPrice: lot.currentPrice, newPrice: charged, source: "SUGGESTION" },
      });
    }
    return count > 0;
  });
  if (!applied) return false;

  await markHandled(alert.id, params, "applied", now);
  await publishEvent({ type: "PRICE_UPDATED", lotId });
  return true;
}
