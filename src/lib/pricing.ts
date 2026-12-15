/**
 * The only place where prices are calculated. Server and browser import it,
 * so what the screen shows is what the server charges.
 */
import type { LotCategory, PriceMode } from "@/generated/prisma/enums";
import { perishableCategories } from "./lot-rules";

export type PriceLevel = "NORMAL" | "FLASH" | "LAST_HOUR";

export type PricingParams = {
  mode: PriceMode;
  basePrice: number;
  minPrice: number | null;
  publishedAt: Date;
  pickupEnd: Date;
  currency: string;
  /** The promotion running now, if any. Future ones are never put here. */
  promo?: { price: number; endsAt: Date } | null;
  /** Levels the photo classifier advanced: an ageing lot is as urgent as one with less time left. */
  urgencyBoost?: number;
};

/** Some currencies have no cents. */
export function roundMoney(value: number, currency: string) {
  const format = new Intl.NumberFormat("en", { style: "currency", currency });
  return Number(value.toFixed(Math.min(format.resolvedOptions().maximumFractionDigits ?? 2, 2)));
}

/** Urgency depends on how much of the publication → pickup end window is left. */
const levels: PriceLevel[] = ["NORMAL", "FLASH", "LAST_HOUR"];

export function priceLevel(publishedAt: Date, pickupEnd: Date, now: Date, boost = 0): PriceLevel {
  const total = pickupEnd.getTime() - publishedAt.getTime();
  const left = total > 0 ? (pickupEnd.getTime() - now.getTime()) / total : 0;
  const byTime = left > 0.5 ? 0 : left >= 0.2 ? 1 : 2;
  return levels[Math.min(levels.length - 1, byTime + Math.max(0, boost))]!;
}

/** The price without any promotion. */
export function regularPrice(
  { mode, basePrice, minPrice, publishedAt, pickupEnd, currency, urgencyBoost }: PricingParams,
  now: Date,
) {
  if (mode !== "AUTO" || minPrice === null) return basePrice;

  const level = priceLevel(publishedAt, pickupEnd, now, urgencyBoost);
  if (level === "NORMAL") return basePrice;
  return level === "FLASH" ? roundMoney((basePrice + minPrice) / 2, currency) : minPrice;
}

/** Price of a lot at a given moment. A promotion only ever lowers it. */
export function currentPrice(params: PricingParams, now: Date) {
  const regular = regularPrice(params, now);
  const { promo } = params;
  return promo && now < promo.endsAt ? Math.min(regular, promo.price) : regular;
}

/** Dates travel to the browser as milliseconds. */
export type LivePricing = Omit<PricingParams, "publishedAt" | "pickupEnd" | "promo"> & {
  publishedAt: number;
  pickupEnd: number;
  promo?: { price: number; endsAt: number } | null;
};

export function fromLive({ publishedAt, pickupEnd, promo, ...rest }: LivePricing): PricingParams {
  return {
    ...rest,
    publishedAt: new Date(publishedAt),
    pickupEnd: new Date(pickupEnd),
    promo: promo ? { price: promo.price, endsAt: new Date(promo.endsAt) } : null,
  };
}

/** Guidance, not a limit: outside it the seller is only warned. */
export const suggestedDiscount = { min: 0.4, max: 0.75 };

export function discountOf(price: number, referencePrice: number) {
  return 1 - price / referencePrice;
}

export function isOutsideSuggestedRange(price: number, referencePrice: number) {
  const discount = discountOf(price, referencePrice);
  const margin = 1e-9;
  return discount < suggestedDiscount.min - margin || discount > suggestedDiscount.max + margin;
}

export const minSalesForHistory = 5;

/** `ratio` is the median of sold price / reference price in one category. */
export type SalesHistory = Partial<Record<LotCategory, { ratio: number; count: number }>>;

export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

export type Recommendation = {
  price: number;
  discountPercent: number;
  hoursLeft: number;
  perishable: boolean;
  /** Present when the figure comes from past sales instead of the time table. */
  salesCount?: number;
};

export function recommendPrice(input: {
  referencePrice: number;
  category: LotCategory;
  currency: string;
  pickupEnd: Date;
  now: Date;
  history?: SalesHistory;
}): Recommendation {
  const { referencePrice, category, currency, pickupEnd, now, history } = input;
  const hoursLeft = Math.max(0, (pickupEnd.getTime() - now.getTime()) / 3_600_000);
  const perishable = perishableCategories.includes(category);
  const past = history?.[category];
  const useHistory = past !== undefined && past.count >= minSalesForHistory;

  const byTime = hoursLeft > 4 ? 0.4 : hoursLeft >= 2 ? 0.55 : 0.7;
  const discount = useHistory ? 1 - past.ratio : byTime + (perishable ? 0.05 : 0);
  const price = roundMoney(referencePrice * (1 - discount), currency);

  return {
    price,
    discountPercent: Math.round(discount * 100),
    hoursLeft,
    perishable,
    ...(useHistory ? { salesCount: past.count } : {}),
  };
}
