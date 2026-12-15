/** From a lot row (with its running promotion) to what the price function takes. */
import type { FlashLot, Prisma, ScheduledPrice } from "@/generated/prisma/client";
import { currentPrice, type LivePricing, type PricingParams } from "./pricing";

/** To `include` in a query: only the promotion running at `now`, never future ones. */
export function activePromo(now: Date) {
  return {
    scheduledPrices: {
      where: {
        kind: "PROMO",
        status: { in: ["PENDING", "ACTIVE"] },
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
      orderBy: { price: "asc" },
      take: 1,
    },
  } satisfies Prisma.FlashLotInclude;
}

export type PricedLot = FlashLot & { scheduledPrices: ScheduledPrice[] };

export function pricingOf(lot: PricedLot): PricingParams {
  // A donation is free, whatever price it had before.
  const free = lot.donatedAt !== null;
  const promo = free ? undefined : lot.scheduledPrices[0];
  return {
    mode: free ? "MANUAL" : lot.priceMode,
    basePrice: free ? 0 : lot.basePrice.toNumber(),
    minPrice: free ? null : (lot.minPrice?.toNumber() ?? null),
    publishedAt: lot.publishedAt,
    pickupEnd: lot.pickupEnd,
    currency: lot.currency,
    promo: promo ? { price: promo.price.toNumber(), endsAt: promo.endsAt! } : null,
    urgencyBoost: lot.urgencyBoost,
  };
}

export const lotPrice = (lot: PricedLot, now: Date) => currentPrice(pricingOf(lot), now);

export function livePricing(lot: PricedLot): LivePricing {
  const { publishedAt, pickupEnd, promo, ...rest } = pricingOf(lot);
  return {
    ...rest,
    publishedAt: publishedAt.getTime(),
    pickupEnd: pickupEnd.getTime(),
    promo: promo ? { price: promo.price, endsAt: promo.endsAt.getTime() } : null,
  };
}
