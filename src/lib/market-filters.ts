/** What a buyer sees, with prices recalculated for the given moment. */
import type { LotCategory } from "@/generated/prisma/enums";
import type { LivePricing } from "@/hooks/useDynamicLotPricing";
import type { Reputation } from "./ratings";
import { currentPrice, fromLive, priceLevel, type PriceLevel } from "./pricing";

export type MarketLot = {
  id: string;
  title: string;
  category: LotCategory;
  photoPath: string;
  referencePrice: number;
  pricing: LivePricing;
  /** Free, for community kitchens only. */
  donation: boolean;
  /** Someone is confirming it: visible, but not for others to take. */
  hold: "mine" | "other" | null;
  /** The seller delivers this lot to this buyer. */
  delivers: boolean;
  distanceKm: number;
  seller: { id: string; name: string; country: string; latitude: number; longitude: number; reputation?: Reputation };
};

export type MarketFilters = {
  category: LotCategory | null;
  radiusKm: number;
  maxPrice: number | null;
  deliveryOnly: boolean;
};

export type VisibleLot = MarketLot & { price: number; level: PriceLevel };

export function filterLots(lots: MarketLot[], filters: MarketFilters, now: Date): VisibleLot[] {
  return lots.flatMap((lot) => {
    const publishedAt = new Date(lot.pricing.publishedAt);
    const pickupEnd = new Date(lot.pricing.pickupEnd);
    const price = currentPrice(fromLive(lot.pricing), now);

    const shown =
      pickupEnd > now &&
      lot.distanceKm <= filters.radiusKm &&
      (!filters.category || lot.category === filters.category) &&
      (filters.maxPrice === null || price <= filters.maxPrice) &&
      (!filters.deliveryOnly || lot.delivers);

    return shown ? [{ ...lot, price, level: priceLevel(publishedAt, pickupEnd, now, lot.pricing.urgencyBoost) }] : [];
  });
}

const urgency: PriceLevel[] = ["NORMAL", "FLASH", "LAST_HOUR"];

/** One map marker per seller, coloured by its most urgent lot. */
export function groupBySeller(lots: VisibleLot[]) {
  const groups = new Map<string, { seller: MarketLot["seller"]; count: number; level: PriceLevel; donation: boolean }>();
  for (const { seller, level, donation } of lots) {
    const group = groups.get(seller.id) ?? { seller, count: 0, level, donation: false };
    group.count += 1;
    group.donation ||= donation;
    if (urgency.indexOf(level) > urgency.indexOf(group.level)) group.level = level;
    groups.set(seller.id, group);
  }
  return [...groups.values()];
}
