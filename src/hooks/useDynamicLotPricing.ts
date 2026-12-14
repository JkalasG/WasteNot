import { currentPrice, priceLevel, type PricingParams } from "@/lib/pricing";
import { useServerNow } from "./useServerNow";

/** Dates travel from the server as milliseconds. */
export type LivePricing = Omit<PricingParams, "publishedAt" | "pickupEnd"> & {
  publishedAt: number;
  pickupEnd: number;
};

/** Recalculated in the browser every second, without asking the server. */
export function useDynamicLotPricing(pricing: LivePricing, serverNow: number) {
  const now = useServerNow(serverNow);
  const publishedAt = new Date(pricing.publishedAt);
  const pickupEnd = new Date(pricing.pickupEnd);

  return {
    price: currentPrice({ ...pricing, publishedAt, pickupEnd }, now),
    level: priceLevel(publishedAt, pickupEnd, now),
    msLeft: Math.max(0, pickupEnd.getTime() - now.getTime()),
  };
}
