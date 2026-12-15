import { currentPrice, fromLive, priceLevel, regularPrice, type LivePricing } from "@/lib/pricing";
import { useServerNow } from "./useServerNow";

export type { LivePricing };

/** Recalculated in the browser every second, without asking the server. */
export function useDynamicLotPricing(pricing: LivePricing, serverNow: number) {
  const now = useServerNow(serverNow);
  const params = fromLive(pricing);
  const price = currentPrice(params, now);
  const onPromo = params.promo != null && price < regularPrice(params, now);

  return {
    price,
    level: priceLevel(params.publishedAt, params.pickupEnd, now, params.urgencyBoost),
    msLeft: Math.max(0, params.pickupEnd.getTime() - now.getTime()),
    promoMsLeft: onPromo ? Math.max(0, params.promo!.endsAt.getTime() - now.getTime()) : 0,
  };
}
