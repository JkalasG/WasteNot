import { z } from "zod";
import { PriceMode } from "@/generated/prisma/enums";
import type { FieldErrors } from "./profile-schema";

/** Accepts "12,5" and "12.5"; rejects empty and thousands separators. */
export const decimal = z
  .string()
  .trim()
  .regex(/^-?\d+([.,]\d+)?$/)
  .transform((value) => Number(value.replace(",", ".")));
export const positive = (max: number) => decimal.pipe(z.number().gt(0).max(max));

/** Sale price, mode and minimum: shared by publishing and editing. */
export function parsePricing(form: FormData, referencePrice: number | undefined) {
  const errors: FieldErrors = {};

  const price = positive(1_000_000).safeParse(form.get("price") ?? "").data;
  if (price === undefined) errors.price = "invalidPrice";
  else if (referencePrice !== undefined && price >= referencePrice) errors.price = "priceNotBelowReference";

  // In automatic mode the price steps down to a minimum chosen by the seller.
  const priceMode = z.enum(PriceMode).safeParse(form.get("priceMode") ?? "MANUAL").data ?? "MANUAL";
  let minPrice: number | null = null;
  if (priceMode === "AUTO") {
    const min = positive(1_000_000).safeParse(form.get("minPrice") ?? "").data;
    if (min === undefined) errors.minPrice = "invalidMinPrice";
    else if (price !== undefined && min > price) errors.minPrice = "minAbovePrice";
    else minPrice = min;
  }

  return { price, priceMode, minPrice, errors };
}
