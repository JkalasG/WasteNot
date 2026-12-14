/**
 * A lot turns into a donation when its seller says so, or on its own when the
 * seller allowed it and nobody bought. Only verified community kitchens can
 * reserve it. The same food safety limits as a sale apply.
 */
import { getDb } from "./db";
import { distanceKm } from "./distance";
import { publishEvent } from "./live-feed";
import { notify } from "./notify";

/** Unsold lots that allow it are offered for free for the last part of the window. */
export const donationFromPercent = 80;
/** Community kitchens this close are told about a new donation. */
export const donationRadiusKm = 5;

export function donationMoment(publishedAt: Date, pickupEnd: Date) {
  return new Date(publishedAt.getTime() + ((pickupEnd.getTime() - publishedAt.getTime()) * donationFromPercent) / 100);
}

async function turnIntoDonation(lotId: string, sellerId: string, automatic: boolean, now: Date) {
  const db = getDb();
  const done = await db.$transaction(async (tx) => {
    // Never expired food, never a lot someone is already buying.
    const offered = {
      id: lotId,
      sellerId,
      status: "AVAILABLE" as const,
      donatedAt: null,
      pickupEnd: { gt: now },
      expiresAt: { gt: now },
    };
    const lot = await tx.flashLot.findFirst({ where: offered });
    if (!lot) return false;
    const { count } = await tx.flashLot.updateMany({
      where: offered,
      data: { donatedAt: now, currentPrice: 0, priceMode: "MANUAL", minPrice: null },
    });
    if (!count) return false;
    await tx.priceChange.create({
      data: { lotId, oldPrice: lot.currentPrice, newPrice: 0, source: automatic ? "AUTO" : "MANUAL" },
    });
    await tx.scheduledPrice.updateMany({
      where: { lotId, status: { in: ["PENDING", "ACTIVE"] } },
      data: { status: "CANCELLED" },
    });
    return true;
  });
  if (!done) return false;

  const lot = await db.flashLot.findUniqueOrThrow({ where: { id: lotId }, include: { seller: true } });
  await publishEvent({ type: "PRICE_UPDATED", lotId });

  const kitchens = await db.business.findMany({
    where: { role: "BUYER", type: "COMMUNITY_KITCHEN", verified: true },
    select: { id: true, latitude: true, longitude: true },
  });
  for (const kitchen of kitchens) {
    if (distanceKm(kitchen, lot.seller) > donationRadiusKm) continue;
    await notify(kitchen.id, "DONATION_AVAILABLE", lotId, { title: lot.title, name: lot.seller.name });
  }
  // The seller did not press anything: tell them what happened.
  if (automatic) await notify(sellerId, "DONATION_MADE", lotId, { title: lot.title, name: lot.seller.name });
  return true;
}

export function donate(sellerId: string, lotId: string, now = new Date()) {
  return turnIntoDonation(lotId, sellerId, false, now);
}

export async function donateUnsold(now: Date) {
  const lots = await getDb().flashLot.findMany({
    where: { status: "AVAILABLE", donationAllowed: true, donatedAt: null, pickupEnd: { gt: now }, expiresAt: { gt: now } },
    select: { id: true, sellerId: true, publishedAt: true, pickupEnd: true },
  });
  for (const lot of lots) {
    if (now >= donationMoment(lot.publishedAt, lot.pickupEnd)) await turnIntoDonation(lot.id, lot.sellerId, true, now);
  }
}
