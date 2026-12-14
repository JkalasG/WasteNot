"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canPublish } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { publishEvent } from "@/lib/live-feed";
import { salesHistory } from "@/lib/price-history";
import { currentPrice, recommendPrice } from "@/lib/pricing";
import { parsePricing } from "@/lib/pricing-schema";
import type { FieldErrors } from "@/lib/profile-schema";

export type PriceState = { errors?: FieldErrors };

export async function updatePrice(lotId: string, _: PriceState, formData: FormData): Promise<PriceState> {
  const seller = await requireRole("SELLER");
  const db = getDb();
  const now = new Date();
  // The same condition guards the read and the write: a reserved lot keeps its price.
  const editable = { id: String(lotId), sellerId: seller.id, status: "AVAILABLE", pickupEnd: { gt: now } } as const;

  const lot = canPublish(seller) ? await db.flashLot.findFirst({ where: editable }) : null;
  if (!lot) return { errors: { form: "notEditable" } };

  const { price, priceMode, minPrice, errors } = parsePricing(formData, lot.referencePrice.toNumber());
  if (Object.keys(errors).length > 0) return { errors };

  const charged = currentPrice(
    {
      mode: priceMode,
      basePrice: price!,
      minPrice,
      publishedAt: lot.publishedAt,
      pickupEnd: lot.pickupEnd,
      currency: lot.currency,
    },
    now,
  );
  const suggestion = recommendPrice({
    referencePrice: lot.referencePrice.toNumber(),
    category: lot.category,
    currency: lot.currency,
    pickupEnd: lot.pickupEnd,
    now,
    history: await salesHistory(lot.currency),
  });

  const saved = await db.$transaction(async (tx) => {
    const { count } = await tx.flashLot.updateMany({
      where: editable,
      data: { basePrice: price!, currentPrice: charged, priceMode, minPrice, suggestedPrice: suggestion.price },
    });
    if (count && charged !== lot.currentPrice.toNumber()) {
      await tx.priceChange.create({
        data: {
          lotId: lot.id,
          oldPrice: lot.currentPrice,
          newPrice: charged,
          source: price === suggestion.price ? "SUGGESTION" : "MANUAL",
        },
      });
    }
    return count > 0;
  });
  if (!saved) return { errors: { form: "notEditable" } };

  await publishEvent({ type: "PRICE_UPDATED", lotId: lot.id });
  revalidatePath("/seller");
  redirect("/seller?updated=1");
}
