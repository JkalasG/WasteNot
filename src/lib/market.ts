import type { CurrentBusiness } from "./auth";
import { getDb } from "./db";
import { lotsNear } from "./geo-index";
import { activePromo, livePricing } from "./lot-pricing";
import type { MarketLot } from "./market-filters";
import { reputationOf } from "./ratings";
import { kmPerMile } from "./regions";

/** Radius choices in the buyer's units. */
export const radiusChoices = [1, 3, 5];

export function maxRadiusKm(unitSystem: "METRIC" | "IMPERIAL") {
  return Math.max(...radiusChoices) * (unitSystem === "IMPERIAL" ? kmPerMile : 1);
}

export async function marketFor(buyer: CurrentBusiness): Promise<{ lots: MarketLot[]; serverNow: number }> {
  const now = new Date();
  const near = await lotsNear(buyer, maxRadiusKm(buyer.unitSystem));
  const lots = await getDb().flashLot.findMany({
    // The index may lag a few seconds; the database decides what is available.
    where: { id: { in: [...near.keys()] }, status: { in: ["AVAILABLE", "LOCKED"] }, pickupEnd: { gt: now } },
    include: { seller: { omit: { passwordHash: true } }, ...activePromo(now) },
  });

  const reputations = await reputationOf([...new Set(lots.map((lot) => lot.sellerId))]);

  return {
    serverNow: now.getTime(),
    lots: lots
      .map((lot) => {
        const distance = near.get(lot.id)!;
        const { seller } = lot;
        // A held lot keeps the price it was frozen at.
        const frozen = lot.status === "LOCKED" ? lot.lockedPrice!.toNumber() : null;
        return {
          id: lot.id,
          title: lot.title,
          category: lot.category,
          photoPath: lot.photoPath,
          referencePrice: lot.referencePrice.toNumber(),
          pricing:
            frozen === null
              ? livePricing(lot)
              : { ...livePricing(lot), mode: "MANUAL" as const, basePrice: frozen, promo: null },
          donation: lot.donatedAt !== null,
          hold: lot.status !== "LOCKED" ? null : lot.lockedById === buyer.id ? ("mine" as const) : ("other" as const),
          delivers: lot.offersDelivery && seller.offersDelivery && distance <= (seller.deliveryRadiusKm ?? 0),
          distanceKm: distance,
          seller: {
            id: seller.id,
            name: seller.name,
            country: seller.country,
            latitude: seller.latitude,
            longitude: seller.longitude,
            reputation: reputations.get(seller.id),
          },
        };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm),
  };
}
