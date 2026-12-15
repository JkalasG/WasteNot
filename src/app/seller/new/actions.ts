"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canPublish } from "@/lib/access";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { addToGeoIndex } from "@/lib/geo-index";
import { publishEvent } from "@/lib/live-feed";
import { parseLot } from "@/lib/lot-schema";
import { salesHistory } from "@/lib/price-history";
import { recommendPrice } from "@/lib/pricing";
import type { FieldErrors } from "@/lib/profile-schema";
import { analyzePhoto } from "@/lib/freshness-model";
import { deleteImage, saveImage } from "@/lib/uploads";

export type PublishState = { errors?: FieldErrors };

export async function publishLot(_: PublishState, formData: FormData): Promise<PublishState> {
  const seller = await requireRole("SELLER");
  if (!canPublish(seller)) return { errors: { form: "cannotPublish" } };

  const now = new Date();
  const { data, errors } = parseLot(formData, {
    now,
    timeZone: seller.timezone,
    imperial: seller.unitSystem === "IMPERIAL",
    sellerDelivers: seller.offersDelivery,
  });

  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return { errors: { ...errors, photo: "photoRequired" } };
  if (errors) return { errors };

  const photoPath = await saveImage(photo);
  if (!photoPath) return { errors: { photo: "invalidPhoto" } };

  // What the classifier sees in the photo: it may refuse the lot, or make it more urgent.
  const reading = await analyzePhoto(new Uint8Array(await photo.arrayBuffer()));
  if (reading?.block) {
    await deleteImage(photoPath);
    return { errors: { photo: "photoSpoiled" } };
  }

  const { price, ...lot } = data;
  const suggestion = recommendPrice({
    referencePrice: lot.referencePrice,
    category: lot.category,
    currency: seller.currency,
    pickupEnd: lot.pickupEnd,
    now,
    history: await salesHistory(seller.currency),
  });
  let lotId: string;
  try {
    const created = await getDb().flashLot.create({
      data: {
        ...lot,
        sellerId: seller.id,
        currency: seller.currency,
        basePrice: price,
        currentPrice: price,
        suggestedPrice: suggestion.price,
        publishedAt: now,
        photoPath,
        ...(reading && {
          freshness: reading.freshness,
          freshnessScore: reading.score,
          freshnessModel: reading.model,
          urgencyBoost: reading.urgencyBoost,
        }),
        priceChanges: { create: { newPrice: price, source: "INITIAL" } },
      },
    });
    lotId = created.id;
  } catch (error) {
    await deleteImage(photoPath);
    throw error;
  }

  await addToGeoIndex(lotId, seller);
  await publishEvent({ type: "LOT_CREATED", lotId });

  revalidatePath("/seller");
  redirect("/seller?published=1");
}
