/**
 * Alerts to buyers about new lots and price drops. Run by the worker: whatever
 * changed a price (the seller, a schedule, a promotion) is picked up the same way.
 * Followers of the seller always hear; others only if the lot matches them.
 */
import type { LotCategory } from "@/generated/prisma/enums";
import { getDb } from "./db";
import { distanceKm } from "./distance";
import { matchScore, matchThreshold, typeAffinity } from "./matching";
import { notifyOnce, type MatchParams } from "./notify";

const freshMs = 3_600_000;
const recentChangeMs = 10 * 60_000;
/** Smaller drops are not news. */
export const minimumDrop = 0.1;

type Lot = {
  id: string;
  title: string;
  category: LotCategory;
  currency: string;
  pickupEnd: Date;
  urgencyBoost: number;
  sellerId: string;
  seller: { name: string; latitude: number; longitude: number };
};

async function loadBuyers() {
  const db = getDb();
  const [buyers, purchases] = await Promise.all([
    db.business.findMany({
      where: { role: "BUYER", verified: true },
      select: {
        id: true,
        type: true,
        latitude: true,
        longitude: true,
        alertRadiusKm: true,
        favorites: { select: { sellerId: true } },
      },
    }),
    db.reservation.findMany({
      where: { status: { notIn: ["CANCELLED", "REJECTED", "NO_SHOW"] } },
      select: { buyerId: true, lot: { select: { category: true, sellerId: true } } },
    }),
  ]);
  const history = new Map<string, { category: LotCategory; sellerId: string }[]>();
  for (const { buyerId, lot } of purchases) {
    history.set(buyerId, [...(history.get(buyerId) ?? []), lot]);
  }
  return buyers.map((buyer) => ({ ...buyer, history: history.get(buyer.id) ?? [] }));
}

async function tell(
  lot: Lot,
  price: number,
  buyers: Awaited<ReturnType<typeof loadBuyers>>,
  drop: boolean,
  dedupe: string,
  now: Date,
) {
  for (const buyer of buyers) {
    const distance = distanceKm(buyer, lot.seller);
    const follows = buyer.favorites.some((favorite) => favorite.sellerId === lot.sellerId);
    const match = matchScore({
      distanceKm: distance,
      purchases: buyer.history.length,
      purchasesOfCategory: buyer.history.filter((each) => each.category === lot.category).length,
      boughtFromSeller: buyer.history.some((each) => each.sellerId === lot.sellerId),
      msLeft: lot.pickupEnd.getTime() - now.getTime(),
      radiusKm: buyer.alertRadiusKm,
      suitsType: typeAffinity[buyer.type].includes(lot.category),
      ripe: lot.urgencyBoost > 0,
    });
    if (!follows && match.score < matchThreshold) continue;

    const params: MatchParams = {
      title: lot.title,
      name: lot.seller.name,
      distanceKm: Math.round(distance * 100) / 100,
      reasons: match.reasons,
      price,
      currency: lot.currency,
    };
    const type = drop ? "PRICE_DROP" : follows ? "FAVORITE_LOT" : "LOT_MATCH";
    await notifyOnce(buyer.id, type, lot.id, params, `${dedupe}:${buyer.id}`);
  }
}

export async function sendBuyerAlerts(now: Date) {
  const db = getDb();
  // Donations have their own alert to community kitchens.
  const onSale = { status: "AVAILABLE" as const, donatedAt: null, pickupEnd: { gt: now } };
  const [fresh, changes] = await Promise.all([
    db.flashLot.findMany({
      where: { ...onSale, publishedAt: { gt: new Date(now.getTime() - freshMs), lte: now } },
      include: { seller: true },
    }),
    db.priceChange.findMany({
      where: {
        createdAt: { gt: new Date(now.getTime() - recentChangeMs) },
        source: { in: ["MANUAL", "AUTO", "SCHEDULED", "PROMO", "SUGGESTION"] },
        lot: onSale,
      },
      include: { lot: { include: { seller: true } } },
    }),
  ]);
  const drops = changes.filter(
    ({ oldPrice, newPrice }) => oldPrice && newPrice.toNumber() <= oldPrice.toNumber() * (1 - minimumDrop),
  );
  if (!fresh.length && !drops.length) return;

  const buyers = await loadBuyers();
  for (const lot of fresh) await tell(lot, lot.currentPrice.toNumber(), buyers, false, `new:${lot.id}`, now);
  for (const change of drops) await tell(change.lot, change.newPrice.toNumber(), buyers, true, `drop:${change.id}`, now);
}
